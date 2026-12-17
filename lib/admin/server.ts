/**
 * Blindagem de acesso e trilha de auditoria do painel /admin. Só roda no servidor.
 *
 * Quem é equipe: profiles.is_admin = true, ou ID em ADMIN_USER_IDS, ou e-mail em APOLLUX_ADMIN_EMAILS.
 * A conferência é sempre feita aqui com a sessão do cookie + service_role; nada vem do cliente.
 */
import {redirect} from 'next/navigation';
import {headers as nextHeaders} from 'next/headers';
import type {SupabaseClient, User} from '@supabase/supabase-js';
import {noStore, sameOrigin, verificationAdmin} from '../email-verification';
import {serverSupabase} from '../supabase-server';
import {hmac, isAdmin as isEmailAdmin} from '../verification';
import {ACCESS_LOG_MONTHS} from './rules';
import {describe, logDb} from './safe';

export type Staff = {id: string; email: string; role: string; source: 'profile' | 'env'};
export type Ctx = {ip: string; ua: string};
export type LogCategory = 'moderation' | 'accounts_legal' | 'security_access' | 'lgpd_monetization';

const envIds = () => (process.env.ADMIN_USER_IDS || '').split(',').map(item => item.trim().toLowerCase()).filter(Boolean);

export async function staffFor(user: User | null, admin: SupabaseClient | null): Promise<Staff | null> {
  if (!user) return null;
  const email = user.email || '';
  if (admin) {
    try {
      const {data, error} = await admin.from('profiles').select('is_admin,staff_role').eq('id', user.id).maybeSingle();
      // Coluna is_admin ausente (SQL do painel não rodou): cai para ADMIN_USER_IDS / APOLLUX_ADMIN_EMAILS.
      if (error) logDb('profiles.is_admin (cargo da equipe)', error);
      else if (data?.is_admin === true) return {id: user.id, email, role: String(data.staff_role || 'admin'), source: 'profile'};
    } catch (error) {
      console.error(`[admin] leitura do cargo lançou: ${describe(error)}`);
    }
  }
  if (envIds().includes(user.id.toLowerCase()) || isEmailAdmin(user)) return {id: user.id, email, role: 'admin', source: 'env'};
  return null;
}

const ctxFrom = (get: (name: string) => string | null): Ctx => ({
  ip: (get('x-forwarded-for') || '').split(',')[0].trim() || get('x-real-ip') || '',
  ua: (get('user-agent') || '').slice(0, 300),
});

/** Páginas do /admin: sem sessão vai para "/", sem cargo vai para "/feed". */
export async function requireAdminPage() {
  let user: User | null = null;
  try {
    const client = await serverSupabase();
    if (client) {
      const {data, error} = await client.auth.getUser();
      if (error && error.name !== 'AuthSessionMissingError') logDb('auth.getUser (sessão do /admin)', error);
      user = data.user ?? null;
    }
  } catch (error) {
    console.error(`[admin] sessão do /admin lançou: ${describe(error)}`);
  }
  if (!user) redirect('/');
  const admin = verificationAdmin();
  const staff = await staffFor(user, admin);
  if (!staff) redirect('/feed');
  const store = await nextHeaders();
  return {admin, staff, ctx: ctxFrom(name => store.get(name))};
}

export const fail = (status: number, message: string) => Response.json({ok: false, message}, {status, headers: noStore});
export const done = (extra: Record<string, unknown> = {}) => Response.json({ok: true, ...extra}, {headers: noStore});

type Guard = {ok: true; admin: SupabaseClient; staff: Staff; ctx: Ctx} | {ok: false; response: Response};
export type AdminGuard = Extract<Guard, {ok: true}>;
/** Rotas /api/admin/*: mesma origem em escritas, sessão válida e cargo de equipe. Nunca lança. */
export async function adminRoute(request: Request, write = true): Promise<Guard> {
  if (write && !sameOrigin(request)) return {ok: false, response: fail(403, 'Origem não permitida.')};
  let user: User | null = null;
  try {
    const client = await serverSupabase();
    if (client) {
      const {data, error} = await client.auth.getUser();
      if (error && error.name !== 'AuthSessionMissingError') logDb('auth.getUser (rota /api/admin)', error);
      user = data.user ?? null;
    }
  } catch (error) {
    console.error(`[admin] sessão da rota /api/admin lançou: ${describe(error)}`);
    return {ok: false, response: fail(503, 'Não foi possível conferir sua sessão agora.')};
  }
  if (!user) return {ok: false, response: fail(401, 'Sessão expirada.')};
  const admin = verificationAdmin();
  const staff = await staffFor(user, admin);
  if (!staff) return {ok: false, response: fail(403, 'Acesso restrito à equipe.')};
  if (!admin) return {ok: false, response: fail(503, 'SUPABASE_SERVICE_ROLE_KEY não configurada.')};
  return {ok: true, admin, staff, ctx: ctxFrom(name => request.headers.get(name))};
}

export type AuditEntry = {
  category: LogCategory; action: string; reason?: string | null;
  targetUserId?: string | null; targetType?: string | null; targetId?: string | null;
  metadata?: Record<string, unknown>;
};
/** Grava na trilha imutável. Falha de log não derruba a ação, mas fica no console do servidor. */
export async function audit(admin: SupabaseClient | null, staff: Pick<Staff, 'id' | 'email'> | null, ctx: Ctx | null, entry: AuditEntry) {
  if (!admin) return;
  const retention = entry.category === 'security_access' ? new Date(Date.now() + ACCESS_LOG_MONTHS * 30.5 * 86_400_000).toISOString() : null;
  try {
  const {error} = await admin.from('audit_logs').insert({
    category: entry.category, action: entry.action, reason: entry.reason?.slice(0, 2000) || null,
    actor_id: staff?.id || null, actor_email: staff?.email || null,
    target_user_id: entry.targetUserId || null, target_type: entry.targetType || null, target_id: entry.targetId || null,
    metadata: entry.metadata || {}, ip_hash: ctx?.ip ? hmac(ctx.ip) : null, user_agent: ctx?.ua || null, retention_until: retention,
  });
  if (error) logDb(`audit_logs (${entry.action})`, error);
  } catch (error) {
    console.error(`[admin] auditoria (${entry.action}) lançou: ${describe(error)}`);
  }
}

/** Aceita UUID, @username ou e-mail e devolve o ID da conta. */
export async function resolveUser(admin: SupabaseClient, ref: unknown): Promise<User | null> {
  const value = typeof ref === 'string' ? ref.trim() : '';
  if (!value) return null;
  if (/^[0-9a-f-]{36}$/i.test(value)) return (await admin.auth.admin.getUserById(value)).data.user ?? null;
  if (value.startsWith('@') || !value.includes('@')) {
    const {data} = await admin.from('profiles').select('id').eq('username', value.replace(/^@/, '').toLowerCase()).maybeSingle();
    return data?.id ? (await admin.auth.admin.getUserById(data.id)).data.user ?? null : null;
  }
  const users = await listUsers(admin);
  return users.find(user => user.email?.toLowerCase() === value.toLowerCase()) ?? null;
}

/** Lista todas as contas do Auth, em páginas de 1.000 (limite de segurança: 20.000). */
export async function listUsers(admin: SupabaseClient, cap = 20_000) {
  const all: User[] = [];
  for (let page = 1; all.length < cap; page++) {
    const {data, error} = await admin.auth.admin.listUsers({page, perPage: 1000});
    if (error) { logDb(`auth.listUsers (página ${page})`, error); break; }
    if (!data?.users?.length) break;
    all.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return all;
}

/**
 * Envolve uma rota /api/admin/*: confere o cargo e, se o handler lançar, responde JSON 500 com a
 * mensagem técnica exata. A mensagem só sai depois do cargo confirmado; antes disso a resposta é genérica.
 */
export function adminHandler<C = unknown>(fn: (request: Request, guard: AdminGuard, context: C) => Promise<Response>) {
  return async (request: Request, context: C): Promise<Response> => {
    const guard = await adminRoute(request, request.method !== 'GET');
    if (!guard.ok) return guard.response;
    try {
      return await fn(request, guard, context);
    } catch (error) {
      const {captureAdminError, errorDetails} = await import('./error-store');
      await captureAdminError(error, new URL(request.url).pathname, 'route');
      const details = errorDetails(error);
      return Response.json({ok: false, message: `Erro no servidor: ${details.message}`, technical: details}, {status: 500, headers: noStore});
    }
  };
}
