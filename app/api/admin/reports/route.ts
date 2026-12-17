import {readJson} from '../../../../lib/email-verification';
import {adminRoute, audit, done, fail} from '../../../../lib/admin/server';
import {ban, ownerOf, preserveEvidence, recordAction, removeContent, suspend, warn} from '../../../../lib/admin/enforcement';
import {cleanText, REPORT_DECISIONS, SEVERITY_OF, type ReportDecision} from '../../../../lib/admin/rules';

export const runtime = 'nodejs';

/** Decide uma denúncia pela escala proporcional das Regras 3.13. */
export async function POST(request: Request) {
  const guard = await adminRoute(request);
  if (!guard.ok) return guard.response;
  const {admin, staff, ctx} = guard, who = {admin, staff, ctx};
  const body = await readJson(request, 4096);
  const decision = body?.decision as ReportDecision;
  if (!REPORT_DECISIONS.some(item => item.id === decision) || typeof body?.id !== 'string') return fail(400, 'Decisão inválida.');
  const reason = cleanText(body.reason, 2000);
  if (reason.length < 3) return fail(400, 'Escreva o motivo e a regra violada: o usuário recebe esse texto.');

  const {data: report} = await admin.from('reports').select('*').eq('id', body.id).maybeSingle();
  if (!report) return fail(404, 'Denúncia não encontrada.');
  if (report.status !== 'pending' && decision !== 'preserve') return fail(409, 'Essa denúncia já foi decidida.');
  const target = {type: report.target_type as string, id: report.target_id as string};
  const owner = report.reported_user_id || await ownerOf(admin, target);
  if (owner && !report.reported_user_id) await admin.from('reports').update({reported_user_id: owner}).eq('id', report.id);

  try {
    let message = '';
    switch (decision) {
      case 'preserve':
        await preserveEvidence(who, target, reason, report.id, owner);
        return done({message: 'Prova preservada (ECA Digital art. 27). A denúncia continua aberta.'});
      case 'dismiss':
        await recordAction(who, {target_user_id: owner, report_id: report.id, action: 'report_dismissed', severity: 'none', reason});
        message = 'Denúncia arquivada.';
        break;
      case 'bad_faith':
        await recordAction(who, {target_user_id: report.reporter_id, report_id: report.id, action: 'bad_faith', severity: 'bad_faith', reason, rule_ref: 'ECA Digital arts. 32 e 33'});
        await warn(who, report.reporter_id, `Denúncia de má-fé: ${reason}`, report.id, 'ECA Digital arts. 32 e 33');
        message = 'Marcada como má-fé. Quem denunciou recebeu um aviso.';
        break;
      case 'light':
        await removeContent(who, target, reason, report.id, owner);
        if (owner) { const result = await warn(who, owner, reason, report.id); message = result.escalated ? 'Removido. 3º aviso em 90 dias: suspensão de 7 dias aplicada.' : 'Removido e aviso registrado (vale 90 dias).'; }
        else message = 'Conteúdo removido.';
        break;
      case 'grave_7':
      case 'grave_30':
        await removeContent(who, target, reason, report.id, owner);
        if (!owner) return fail(400, 'Não foi possível identificar o autor para suspender.');
        await suspend(who, owner, decision === 'grave_7' ? 7 : 30, decision === 'grave_30', reason, report.id);
        message = decision === 'grave_7' ? 'Removido e conta suspensa por 7 dias.' : 'Removido, 30 dias de suspensão e monetização cortada.';
        break;
      case 'gravissima':
        if (!owner) return fail(400, 'Não foi possível identificar o autor para banir.');
        await preserveEvidence(who, target, reason, report.id, owner);
        await removeContent(who, target, reason, report.id, owner);
        await ban(who, owner, reason, report.id);
        message = 'Banido, prova preservada e recadastro bloqueado por 180 dias.';
        break;
    }
    const status = decision === 'dismiss' ? 'dismissed' : decision === 'bad_faith' ? 'bad_faith' : 'actioned';
    const now = new Date().toISOString();
    // Uma decisão sobre o conteúdo fecha também as outras denúncias pendentes do mesmo alvo;
    // má-fé é sobre quem denunciou, então fecha só esta.
    const update = admin.from('reports').update({status, severity: SEVERITY_OF[decision], resolution: reason, resolved_by: staff.id, resolved_at: now}).eq('status', 'pending');
    const {data: closed} = await (decision === 'bad_faith' ? update.eq('id', report.id) : update.eq('target_type', target.type).eq('target_id', target.id)).select('id');
    await audit(admin, staff, ctx, {category: 'moderation', action: `report.${decision}`, reason, targetUserId: owner, targetType: target.type, targetId: target.id, metadata: {report_id: report.id, reporter_id: report.reporter_id, closed_reports: closed?.length || 0}});
    return done({message});
  } catch (error) {
    console.error('[admin] denúncia falhou', error);
    return fail(500, error instanceof Error ? error.message : 'Falha ao aplicar a decisão.');
  }
}
