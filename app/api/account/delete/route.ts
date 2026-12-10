import {createClient} from '@supabase/supabase-js';
import {serverSupabase} from '../../../../lib/supabase-server';
export const runtime = 'nodejs';
const headers = {'Cache-Control': 'private, no-store'};

/**
 * Exclui a conta de quem está logado. Exige a mesma origem e a confirmação digitada.
 * Perfil, posts, comentários, curtidas, seguidores e configurações saem em cascata com auth.users;
 * as imagens do perfil são removidas do Storage antes.
 */
export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return Response.json({error: 'Não autorizado.'}, {status: 403, headers});
  try {
    const client = await serverSupabase();
    const user = client ? (await client.auth.getUser()).data.user : null;
    if (!user) return Response.json({error: 'Entre na sua conta para excluí-la.'}, {status: 401, headers});
    const body = await request.json().catch(() => null);
    if (body?.confirm !== 'EXCLUIR') return Response.json({error: 'Digite EXCLUIR para confirmar.'}, {status: 400, headers});
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return Response.json({error: 'A exclusão de contas não está configurada neste servidor.'}, {status: 503, headers});
    const admin = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false}});
    const files = await admin.storage.from('profile-media').list(user.id, {limit: 1000});
    if (!files.error && files.data?.length) await admin.storage.from('profile-media').remove(files.data.map(file => `${user.id}/${file.name}`));
    const result = await admin.auth.admin.deleteUser(user.id);
    if (result.error) return Response.json({error: 'Não foi possível excluir a conta agora. Tente novamente.'}, {status: 500, headers});
    await client!.auth.signOut().catch(() => {});
    return Response.json({ok: true}, {headers});
  } catch {
    return Response.json({error: 'Não foi possível excluir a conta agora. Tente novamente.'}, {status: 500, headers});
  }
}
