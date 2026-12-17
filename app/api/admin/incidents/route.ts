import {readJson} from '../../../../lib/email-verification';
import {adminRoute, audit, done, fail} from '../../../../lib/admin/server';
import {businessDeadline, cleanText, SEVERITY_LABEL} from '../../../../lib/admin/rules';

export const runtime = 'nodejs';

/** Protocolo ANPD (LGPD art. 48; Res. CD/ANPD 15/2024): registro e prazo de 3 dias úteis. */
export async function POST(request: Request) {
  const guard = await adminRoute(request);
  if (!guard.ok) return guard.response;
  const {admin, staff, ctx} = guard;
  const body = await readJson(request, 12_288);

  if (body?.op === 'create') {
    const title = cleanText(body.title, 160), description = cleanText(body.description, 4000);
    const severity = String(body.severity);
    if (title.length < 3 || description.length < 3) return fail(400, 'Dê um título e descreva o que aconteceu.');
    if (!(severity in SEVERITY_LABEL)) return fail(400, 'Escolha a gravidade.');
    const detected = typeof body.detectedAt === 'string' && body.detectedAt ? new Date(body.detectedAt) : new Date();
    if (Number.isNaN(detected.getTime()) || detected.getTime() > Date.now() + 60_000) return fail(400, 'Data de ciência inválida.');
    const categories = Array.isArray(body.dataCategories) ? body.dataCategories.filter((item): item is string => typeof item === 'string').map(item => item.slice(0, 40)).slice(0, 12) : [];
    const affected = Number(body.affectedCount);
    const deadline = businessDeadline(detected);
    const {data, error} = await admin.from('security_incidents').insert({
      title, description, severity, data_categories: categories, affected_count: Number.isFinite(affected) && affected >= 0 ? Math.floor(affected) : null,
      affects_minors: body.affectsMinors === true, detected_at: detected.toISOString(), anpd_deadline: deadline.toISOString(), reported_by: staff.id,
    }).select('id').single();
    if (error) return fail(500, `Não foi possível registrar: ${error.message}`);
    await audit(admin, staff, ctx, {category: 'security_access', action: 'incident.registered', reason: title, targetType: 'incident', targetId: data.id, metadata: {severity, anpd_deadline: deadline.toISOString(), affects_minors: body.affectsMinors === true}});
    return done({message: `Incidente registrado. Comunicar a ANPD até ${deadline.toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo'})}.`});
  }

  if (typeof body?.id !== 'string') return fail(400, 'Incidente inválido.');
  const now = new Date().toISOString();
  const patches: Record<string, Record<string, unknown>> = {
    notify_anpd: {anpd_notified_at: now, anpd_protocol: cleanText(body.protocol, 120) || null, status: 'notified'},
    notify_holders: {holders_notified_at: now},
    close: {status: 'closed', closed_at: now, measures: cleanText(body.measures, 4000) || null},
  };
  const patch = patches[String(body.op)];
  if (!patch) return fail(400, 'Operação desconhecida.');
  if (body.op === 'close' && !patch.measures) return fail(400, 'Descreva as medidas tomadas antes de encerrar.');
  const {data, error} = await admin.from('security_incidents').update(patch).eq('id', body.id).select('id,anpd_deadline').maybeSingle();
  if (error || !data) return fail(404, 'Incidente não encontrado.');
  await audit(admin, staff, ctx, {category: 'security_access', action: `incident.${body.op}`, targetType: 'incident', targetId: data.id, metadata: {...patch, on_time: Date.parse(data.anpd_deadline) >= Date.now()}});
  return done({message: body.op === 'notify_anpd' ? 'Comunicação à ANPD registrada.' : body.op === 'notify_holders' ? 'Comunicação aos titulares registrada.' : 'Incidente encerrado.'});
}
