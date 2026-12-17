import {noStore as headers, readJson, sameOrigin, verificationAdmin} from '../../../../lib/email-verification';
import {serverSupabase} from '../../../../lib/supabase-server';
import {isAdmin, purgeFiles, sanctionAgeFraud} from '../../../../lib/verification';

export const runtime = 'nodejs';
const fail = (status: number, message: string) => Response.json({ok: false, message}, {status, headers});
type Decision = 'approve' | 'reject' | 'mismatch';

/**
 * Decisão humana sobre uma verificação. Em qualquer decisão as imagens são apagadas.
 * approve → libera (idade verificada ou conta aprovada); reject → ilegível, pode reenviar;
 * mismatch → idade diferente da declarada ou documento falso: banimento + bloqueio de recadastro.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, 'Origem não permitida.');
  const client = await serverSupabase();
  const reviewer = client ? (await client.auth.getUser()).data.user : null;
  if (!isAdmin(reviewer)) return fail(403, 'Acesso restrito à equipe.');
  const admin = verificationAdmin();
  if (!admin) return fail(503, 'Servidor não configurado.');
  const body = await readJson(request, 2048);
  const decision = body?.decision as Decision;
  if (!['approve', 'reject', 'mismatch'].includes(decision) || typeof body?.id !== 'string') return fail(400, 'Decisão inválida.');
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : null;

  const {data: row} = await admin.from('verifications').select('id,user_id,purpose,files,status,ip_hash').eq('id', body.id).maybeSingle();
  if (!row || row.status !== 'pending') return fail(404, 'Verificação não encontrada ou já decidida.');
  const status = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'mismatch';
  await admin.from('verifications').update({status, note, reviewed_at: new Date().toISOString(), reviewed_by: reviewer!.email}).eq('id', row.id);
  await purgeFiles(admin, row.id, row.files || []);

  const {data} = await admin.auth.admin.getUserById(row.user_id);
  const user = data.user;
  if (!user) return Response.json({ok: true}, {headers});
  if (decision === 'mismatch') {
    await sanctionAgeFraud(admin, row.user_id, row.ip_hash);
  } else {
    const key = row.purpose === 'account' ? 'account_review' : 'age_verification';
    const extra = decision === 'approve' && row.purpose === 'age' ? {age_verified_at: new Date().toISOString()} : {};
    await admin.auth.admin.updateUserById(row.user_id, {app_metadata: {...user.app_metadata, [key]: decision === 'approve' ? 'approved' : 'rejected', ...extra}});
  }
  return Response.json({ok: true}, {headers});
}
