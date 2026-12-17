import {exportAccount} from '../../../../../../lib/admin/data';
import {adminRoute, audit, fail} from '../../../../../../lib/admin/server';
import {uuidPattern} from '../../../../../../lib/admin/rules';

export const runtime = 'nodejs';

/** Download JSON com todos os dados da conta (LGPD art. 18, II e V). */
export async function GET(request: Request, {params}: RouteContext<'/api/admin/accounts/[id]/export'>) {
  const guard = await adminRoute(request, false);
  if (!guard.ok) return guard.response;
  const {id} = await params;
  if (!uuidPattern.test(id)) return fail(400, 'ID inválido.');
  const payload = await exportAccount(guard.admin, id);
  if (!payload) return fail(404, 'Conta não encontrada.');
  const requestId = new URL(request.url).searchParams.get('request');
  await audit(guard.admin, guard.staff, guard.ctx, {category: 'lgpd_monetization', action: 'lgpd.export_generated', targetUserId: id, metadata: {tables: Object.keys(payload.data), lgpd_request: requestId}});
  return new Response(JSON.stringify(payload, null, 2), {headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': `attachment; filename="apollux-dados-${id}.json"`,
    'Cache-Control': 'private, no-store',
  }});
}
