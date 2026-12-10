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
const SEEDED = 'apollux_oauth_seeded', LEGACY_SEEDED = 'apollux_google_seeded';
export type OAuthProvider = 'google' | 'discord' | 'twitch';

function safeUrl(picture: string, host: RegExp) {
  try {
    const url = new URL(picture);
    return url.protocol === 'https:' && host.test(url.hostname) && !url.username && !url.password ? url : null;
  } catch { return null; }
}

/**
 * Foto do Google em 400px. Só aceita o CDN de fotos do Google: os metadados podem ser
 * alterados pela própria pessoa, então nunca buscamos uma URL arbitrária no servidor.
 */
export function googleAvatarUrl(picture: string) {
  const url = safeUrl(picture, /(^|\.)googleusercontent\.com$/);
  if (!url) return null;
  url.pathname = url.pathname.replace(/=s\d+(-c)?$/, '=s400-c');
  return url.href.length <= 2048 ? url.href : null;
}

/** Foto do Discord em 512px, só do CDN oficial do Discord. */
export function discordAvatarUrl(picture: string) {
  const url = safeUrl(picture, /^cdn\.discordapp\.com$/);
  if (!url || !/^\/(embed\/)?avatars\//.test(url.pathname)) return null;
  url.search = '?size=512';
  return url.href.length <= 2048 ? url.href : null;
}

/** Foto da Twitch em 300x300, só do CDN oficial da Twitch (static-cdn.jtvnw.net). */
export function twitchAvatarUrl(picture: string) {
  const url = safeUrl(picture, /^static-cdn\.jtvnw\.net$/);
  if (!url || !/^\/(jtv_user_pictures|user-default-pictures-uv)\//.test(url.pathname)) return null;
  url.pathname = url.pathname.replace(/-\d+x\d+(\.\w+)$/, '-300x300$1');
  return url.href.length <= 2048 ? url.href : null;
}

/** @ do Discord: o username da conta (nomes antigos "nome#1234" perdem o sufixo); sem ele, o e-mail. */
export function discordUsernameBase(username: string, email: string, name: string) {
  const handle = toUsername(username.replace(/#\d+$/, ''), 20);
  return handle.length >= 3 ? handle : googleUsernameBase(email, name);
}

/**
 * Qual provedor preencheu os metadados atuais: com vários provedores ligados, vale o do último login,
 * reconhecido pelo emissor (iss). Sem emissor reconhecido, Discord e Twitch vêm antes do Google.
 */
export function oauthSource(providers: string[], iss: string): OAuthProvider | null {
  const social = (['discord', 'twitch', 'google'] as const).filter(name => providers.includes(name));
  return social.find(name => iss.toLowerCase().includes(name)) ?? social[0] ?? null;
}

/** Copia a foto do provedor para profile-media/<uid>/ (as URLs externas mudam quando a pessoa troca a foto lá). */
async function importAvatar(client: SupabaseClient, userId: string, source: string, provider: OAuthProvider) {
  try {
    const response = await fetch(source, {signal: AbortSignal.timeout(6000), redirect: 'error'});
    const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!response.ok || !AVATAR_TYPES[type]) return null;
    const blob = await response.blob();
    if (!blob.size || blob.size > 5 * 1024 * 1024) return null;
    const path = `${userId}/avatar-${provider}-${crypto.randomUUID()}.${AVATAR_TYPES[type]}`;
    const upload = await client.storage.from('profile-media').upload(path, blob, {contentType: type, upsert: false, cacheControl: '3600'});
    if (upload.error) return null;
    return client.storage.from('profile-media').getPublicUrl(path).data.publicUrl;
  } catch { return null; }
}

/**
 * Entrada pelo Google, Discord ou Twitch: nome, foto e @username vêm da conta na primeira vez e ficam até a pessoa mudar.
 * Depois disso (marca apollux_oauth_seeded nos metadados) nada é sobrescrito, nem se ela remover a foto ou o @.
 * Também grava nome e @ nos metadados (as políticas de posts conferem user_metadata.display_name).
 */
export async function ensureOAuthProfile(client: SupabaseClient, user: User) {
  const meta = user.user_metadata || {};
  const providers = ((user.app_metadata?.providers as string[] | undefined) || [user.app_metadata?.provider]).filter(Boolean) as string[];
  const provider = oauthSource(providers, text(meta.iss));
  if (!provider) return;
  const seeded = meta[SEEDED] === true || meta[LEGACY_SEEDED] === true;
  const claims = (meta.custom_claims || {}) as Record<string, unknown>;
  const providerName = provider === 'discord'
    ? text(claims.global_name) || text(meta.full_name) || text(meta.name).replace(/#\d+$/, '')
    // Twitch: "slug"/"nickname" é o nome de exibição; "name"/"full_name" é o login.
    : provider === 'twitch' ? text(meta.slug) || text(meta.nickname) || text(meta.full_name) || text(meta.name)
    : text(meta.full_name) || text(meta.name);
  const name = (text(meta.display_name) || providerName || (user.email || '').split('@')[0]).slice(0, 60);

  const read = await client.from('profiles').select('display_name,avatar_url,username').eq('id', user.id).maybeSingle();
  if (read.error) return;
  const profile = read.data ?? {display_name: '', avatar_url: null as string | null, username: null as string | null};
  const patch: Record<string, string> = {};
  if (name && DEFAULT_NAMES.has(text(profile.display_name))) patch.display_name = name;
  if (!seeded && !profile.avatar_url) {
    const picture = text(meta.avatar_url) || text(meta.picture);
    const remote = provider === 'discord' ? discordAvatarUrl(picture) : provider === 'twitch' ? twitchAvatarUrl(picture) : googleAvatarUrl(picture);
    // Sem conseguir copiar (rede, tipo, tamanho), usa a própria URL do provedor: melhor que ficar sem foto.
    const avatar = remote && (await importAvatar(client, user.id, remote, provider) || remote);
    if (avatar) patch.avatar_url = avatar;
  }
  if (!read.data) await client.from('profiles').upsert({id: user.id, display_name: name || 'Membro Apollux', ...patch}, {onConflict: 'id'});
  else if (Object.keys(patch).length) await client.from('profiles').update(patch).eq('id', user.id);

  // Discord e Twitch têm username de verdade (o login da conta); o Google só tem o e-mail.
  const base = provider === 'google' ? googleUsernameBase(user.email || '', name)
    : discordUsernameBase(provider === 'twitch' ? text(meta.name) || text(meta.full_name) : text(meta.name), user.email || '', name);
  const username = profile.username || (seeded ? null : await claimUsername(client, user.id, base));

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
