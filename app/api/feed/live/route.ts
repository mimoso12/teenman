import {RoomServiceClient} from 'livekit-server-sdk';
import {livekitConfig} from '../../../../lib/livekit-server';
import {serverSupabase} from '../../../../lib/supabase-server';
import {profileImage} from '../../../../lib/profile';

function person(name: string, metadata: string) {
  let avatar: string | null = null;
  try {avatar = profileImage(JSON.parse(metadata || '{}').avatar);} catch { /* Metadado opcional. */ }
  return {name: name || 'Membro Apollux', avatar};
}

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
    // Até 4 rostos por sala para os avatares empilhados do lobby; uma falha aqui não derruba a lista.
    const people = await Promise.all(result.data.map(async room => {
      try {return (await livekit.listParticipants('teenman-' + room.id.toLowerCase())).slice(0, 4).map(item => person(item.name, item.metadata));}
      catch {return [];}
    }));
    return Response.json({rooms: result.data.map((room, index) => ({...room, count: active.get(room.id), people: people[index]}))}, {headers});
  } catch {
    return Response.json({rooms: []}, {status: 503, headers});
  }
}
