import {after} from 'next/server';
import {cleanEmail, codePattern, hashCode, noStore as headers, readJson, sameOrigin, verificationAdmin, verificationConfigured} from '../../../../lib/email-verification';
import {sendWelcomeEmail} from '../../../../lib/welcome-email';

const messages: Record<string, string> = {
  invalid: 'Código incorreto. Confira os 6 dígitos e tente de novo.',
  expired: 'Esse código expirou. Toque em "Reenviar código" para receber outro.',
  locked: 'Muitas tentativas com esse código. Peça um novo em "Reenviar código".',
  missing: 'Não há código ativo para esse e-mail. Toque em "Reenviar código".',
};

/** Confere os 6 dígitos e confirma o e-mail da conta (Supabase Auth + profiles.email_verified). */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ok: false, message: 'Origem não permitida.'}, {status: 403, headers});
  const body = await readJson(request);
  const email = cleanEmail(body?.email), code = typeof body?.code === 'string' ? body.code.trim() : '';
  if (!email || !codePattern.test(code)) return Response.json({ok: false, code: 'invalid', message: 'Digite os 6 dígitos do código.'}, {status: 400, headers});
  if (!verificationConfigured()) return Response.json({ok: false, message: 'A verificação ainda não foi configurada no servidor.'}, {status: 503, headers});
  const admin = verificationAdmin()!;
  try {
    const {data, error} = await admin.rpc('apollux_check_email_code', {target_email: email, candidate_hash: hashCode(email, code)});
    if (error) throw new Error(error.message);
    const result = Array.isArray(data) ? data[0] as {status: string; user_id: string | null} | undefined : undefined;
    if (!result || result.status !== 'ok' || !result.user_id) {
      const status = result?.status || 'missing';
      return Response.json({ok: false, code: status, message: messages[status] || messages.invalid}, {status: status === 'locked' ? 429 : 400, headers});
    }
    const current = (await admin.auth.admin.getUserById(result.user_id)).data.user;
    const updated = await admin.auth.admin.updateUserById(result.user_id, {email_confirm: true, user_metadata: {...(current?.user_metadata || {}), email_verified: true}});
    if (updated.error) throw new Error(updated.error.message);
    const profile = await admin.from('profiles').update({email_verified: true}).eq('id', result.user_id);
    if (profile.error) console.error('[verificação] profiles.email_verified não atualizado', profile.error.message);
    const user = updated.data.user;
    if (user) after(async () => { try { await sendWelcomeEmail(user); } catch { /* Boas-vindas não bloqueia a confirmação. */ } });
    return Response.json({ok: true}, {headers});
  } catch (error) {
    console.error('[verificação] falha ao conferir código', error);
    return Response.json({ok: false, message: 'Não foi possível conferir o código agora. Tente de novo em instantes.'}, {status: 502, headers});
  }
}
