'use client';
import {useState} from 'react';
import {LegalContent,TERMS_VERSION} from '../../components/legal/legal-content';

type Minor = {name: string; username: string; age: number | null; email: string};

/** Autorizar, recusar ou (depois) desvincular e encerrar a conta do adolescente. */
export default function GuardianDecision({token, status, guardianName, minor, confirmedAt}: {token: string; status: 'pending' | 'confirmed'; guardianName: string; minor: Minor; confirmedAt: string | null}) {
  const [state, setState] = useState<'pending' | 'confirmed' | 'deleted'>(status);
  const [declaration, setDeclaration] = useState(false), [terms, setTerms] = useState(false), [confirmEnd, setConfirmEnd] = useState(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');

  async function send(action: 'confirm' | 'deny' | 'revoke') {
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/guardian/respond', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({token, action, declaration, acceptedTerms: TERMS_VERSION})});
      const result = await response.json().catch(() => ({})) as {ok?: boolean; status?: string; message?: string};
      if (!response.ok || !result.ok) { setMessage(result.message || 'Não deu certo agora. Tente de novo.'); return; }
      setState(result.status === 'confirmed' ? 'confirmed' : 'deleted');
    } catch { setMessage('Sem conexão. Tente de novo.'); }
    finally { setBusy(false); }
  }

  const first = guardianName.split(' ')[0];
  const who = <><strong>{minor.name}</strong>{minor.username && <> (@{minor.username})</>}</>;

  if (state === 'deleted') return <div className="legal-page"><div className="flow-wrap"><section className="flow-card">
    <p className="legal-kicker">Conta encerrada</p>
    <h1>Pronto, {first}.</h1>
    <p>A conta de {who} foi excluída, junto com o perfil, as publicações e os dados ligados a ela. Ninguém mais consegue entrar nela.</p>
  </section></div></div>;

  return <div className="legal-page">
    <header className="legal-top"><span className="legal-brand">Apollux</span><span className="legal-kicker" style={{margin: 0}}>Área do responsável</span></header>
    <div className="flow-wrap">
      <section className="flow-card" aria-labelledby="guardian-title">
        <p className="legal-kicker">{state === 'confirmed' ? 'Vínculo ativo' : 'Pedido de autorização'}</p>
        <h1 id="guardian-title">{state === 'confirmed' ? `Você é responsável por ${minor.name}.` : `Olá, ${first}.`}</h1>
        {state === 'pending'
          ? <p>{who}{minor.age !== null && <>, {minor.age} anos,</>} quer criar uma conta no Apollux e indicou você como responsável legal. Pela Lei nº 15.211/2025 (ECA Digital, art. 24), contas de menores de 16 anos só funcionam vinculadas a um responsável.</p>
          : <p>A conta de {who} está vinculada a você{confirmedAt && <> desde {new Date(confirmedAt).toLocaleDateString('pt-BR')}</>}. Guarde este link: é por ele que você gerencia o vínculo.</p>}
        <ul className="flow-list">
          <li>O Apollux é uma rede para conversar sobre música, filmes, séries, games e livros.</li>
          <li>Não exibimos publicidade nem criamos perfis comportamentais de adolescentes (ECA Digital, arts. 22 e 26).</li>
          <li>Você pode pedir acesso, correção ou exclusão dos dados pelo <a href="mailto:contato@apollux.com.br">contato@apollux.com.br</a>.</li>
          <li>Pelo link deste e-mail, você pode desvincular e encerrar a conta a qualquer momento.</li>
        </ul>
      </section>
    </div>
    {state === 'pending' && <div className="legal-grid is-single"><main><LegalContent/></main></div>}
    <div className="legal-accept-bar" role="region" aria-label="Decisão do responsável">
      {state === 'pending' ? <>
        <label className="legal-accept-check"><input type="checkbox" checked={declaration} onChange={e => setDeclaration(e.target.checked)} disabled={busy}/><span>Declaro que sou mãe, pai ou responsável legal de {minor.name} e tenho 18 anos ou mais.</span></label>
        <label className="legal-accept-check"><input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} disabled={busy}/><span>Li os Termos de Uso e a Política de Privacidade e autorizo o tratamento dos dados de {minor.name} nas condições descritas (LGPD, art. 14).</span></label>
        <div className="legal-accept-actions">
          <button type="button" className="legal-decline" onClick={() => void send('deny')} disabled={busy}>Recusar e excluir</button>
          <button type="button" className="legal-accept-go" onClick={() => void send('confirm')} disabled={!declaration || !terms || busy}>{busy ? 'Registrando…' : 'Autorizar conta'}</button>
        </div>
      </> : <>
        <label className="legal-accept-check"><input type="checkbox" checked={confirmEnd} onChange={e => setConfirmEnd(e.target.checked)} disabled={busy}/><span>Quero desvincular e encerrar a conta de {minor.name}. Essa ação apaga a conta e não pode ser desfeita.</span></label>
        <div className="legal-accept-actions">
          <button type="button" className="legal-decline is-danger" onClick={() => void send('revoke')} disabled={!confirmEnd || busy}>{busy ? 'Encerrando…' : 'Desvincular e encerrar conta'}</button>
        </div>
      </>}
      {message && <p className="form-message" role="alert">{message}</p>}
    </div>
  </div>;
}
