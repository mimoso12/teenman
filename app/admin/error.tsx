'use client';
import {useEffect} from 'react';
import Link from 'next/link';
import './admin.css';

/** Última rede do /admin: um erro de renderização fica dentro do painel, com a causa no console. */
export default function AdminError({error, reset}: {error: Error & {digest?: string}; reset: () => void}) {
  useEffect(() => { console.error('[admin] erro de renderização', error.digest || '', error); }, [error]);
  return <div className="adm" style={{gridTemplateColumns: '1fr'}}>
    <main className="adm-main">
      <section className="adm-section">
        <header className="adm-head">
          <h1>O painel encontrou um erro</h1>
          <p>Nenhuma ação foi aplicada. A causa exata está no log do servidor{error.digest ? ` (código ${error.digest})` : ''}.</p>
        </header>
        <div className="adm-row">
          <button type="button" className="adm-btn" onClick={reset}>Tentar de novo</button>
          <Link href="/admin" className="adm-btn is-ghost">Voltar ao painel</Link>
        </div>
      </section>
    </main>
  </div>;
}
