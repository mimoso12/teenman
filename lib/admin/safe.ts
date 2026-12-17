/**
 * Rede de segurança do painel /admin: nenhuma consulta derruba a página com erro 500.
 * Toda falha é registrada no console do servidor com a causa exata (código, mensagem, detalhes e dica do Postgres).
 */
import {unstable_rethrow} from 'next/navigation';

/** Texto legível de qualquer erro: PostgrestError, AuthError, Error ou valor solto. */
export function describe(error: unknown): string {
  if (!error) return 'erro desconhecido';
  if (typeof error === 'object') {
    const e = error as {code?: string; message?: string; details?: string; hint?: string; status?: number; name?: string};
    const parts = [e.code && `código ${e.code}`, e.status && `status ${e.status}`, e.message, e.details && `detalhes: ${e.details}`, e.hint && `dica: ${e.hint}`].filter(Boolean);
    if (parts.length) return parts.join(' | ');
  }
  return String(error);
}

/** Loga o `error` devolvido pelo Supabase (que não lança exceção). Devolve true se houve erro. */
export function logDb(label: string, error: unknown) {
  if (!error) return false;
  console.error(`[admin] consulta "${label}" falhou: ${describe(error)}`);
  return true;
}

/**
 * Roda um carregamento e devolve `fallback` se ele lançar. Redirecionamentos e notFound()
 * do Next são relançados (unstable_rethrow), então a blindagem de acesso continua funcionando.
 */
export async function safe<T>(label: string, run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    console.error(`[admin] "${label}" falhou, usando valor vazio: ${describe(error)}`, error instanceof Error ? error.stack : '');
    return fallback;
  }
}
