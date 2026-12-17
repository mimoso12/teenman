import {readJson} from '../../../../lib/email-verification';
import {cleanEmail} from '../../../../lib/email-verification';
import {deleteAccount} from '../../../../lib/guardian';
import {adminRoute, audit, done, fail, resolveUser} from '../../../../lib/admin/server';
import {recordAction} from '../../../../lib/admin/enforcement';
import {cleanText, LGPD_KIND_LABEL, lgpdWindow} from '../../../../lib/admin/rules';

export const runtime = 'nodejs';

/**
 * Pedidos do titular (LGPD art. 18). Acesso e portabilidade em até 15 dias (art. 19, II);
 * exclusão definitiva em até 30 dias (Política 2.7). Exclusão de conta com prova preservada
 * (ECA Digital art. 27) mantém só o que a lei exige (LGPD art. 16).
 */
export async function POST(request: Request) {
  const guard = await adminRoute(request);
  if (!guard.ok) return guard.response;
  const {admin, staff, ctx} = guard;
  const body = await readJson(request, 8192);

  if (body?.op === 'create') {
    const kind = String(body.kind);
    if (!(kind in LGPD_KIND_LABEL)) return fail(400, 'Tipo de pedido inválido.');
    const email = cleanEmail(body.email);
    const user = body.user ? await resolveUser(admin, body.user) : email ? await resolveUser(admin, email) : null;
    const requester = email || user?.email || '';
    if (!requester) return fail(400, 'Informe o e-mail de quem pediu.');
    const received = typeof body.receivedAt === 'string' && body.receivedAt ? new Date(body.receivedAt) : new Date();
    if (Number.isNaN(received.getTime())) return fail(400, 'Data inválida.');
    const {data, error} = await admin.from('lgpd_requests').insert({
      user_id: user?.id ?? null, requester_email: requester, requester_is_guardian: body.guardian === true, kind,
      details: cleanText(body.details, 4000) || null, received_at: received.toISOString(),
      due_at: new Date(received.getTime() + lgpdWindow(kind)).toISOString(),
    }).select('id').single();
    if (error) return fail(500, `Não foi possível registrar: ${error.message}`);
    await audit(admin, staff, ctx, {category: 'lgpd_monetization', action: `lgpd.registered.${kind}`, targetUserId: user?.id, targetType: 'lgpd_request', targetId: data.id, metadata: {guardian: body.guardian === true, matched_account: Boolean(user)}});
    return done({message: user ? 'Pedido registrado e vinculado à conta.' : 'Pedido registrado. Nenhuma conta encontrada com esse e-mail: confirme a identidade antes de atender.'});
  }

  if (typeof body?.id !== 'string') return fail(400, 'Pedido inválido.');
  const {data: row} = await admin.from('lgpd_requests').select('*').eq('id', body.id).maybeSingle();
  if (!row) return fail(404, 'Pedido não encontrado.');
  if (row.status === 'done' || row.status === 'rejected') return fail(409, 'Esse pedido já foi encerrado.');
  const response = cleanText(body.response, 4000);
  const now = new Date().toISOString();

  if (body.op === 'progress') {
    await admin.from('lgpd_requests').update({status: 'in_progress', handled_by: staff.id}).eq('id', row.id);
    await audit(admin, staff, ctx, {category: 'lgpd_monetization', action: 'lgpd.in_progress', targetUserId: row.user_id, targetType: 'lgpd_request', targetId: row.id});
    return done({message: 'Marcado como em andamento.'});
  }
  if (body.op === 'reject') {
    if (response.length < 10) return fail(400, 'Explique o motivo da recusa (LGPD art. 18, § 4º).');
    await admin.from('lgpd_requests').update({status: 'rejected', response, handled_by: staff.id, handled_at: now}).eq('id', row.id);
    await audit(admin, staff, ctx, {category: 'lgpd_monetization', action: 'lgpd.rejected', reason: response, targetUserId: row.user_id, targetType: 'lgpd_request', targetId: row.id});
    return done({message: 'Pedido recusado com justificativa.'});
  }
  if (body.op === 'fulfill') {
    if (row.kind === 'deletion') {
      if (!row.user_id) return fail(400, 'Pedido sem conta vinculada: não há o que excluir.');
      if (body.confirm !== 'EXCLUIR') return fail(400, 'Digite EXCLUIR para confirmar a exclusão definitiva.');
      const held = await admin.from('moderation_actions').select('id').eq('target_user_id', row.user_id).eq('action', 'evidence_preserved').gt('preserve_until', now).limit(1);
      await recordAction({admin, staff, ctx}, {target_user_id: row.user_id, action: 'account_closed', reason: `Exclusão a pedido do titular (LGPD art. 18, VI). ${response}`.trim(), rule_ref: 'LGPD art. 18, VI'});
      await audit(admin, staff, ctx, {category: 'lgpd_monetization', action: 'lgpd.deletion_executed', reason: response || null, targetUserId: row.user_id, targetType: 'lgpd_request', targetId: row.id, metadata: {evidence_kept_by_law: Boolean(held.data?.length)}});
      await deleteAccount(admin, row.user_id);
    } else {
      await audit(admin, staff, ctx, {category: 'lgpd_monetization', action: `lgpd.fulfilled.${row.kind}`, reason: response || null, targetUserId: row.user_id, targetType: 'lgpd_request', targetId: row.id});
    }
    await admin.from('lgpd_requests').update({status: 'done', response: response || null, handled_by: staff.id, handled_at: now}).eq('id', row.id);
    return done({message: row.kind === 'deletion' ? 'Conta e dados excluídos. Só fica o que a lei exige guardar.' : 'Pedido atendido.'});
  }
  return fail(400, 'Operação desconhecida.');
}
