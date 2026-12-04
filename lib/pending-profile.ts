import type {SupabaseClient, User} from '@supabase/supabase-js';

/** Perfil escolhido no cadastro, guardado no aparelho até existir uma sessão (confirmação por e-mail). */
export type PendingProfile = {email: string; username: string; displayName: string; avatar: string | null; banner: string | null; savedAt: number};
const KEY = 'apollux-pending-profile';
const MAX_AGE = 1000 * 60 * 60 * 24 * 14;

export const usernamePattern = /^[a-z0-9_]{3,24}$/;
export function cleanUsername(value: string) { return value.trim().toLowerCase().replace(/^@/, ''); }

export async function usernameTaken(client: SupabaseClient, username: string) {
  const {data, error} = await client.from('profiles').select('id').eq('username', username).limit(1);
  if (error) return false; // Sem leitura disponível: o índice único decide no salvamento.
  return (data || []).length > 0;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob);});
}
async function dataUrlToBlob(url: string) { return (await fetch(url)).blob(); }

export function savePendingProfile(profile: Omit<PendingProfile, 'savedAt'>) {
  try { localStorage.setItem(KEY, JSON.stringify({...profile, savedAt: Date.now()})); return true; } catch { return false; }
}
function readPending(): PendingProfile | null {
  try { const value = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!value || Date.now() - value.savedAt > MAX_AGE) { localStorage.removeItem(KEY); return null; } return value; } catch { return null; }
}

/** Envia as imagens recortadas para profile-media/<uid>/ e grava no perfil. Retorna o que não pôde ser salvo. */
export async function saveProfileMedia(client: SupabaseClient, userId: string, input: {displayName: string; username: string; avatar: Blob | null; banner: Blob | null}) {
  const uploaded: string[] = [];
  async function upload(blob: Blob | null, kind: string) {
    if (!blob) return undefined;
    const path = `${userId}/${kind}-${crypto.randomUUID()}.jpg`;
    const result = await client.storage.from('profile-media').upload(path, blob, {contentType: 'image/jpeg', upsert: false, cacheControl: '3600'});
    if (result.error) throw new Error('upload');
    uploaded.push(path);
    return client.storage.from('profile-media').getPublicUrl(path).data.publicUrl;
  }
  try {
    const avatar_url = await upload(input.avatar, 'avatar'), banner_url = await upload(input.banner, 'banner');
    const row = {id: userId, display_name: input.displayName, username: input.username, ...(avatar_url ? {avatar_url} : {}), ...(banner_url ? {banner_url} : {})};
    let result = await client.from('profiles').upsert(row, {onConflict: 'id'});
    let usernameLost = false;
    if (result.error?.code === '23505') { usernameLost = true; const {username: _taken, ...rest} = row; result = await client.from('profiles').upsert(rest, {onConflict: 'id'}); }
    if (result.error) throw new Error('profile');
    return {ok: true as const, usernameLost};
  } catch (error) {
    if (uploaded.length) { try { await client.storage.from('profile-media').remove(uploaded); } catch { /* limpeza opcional */ } }
    return {ok: false as const, reason: error instanceof Error ? error.message : 'profile'};
  }
}

/** Aplica um perfil pendente quando o mesmo e-mail entra pela primeira vez. */
export async function applyPendingProfile(client: SupabaseClient, user: User) {
  const pending = readPending();
  if (!pending || !user.email || pending.email.toLowerCase() !== user.email.toLowerCase()) return;
  const result = await saveProfileMedia(client, user.id, {
    displayName: pending.displayName,
    username: pending.username,
    avatar: pending.avatar ? await dataUrlToBlob(pending.avatar) : null,
    banner: pending.banner ? await dataUrlToBlob(pending.banner) : null,
  });
  if (result.ok) { try { localStorage.removeItem(KEY); } catch { /* nada */ } }
}
