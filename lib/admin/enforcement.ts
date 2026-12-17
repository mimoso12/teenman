/**
 * Execução das medidas de moderação. Toda medida:
 * 1) grava uma linha em moderation_actions (livro-razão imutável, revisão humana);
 * 2) grava a trilha em audit_logs;
 * 3) aplica o efeito (perfil, Auth, conteúdo, hashes).
 */
import type {SupabaseClient} from '@supabase/supabase-js';
import {hmac} from '../verification';
import {audit, type Ctx, type Staff} from './server';
import {BAN_HASH_DAYS, DAY, WARNING_DAYS, WARNINGS_TO_SUSPEND} from './rules';

type Who = {admin: SupabaseClient; staff: Staff; ctx: Ctx};
export type Target = {type: string; id: string};
type ActionRow = {
  target_user_id: string | null; report_id?: string | null; action: string; severity?: string | null; reason: string;
  rule_ref?: string | null; content_type?: string | null; content_id?: string | null; evidence?: unknown;
  preserve_until?: string | null; expires_at?: string | null; monetization_cut?: boolean; reverses?: string | null;
};

export async function recordAction({admin, staff}: Who, row: ActionRow) {
  const {data, error} = await admin.from('moderation_actions').insert({...row, actor_id: staff.id, review_kind: 'human'}).select('id').single();
  if (error) throw new Error(`moderation_actions: ${error.message}`);
  return data.id as string;
}

/** Dono do conteúdo denunciado. */
export async function ownerOf(admin: SupabaseClient, target: Target): Promise<string | null> {
  const lookups: Record<string, [string, string]> = {post: ['posts', 'author_id'], room: ['rooms', 'created_by'], comment: ['post_comments', 'author_id'], message: ['room_messages', 'author_id']};
  if (target.type === 'profile') return target.id;
  const lookup = lookups[target.type];
  if (!lookup) return null;
  const {data} = await admin.from(lookup[0]).select(lookup[1]).eq('id', target.id).maybeSingle();
  return (data as Record<string, string> | null)?.[lookup[1]] ?? null;
}

/** Cópia fiel do conteúdo (para prova e para o histórico do que foi removido). */
export async function snapshot(admin: SupabaseClient, target: Target) {
  const tables: Record<string, string> = {post: 'posts', room: 'rooms', comment: 'post_comments', message: 'room_messages', profile: 'profiles'};
  const table = tables[target.type];
  if (!table) return null;
  const {data} = await admin.from(table).select('*').eq('id', target.id).maybeSingle();
  if (!data) return null;
  const extra = target.type === 'room' ? (await admin.from('room_messages').select('id,author_id,author_name,content,created_at').eq('room_id', target.id).order('created_at', {ascending: false}).limit(200)).data : null;
  return {captured_at: new Date().toISOString(), table, row: data, ...(extra ? {messages: extra} : {})};
}

export async function removeContent(who: Who, target: Target, reason: string, reportId: string | null, userId: string | null) {
  const tables: Record<string, string> = {post: 'posts', room: 'rooms', comment: 'post_comments', message: 'room_messages'};
  const table = tables[target.type];
  if (!table) return false;
  const evidence = await snapshot(who.admin, target);
  if (!evidence) return false;
  await recordAction(who, {target_user_id: userId, report_id: reportId, action: 'content_removed', reason, content_type: target.type, content_id: target.id, evidence});
  const {error} = await who.admin.from(table).delete().eq('id', target.id);
  if (error) throw new Error(`Não foi possível remover: ${error.message}`);
  await audit(who.admin, who.staff, who.ctx, {category: 'moderation', action: 'content.removed', reason, targetUserId: userId, targetType: target.type, targetId: target.id, metadata: {report_id: reportId}});
  return true;
}

/** Preserva a prova pelo prazo legal (ECA Digital art. 27). Padrão: 6 meses, renovável. */
export async function preserveEvidence(who: Who, target: Target, reason: string, reportId: string | null, userId: string | null) {
  const evidence = await snapshot(who.admin, target);
  const until = new Date(Date.now() + 183 * DAY).toISOString();
  await recordAction(who, {target_user_id: userId, report_id: reportId, action: 'evidence_preserved', reason, rule_ref: 'ECA Digital art. 27', content_type: target.type, content_id: target.id, evidence: evidence ?? {missing: true, captured_at: new Date().toISOString()}, preserve_until: until});
  if (reportId) await who.admin.from('reports').update({evidence_preserved: true}).eq('id', reportId);
  await audit(who.admin, who.staff, who.ctx, {category: 'moderation', action: 'evidence.preserved', reason, targetUserId: userId, targetType: target.type, targetId: target.id, metadata: {report_id: reportId, preserve_until: until, captured: Boolean(evidence)}});
}

/** Aviso de 90 dias. Com 3 avisos ativos, aplica suspensão de 7 dias (Regras 3.13). */
export async function warn(who: Who, userId: string, reason: string, reportId: string | null, rule = 'Regras 3.13 (leve)') {
  const expires = new Date(Date.now() + WARNING_DAYS * DAY).toISOString();
  await recordAction(who, {target_user_id: userId, report_id: reportId, action: 'warning', severity: 'light', reason, rule_ref: rule, expires_at: expires});
  await audit(who.admin, who.staff, who.ctx, {category: 'moderation', action: 'user.warned', reason, targetUserId: userId, metadata: {expires_at: expires, report_id: reportId}});
  const active = await activeWarnings(who.admin, userId);
  if (active >= WARNINGS_TO_SUSPEND) {
    await suspend(who, userId, 7, false, `Suspensão automática: ${active} avisos ativos em 90 dias.`, reportId);
    return {warnings: active, escalated: true};
  }
  return {warnings: active, escalated: false};
}

export async function activeWarnings(admin: SupabaseClient, userId: string) {
  const {data} = await admin.from('moderation_actions').select('id,action,reverses,expires_at').eq('target_user_id', userId).in('action', ['warning', 'reversal']);
  const rows = data || [], reversed = new Set(rows.filter(row => row.action === 'reversal').map(row => row.reverses));
  return rows.filter(row => row.action === 'warning' && !reversed.has(row.id) && row.expires_at && Date.parse(row.expires_at) > Date.now()).length;
}

export async function suspend(who: Who, userId: string, days: number, cutMonetization: boolean, reason: string, reportId: string | null) {
  const until = new Date(Date.now() + days * DAY).toISOString();
  const patch: Record<string, unknown> = {suspended_until: until};
  if (cutMonetization) patch.monetization_blocked_until = until;
  const {error} = await who.admin.from('profiles').update(patch).eq('id', userId);
  if (error) throw new Error(`Perfil: ${error.message}. Rode supabase/admin-moderation.sql.`);
  await recordAction(who, {target_user_id: userId, report_id: reportId, action: 'suspension', severity: days >= 30 ? 'grave_repeat' : 'grave', reason, rule_ref: 'Regras 3.13', expires_at: until, monetization_cut: cutMonetization});
  await audit(who.admin, who.staff, who.ctx, {category: 'moderation', action: `user.suspended.${days}d`, reason, targetUserId: userId, metadata: {until, monetization_cut: cutMonetization, report_id: reportId}});
}

export async function liftSuspension(who: Who, userId: string, reason: string, reverses: string | null = null) {
  await who.admin.from('profiles').update({suspended_until: null, monetization_blocked_until: null}).eq('id', userId);
  await recordAction(who, {target_user_id: userId, action: 'lift_suspension', reason, reverses});
  await audit(who.admin, who.staff, who.ctx, {category: 'moderation', action: 'user.suspension_lifted', reason, targetUserId: userId});
}

/** Banimento gravíssimo: conta bloqueada no Auth, perfil banido e hashes de e-mail/IP por 180 dias. */
export async function ban(who: Who, userId: string, reason: string, reportId: string | null) {
  const {admin} = who;
  const user = (await admin.auth.admin.getUserById(userId)).data.user;
  await admin.from('profiles').update({is_banned: true}).eq('id', userId);
  if (user) await admin.auth.admin.updateUserById(userId, {ban_duration: '87600h', app_metadata: {...user.app_metadata, banned: 'gravissima', banned_at: new Date().toISOString()}});
  // IPs conhecidos da conta: só os hashes já guardados (verificações e trilha de acesso).
  const ips = new Set<string>();
  const verif = await admin.from('verifications').select('ip_hash').eq('user_id', userId).not('ip_hash', 'is', null).limit(20);
  verif.data?.forEach(row => row.ip_hash && ips.add(row.ip_hash));
  const access = await admin.from('audit_logs').select('ip_hash').eq('actor_id', userId).not('ip_hash', 'is', null).limit(20);
  access.data?.forEach(row => row.ip_hash && ips.add(row.ip_hash));
  const expires = new Date(Date.now() + BAN_HASH_DAYS * DAY).toISOString();
  const rows = [...[...ips].map(value => ({kind: 'ip', value_hash: value})), ...(user?.email ? [{kind: 'email', value_hash: hmac(user.email)}] : [])]
    .map(row => ({...row, reason: 'gravissima', source_user_id: userId, created_by: who.staff.id, expires_at: expires}));
  if (rows.length) await admin.from('banned_hashes').insert(rows);
  await recordAction(who, {target_user_id: userId, report_id: reportId, action: 'ban', severity: 'gravissima', reason, rule_ref: 'Regras 3.13 (gravíssima)'});
  await audit(admin, who.staff, who.ctx, {category: 'moderation', action: 'user.banned', reason, targetUserId: userId, metadata: {hashes: rows.length, hash_expires_at: expires, report_id: reportId}});
}

export async function unban(who: Who, userId: string, reason: string, reverses: string | null = null) {
  const {admin} = who;
  const user = (await admin.auth.admin.getUserById(userId)).data.user;
  await admin.from('profiles').update({is_banned: false}).eq('id', userId);
  if (user) {
    const meta = {...user.app_metadata};
    delete meta.banned; delete meta.banned_at;
    await admin.auth.admin.updateUserById(userId, {ban_duration: 'none', app_metadata: meta});
  }
  await admin.from('banned_hashes').delete().eq('source_user_id', userId);
  await recordAction(who, {target_user_id: userId, action: 'unban', reason, reverses});
  await audit(admin, who.staff, who.ctx, {category: 'moderation', action: 'user.unbanned', reason, targetUserId: userId});
}
