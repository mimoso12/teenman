import {RoomServiceClient} from 'livekit-server-sdk';
import {livekitConfig} from '../../../../lib/livekit-server';
import {serverSupabase} from '../../../../lib/supabase-server';

export async function GET() {
  const headers = {'Cache-Control': 'private, no-store'};
  const client = await serverSupabase();
  if (!client || !(await client.auth.getUser()).data.user) {
    return Response.json({rooms: []}, {status: 401, headers});
  }
  const config = livekitConfig();
  if (!config) return Response.json({rooms: []}, {headers});
  try {
    const livekit = new RoomServiceClient(config.serverUrl.replace(/^wss:/, 'https:'), config.apiKey, config.apiSecret, {requestTimeout: 4, failover: false});
    const active = new Map<string, number>();
    for (const room of await livekit.listRooms()) {
      if (room.numParticipants > 0 && /^teenman-[\da-f-]{36}$/i.test(room.name)) {
        active.set(room.name.slice('teenman-'.length), room.numParticipants);
      }
    }
    if (!active.size) return Response.json({rooms: []}, {headers});
    const result = await client.from('rooms').select('id,name').in('id', [...active.keys()]).limit(8);
    if (result.error) throw result.error;
    return Response.json({rooms: result.data.map(room => ({...room, count: active.get(room.id)}))}, {headers});
  } catch {
    return Response.json({rooms: []}, {status: 503, headers});
  }
}
