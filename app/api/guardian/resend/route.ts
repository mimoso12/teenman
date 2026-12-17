import {noStore as headers, readJson, sameOrigin, verificationAdmin} from '../../../../lib/email-verification';
import {serverSupabase} from '../../../../lib/supabase-server';
import {activeLink, cleanGuardian, createGuardianLink} from '../../../../lib/guardian';

export const runtime = 'nodejs';
const fail = (status: number, message: string) => Response.json({ok: false, message}, {status, headers});

/** Adolescente aguardando autorização: reenvia o pedido (no máximo 1 a cada 60 s), opcionalmente para outro responsável. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, 'Origem não permitida.');
  const client = await serverSupabase();
  const user = client ? (await client.auth.getUser()).data.user : null;
  if (!user) return fail(401, 'Sua sessão expirou. Entre de novo.');
  if (user.app_metadata?.age_group !== 'teen_linked' || user.app_metadata?.guardian_status === 'confirmed') return fail(400, 'Sua conta não está aguardando autorização.');
  const admin = verificationAdmin();
  if (!admin) return fail(503, 'O servidor de contas não está configurado.');
  const body = await readJson(request, 2048);
  const current = await activeLink(admin, user.id);
  if (current && Date.now() - Date.parse(current.sent_at) < 60_000) return fail(429, 'Espere um minuto antes de reenviar.');
  const changing = Boolean(body?.guardianEmail);
  const guardian = changing ? cleanGuardian(body, user.email || '') : current ? {name: current.guardian_name, email: current.guardian_email} : 'Informe os dados do seu responsável.';
  if (typeof guardian === 'string') return fail(400, guardian);
  const meta = user.user_metadata || {};
  try {
    await createGuardianLink(admin, new URL(request.url).origin, {id: user.id, name: String(meta.display_name || meta.full_name || 'Seu filho ou filha'), username: String(meta.username || 'apollux')}, guardian);
  } catch (error) {
    console.error('[responsável] falha ao reenviar', error);
    return fail(502, 'O e-mail não saiu agora. Tente de novo em instantes.');
  }
  return Response.json({ok: true, email: guardian.email}, {headers});
}
