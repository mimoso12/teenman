import {cleanEmail, issueCode, noStore as headers, readJson, sameOrigin, verificationAdmin, verificationConfigured} from '../../../../lib/email-verification';

/** (Re)envia o código de 6 dígitos para uma conta ainda não confirmada. Resposta neutra para não revelar quem tem conta. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ok: false, message: 'Origem não permitida.'}, {status: 403, headers});
  const body = await readJson(request);
  const email = cleanEmail(body?.email);
  if (!email) return Response.json({ok: false, message: 'Informe um e-mail válido.'}, {status: 400, headers});
  if (!verificationConfigured()) return Response.json({ok: false, message: 'O envio do código ainda não foi configurado no servidor.'}, {status: 503, headers});
  const admin = verificationAdmin()!;
  try {
    const {data, error} = await admin.rpc('apollux_auth_user_by_email', {target_email: email});
    if (error) throw new Error(error.message);
    const account = Array.isArray(data) ? data[0] as {id: string; confirmed: boolean} | undefined : undefined;
    if (!account || account.confirmed) return Response.json({ok: true, retryAfter: 60}, {headers});
    const user = (await admin.auth.admin.getUserById(account.id)).data.user;
    const name = typeof user?.user_metadata?.display_name === 'string' ? user.user_metadata.display_name : '';
    const issued = await issueCode(admin, email, account.id, name);
    if (!issued.sent) return Response.json({ok: false, retryAfter: issued.retryAfter, message: `Aguarde ${issued.retryAfter}s para pedir outro código.`}, {status: 429, headers: {...headers, 'Retry-After': String(issued.retryAfter)}});
    return Response.json({ok: true, retryAfter: issued.retryAfter}, {headers});
  } catch (error) {
    console.error('[verificação] falha ao enviar código', error);
    return Response.json({ok: false, message: 'Não foi possível enviar o código agora. Tente de novo em instantes.'}, {status: 502, headers});
  }
}
