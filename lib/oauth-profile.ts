import type {SupabaseClient, User} from '@supabase/supabase-js';

const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const DEFAULT_NAMES = new Set(['', 'Membro Teenman', 'Membro Apollux']);

/**
 * Primeira entrada pelo Google: guarda o nome nos metadados (as políticas de posts conferem
 * user_metadata.display_name) e preenche nome e foto em profiles só se ainda estiverem vazios.
 */
export async function ensureOAuthProfile(client: SupabaseClient, user: User) {
  const providers = (user.app_metadata?.providers as string[] | undefined) || [user.app_metadata?.provider];
  if (!providers.includes('google')) return;
  const meta = user.user_metadata || {};
  const name = (text(meta.display_name) || text(meta.full_name) || text(meta.name) || (user.email || '').split('@')[0]).slice(0, 60);
  const picture = text(meta.avatar_url) || text(meta.picture);
  const avatar = picture.startsWith('https://') && picture.length <= 2048 ? picture : '';

  if (!text(meta.display_name) && name) {
    const updated = await client.auth.updateUser({data: {display_name: name, full_name: text(meta.full_name) || name}});
    // O JWT só carrega os metadados novos depois de renovado: publicar no feed depende disso.
    if (!updated.error) await client.auth.refreshSession();
  }

  const {data: profile, error} = await client.from('profiles').select('display_name,avatar_url').eq('id', user.id).maybeSingle();
  if (error) return;
  if (!profile) {
    await client.from('profiles').upsert({id: user.id, display_name: name || 'Membro Apollux', ...(avatar ? {avatar_url: avatar} : {})}, {onConflict: 'id'});
    return;
  }
  const patch: Record<string, string> = {};
  if (avatar && !profile.avatar_url) patch.avatar_url = avatar;
  if (name && DEFAULT_NAMES.has(text(profile.display_name))) patch.display_name = name;
  if (Object.keys(patch).length) await client.from('profiles').update(patch).eq('id', user.id);
}
