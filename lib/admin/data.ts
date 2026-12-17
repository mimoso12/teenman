/** Leitura de dados do painel /admin (service_role, só no servidor). */
import type {SupabaseClient, User} from '@supabase/supabase-js';
import {RoomServiceClient} from 'livekit-server-sdk';
import {ageFrom} from '../age-policy';
import {livekitConfig} from '../livekit-server';
import {VERIFY_BUCKET} from '../verification';
import {accountStatus, ageBand, type AccountKindFilter, type AccountStatus, type AgeBand} from './rules';
import {listUsers} from './server';

export type ProfileRow = {
  id: string; display_name?: string | null; username?: string | null; avatar_url?: string | null; bio?: string | null; created_at?: string | null;
  is_banned?: boolean | null; is_admin?: boolean | null; staff_role?: string | null; suspended_until?: string | null;
  monetization_blocked_until?: string | null; age_verified?: boolean | null; age_verified_at?: string | null;
};
const FULL = 'id,display_name,username,avatar_url,bio,created_at,is_banned,is_admin,staff_role,suspended_until,monetization_blocked_until,age_verified,age_verified_at';
const BASIC = 'id,display_name,username,avatar_url,bio,created_at,is_banned';

/** Lê perfis; se o SQL do painel ainda não rodou, cai para as colunas básicas. */
export async function profiles(admin: SupabaseClient, ids?: string[]) {
  const run = async (columns: string) => {
    const rows: ProfileRow[] = [];
    if (ids) {
      for (let i = 0; i < ids.length; i += 300) {
        const {data, error} = await admin.from('profiles').select(columns).in('id', ids.slice(i, i + 300));
        if (error) return null;
        rows.push(...(data as unknown as ProfileRow[]));
      }
      return rows;
    }
    for (let from = 0; ; from += 1000) {
      const {data, error} = await admin.from('profiles').select(columns).range(from, from + 999);
      if (error) return null;
      rows.push(...(data as unknown as ProfileRow[]));
      if (data.length < 1000) return rows;
    }
  };
  const rows = (await run(FULL)) ?? (await run(BASIC)) ?? [];
  return new Map(rows.map(row => [row.id, row]));
}

export const nameOf = (user: User | null | undefined, profile?: ProfileRow | null) =>
  String(profile?.display_name || user?.user_metadata?.display_name || user?.user_metadata?.full_name || user?.email || 'Conta removida');
export const handleOf = (user: User | null | undefined, profile?: ProfileRow | null) => String(profile?.username || user?.user_metadata?.username || '');

async function count(admin: SupabaseClient, table: string, apply: (query: any) => any = q => q) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const {count: total, error} = await apply(admin.from(table).select('*', {count: 'exact', head: true}));
  return error ? null : total ?? 0;
}

/* ---------- Salas ao vivo ---------- */
export type LiveRoom = {id: string; name: string; topic: string | null; created_by: string; host: string; created_at: string; participants: number | null; live: boolean};
function roomService() {
  const config = livekitConfig();
  return config ? new RoomServiceClient(config.serverUrl.replace(/^wss:/, 'https:'), config.apiKey, config.apiSecret) : null;
}
export async function endLiveKitRoom(roomId: string) {
  const service = roomService();
  if (!service) return false;
  try { await service.deleteRoom('teenman-' + roomId.toLowerCase()); return true; } catch { return false; }
}
export async function liveRooms(admin: SupabaseClient): Promise<LiveRoom[]> {
  const {data} = await admin.from('rooms').select('*').order('created_at', {ascending: false}).limit(200);
  const rooms = (data || []) as {id: string; name: string; topic?: string | null; created_by: string; created_at: string}[];
  const service = roomService();
  const live = new Map<string, number>();
  if (service) {
    try { (await service.listRooms()).forEach(room => live.set(room.name.replace(/^teenman-/, ''), room.numParticipants)); } catch { /* LiveKit fora do ar: mostra só o banco */ }
  }
  const owners = await profiles(admin, [...new Set(rooms.map(room => room.created_by))]);
  return rooms.map(room => ({
    id: room.id, name: room.name, topic: room.topic ?? null, created_by: room.created_by, created_at: room.created_at,
    host: owners.get(room.created_by)?.display_name || 'Sem nome',
    participants: service ? live.get(room.id.toLowerCase()) ?? 0 : null,
    live: service ? live.has(room.id.toLowerCase()) : true,
  })).sort((a, b) => Number(b.live) - Number(a.live) || (b.participants ?? 0) - (a.participants ?? 0));
}

/* ---------- Painel ---------- */
export type Deadline = {id: string; kind: 'appeal' | 'lgpd' | 'anpd'; title: string; due_at: string; start_at: string; href: string};
export async function dashboard(admin: SupabaseClient) {
  const users = await listUsers(admin);
  const teens = users.filter(user => ageBand(user.app_metadata || {}) === 'teen_linked').length;
  const guardianPending = users.filter(user => user.app_metadata?.age_group === 'teen_linked' && user.app_metadata?.guardian_status !== 'confirmed').length;
  const [verifications, reports, appeals, lgpd, monetization, incidents] = await Promise.all([
    count(admin, 'verifications', q => q.eq('status', 'pending')),
    count(admin, 'reports', q => q.eq('status', 'pending')),
    count(admin, 'appeals', q => q.eq('status', 'open')),
    count(admin, 'lgpd_requests', q => q.in('status', ['open', 'in_progress'])),
    count(admin, 'monetization_applications', q => q.eq('status', 'pending')),
    count(admin, 'security_incidents', q => q.neq('status', 'closed')),
  ]);
  const rooms = await liveRooms(admin);
  const approvedCreators = await count(admin, 'monetization_applications', q => q.eq('status', 'approved'));

  const deadlines: Deadline[] = [];
  const a = await admin.from('appeals').select('id,received_at,due_at,message').eq('status', 'open').order('due_at').limit(20);
  a.data?.forEach(row => deadlines.push({id: row.id, kind: 'appeal', title: `Contestação: ${String(row.message).slice(0, 60)}`, due_at: row.due_at, start_at: row.received_at, href: '/admin?tab=contestacoes'}));
  const l = await admin.from('lgpd_requests').select('id,kind,requester_email,received_at,due_at').in('status', ['open', 'in_progress']).order('due_at').limit(20);
  l.data?.forEach(row => deadlines.push({id: row.id, kind: 'lgpd', title: `LGPD (${row.kind}): ${row.requester_email}`, due_at: row.due_at, start_at: row.received_at, href: '/admin?tab=lgpd'}));
  const s = await admin.from('security_incidents').select('id,title,detected_at,anpd_deadline').eq('status', 'open').order('anpd_deadline').limit(10);
  s.data?.forEach(row => deadlines.push({id: row.id, kind: 'anpd', title: `ANPD: ${row.title}`, due_at: row.anpd_deadline, start_at: row.detected_at, href: '/admin?tab=anpd'}));
  deadlines.sort((x, y) => Date.parse(x.due_at) - Date.parse(y.due_at));

  return {
    metrics: {
      accounts: users.length, teens, guardianPending, verifications, reports, appeals, lgpd, incidents,
      liveRooms: rooms.filter(room => room.live).length, monetizationPending: monetization, monetizationApproved: approvedCreators,
      newThisWeek: users.filter(user => Date.parse(user.created_at) > Date.now() - 7 * 86_400_000).length,
    },
    deadlines,
    tablesMissing: appeals === null || lgpd === null,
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
  const users = await listUsers(admin);
  const map = await profiles(admin);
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
  const user = (await admin.auth.admin.getUserById(id)).data.user;
  if (!user) return null;
  const meta = user.app_metadata || {};
  const profile = (await profiles(admin, [id])).get(id) ?? null;
  const [guardian, actions, posts, reportsAgainst, reportsMade, verifications, ageResults, monetization, appeals] = await Promise.all([
    admin.from('guardian_links').select('guardian_name,guardian_email,status,sent_at,confirmed_at,revoked_at,terms_version').eq('minor_id', id).order('created_at', {ascending: false}).limit(5),
    admin.from('moderation_actions').select('id,action,severity,reason,rule_ref,content_type,expires_at,monetization_cut,reverses,created_at,actor_id').eq('target_user_id', id).order('created_at', {ascending: false}).limit(50),
    admin.from('posts').select('id,content,created_at').eq('author_id', id).order('created_at', {ascending: false}).limit(8),
    admin.from('reports').select('id,target_type,reason,status,created_at').eq('reported_user_id', id).order('created_at', {ascending: false}).limit(20),
    admin.from('reports').select('id', {count: 'exact', head: true}).eq('reporter_id', id),
    admin.from('verifications').select('id,purpose,method,status,created_at,reviewed_at,reviewed_by').eq('user_id', id).order('created_at', {ascending: false}).limit(10),
    admin.from('age_verifications').select('id,purpose,method,result,age_verified,reviewed_at,reviewed_by,note').eq('user_id', id).order('reviewed_at', {ascending: false}).limit(10),
    admin.from('monetization_applications').select('id,status,payout_target,alvara_number,created_at,reviewed_at').eq('user_id', id).order('created_at', {ascending: false}).limit(5),
    admin.from('appeals').select('id,status,message,due_at,responded_at').eq('user_id', id).order('created_at', {ascending: false}).limit(10),
  ]);
  const actorIds = [...new Set((actions.data || []).map(row => row.actor_id).filter(Boolean))] as string[];
  const actors = await profiles(admin, actorIds);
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
    guardian_links: guardian.data || [],
    actions: (actions.data || []).map(row => ({...row, actor: row.actor_id ? actors.get(row.actor_id)?.display_name || 'Equipe' : 'Sistema'})),
    posts: posts.data || [], reports_against: reportsAgainst.data || [], reports_made: reportsMade.count ?? 0,
    verifications: verifications.data || [], age_results: ageResults.data || [], monetization: monetization.data || [], appeals: appeals.data || [],
  };
}
export type AccountDetail = NonNullable<Awaited<ReturnType<typeof accountDetail>>>;

/** Exportação LGPD (acesso e portabilidade, art. 18, II e V): tudo o que a conta tem, sem segredos. */
export async function exportAccount(admin: SupabaseClient, id: string) {
  const user = (await admin.auth.admin.getUserById(id)).data.user;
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
    const {data: rows, error} = await admin.from(table).select('*').eq(column, id).limit(5000);
    if (!error && rows?.length) data[table] = rows.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => !secret.has(key))));
  }
  const followers = await admin.from('follows').select('follower_id,created_at').eq('following_id', id).limit(5000);
  if (followers.data?.length) data.followers = followers.data;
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
export async function verificationQueue(admin: SupabaseClient) {
  const {data} = await admin.from('verifications').select('id,user_id,purpose,method,files,declared_birth_date,created_at').eq('status', 'pending').order('created_at').limit(30);
  const rows = (data || []) as {id: string; user_id: string; purpose: string; method: string; files: string[]; declared_birth_date: string | null; created_at: string}[];
  return Promise.all(rows.map(async row => {
    // Links assinados de 2 minutos: o arquivo nunca fica público.
    const signed = row.files.length ? (await admin.storage.from(VERIFY_BUCKET).createSignedUrls(row.files, 120)).data || [] : [];
    const owner = (await admin.auth.admin.getUserById(row.user_id)).data.user;
    const meta = owner?.app_metadata || {};
    return {
      id: row.id, user_id: row.user_id, purpose: row.purpose, method: row.method, created_at: row.created_at,
      declared_birth_date: row.declared_birth_date, declared_age: ageFrom(row.declared_birth_date),
      urls: signed.map(item => item.signedUrl).filter(Boolean) as string[],
      name: nameOf(owner), username: handleOf(owner), email: owner?.email || '',
      account_kind: String(meta.account_kind || 'personal'),
      company: (meta.company as {name?: string; cnpj?: string} | undefined) || null,
      child: (meta.child_artist as {name?: string; birth_date?: string; alvara?: string} | undefined) || null,
    };
  }));
}
export type VerificationItem = Awaited<ReturnType<typeof verificationQueue>>[number];

export async function teenAccounts(admin: SupabaseClient) {
  const users = (await listUsers(admin)).filter(user => user.app_metadata?.age_group === 'teen_linked' || ageBand(user.app_metadata || {}) === 'teen_linked');
  const links = users.length ? (await admin.from('guardian_links').select('minor_id,guardian_name,guardian_email,status,sent_at,confirmed_at').in('minor_id', users.map(user => user.id).slice(0, 500)).in('status', ['pending', 'confirmed'])).data || [] : [];
  const byMinor = new Map(links.map(link => [link.minor_id, link]));
  return users.map(user => {
    const link = byMinor.get(user.id);
    return {
      id: user.id, name: nameOf(user), username: handleOf(user), age: ageFrom(user.app_metadata?.birth_date),
      guardian_status: String(user.app_metadata?.guardian_status || 'pending'),
      guardian_name: link?.guardian_name || null, guardian_email: link?.guardian_email ? maskEmail(link.guardian_email) : null,
      sent_at: link?.sent_at || null, confirmed_at: link?.confirmed_at || null,
    };
  });
}
export type TeenAccount = Awaited<ReturnType<typeof teenAccounts>>[number];
export const maskEmail = (email: string) => email.replace(/^(.{2}).*(@.*)$/, (_, start, domain) => `${start}•••${domain}`);

/* ---------- Denúncias ---------- */
export async function reportQueue(admin: SupabaseClient, status = 'pending') {
  const query = admin.from('reports').select('*').order('created_at', {ascending: status === 'pending'}).limit(60);
  const {data} = await (status === 'all' ? query : query.eq('status', status));
  const rows = (data || []) as {id: string; reporter_id: string; reported_user_id?: string | null; target_type: string; target_id: string; reason: string; status: string; created_at: string; severity?: string | null; resolution?: string | null; resolved_at?: string | null; evidence_preserved?: boolean}[];
  const preview = new Map<string, {text: string; author: string | null}>();
  const postIds = rows.filter(row => row.target_type === 'post').map(row => row.target_id);
  const roomIds = rows.filter(row => row.target_type === 'room').map(row => row.target_id);
  if (postIds.length) (await admin.from('posts').select('id,content,author_id').in('id', postIds)).data?.forEach(post => preview.set(post.id, {text: post.content, author: post.author_id}));
  if (roomIds.length) (await admin.from('rooms').select('id,name,created_by').in('id', roomIds)).data?.forEach(room => preview.set(room.id, {text: `Sala "${room.name}"`, author: room.created_by}));
  const people = new Set<string>();
  rows.forEach(row => { people.add(row.reporter_id); const owner = row.reported_user_id || preview.get(row.target_id)?.author; if (owner) people.add(owner); });
  const map = await profiles(admin, [...people]);
  const emails = new Map<string, string>();
  await Promise.all([...people].map(async id => { const user = (await admin.auth.admin.getUserById(id)).data.user; if (user?.email) emails.set(id, user.email); }));
  const repeat = new Map<string, number>();
  rows.forEach(row => repeat.set(row.target_id, (repeat.get(row.target_id) || 0) + 1));
  return rows.map(row => {
    const target = preview.get(row.target_id), ownerId = row.reported_user_id || target?.author || (row.target_type === 'profile' ? row.target_id : null);
    return {
      ...row, content: target?.text ?? null, removed: !target && row.target_type !== 'profile', same_target: repeat.get(row.target_id) || 1,
      reporter: {id: row.reporter_id, name: map.get(row.reporter_id)?.display_name || 'Sem nome', username: map.get(row.reporter_id)?.username || '', email: emails.get(row.reporter_id) || ''},
      owner: ownerId ? {id: ownerId, name: map.get(ownerId)?.display_name || 'Sem nome', username: map.get(ownerId)?.username || ''} : null,
    };
  });
}
export type ReportItem = Awaited<ReturnType<typeof reportQueue>>[number];

/* ---------- Contestações, LGPD, monetização, incidentes ---------- */
async function withPeople<T extends {user_id?: string | null}>(admin: SupabaseClient, rows: T[]) {
  const map = await profiles(admin, [...new Set(rows.map(row => row.user_id).filter(Boolean))] as string[]);
  return rows.map(row => ({...row, person: row.user_id ? {name: map.get(row.user_id)?.display_name || 'Sem nome', username: map.get(row.user_id)?.username || ''} : null}));
}
export async function appealList(admin: SupabaseClient) {
  const {data, error} = await admin.from('appeals').select('*').order('status').order('due_at').limit(100);
  if (error) return null;
  const rows = await withPeople(admin, data || []);
  const actionIds = rows.map(row => row.moderation_action_id).filter(Boolean);
  const acts = actionIds.length ? (await admin.from('moderation_actions').select('id,action,reason,created_at').in('id', actionIds)).data || [] : [];
  const byId = new Map(acts.map(row => [row.id, row]));
  return rows.map(row => ({...row, sanction: row.moderation_action_id ? byId.get(row.moderation_action_id) ?? null : null}));
}
export async function lgpdList(admin: SupabaseClient) {
  const {data, error} = await admin.from('lgpd_requests').select('*').order('status').order('due_at').limit(100);
  return error ? null : withPeople(admin, data || []);
}
export async function monetizationData(admin: SupabaseClient) {
  const apps = await admin.from('monetization_applications').select('*').order('status').order('created_at').limit(100);
  if (apps.error) return null;
  const payouts = await admin.from('monetization_payouts').select('*').order('period', {ascending: false}).limit(200);
  const rows = await withPeople(admin, apps.data || []);
  const payoutRows = await withPeople(admin, payouts.data || []);
  const totals = payoutRows.reduce((acc, row) => ({gross: acc.gross + Number(row.gross_cents), creator: acc.creator + Number(row.creator_cents), apollux: acc.apollux + Number(row.apollux_cents)}), {gross: 0, creator: 0, apollux: 0});
  return {applications: rows, payouts: payoutRows, totals};
}
export async function incidentList(admin: SupabaseClient) {
  const {data, error} = await admin.from('security_incidents').select('*').order('status').order('anpd_deadline').limit(100);
  return error ? null : data || [];
}

/* ---------- Logs ---------- */
export async function logList(admin: SupabaseClient, filters: {category?: string; q?: string; from?: string; to?: string}) {
  let query = admin.from('audit_logs').select('*').order('created_at', {ascending: false}).limit(300);
  if (filters.category) query = query.eq('category', filters.category);
  if (filters.from) query = query.gte('created_at', filters.from);
  if (filters.to) query = query.lte('created_at', `${filters.to}T23:59:59.999Z`);
  const q = (filters.q || '').trim().replace(/[%,()*]/g, '');
  if (q) {
    query = /^[0-9a-f-]{36}$/i.test(q)
      ? query.or(`actor_id.eq.${q},target_user_id.eq.${q},target_id.eq.${q}`)
      : query.or(`action.ilike.%${q}%,reason.ilike.%${q}%,actor_email.ilike.%${q}%,target_id.ilike.%${q}%`);
  }
  const {data, error} = await query;
  return error ? null : data || [];
}
