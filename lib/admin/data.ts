/**
 * Leitura de dados do painel /admin (service_role, só no servidor).
 * Regra: nenhuma função aqui lança exceção por causa do banco. Erros do Supabase são logados
 * com a causa exata (logDb) e viram lista vazia, 0 ou null ("tabela ausente").
 */
import type {SupabaseClient, User} from '@supabase/supabase-js';
import {RoomServiceClient} from 'livekit-server-sdk';
import {ageFrom} from '../age-policy';
import {livekitConfig} from '../livekit-server';
import {VERIFY_BUCKET} from '../verification';
import {accountStatus, ageBand, uuidPattern, type AccountKindFilter, type AccountStatus, type AgeBand} from './rules';
import {listUsers} from './server';
import {describe, logDb, safe} from './safe';

type Row = any; // eslint-disable-line @typescript-eslint/no-explicit-any -- linhas cruas do banco, validadas na leitura
const isUuid = (value: unknown): value is string => typeof value === 'string' && uuidPattern.test(value);
const uuids = (values: unknown[]) => [...new Set(values.filter(isUuid))];

/** Executa uma consulta e devolve as linhas; em erro, loga e devolve null. */
async function rows<T = Row>(label: string, query: PromiseLike<{data: unknown; error: unknown}>): Promise<T[] | null> {
  try {
    const {data, error} = await query;
    if (logDb(label, error)) return null;
    return (Array.isArray(data) ? data : data ? [data] : []) as T[];
  } catch (error) {
    console.error(`[admin] consulta "${label}" lançou exceção: ${describe(error)}`);
    return null;
  }
}
const list = async <T = Row>(label: string, query: PromiseLike<{data: unknown; error: unknown}>) => (await rows<T>(label, query)) ?? [];

async function getUser(admin: SupabaseClient, id: string): Promise<User | null> {
  if (!isUuid(id)) return null;
  try {
    const {data, error} = await admin.auth.admin.getUserById(id);
    if (error && error.status !== 404) logDb(`auth.getUserById(${id})`, error);
    return data.user ?? null;
  } catch (error) {
    console.error(`[admin] auth.getUserById(${id}) lançou: ${describe(error)}`);
    return null;
  }
}

export type ProfileRow = {
  id: string; display_name?: string | null; username?: string | null; avatar_url?: string | null; bio?: string | null; created_at?: string | null;
  is_banned?: boolean | null; is_admin?: boolean | null; staff_role?: string | null; suspended_until?: string | null;
  monetization_blocked_until?: string | null; age_verified?: boolean | null; age_verified_at?: string | null;
};
const FULL = 'id,display_name,username,avatar_url,bio,created_at,is_banned,is_admin,staff_role,suspended_until,monetization_blocked_until,age_verified,age_verified_at';
const BASIC = 'id,display_name,username,avatar_url,bio,created_at,is_banned';
const MINIMAL = 'id,display_name';

/** Lê perfis; se o SQL do painel ainda não rodou, cai para as colunas básicas (e loga o motivo). */
export async function profiles(admin: SupabaseClient, ids?: string[]) {
  const wanted = ids ? uuids(ids) : undefined;
  const run = async (columns: string) => {
    const out: ProfileRow[] = [];
    if (wanted) {
      for (let i = 0; i < wanted.length; i += 300) {
        const chunk = await rows<ProfileRow>(`profiles(${columns === FULL ? 'completo' : columns === BASIC ? 'básico' : 'mínimo'})`, admin.from('profiles').select(columns).in('id', wanted.slice(i, i + 300)));
        if (!chunk) return null;
        out.push(...chunk);
      }
      return out;
    }
    for (let from = 0; from < 50_000; from += 1000) {
      const chunk = await rows<ProfileRow>(`profiles(${columns === FULL ? 'completo' : columns === BASIC ? 'básico' : 'mínimo'})`, admin.from('profiles').select(columns).range(from, from + 999));
      if (!chunk) return null;
      out.push(...chunk);
      if (chunk.length < 1000) break;
    }
    return out;
  };
  if (wanted && !wanted.length) return new Map<string, ProfileRow>();
  const result = (await run(FULL)) ?? (await run(BASIC)) ?? (await run(MINIMAL)) ?? [];
  return new Map(result.map(row => [row.id, row]));
}

export const nameOf = (user: User | null | undefined, profile?: ProfileRow | null) =>
  String(profile?.display_name || user?.user_metadata?.display_name || user?.user_metadata?.full_name || user?.email || 'Conta removida');
export const handleOf = (user: User | null | undefined, profile?: ProfileRow | null) => String(profile?.username || user?.user_metadata?.username || '');

/** Contagem exata; null se a tabela/coluna não existe (o erro vai para o log). */
async function count(admin: SupabaseClient, table: string, apply: (query: any) => any = q => q): Promise<number | null> { // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    const {count: total, error} = await apply(admin.from(table).select('*', {count: 'exact', head: true}));
    return logDb(`contagem ${table}`, error) ? null : total ?? 0;
  } catch (error) {
    console.error(`[admin] contagem ${table} lançou: ${describe(error)}`);
    return null;
  }
}

/* ---------- Salas ao vivo ---------- */
export type LiveRoom = {id: string; name: string; topic: string | null; created_by: string; host: string; created_at: string; participants: number | null; live: boolean};
function roomService() {
  try {
    const config = livekitConfig();
    return config ? new RoomServiceClient(config.serverUrl.replace(/^wss:/, 'https:'), config.apiKey, config.apiSecret) : null;
  } catch (error) {
    console.error(`[admin] LiveKit RoomServiceClient: ${describe(error)}`);
    return null;
  }
}
export async function endLiveKitRoom(roomId: string) {
  const service = roomService();
  if (!service) return false;
  try { await service.deleteRoom('teenman-' + roomId.toLowerCase()); return true; } catch (error) { console.error(`[admin] LiveKit deleteRoom: ${describe(error)}`); return false; }
}
export async function liveRooms(admin: SupabaseClient): Promise<LiveRoom[]> {
  const rooms = await list<{id: string; name: string; topic?: string | null; created_by: string; created_at: string}>('rooms', admin.from('rooms').select('*').order('created_at', {ascending: false}).limit(200));
  const service = roomService();
  const live = new Map<string, number>();
  if (service) {
    try { (await service.listRooms()).forEach(room => live.set(room.name.replace(/^teenman-/, ''), room.numParticipants)); }
    catch (error) { console.error(`[admin] LiveKit listRooms: ${describe(error)}`); }
  }
  const owners = await profiles(admin, rooms.map(room => room.created_by));
  return rooms.map(room => {
    const key = String(room.id).toLowerCase();
    return {
      id: String(room.id), name: String(room.name ?? 'Sala'), topic: room.topic ?? null, created_by: String(room.created_by ?? ''), created_at: room.created_at,
      host: owners.get(room.created_by)?.display_name || 'Sem nome',
      participants: service ? live.get(key) ?? 0 : null,
      live: service ? live.has(key) : true,
    };
  }).sort((a, b) => Number(b.live) - Number(a.live) || (b.participants ?? 0) - (a.participants ?? 0));
}

/* ---------- Painel ---------- */
export type Deadline = {id: string; kind: 'appeal' | 'lgpd' | 'anpd'; title: string; due_at: string; start_at: string; href: string};
export type DashboardData = {
  metrics: {accounts: number; teens: number; guardianPending: number; verifications: number | null; reports: number | null; appeals: number | null; lgpd: number | null;
    incidents: number | null; liveRooms: number; monetizationPending: number | null; monetizationApproved: number | null; newThisWeek: number};
  deadlines: Deadline[]; tablesMissing: boolean;
};
export const emptyDashboard: DashboardData = {
  metrics: {accounts: 0, teens: 0, guardianPending: 0, verifications: 0, reports: 0, appeals: 0, lgpd: 0, incidents: 0, liveRooms: 0, monetizationPending: 0, monetizationApproved: 0, newThisWeek: 0},
  deadlines: [], tablesMissing: false,
};

export async function dashboard(admin: SupabaseClient): Promise<DashboardData> {
  const users = await safe('dashboard: listar contas', () => listUsers(admin), [] as User[]);
  const teens = users.filter(user => ageBand(user.app_metadata || {}) === 'teen_linked').length;
  const guardianPending = users.filter(user => user.app_metadata?.age_group === 'teen_linked' && user.app_metadata?.guardian_status !== 'confirmed').length;
  const [verifications, reports, appeals, lgpd, monetization, incidents, approvedCreators] = await Promise.all([
    count(admin, 'verifications', q => q.eq('status', 'pending')),
    count(admin, 'reports', q => q.eq('status', 'pending')),
    count(admin, 'appeals', q => q.eq('status', 'open')),
    count(admin, 'lgpd_requests', q => q.in('status', ['open', 'in_progress'])),
    count(admin, 'monetization_applications', q => q.eq('status', 'pending')),
    count(admin, 'security_incidents', q => q.neq('status', 'closed')),
    count(admin, 'monetization_applications', q => q.eq('status', 'approved')),
  ]);
  const rooms = await safe('dashboard: salas', () => liveRooms(admin), [] as LiveRoom[]);

  const deadlines: Deadline[] = [];
  (await list('appeals (prazos)', admin.from('appeals').select('id,received_at,due_at,message').eq('status', 'open').order('due_at').limit(20)))
    .forEach(row => deadlines.push({id: row.id, kind: 'appeal', title: `Contestação: ${String(row.message ?? '').slice(0, 60)}`, due_at: row.due_at, start_at: row.received_at, href: '/admin?tab=contestacoes'}));
  (await list('lgpd_requests (prazos)', admin.from('lgpd_requests').select('id,kind,requester_email,received_at,due_at').in('status', ['open', 'in_progress']).order('due_at').limit(20)))
    .forEach(row => deadlines.push({id: row.id, kind: 'lgpd', title: `LGPD (${row.kind}): ${row.requester_email}`, due_at: row.due_at, start_at: row.received_at, href: '/admin?tab=lgpd'}));
  (await list('security_incidents (prazos)', admin.from('security_incidents').select('id,title,detected_at,anpd_deadline').eq('status', 'open').order('anpd_deadline').limit(10)))
    .forEach(row => deadlines.push({id: row.id, kind: 'anpd', title: `ANPD: ${row.title}`, due_at: row.anpd_deadline, start_at: row.detected_at, href: '/admin?tab=anpd'}));
  const valid = deadlines.filter(item => !Number.isNaN(Date.parse(item.due_at)) && !Number.isNaN(Date.parse(item.start_at)));
  valid.sort((x, y) => Date.parse(x.due_at) - Date.parse(y.due_at));

  return {
    metrics: {
      accounts: users.length, teens, guardianPending, verifications, reports, appeals, lgpd, incidents,
      liveRooms: rooms.filter(room => room.live).length, monetizationPending: monetization, monetizationApproved: approvedCreators,
      newThisWeek: users.filter(user => Date.parse(user.created_at) > Date.now() - 7 * 86_400_000).length,
    },
    deadlines: valid,
    tablesMissing: appeals === null || lgpd === null || incidents === null,
  };
}

/* ---------- Contas ---------- */
export type AccountRow = {
  id: string; name: string; username: string; email: string; avatar: string | null; created_at: string; last_sign_in_at: string | null;
  band: AgeBand; age: number | null; status: AccountStatus; kind: AccountKindFilter; role: string; provider: string;
};
export function kindOf(user: User, profile?: ProfileRow | null): AccountKindFilter {
  if (profile?.is_admin) return 'admin';
  const kind = user.app_metadata?.account_kind;
  return kind === 'business' || kind === 'managed_minor' ? kind : 'personal';
}
export async function accounts(admin: SupabaseClient): Promise<AccountRow[]> {
  const users = await safe('contas: listar', () => listUsers(admin), [] as User[]);
  const map = await safe('contas: perfis', () => profiles(admin), new Map<string, ProfileRow>());
  return users.map(user => {
    const meta = user.app_metadata || {}, profile = map.get(user.id);
    return {
      id: user.id, name: nameOf(user, profile), username: handleOf(user, profile), email: user.email || '', avatar: profile?.avatar_url || null,
      created_at: user.created_at, last_sign_in_at: user.last_sign_in_at || null, band: ageBand(meta), age: ageFrom(meta.birth_date),
      status: accountStatus(meta, profile ?? null), kind: kindOf(user, profile), role: String(profile?.staff_role || 'member'),
      provider: String(meta.provider || 'email'),
    };
  }).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

/** Raio-X completo de uma conta. */
export async function accountDetail(admin: SupabaseClient, id: string) {
  const user = await getUser(admin, id);
  if (!user) return null;
  const meta = user.app_metadata || {};
  const profile = (await profiles(admin, [id])).get(id) ?? null;
  const [guardian, actions, posts, reportsAgainst, reportsMade, verifications, ageResults, monetization, appeals] = await Promise.all([
    list('raio-x: guardian_links', admin.from('guardian_links').select('guardian_name,guardian_email,status,sent_at,confirmed_at,revoked_at,terms_version').eq('minor_id', id).order('created_at', {ascending: false}).limit(5)),
    list('raio-x: moderation_actions', admin.from('moderation_actions').select('id,action,severity,reason,rule_ref,content_type,expires_at,monetization_cut,reverses,created_at,actor_id').eq('target_user_id', id).order('created_at', {ascending: false}).limit(50)),
    list('raio-x: posts', admin.from('posts').select('id,content,created_at').eq('author_id', id).order('created_at', {ascending: false}).limit(8)),
    list('raio-x: denúncias recebidas', admin.from('reports').select('id,target_type,reason,status,created_at').eq('reported_user_id', id).order('created_at', {ascending: false}).limit(20)),
    count(admin, 'reports', q => q.eq('reporter_id', id)),
    list('raio-x: verifications', admin.from('verifications').select('id,purpose,method,status,created_at,reviewed_at,reviewed_by').eq('user_id', id).order('created_at', {ascending: false}).limit(10)),
    list('raio-x: age_verifications', admin.from('age_verifications').select('id,purpose,method,result,age_verified,reviewed_at,reviewed_by,note').eq('user_id', id).order('reviewed_at', {ascending: false}).limit(10)),
    list('raio-x: monetization_applications', admin.from('monetization_applications').select('id,status,payout_target,alvara_number,created_at,reviewed_at').eq('user_id', id).order('created_at', {ascending: false}).limit(5)),
    list('raio-x: appeals', admin.from('appeals').select('id,status,message,due_at,responded_at').eq('user_id', id).order('created_at', {ascending: false}).limit(10)),
  ]);
  const actors = await profiles(admin, actions.map(row => row.actor_id));
  const identities = (user.identities || []).map(identity => ({provider: identity.provider, created_at: identity.created_at, last_sign_in_at: identity.last_sign_in_at}));
  return {
    id: user.id, email: user.email || '', email_confirmed_at: user.email_confirmed_at || null, phone: user.phone || null,
    created_at: user.created_at, last_sign_in_at: user.last_sign_in_at || null, banned_until: (user as User & {banned_until?: string}).banned_until || null,
    provider: String(meta.provider || 'email'), providers: (meta.providers as string[] | undefined) || [String(meta.provider || 'email')], identities,
    name: nameOf(user, profile), username: handleOf(user, profile), avatar: profile?.avatar_url || null, bio: profile?.bio || null,
    birth_date: (meta.birth_date as string | undefined) || null, age: ageFrom(meta.birth_date), band: ageBand(meta), age_group: (meta.age_group as string | undefined) || null,
    guardian_status: (meta.guardian_status as string | undefined) || null,
    terms_version: (meta.terms_version as string | undefined) || null, terms_accepted_at: (meta.terms_accepted_at as string | undefined) || null,
    account_kind: String(meta.account_kind || 'personal'), account_review: (meta.account_review as string | undefined) || null,
    company: meta.company || null, child_artist: meta.child_artist || null,
    age_verification: (meta.age_verification as string | undefined) || null, age_verified: Boolean(profile?.age_verified || meta.age_verified_at),
    age_verified_at: profile?.age_verified_at || (meta.age_verified_at as string | undefined) || null,
    status: accountStatus(meta, profile), kind: kindOf(user, profile), role: String(profile?.staff_role || 'member'),
    is_banned: Boolean(profile?.is_banned), suspended_until: profile?.suspended_until || null, monetization_blocked_until: profile?.monetization_blocked_until || null,
    guardian_links: guardian,
    actions: actions.map(row => ({...row, actor: row.actor_id ? actors.get(row.actor_id)?.display_name || 'Equipe' : 'Sistema'})),
    posts, reports_against: reportsAgainst, reports_made: reportsMade ?? 0,
    verifications, age_results: ageResults, monetization, appeals,
  };
}
export type AccountDetail = NonNullable<Awaited<ReturnType<typeof accountDetail>>>;

/** Exportação LGPD (acesso e portabilidade, art. 18, II e V): tudo o que a conta tem, sem segredos. */
export async function exportAccount(admin: SupabaseClient, id: string) {
  const user = await getUser(admin, id);
  if (!user) return null;
  const sources: [string, string][] = [
    ['profiles', 'id'], ['posts', 'author_id'], ['post_comments', 'author_id'], ['post_likes', 'user_id'], ['post_reposts', 'user_id'],
    ['follows', 'follower_id'], ['rooms', 'created_by'], ['room_messages', 'author_id'], ['reports', 'reporter_id'], ['user_settings', 'user_id'],
    ['notifications', 'user_id'], ['guardian_links', 'minor_id'], ['age_verifications', 'user_id'], ['moderation_actions', 'target_user_id'],
    ['appeals', 'user_id'], ['lgpd_requests', 'user_id'], ['monetization_applications', 'user_id'], ['monetization_payouts', 'user_id'],
  ];
  const secret = new Set(['token_hash', 'ip_hash', 'value_hash', 'confirmed_ip', 'endpoint', 'p256dh', 'auth', 'evidence']);
  const data: Record<string, unknown> = {};
  for (const [table, column] of sources) {
    const found = await rows(`exportação: ${table}`, admin.from(table).select('*').eq(column, id).limit(5000));
    if (found?.length) data[table] = found.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => !secret.has(key))));
  }
  const followers = await list('exportação: seguidores', admin.from('follows').select('follower_id,created_at').eq('following_id', id).limit(5000));
  if (followers.length) data.followers = followers;
  return {
    generated_at: new Date().toISOString(),
    controller: 'Apollux, contato@apollux.com.br',
    legal_basis: 'LGPD art. 18, II (acesso) e V (portabilidade); art. 19, II',
    account: {
      id: user.id, email: user.email, email_confirmed_at: user.email_confirmed_at, phone: user.phone || null, created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at, providers: (user.identities || []).map(identity => identity.provider),
      user_metadata: user.user_metadata, app_metadata: user.app_metadata,
    },
    data,
  };
}

/* ---------- Verificações ---------- */
export type VerificationItem = {
  id: string; user_id: string; purpose: string; method: string; created_at: string; declared_birth_date: string | null; declared_age: number | null;
  urls: string[]; name: string; username: string; email: string; account_kind: string;
  company: {name?: string; cnpj?: string} | null; child: {name?: string; birth_date?: string; alvara?: string} | null;
};
export async function verificationQueue(admin: SupabaseClient): Promise<VerificationItem[]> {
  const queue = await list<{id: string; user_id: string; purpose: string; method: string; files: string[] | null; declared_birth_date: string | null; created_at: string}>(
    'verifications (fila)', admin.from('verifications').select('id,user_id,purpose,method,files,declared_birth_date,created_at').eq('status', 'pending').order('created_at').limit(30));
  const items = await Promise.all(queue.map(row => safe(`verificação ${row.id}`, async () => {
    const files = Array.isArray(row.files) ? row.files : [];
    let urls: string[] = [];
    if (files.length) {
      // Links assinados de 2 minutos: o arquivo nunca fica público.
      const {data, error} = await admin.storage.from(VERIFY_BUCKET).createSignedUrls(files, 120);
      logDb(`storage ${VERIFY_BUCKET}: links assinados`, error);
      urls = (data || []).map(item => item.signedUrl).filter(Boolean) as string[];
    }
    const owner = await getUser(admin, row.user_id);
    const meta = owner?.app_metadata || {};
    return {
      id: row.id, user_id: row.user_id, purpose: row.purpose, method: row.method, created_at: row.created_at,
      declared_birth_date: row.declared_birth_date, declared_age: ageFrom(row.declared_birth_date), urls,
      name: nameOf(owner), username: handleOf(owner), email: owner?.email || '', account_kind: String(meta.account_kind || 'personal'),
      company: (meta.company as {name?: string; cnpj?: string} | undefined) || null,
      child: (meta.child_artist as {name?: string; birth_date?: string; alvara?: string} | undefined) || null,
    } as VerificationItem;
  }, null)));
  return items.filter((item): item is VerificationItem => item !== null);
}

export type TeenAccount = {id: string; name: string; username: string; age: number | null; guardian_status: string; guardian_name: string | null; guardian_email: string | null; sent_at: string | null; confirmed_at: string | null};
export async function teenAccounts(admin: SupabaseClient): Promise<TeenAccount[]> {
  const users = (await safe('adolescentes: listar contas', () => listUsers(admin), [] as User[]))
    .filter(user => user.app_metadata?.age_group === 'teen_linked' || ageBand(user.app_metadata || {}) === 'teen_linked');
  const links = users.length ? await list('guardian_links (adolescentes)', admin.from('guardian_links').select('minor_id,guardian_name,guardian_email,status,sent_at,confirmed_at').in('minor_id', users.map(user => user.id).slice(0, 500)).in('status', ['pending', 'confirmed'])) : [];
  const byMinor = new Map(links.map(link => [link.minor_id, link]));
  return users.map(user => {
    const link = byMinor.get(user.id);
    return {
      id: user.id, name: nameOf(user), username: handleOf(user), age: ageFrom(user.app_metadata?.birth_date),
      guardian_status: String(user.app_metadata?.guardian_status || 'pending'),
      guardian_name: link?.guardian_name || null, guardian_email: link?.guardian_email ? maskEmail(String(link.guardian_email)) : null,
      sent_at: link?.sent_at || null, confirmed_at: link?.confirmed_at || null,
    };
  });
}
export const maskEmail = (email: string) => email.replace(/^(.{2}).*(@.*)$/, (_, start, domain) => `${start}•••${domain}`);

/* ---------- Denúncias ---------- */
export type ReportItem = {
  id: string; reporter_id: string; reported_user_id?: string | null; target_type: string; target_id: string; reason: string; status: string; created_at: string;
  severity?: string | null; resolution?: string | null; resolved_at?: string | null; evidence_preserved?: boolean;
  content: string | null; removed: boolean; same_target: number;
  reporter: {id: string; name: string; username: string; email: string};
  owner: {id: string; name: string; username: string} | null;
};
export async function reportQueue(admin: SupabaseClient, status = 'pending'): Promise<ReportItem[]> {
  const query = admin.from('reports').select('*').order('created_at', {ascending: status === 'pending'}).limit(60);
  const found = await list('reports (fila)', status === 'all' ? query : query.eq('status', status));
  const preview = new Map<string, {text: string; author: string | null}>();
  // IDs legados que não são UUID não vão para filtros em colunas uuid (evita "invalid input syntax for type uuid").
  const postIds = uuids(found.filter(row => row.target_type === 'post').map(row => String(row.target_id)));
  const roomIds = uuids(found.filter(row => row.target_type === 'room').map(row => String(row.target_id)));
  if (postIds.length) (await list('posts (denunciados)', admin.from('posts').select('id,content,author_id').in('id', postIds))).forEach(post => preview.set(String(post.id), {text: post.content, author: post.author_id}));
  if (roomIds.length) (await list('rooms (denunciadas)', admin.from('rooms').select('id,name,created_by').in('id', roomIds))).forEach(room => preview.set(String(room.id), {text: `Sala "${room.name}"`, author: room.created_by}));
  const people = new Set<string>();
  found.forEach(row => { people.add(String(row.reporter_id)); const owner = row.reported_user_id || preview.get(String(row.target_id))?.author; if (owner) people.add(String(owner)); });
  const map = await profiles(admin, [...people]);
  const emails = new Map<string, string>();
  await Promise.all(uuids([...people]).map(async id => { const user = await getUser(admin, id); if (user?.email) emails.set(id, user.email); }));
  const repeat = new Map<string, number>();
  found.forEach(row => repeat.set(String(row.target_id), (repeat.get(String(row.target_id)) || 0) + 1));
  return found.map(row => {
    const targetId = String(row.target_id), reporterId = String(row.reporter_id);
    const target = preview.get(targetId), ownerId = row.reported_user_id || target?.author || (row.target_type === 'profile' ? targetId : null);
    return {
      ...row, id: String(row.id), reporter_id: reporterId, target_id: targetId, reason: String(row.reason ?? ''), status: String(row.status ?? 'pending'),
      content: target?.text ?? null, removed: !target && row.target_type !== 'profile', same_target: repeat.get(targetId) || 1,
      reporter: {id: reporterId, name: map.get(reporterId)?.display_name || 'Sem nome', username: map.get(reporterId)?.username || '', email: emails.get(reporterId) || ''},
      owner: ownerId ? {id: String(ownerId), name: map.get(String(ownerId))?.display_name || 'Sem nome', username: map.get(String(ownerId))?.username || ''} : null,
    } as ReportItem;
  });
}

/* ---------- Contestações, LGPD, monetização, incidentes (null = tabela ausente) ---------- */
async function withPeople<T extends {user_id?: string | null}>(admin: SupabaseClient, input: T[]) {
  const map = await profiles(admin, input.map(row => row.user_id).filter(Boolean) as string[]);
  return input.map(row => ({...row, person: row.user_id ? {name: map.get(row.user_id)?.display_name || 'Sem nome', username: map.get(row.user_id)?.username || ''} : null}));
}
export async function appealList(admin: SupabaseClient) {
  const found = await rows('appeals', admin.from('appeals').select('*').order('status').order('due_at').limit(100));
  if (!found) return null;
  const withNames = await withPeople(admin, found);
  const actionIds = uuids(withNames.map(row => row.moderation_action_id));
  const acts = actionIds.length ? await list('moderation_actions (contestações)', admin.from('moderation_actions').select('id,action,reason,created_at').in('id', actionIds)) : [];
  const byId = new Map(acts.map(row => [row.id, row]));
  return withNames.map(row => ({...row, sanction: row.moderation_action_id ? byId.get(row.moderation_action_id) ?? null : null}));
}
export async function lgpdList(admin: SupabaseClient) {
  const found = await rows('lgpd_requests', admin.from('lgpd_requests').select('*').order('status').order('due_at').limit(100));
  return found ? withPeople(admin, found) : null;
}
export async function monetizationData(admin: SupabaseClient) {
  const apps = await rows('monetization_applications', admin.from('monetization_applications').select('*').order('status').order('created_at').limit(100));
  if (!apps) return null;
  const payouts = await list('monetization_payouts', admin.from('monetization_payouts').select('*').order('period', {ascending: false}).limit(200));
  const applications = await withPeople(admin, apps);
  const payoutRows = await withPeople(admin, payouts);
  const totals = payoutRows.reduce((acc, row) => ({gross: acc.gross + (Number(row.gross_cents) || 0), creator: acc.creator + (Number(row.creator_cents) || 0), apollux: acc.apollux + (Number(row.apollux_cents) || 0)}), {gross: 0, creator: 0, apollux: 0});
  return {applications, payouts: payoutRows, totals};
}
export async function incidentList(admin: SupabaseClient) {
  const found = await rows('security_incidents', admin.from('security_incidents').select('*').order('status').order('anpd_deadline').limit(100));
  return found ? found.map(row => ({...row, data_categories: Array.isArray(row.data_categories) ? row.data_categories : []})) : null;
}

/* ---------- Logs ---------- */
export async function logList(admin: SupabaseClient, filters: {category?: string; q?: string; from?: string; to?: string}) {
  let query = admin.from('audit_logs').select('*').order('created_at', {ascending: false}).limit(300);
  if (filters.category) query = query.eq('category', filters.category);
  if (filters.from) query = query.gte('created_at', filters.from);
  if (filters.to) query = query.lte('created_at', `${filters.to}T23:59:59.999Z`);
  const q = (filters.q || '').trim().replace(/[%,()*]/g, '');
  if (q) {
    query = isUuid(q)
      ? query.or(`actor_id.eq.${q},target_user_id.eq.${q},target_id.eq.${q}`)
      : query.or(`action.ilike.%${q}%,reason.ilike.%${q}%,actor_email.ilike.%${q}%,target_id.ilike.%${q}%`);
  }
  return rows('audit_logs', query);
}
