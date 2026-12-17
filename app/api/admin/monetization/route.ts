import {readJson} from '../../../../lib/email-verification';
import {ageFrom} from '../../../../lib/age-policy';
import {monetizationRule, MONETIZATION_VERSION} from '../../../../lib/monetization';
import {adminRoute, audit, done, fail, resolveUser} from '../../../../lib/admin/server';
import {cleanText} from '../../../../lib/admin/rules';

export const runtime = 'nodejs';

/**
 * Programa de Monetização (Termos 1.9). Aprovação confere de novo, no servidor, as regras por idade:
 * menos de 13 nunca; 13 a 15 só com responsável vinculado e alvará judicial; artista mirim com alvará.
 */
export async function POST(request: Request) {
  const guard = await adminRoute(request);
  if (!guard.ok) return guard.response;
  const {admin, staff, ctx} = guard;
  const body = await readJson(request, 4096);

  if (body?.op === 'create') {
    const user = await resolveUser(admin, body.user);
    if (!user) return fail(404, 'Conta não encontrada.');
    const meta = user.app_metadata || {};
    const rule = monetizationRule(meta);
    const child = meta.child_artist as {birth_date?: string; alvara?: string} | undefined;
    const {data, error} = await admin.from('monetization_applications').insert({
      user_id: user.id, account_kind: String(meta.account_kind || 'personal'), holder_age: ageFrom(meta.birth_date), artist_age: ageFrom(child?.birth_date),
      payout_target: rule.allowed ? rule.payout : null, alvara_number: cleanText(body.alvara, 60) || child?.alvara || null,
      guardian_confirmed: meta.guardian_status === 'confirmed', program_version: MONETIZATION_VERSION,
    }).select('id').single();
    if (error) return fail(error.code === '23505' ? 409 : 500, error.code === '23505' ? 'Essa conta já tem uma adesão pendente ou aprovada.' : error.message);
    await audit(admin, staff, ctx, {category: 'lgpd_monetization', action: 'monetization.application_registered', targetUserId: user.id, targetType: 'monetization_application', targetId: data.id});
    return done({message: rule.allowed ? 'Adesão registrada para análise.' : `Adesão registrada, mas não pode ser aprovada: ${rule.reason}`});
  }

  if (body?.op === 'decide') {
    const decision = ['approved', 'rejected', 'suspended'].includes(String(body.decision)) ? String(body.decision) : null;
    const note = cleanText(body.note, 1000);
    if (!decision || typeof body.id !== 'string') return fail(400, 'Decisão inválida.');
    if (decision !== 'approved' && note.length < 5) return fail(400, 'Explique o motivo ao criador.');
    const {data: app} = await admin.from('monetization_applications').select('*').eq('id', body.id).maybeSingle();
    if (!app) return fail(404, 'Adesão não encontrada.');
    if (decision === 'approved') {
      const user = (await admin.auth.admin.getUserById(app.user_id)).data.user;
      if (!user) return fail(404, 'A conta não existe mais.');
      const meta = user.app_metadata || {};
      const rule = monetizationRule(meta);
      if (!rule.allowed) return fail(422, `Bloqueado: ${rule.reason}`);
      if (rule.requires.includes('alvara') && !(app.alvara_number || (meta.child_artist as {alvara?: string} | undefined)?.alvara)) return fail(422, 'Bloqueado: falta o número do alvará judicial (ECA art. 149).');
      if (rule.requires.includes('guardian_signature') && meta.guardian_status !== 'confirmed') return fail(422, 'Bloqueado: o responsável legal ainda não confirmou o vínculo.');
      const {data: profile} = await admin.from('profiles').select('is_banned,suspended_until,monetization_blocked_until').eq('id', app.user_id).maybeSingle();
      if (profile?.is_banned) return fail(422, 'Bloqueado: conta banida.');
      if (profile?.monetization_blocked_until && Date.parse(profile.monetization_blocked_until) > Date.now()) return fail(422, 'Bloqueado: monetização cortada por punição em vigor.');
      if (Date.parse(user.created_at) > Date.now() - 30 * 86_400_000) return fail(422, 'Bloqueado: a conta precisa ter pelo menos 30 dias.');
    }
    await admin.from('monetization_applications').update({status: decision, note: note || null, reviewed_by: staff.id, reviewed_at: new Date().toISOString(), payout_target: app.payout_target}).eq('id', app.id);
    await audit(admin, staff, ctx, {category: 'lgpd_monetization', action: `monetization.${decision}`, reason: note || null, targetUserId: app.user_id, targetType: 'monetization_application', targetId: app.id});
    return done({message: decision === 'approved' ? 'Criador aprovado no programa (80/20).' : decision === 'rejected' ? 'Adesão recusada.' : 'Monetização suspensa.'});
  }

  if (body?.op === 'payout') {
    const status = body.status === 'paid' ? 'paid' : body.status === 'held' ? 'held' : null;
    if (!status || typeof body.id !== 'string') return fail(400, 'Status inválido.');
    const reason = cleanText(body.reason, 500);
    if (status === 'held' && reason.length < 5) return fail(400, 'Informe o motivo da retenção (o criador é avisado em até 5 dias úteis).');
    const {data: payout} = await admin.from('monetization_payouts').update({status, paid_at: status === 'paid' ? new Date().toISOString() : null, hold_reason: status === 'held' ? reason : null}).eq('id', body.id).select('user_id,creator_cents').maybeSingle();
    if (!payout) return fail(404, 'Repasse não encontrado.');
    await audit(admin, staff, ctx, {category: 'lgpd_monetization', action: `payout.${status}`, reason: reason || null, targetUserId: payout.user_id, targetType: 'payout', targetId: String(body.id), metadata: {creator_cents: payout.creator_cents}});
    return done({message: status === 'paid' ? 'Repasse marcado como pago.' : 'Repasse retido.'});
  }
  return fail(400, 'Operação desconhecida.');
}
