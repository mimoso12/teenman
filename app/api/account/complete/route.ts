import {noStore as headers, readJson, sameOrigin, verificationAdmin} from '../../../../lib/email-verification';
import {serverSupabase} from '../../../../lib/supabase-server';
import {ageFrom, ageGroup, ageMetadata, blockedMessage} from '../../../../lib/age-policy';
import {TERMS_VERSION, termsMetadata} from '../../../../lib/terms-consent';
import {cleanGuardian, createGuardianLink, deleteAccount} from '../../../../lib/guardian';
import {blockedSignupMessage, signupBlocked} from '../../../../lib/verification';

export const runtime = 'nodejs';
const fail = (status: number, code: string, message: string) => Response.json({ok: false, code, message}, {status, headers});

/**
 * Completa o cadastro de quem entrou pelo login social: data de nascimento, aceite dos Termos
 * e, de 13 a 15 anos, o responsável legal. Abaixo de 13 anos a conta recém-criada é excluída.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, 'forbidden', 'Origem não permitida.');
  const client = await serverSupabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!user) return fail(401, 'unauthorized', 'Sua sessão expirou. Entre de novo.');
  const admin = verificationAdmin();
  if (!admin) return fail(503, 'not_configured', 'O servidor de contas não está configurado.');
  if (await signupBlocked(admin, request, user.email || '')) {
    try { await deleteAccount(admin, user.id); } catch { /* segue para o aviso */ }
    await client!.auth.signOut().catch(() => undefined);
    return fail(403, 'signup_blocked', blockedSignupMessage);
  }
  const body = await readJson(request, 4096);
  if (body?.acceptedTerms !== TERMS_VERSION) return fail(400, 'terms_required', 'Leia e aceite os Termos e a Política de Privacidade para continuar.');
  const age = ageFrom(body.birthDate);
  if (age === null) return fail(400, 'birth_date_invalid', 'Informe uma data de nascimento válida.');
  const group = ageGroup(age);
  if (group === 'blocked') {
    // Sem base legal para manter dados de quem não pode ter conta: exclui na hora (LGPD art. 14 e art. 16).
    try { await deleteAccount(admin, user.id); } catch (error) { console.error('[cadastro] falha ao excluir conta abaixo da idade', error); }
    await client!.auth.signOut().catch(() => undefined);
    return fail(403, 'age_blocked', blockedMessage);
  }
  const guardian = group === 'teen_linked' ? cleanGuardian(body, user.email || '') : null;
  if (typeof guardian === 'string') return fail(400, 'guardian_invalid', guardian);

  const updated = await admin.auth.admin.updateUserById(user.id, {app_metadata: {...user.app_metadata, ...ageMetadata(body.birthDate as string, group), ...termsMetadata()}});
  if (updated.error) return fail(502, 'update_failed', 'Não foi possível salvar seus dados agora. Tente de novo.');
  if (guardian) {
    const meta = user.user_metadata || {};
    const name = String(meta.display_name || meta.full_name || meta.name || 'Seu filho ou filha'), username = String(meta.username || meta.user_name || 'apollux');
    try { await createGuardianLink(admin, new URL(request.url).origin, {id: user.id, name, username}, guardian); }
    catch (error) {
      console.error('[cadastro] falha ao avisar o responsável', error);
      return Response.json({ok: true, gate: 'guardian', message: 'Seus dados foram salvos, mas o e-mail para o responsável não saiu. Toque em "Reenviar".'}, {headers});
    }
  }
  return Response.json({ok: true, gate: guardian ? 'guardian' : null}, {headers});
}
