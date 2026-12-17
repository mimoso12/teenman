'use client';
import {useEffect, useState} from 'react';
import Link from 'next/link';
import './admin.css';

type Captured = {digest: string | null; message: string; stack: string | null; path: string; routeType: string; at: string};
type State = {status: 'loading'} | {status: 'denied'} | {status: 'ok'; message: string; stack: string | null; where: string | null; at: string | null};

/** Em produção o Next esconde a mensagem dos erros de servidor e manda só o digest. */
const GENERIC = /omitted in production|An error occurred in the Server Components render/i;

/**
 * Última rede do /admin. Mostra a mensagem técnica exata, mas só depois que /api/admin/errors
 * confirma que quem vê é da equipe autenticada (401/403 → nenhum detalhe técnico).
 */
export default function AdminError({error, reset}: {error: Error & {digest?: string}; reset: () => void}) {
  const [state, setState] = useState<State>({status: 'loading'});
  useEffect(() => {
    console.error('[admin] erro de renderização', error.digest || '', error);
    let alive = true;
    const url = `/api/admin/errors${error.digest ? `?digest=${encodeURIComponent(error.digest)}` : ''}`;
    fetch(url, {cache: 'no-store'}).then(async response => {
      if (!alive) return;
      if (!response.ok) return setState({status: 'denied'});
      const body = await response.json().catch(() => null) as {errors?: Captured[]} | null;
      const found = error.digest ? body?.errors?.find(item => item.digest === error.digest) : null;
      const clientMessage = error.message && !GENERIC.test(error.message) ? error.message : null;
      setState({
        status: 'ok',
        message: found?.message || clientMessage || 'O servidor não registrou a mensagem deste erro (a instância pode ter reiniciado). Procure o digest no log da Vercel.',
        stack: found?.stack || (clientMessage ? error.stack?.split('\n').slice(0, 8).join('\n') ?? null : null),
        where: found ? `${found.routeType} ${found.path}` : clientMessage ? 'navegador' : null,
        at: found?.at ?? null,
      });
    }).catch(() => alive && setState({status: 'denied'}));
    return () => { alive = false; };
  }, [error]);

  return <div className="adm" style={{gridTemplateColumns: '1fr'}}>
    <main className="adm-main">
      <section className="adm-section">
        <header className="adm-head">
          <h1>O painel encontrou um erro</h1>
          <p>Nenhuma ação foi aplicada.{error.digest ? ` Código ${error.digest}.` : ''}</p>
        </header>
        {state.status === 'loading' && <p className="adm-muted" role="status">Buscando a causa…</p>}
        {state.status === 'ok' && <TechnicalError message={state.message} stack={state.stack} where={state.where} at={state.at}/>}
        <div className="adm-row">
          <button type="button" className="adm-btn" onClick={reset}>Tentar de novo</button>
          <Link href="/admin" className="adm-btn is-ghost">Voltar ao painel</Link>
        </div>
      </section>
    </main>
  </div>;
}

function TechnicalError({message, stack, where, at}: {message: string; stack: string | null; where: string | null; at: string | null}) {
  return <div className="adm-tech" role="alert">
    <p className="adm-tech-label">Mensagem técnica{where ? ` (${where})` : ''}{at ? `, ${new Date(at).toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo'})}` : ''}</p>
    <pre className="adm-tech-msg">{message}</pre>
    {stack && <details className="adm-meta"><summary>Stack</summary><pre>{stack}</pre></details>}
  </div>;
}
