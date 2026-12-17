import {readJson} from '../../../../lib/email-verification';
import {endLiveKitRoom} from '../../../../lib/admin/data';
import {adminRoute, audit, done, fail} from '../../../../lib/admin/server';
import {recordAction, snapshot} from '../../../../lib/admin/enforcement';
import {cleanText, uuidPattern} from '../../../../lib/admin/rules';

export const runtime = 'nodejs';

/** Encerra uma sala agora: derruba a chamada no LiveKit e remove a sala, guardando cópia do chat. */
export async function POST(request: Request) {
  const guard = await adminRoute(request);
  if (!guard.ok) return guard.response;
  const {admin, staff, ctx} = guard;
  const body = await readJson(request, 4096);
  const roomId = typeof body?.roomId === 'string' ? body.roomId : '';
  const reason = cleanText(body?.reason, 2000);
  if (!uuidPattern.test(roomId)) return fail(400, 'Sala inválida.');
  if (reason.length < 3) return fail(400, 'Escreva o motivo do encerramento.');
  const {data: room} = await admin.from('rooms').select('id,name,created_by').eq('id', roomId).maybeSingle();
  if (!room) return fail(404, 'A sala já foi encerrada.');
  const evidence = await snapshot(admin, {type: 'room', id: roomId});
  const liveKit = await endLiveKitRoom(roomId);
  await recordAction({admin, staff, ctx}, {target_user_id: room.created_by, action: 'room_ended', reason, content_type: 'room', content_id: roomId, evidence});
  const {error} = await admin.from('rooms').delete().eq('id', roomId);
  if (error) return fail(500, `Chamada encerrada, mas a sala não saiu do banco: ${error.message}`);
  await audit(admin, staff, ctx, {category: 'moderation', action: 'room.ended', reason, targetUserId: room.created_by, targetType: 'room', targetId: roomId, metadata: {name: room.name, livekit_closed: liveKit}});
  return done({message: liveKit ? 'Sala encerrada e participantes desconectados.' : 'Sala removida. O LiveKit não está configurado ou a chamada já tinha acabado.'});
}
