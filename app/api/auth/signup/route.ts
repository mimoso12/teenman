import {cleanEmail, issueCode, noStore as headers, readJson, sameOrigin, verificationAdmin, verificationConfigured} from '../../../../lib/email-verification';
import {TERMS_VERSION, termsMetadata} from '../../../../lib/terms-consent';
import {ageFrom, ageGroup, ageMetadata, blockedMessage} from '../../../../lib/age-policy';
import {cleanGuardian, createGuardianLink} from '../../../../lib/guardian';
import {checkKind, kindMetadata} from '../../../../lib/account-kind';
import {blockedSignupMessage, signupBlocked} from '../../../../lib/verification';

const usernamePattern = /^[a-z0-9_]{3,24}$/;
const fail = (status: number, code: string, message: string) => Response.json({ok: false, code, message}, {status, headers});

/**
 * Cria a conta pelo servidor, ainda sem confirmação e sem o e-mail nativo do Supabase,
 * e envia o código de 6 dígitos pelo Resend. O login só é liberado depois do /verify-code.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, 'forbidden', 'Origem não permitida.');
  const body = await readJson(request, 4096);
  if (!body) return fail(400, 'validation_failed', 'Dados inválidos.');
  const email = cleanEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  if (!email) return fail(400, 'email_address_invalid', 'Esse e-mail não parece válido. Confira se está escrito certo.');
  if (password.length < 8 || password.length > 72) return fail(400, 'weak_password', 'Escolha uma senha entre 8 e 72 caracteres.');
  if (!name || !usernamePattern.test(username)) return fail(400, 'validation_failed', 'Confira seu nome e @username.');
  // Aceite obrigatório dos Termos e da Política de Privacidade na versão em vigor.
  if (body.acceptedTerms !== TERMS_VERSION) return fail(400, 'terms_required', 'Para criar a conta, leia e aceite os Termos e a Política de Privacidade.');
  // Idade (ECA Digital, art. 24): menos de 13 não cria conta; de 13 a 15 só com responsável vinculado.
  const age = ageFrom(body.birthDate);
  if (age === null) return fail(400, 'birth_date_invalid', 'Informe uma data de nascimento válida.');
  const group = ageGroup(age);
  // Empresa e artista mirim: quem cria e opera a conta é sempre um adulto (LGPD art. 14, § 1º; ECA art. 149).
  const kind = checkKind(body, body.birthDate as string);
  if (typeof kind === 'string') return fail(400, 'kind_invalid', kind);
  if (group === 'blocked') return fail(403, 'age_blocked', blockedMessage);
  const guardian = group === 'teen_linked' && kind.kind === 'personal' ? cleanGuardian(body, email) : null;
  if (typeof guardian === 'string') return fail(400, 'guardian_invalid', guardian);
  if (!verificationConfigured()) return fail(503, 'not_configured', 'O envio do código ainda não foi configurado no servidor (RESEND_API_KEY / SUPABASE_SERVICE_ROLE_KEY).');
  const admin = verificationAdmin()!;
  if (await signupBlocked(admin, request, email)) return fail(403, 'signup_blocked', blockedSignupMessage);
  const metadata = {full_name: name, display_name: name, username};
  const appMetadata = {...ageMetadata(body.birthDate as string, group), ...kindMetadata(kind), ...termsMetadata()};

  try {
    let userId: string;
    const created = await admin.auth.admin.createUser({email, password, email_confirm: false, user_metadata: metadata, app_metadata: appMetadata});
    if (created.data.user) userId = created.data.user.id;
    else if (created.error?.code === 'email_exists' || created.error?.status === 422) {
      // Cadastro anterior que nunca confirmou: atualiza senha e dados e manda um código novo.
      const {data} = await admin.rpc('apollux_auth_user_by_email', {target_email: email});
      const existing = Array.isArray(data) ? data[0] as {id: string; confirmed: boolean} | undefined : undefined;
      if (!existing || existing.confirmed) return fail(409, 'email_exists', 'Já existe uma conta com esse e-mail. Entre com sua senha.');
      const updated = await admin.auth.admin.updateUserById(existing.id, {password, user_metadata: metadata, app_metadata: appMetadata});
      if (updated.error) return fail(400, updated.error.code || 'validation_failed', updated.error.message);
      userId = existing.id;
    } else {
      const error = created.error;
      if (error?.code === 'weak_password') return fail(400, 'weak_password', 'Escolha uma senha mais forte, com pelo menos 8 caracteres.');
      return fail(error?.status && error.status < 500 ? error.status : 502, error?.code || 'signup_failed', `Não foi possível criar a conta. (${error?.message || 'erro desconhecido'})`);
    }

    if (guardian) {
      try { await createGuardianLink(admin, new URL(request.url).origin, {id: userId, name, username}, guardian); }
      catch (error) { console.error('[cadastro] falha ao avisar o responsável', error); /* Dá para reenviar na tela de espera. */ }
    }
    try {
      const issued = await issueCode(admin, email, userId, name);
      return Response.json({ok: true, sent: issued.sent, retryAfter: issued.retryAfter}, {headers});
    } catch (error) {
      console.error('[cadastro] falha ao enviar código', error);
      // A conta existe: o modal abre a etapa do código e a pessoa pode pedir reenvio.
      return Response.json({ok: true, sent: false, retryAfter: 0, message: 'Sua conta foi criada, mas o e-mail com o código não saiu. Toque em "Reenviar código".'}, {headers});
    }
  } catch (error) {
    console.error('[cadastro] falha inesperada', error);
    return fail(502, 'server_error', 'O servidor de contas falhou. Tente de novo em instantes.');
  }
}
