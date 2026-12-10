import type {SupabaseClient, User} from '@supabase/supabase-js';

export const interestOptions = [
  {id: 'music', label: 'Música'},
  {id: 'cinema', label: 'Cinema e séries'},
  {id: 'games', label: 'Games'},
  {id: 'books', label: 'Livros'},
] as const;
export type Interest = typeof interestOptions[number]['id'];
export type ReplyPolicy = 'everyone' | 'following' | 'nobody';
export type AiTone = 'direto' | 'divertido' | 'critico';
export const aiTones: {id: AiTone; label: string; hint: string}[] = [
  {id: 'direto', label: 'Direta', hint: 'Sugestões curtas, sem rodeio.'},
  {id: 'divertido', label: 'Zoeira', hint: 'Mais leve, com humor de internet.'},
  {id: 'critico', label: 'Crítica', hint: 'Puxa opinião e argumento.'},
];

export type Settings = {
  isPrivate: boolean; replyPolicy: ReplyPolicy; liveRooms: boolean;
  notifyComment: boolean; notifyLike: boolean; notifyRepost: boolean; notifyFollow: boolean;
  stageEffects: boolean; interests: Interest[]; aiTone: AiTone;
};
export const defaultSettings: Settings = {
  isPrivate: false, replyPolicy: 'everyone', liveRooms: true,
  notifyComment: true, notifyLike: true, notifyRepost: true, notifyFollow: true,
  stageEffects: true, interests: [], aiTone: 'direto',
};

const columns = {
  isPrivate: 'is_private', replyPolicy: 'reply_policy', liveRooms: 'live_rooms',
  notifyComment: 'notify_comment', notifyLike: 'notify_like', notifyRepost: 'notify_repost', notifyFollow: 'notify_follow',
  stageEffects: 'stage_effects', interests: 'interests', aiTone: 'ai_tone',
} as const satisfies Record<keyof Settings, string>;
const interestIds = new Set<string>(interestOptions.map(item => item.id));
const bool = (value: unknown, fallback: boolean) => typeof value === 'boolean' ? value : fallback;

/** Aceita tanto a linha do banco (snake_case) quanto o objeto salvo em user_metadata (camelCase). */
export function normalizeSettings(raw: unknown): Settings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {...defaultSettings};
  const value = raw as Record<string, unknown>;
  const get = (key: keyof Settings) => key in value ? value[key] : value[columns[key]];
  const reply = get('replyPolicy'), tone = get('aiTone'), interests = get('interests');
  return {
    isPrivate: bool(get('isPrivate'), defaultSettings.isPrivate),
    replyPolicy: reply === 'following' || reply === 'nobody' ? reply : 'everyone',
    liveRooms: bool(get('liveRooms'), true),
    notifyComment: bool(get('notifyComment'), true), notifyLike: bool(get('notifyLike'), true),
    notifyRepost: bool(get('notifyRepost'), true), notifyFollow: bool(get('notifyFollow'), true),
    stageEffects: bool(get('stageEffects'), true),
    interests: Array.isArray(interests) ? [...new Set(interests.filter((item): item is Interest => typeof item === 'string' && interestIds.has(item)))] : [],
    aiTone: tone === 'divertido' || tone === 'critico' ? tone : 'direto',
  };
}
export function settingsRow(userId: string, settings: Settings) {
  const row: Record<string, unknown> = {user_id: userId, updated_at: new Date().toISOString()};
  for (const key of Object.keys(columns) as (keyof Settings)[]) row[columns[key]] = settings[key];
  return row;
}

const missingTable = (code?: string) => ['42P01', 'PGRST205', '42703', 'PGRST204'].includes(code || '');
export type SettingsSource = 'database' | 'account';

export async function loadSettings(client: SupabaseClient, user: User): Promise<{settings: Settings; source: SettingsSource}> {
  const result = await client.from('user_settings').select('*').eq('user_id', user.id).maybeSingle();
  if (!result.error) return {settings: normalizeSettings(result.data || user.user_metadata?.apollux_settings), source: 'database'};
  if (missingTable(result.error.code)) return {settings: normalizeSettings(user.user_metadata?.apollux_settings), source: 'account'};
  throw result.error;
}

/** Salva na tabela (onde as regras valem no banco) e espelha em user_metadata. */
export async function saveSettings(client: SupabaseClient, userId: string, settings: Settings): Promise<SettingsSource> {
  const clean = normalizeSettings(settings);
  const result = await client.from('user_settings').upsert(settingsRow(userId, clean), {onConflict: 'user_id'});
  const mirror = await client.auth.updateUser({data: {apollux_settings: clean}});
  if (!result.error) return 'database';
  if (missingTable(result.error.code) && !mirror.error) return 'account';
  throw result.error;
}

export type BlockKind = 'mute' | 'block';
export type BlockedAccount = {id: string; kind: BlockKind; name: string; username: string | null; avatar: string | null};
export async function loadBlocks(client: SupabaseClient, userId: string): Promise<BlockedAccount[] | null> {
  const result = await client.from('user_blocks').select('blocked_id,kind,created_at').eq('blocker_id', userId).order('created_at', {ascending: false});
  if (result.error) return missingTable(result.error.code) ? null : [];
  const rows = (result.data || []) as {blocked_id: string; kind: BlockKind}[];
  if (!rows.length) return [];
  const profiles = await client.from('profiles').select('id,display_name,username,avatar_url').in('id', rows.map(row => row.blocked_id));
  const byId = new Map(((profiles.data || []) as {id: string; display_name: string; username: string | null; avatar_url: string | null}[]).map(row => [row.id, row]));
  return rows.map(row => {const p = byId.get(row.blocked_id); return {id: row.blocked_id, kind: row.kind, name: p?.display_name || 'Membro Apollux', username: p?.username || null, avatar: p?.avatar_url || null};});
}
export async function setBlock(client: SupabaseClient, userId: string, targetId: string, kind: BlockKind | null) {
  const result = kind
    ? await client.from('user_blocks').upsert({blocker_id: userId, blocked_id: targetId, kind}, {onConflict: 'blocker_id,blocked_id'})
    : await client.from('user_blocks').delete().eq('blocker_id', userId).eq('blocked_id', targetId);
  return !result.error;
}
/** IDs que a pessoa silenciou ou bloqueou, para esconder do feed. */
export async function loadHiddenAuthors(client: SupabaseClient, userId: string): Promise<string[]> {
  const result = await client.from('user_blocks').select('blocked_id').eq('blocker_id', userId);
  return result.error ? [] : (result.data || []).map(row => (row as {blocked_id: string}).blocked_id);
}

/** Evento global: outras telas (feed, shell, Disco Voador) reagem na hora a uma configuração salva. */
export const settingsEvent = 'apollux-settings-changed';
export function announceSettings(settings: Settings) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<Settings>(settingsEvent, {detail: settings}));
}
