import type {SupabaseClient, User} from '@supabase/supabase-js';

const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const DEFAULT_NAMES = new Set(['', 'Membro Teenman', 'Membro Apollux']);
const USERNAME = /^[a-z0-9_]{3,24}$/;

/** Converte qualquer texto no formato de @username do Apollux (3 a 24 de a-z, 0-9 e _). */
export function toUsername(value: string, max = 24) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[.\-\s]+/g, '_').replace(/[^a-z0-9_]/g, '').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, max).replace(/_$/, '');
}

/**
 * O @ da conta Google: a parte antes do @ do Gmail (joao.silva@gmail.com → joao_silva).
 * Sem e-mail útil, usa o nome; em último caso, "membro".
 */
export function googleUsernameBase(email: string, name: string) {
  const local = toUsername(email.split('@')[0].split('+')[0], 20);
  if (local.length >= 3) return local;
  const fromName = toUsername(name, 20);
  return fromName.length >= 3 ? fromName : 'membro';
}

/** Candidatos em ordem: o próprio @ e depois variações com número (o primeiro livre vence). */
export function usernameCandidates(base: string, random = () => Math.random()) {
  const root = base.slice(0, 20).replace(/_$/, '');
  const list = [base];
  for (let i = 0; i < 6; i++) list.push(`${root}${Math.floor(10 + random() * 9990)}`);
  return [...new Set(list)].filter(name => USERNAME.test(name));
}

async function claimUsername(client: SupabaseClient, userId: string, base: string) {
  for (let round = 0; round < 3; round++) {
    const candidates = usernameCandidates(base);
    const taken = await client.from('profiles').select('username').in('username', candidates);
    if (taken.error) return null;
    const used = new Set((taken.data || []).map(row => row.username));
    const free = candidates.find(name => !used.has(name));
    if (!free) continue;
    // Só grava se o perfil ainda não tem @: depois que a pessoa escolher outro em Editar perfil, nada é sobrescrito.
    const saved = await client.from('profiles').update({username: free}).eq('id', userId).is('username', null).select('username').maybeSingle();
    if (!saved.error) return saved.data?.username ?? null;
    if (saved.error.code !== '23505') return null; // 23505: alguém pegou o mesmo @ no meio do caminho, tenta outro.
  }
  return null;
}

const AVATAR_TYPES: Record<string, string> = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif'};
const SEEDED = 'apollux_google_seeded';

/**
 * Foto do Google em 400px. Só aceita o CDN de fotos do Google: os metadados podem ser
 * alterados pela própria pessoa, então nunca buscamos uma URL arbitrária no servidor.
 */
export function googleAvatarUrl(picture: string) {
  try {
    const url = new URL(picture);
    if (url.protocol !== 'https:' || !/(^|\.)googleusercontent\.com$/.test(url.hostname) || url.username || url.password) return null;
    url.pathname = url.pathname.replace(/=s\d+(-c)?$/, '=s400-c');
    const href = url.href;
    return href.length <= 2048 ? href : null;
  } catch { return null; }
}

/** Copia a foto do Google para profile-media/<uid>/ (as URLs do Google mudam quando a pessoa troca a foto lá). */
async function importGoogleAvatar(client: SupabaseClient, userId: string, source: string) {
  try {
    const response = await fetch(source, {signal: AbortSignal.timeout(6000), redirect: 'error'});
    const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!response.ok || !AVATAR_TYPES[type]) return null;
    const blob = await response.blob();
    if (!blob.size || blob.size > 5 * 1024 * 1024) return null;
    const path = `${userId}/avatar-google-${crypto.randomUUID()}.${AVATAR_TYPES[type]}`;
    const upload = await client.storage.from('profile-media').upload(path, blob, {contentType: type, upsert: false, cacheControl: '3600'});
    if (upload.error) return null;
    return client.storage.from('profile-media').getPublicUrl(path).data.publicUrl;
  } catch { return null; }
}

/**
 * Entrada pelo Google: nome, foto e @username vêm da conta Google na primeira vez e ficam até a pessoa mudar.
 * Depois disso (marca apollux_google_seeded nos metadados) nada é sobrescrito, nem se ela remover a foto ou o @.
 * Também grava nome e @ nos metadados (as políticas de posts conferem user_metadata.display_name).
 */
export async function ensureOAuthProfile(client: SupabaseClient, user: User) {
  const providers = (user.app_metadata?.providers as string[] | undefined) || [user.app_metadata?.provider];
  if (!providers.includes('google')) return;
  const meta = user.user_metadata || {};
  const seeded = meta[SEEDED] === true;
  const name = (text(meta.display_name) || text(meta.full_name) || text(meta.name) || (user.email || '').split('@')[0]).slice(0, 60);

  const read = await client.from('profiles').select('display_name,avatar_url,username').eq('id', user.id).maybeSingle();
  if (read.error) return;
  const profile = read.data ?? {display_name: '', avatar_url: null as string | null, username: null as string | null};
  const patch: Record<string, string> = {};
  if (name && DEFAULT_NAMES.has(text(profile.display_name))) patch.display_name = name;
  if (!seeded && !profile.avatar_url) {
    const google = googleAvatarUrl(text(meta.avatar_url) || text(meta.picture));
    // Sem conseguir copiar (rede, tipo, tamanho), usa a própria URL do Google: melhor que ficar sem foto.
    const avatar = google && (await importGoogleAvatar(client, user.id, google) || google);
    if (avatar) patch.avatar_url = avatar;
  }
  if (!read.data) await client.from('profiles').upsert({id: user.id, display_name: name || 'Membro Apollux', ...patch}, {onConflict: 'id'});
  else if (Object.keys(patch).length) await client.from('profiles').update(patch).eq('id', user.id);

  const username = profile.username || (seeded ? null : await claimUsername(client, user.id, googleUsernameBase(user.email || '', name)));

  const data: Record<string, string | boolean> = {};
  if (!text(meta.display_name) && name) Object.assign(data, {display_name: name, full_name: text(meta.full_name) || name});
  if (username && !text(meta.username)) data.username = username;
  if (!seeded) data[SEEDED] = true;
  if (Object.keys(data).length) {
    const updated = await client.auth.updateUser({data});
    // O JWT só carrega os metadados novos depois de renovado: publicar no feed depende disso.
    if (!updated.error) await client.auth.refreshSession();
  }
}
