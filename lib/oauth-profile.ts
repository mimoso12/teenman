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

/**
 * Entrada pelo Google: nome, foto e @username vêm da conta Google enquanto a pessoa não muda.
 * Também grava nome e @ nos metadados (as políticas de posts conferem user_metadata.display_name).
 */
export async function ensureOAuthProfile(client: SupabaseClient, user: User) {
  const providers = (user.app_metadata?.providers as string[] | undefined) || [user.app_metadata?.provider];
  if (!providers.includes('google')) return;
  const meta = user.user_metadata || {};
  const name = (text(meta.display_name) || text(meta.full_name) || text(meta.name) || (user.email || '').split('@')[0]).slice(0, 60);
  const picture = text(meta.avatar_url) || text(meta.picture);
  const avatar = picture.startsWith('https://') && picture.length <= 2048 ? picture : '';

  const read = await client.from('profiles').select('display_name,avatar_url,username').eq('id', user.id).maybeSingle();
  if (read.error) return;
  let profile = read.data;
  if (!profile) {
    await client.from('profiles').upsert({id: user.id, display_name: name || 'Membro Apollux', ...(avatar ? {avatar_url: avatar} : {})}, {onConflict: 'id'});
    profile = {display_name: name, avatar_url: avatar || null, username: null};
  } else {
    const patch: Record<string, string> = {};
    if (avatar && !profile.avatar_url) patch.avatar_url = avatar;
    if (name && DEFAULT_NAMES.has(text(profile.display_name))) patch.display_name = name;
    if (Object.keys(patch).length) await client.from('profiles').update(patch).eq('id', user.id);
  }

  const username = profile.username || await claimUsername(client, user.id, googleUsernameBase(user.email || '', name));

  const data: Record<string, string> = {};
  if (!text(meta.display_name) && name) Object.assign(data, {display_name: name, full_name: text(meta.full_name) || name});
  if (username && !text(meta.username)) data.username = username;
  if (Object.keys(data).length) {
    const updated = await client.auth.updateUser({data});
    // O JWT só carrega os metadados novos depois de renovado: publicar no feed depende disso.
    if (!updated.error) await client.auth.refreshSession();
  }
}
