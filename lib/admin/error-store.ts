/**
 * Erros do servidor no /admin e em /api/admin/*, guardados com o digest que o Next manda ao navegador.
 * Em produção o error.tsx só recebe uma mensagem genérica + digest; a equipe busca aqui a mensagem real
 * por /api/admin/errors (rota que exige cargo de equipe).
 *
 * Guardado em memória (mesma instância) e em audit_logs (outras instâncias serverless), por 6 meses.
 */
import {verificationAdmin} from '../email-verification';
import {describe} from './safe';

export type CapturedError = {digest: string | null; message: string; stack: string | null; path: string; routeType: string; at: string};
type Store = {items: CapturedError[]};
const store = ((globalThis as {__apolluxAdminErrors?: Store}).__apolluxAdminErrors ??= {items: []});

export const isAdminPath = (path: string) => /^\/(api\/)?admin(\/|\?|$)/.test(path);

export function errorDetails(error: unknown) {
  const message = error instanceof Error ? error.message || error.name : describe(error);
  const stack = error instanceof Error && error.stack ? error.stack.split('\n').slice(0, 8).join('\n') : null;
  const digest = typeof error === 'object' && error !== null && 'digest' in error ? String((error as {digest: unknown}).digest) : null;
  return {message: message.slice(0, 2000), stack, digest};
}

export async function captureAdminError(error: unknown, path: string, routeType: string) {
  const details = errorDetails(error);
  const item: CapturedError = {...details, path: path.slice(0, 300), routeType, at: new Date().toISOString()};
  store.items.unshift(item);
  store.items.length = Math.min(store.items.length, 50);
  console.error(`[admin] erro em ${routeType} ${item.path}${item.digest ? ` (digest ${item.digest})` : ''}: ${item.message}`);
  const admin = verificationAdmin();
  if (!admin) return;
  try {
    const {error: dbError} = await admin.from('audit_logs').insert({
      category: 'security_access', action: 'admin.error', target_type: 'digest', target_id: item.digest,
      reason: item.message, metadata: {stack: item.stack, path: item.path, route_type: routeType},
      retention_until: new Date(Date.now() + 183 * 86_400_000).toISOString(),
    });
    if (dbError) console.error(`[admin] não deu para gravar o erro em audit_logs: ${describe(dbError)}`);
  } catch (dbError) {
    console.error(`[admin] não deu para gravar o erro em audit_logs: ${describe(dbError)}`);
  }
}

/** Busca o erro pelo digest: primeiro na memória, depois em audit_logs. */
export async function findAdminError(digest: string | null): Promise<CapturedError[]> {
  const local = digest ? store.items.filter(item => item.digest === digest) : store.items.slice(0, 10);
  if (local.length) return local;
  const admin = verificationAdmin();
  if (!admin) return [];
  try {
    let query = admin.from('audit_logs').select('created_at,target_id,reason,metadata').eq('action', 'admin.error').order('created_at', {ascending: false}).limit(10);
    if (digest) query = query.eq('target_id', digest);
    const {data, error} = await query;
    if (error) { console.error(`[admin] leitura de erros em audit_logs: ${describe(error)}`); return []; }
    return (data || []).map(row => ({
      digest: row.target_id ?? null, message: String(row.reason ?? ''), stack: (row.metadata as {stack?: string} | null)?.stack ?? null,
      path: String((row.metadata as {path?: string} | null)?.path ?? ''), routeType: String((row.metadata as {route_type?: string} | null)?.route_type ?? ''), at: row.created_at,
    }));
  } catch (error) {
    console.error(`[admin] leitura de erros lançou: ${describe(error)}`);
    return [];
  }
}
