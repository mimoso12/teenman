import {readJson} from '../../../../lib/email-verification';
import {purgeFiles, sanctionAgeFraud} from '../../../../lib/verification';
import {adminRoute, audit, done, fail} from '../../../../lib/admin/server';
import {recordAction} from '../../../../lib/admin/enforcement';
import {cleanText} from '../../../../lib/admin/rules';

export const runtime = 'nodejs';
type Decision = 'approve' | 'reject' | 'mismatch';

/**
 * Decisão humana sobre uma verificação de idade ou de conta (Termos 1.3 a 1.5).
 * Em QUALQUER decisão o documento/selfie é apagado do Storage na hora; fica só o resultado
 * (age_verified), quem decidiu e quando, em age_verifications.
 * approve → libera; reject → ilegível, pode reenviar; mismatch → fraude de idade: banimento + bloqueio de recadastro.
 */
export async function POST(request: Request) {
  const guard = await adminRoute(request);
  if (!guard.ok) return guard.response;
  const {admin, staff, ctx} = guard;
  const body = await readJson(request, 2048);
  const decision = body?.decision as Decision;
  if (!['approve', 'reject', 'mismatch'].includes(decision) || typeof body?.id !== 'string') return fail(400, 'Decisão inválida.');
  const note = cleanText(body.note, 500) || null;

  const {data: row} = await admin.from('verifications').select('id,user_id,purpose,method,files,status,ip_hash').eq('id', body.id).maybeSingle();
  if (!row || row.status !== 'pending') return fail(404, 'Verificação não encontrada ou já decidida.');
  const status = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'mismatch';

  // 1) Apaga o arquivo antes de qualquer outra coisa.
  await purgeFiles(admin, row.id, row.files || []);
  const purgedAt = new Date().toISOString();
  await admin.from('verifications').update({status, note, reviewed_at: purgedAt, reviewed_by: staff.email}).eq('id', row.id);

  // 2) Guarda só o resultado.
  const ageVerified = decision === 'approve' && row.purpose === 'age';
  await admin.from('age_verifications').insert({
    user_id: row.user_id, verification_id: row.id, purpose: row.purpose, method: row.method, age_verified: ageVerified,
    result: status, reviewed_by: staff.id, reviewed_at: purgedAt, files_purged_at: purgedAt, note,
  });

  // 3) Efeito na conta.
  const user = (await admin.auth.admin.getUserById(row.user_id)).data.user;
  if (user) {
    if (decision === 'mismatch') {
      await sanctionAgeFraud(admin, row.user_id, row.ip_hash);
      await recordAction({admin, staff, ctx}, {target_user_id: row.user_id, action: 'ban', severity: 'gravissima', reason: note || 'Fraude de idade comprovada na verificação.', rule_ref: 'Termos 1.5'}).catch(() => null);
    } else {
      const key = row.purpose === 'account' ? 'account_review' : 'age_verification';
      const extra = ageVerified ? {age_verified_at: purgedAt} : {};
      await admin.auth.admin.updateUserById(row.user_id, {app_metadata: {...user.app_metadata, [key]: decision === 'approve' ? 'approved' : 'rejected', ...extra}});
      if (ageVerified) await admin.from('profiles').update({age_verified: true, age_verified_at: purgedAt}).eq('id', row.user_id);
    }
  }
  await audit(admin, staff, ctx, {
    category: 'accounts_legal', action: `verification.${status}`, reason: note, targetUserId: row.user_id, targetType: 'verification', targetId: row.id,
    metadata: {purpose: row.purpose, method: row.method, files_deleted: (row.files || []).length, files_purged_at: purgedAt},
  });
  return done({purged: (row.files || []).length});
}
