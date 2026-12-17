import {readJson} from '../../../../lib/email-verification';
import {adminRoute, audit, done, fail, resolveUser} from '../../../../lib/admin/server';
import {liftSuspension, recordAction, unban} from '../../../../lib/admin/enforcement';
import {cleanText, uuidPattern} from '../../../../lib/admin/rules';

export const runtime = 'nodejs';

/**
 * Contestações (ECA Digital art. 30): registrar as recebidas por e-mail e responder.
 * A resposta é sempre humana, com no mínimo 10 caracteres, em até 15 dias.
 */
export async function POST(request: Request) {
  const guard = await adminRoute(request);
  if (!guard.ok) return guard.response;
  const {admin, staff, ctx} = guard, who = {admin, staff, ctx};
  const body = await readJson(request, 8192);

  if (body?.op === 'create') {
    const user = await resolveUser(admin, body.user);
    if (!user) return fail(404, 'Conta não encontrada. Use o ID, @usuário ou e-mail.');
    const message = cleanText(body.message, 4000);
    if (message.length < 3) return fail(400, 'Cole o texto da contestação.');
    const received = typeof body.receivedAt === 'string' && body.receivedAt ? new Date(body.receivedAt) : new Date();
    if (Number.isNaN(received.getTime()) || received.getTime() > Date.now() + 60_000) return fail(400, 'Data de recebimento inválida.');
    let actionId = typeof body.actionId === 'string' && uuidPattern.test(body.actionId) ? body.actionId : null;
    if (!actionId) {
      const last = await admin.from('moderation_actions').select('id').eq('target_user_id', user.id).in('action', ['warning', 'suspension', 'ban', 'content_removed']).order('created_at', {ascending: false}).limit(1);
      actionId = last.data?.[0]?.id ?? null;
    }
    const {data, error} = await admin.from('appeals').insert({
      user_id: user.id, moderation_action_id: actionId, channel: 'email', message,
      received_at: received.toISOString(), due_at: new Date(received.getTime() + 15 * 86_400_000).toISOString(),
    }).select('id').single();
    if (error) return fail(500, `Não foi possível registrar: ${error.message}`);
    await audit(admin, staff, ctx, {category: 'moderation', action: 'appeal.registered', targetUserId: user.id, targetType: 'appeal', targetId: data.id, metadata: {moderation_action_id: actionId}});
    return done({message: 'Contestação registrada. Prazo de resposta: 15 dias.'});
  }

  if (body?.op === 'respond') {
    const decision = body.decision === 'reversed' ? 'reversed' : body.decision === 'upheld' ? 'upheld' : null;
    const response = cleanText(body.response, 4000);
    if (!decision || typeof body.id !== 'string') return fail(400, 'Decisão inválida.');
    if (response.length < 10) return fail(400, 'A resposta humana precisa explicar a decisão (mínimo 10 caracteres).');
    const {data: appeal} = await admin.from('appeals').select('*').eq('id', body.id).maybeSingle();
    if (!appeal || appeal.status !== 'open') return fail(404, 'Contestação não encontrada ou já respondida.');
    if (decision === 'reversed' && appeal.moderation_action_id) {
      const {data: action} = await admin.from('moderation_actions').select('id,action,target_user_id').eq('id', appeal.moderation_action_id).maybeSingle();
      if (action?.target_user_id) {
        const why = `Contestação procedente: ${response}`;
        if (action.action === 'ban') await unban(who, action.target_user_id, why, action.id);
        else if (action.action === 'suspension') await liftSuspension(who, action.target_user_id, why, action.id);
        else await recordAction(who, {target_user_id: action.target_user_id, action: 'reversal', reason: why, reverses: action.id});
      }
    }
    const {error} = await admin.from('appeals').update({status: decision, response, responded_by: staff.id, responded_at: new Date().toISOString()}).eq('id', appeal.id);
    if (error) return fail(500, error.message);
    const late = Date.parse(appeal.due_at) < Date.now();
    await audit(admin, staff, ctx, {category: 'moderation', action: `appeal.${decision}`, reason: response, targetUserId: appeal.user_id, targetType: 'appeal', targetId: appeal.id, metadata: {answered_late: late, review_kind: 'human'}});
    return done({message: decision === 'reversed' ? 'Contestação procedente: medida revertida.' : 'Medida mantida e resposta registrada.'});
  }
  return fail(400, 'Operação desconhecida.');
}
