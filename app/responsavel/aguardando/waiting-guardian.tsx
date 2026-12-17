'use client';
import {useCallback,useEffect,useId,useState} from 'react';
import {supabase} from '../../../lib/supabase';
import {emailPattern} from '../../../lib/email-check';

/** Adolescente de 13 a 15 anos esperando o responsável autorizar a conta. */
export default function WaitingGuardian() {
  const id = useId();
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [changing, setChanging] = useState(false), [guardianName, setGuardianName] = useState(''), [guardianEmail, setGuardianEmail] = useState('');

  const check = useCallback(async (manual = false) => {
    const {data} = await supabase?.auth.getUser() ?? {data: {user: null}};
    const user = data.user;
    if (!user) { window.location.replace('/'); return; }
    if (user.app_metadata?.guardian_status !== 'pending') { await supabase?.auth.refreshSession().catch(() => undefined); window.location.replace('/feed'); return; }
    setReady(true);
    if (manual) setMessage('Ainda não foi autorizada. Peça para seu responsável abrir o e-mail do Apollux.');
  }, []);
  useEffect(() => {
    void check();
    const timer = setInterval(() => void check(), 20_000);
    return () => clearInterval(timer);
  }, [check]);

  async function resend() {
    if (busy) return;
    if (changing && (guardianName.trim().split(' ').length < 2 || !emailPattern.test(guardianEmail.trim()))) { setMessage('Informe nome completo e e-mail válidos do responsável.'); return; }
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/guardian/resend', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(changing ? {guardianName: guardianName.trim(), guardianEmail: guardianEmail.trim().toLowerCase()} : {})});
      const result = await response.json().catch(() => ({})) as {ok?: boolean; message?: string; email?: string};
      setMessage(result.ok ? `Enviamos de novo para ${result.email}. Confira também a caixa de spam.` : result.message || 'Não deu para reenviar agora.');
      if (result.ok) setChanging(false);
    } catch { setMessage('Sem conexão. Tente de novo.'); }
    finally { setBusy(false); }
  }
  async function leave() {
    await supabase?.auth.signOut().catch(() => undefined);
    window.location.replace('/');
  }

  return <div className="legal-page">
    <header className="legal-top"><span className="legal-brand">Apollux</span><button type="button" className="legal-jump" onClick={() => void leave()}>Sair</button></header>
    <div className="flow-wrap">
      <section className="flow-card flow-form" aria-labelledby={id + '-title'} aria-busy={!ready}>
        <span className="flow-pulse" aria-hidden="true"/>
        <p className="legal-kicker">Aguardando autorização</p>
        <h1 id={id + '-title'}>Quase lá. Falta seu responsável.</h1>
        <p>Como você tem menos de 16 anos, a lei (ECA Digital, art. 24) pede que sua conta fique vinculada a um responsável legal. Mandamos um e-mail para ele com um link para autorizar. Assim que ele aprovar, você entra.</p>
        <div className="flow-actions">
          <button type="button" className="legal-accept-go" onClick={() => void check(true)} disabled={busy}>Já autorizou, entrar</button>
          <button type="button" className="legal-decline" onClick={() => void resend()} disabled={busy}>{busy ? 'Enviando…' : changing ? 'Enviar para este responsável' : 'Reenviar e-mail'}</button>
        </div>
        {!changing ? <button type="button" className="flow-textbtn" onClick={() => setChanging(true)}>Errou o e-mail? Trocar responsável</button> : <div className="age-guardian">
          <label htmlFor={id + '-gname'}>Nome completo do responsável</label>
          <input id={id + '-gname'} value={guardianName} onChange={e => setGuardianName(e.target.value)} maxLength={80} autoComplete="off"/>
          <label htmlFor={id + '-gmail'}>E-mail do responsável</label>
          <input id={id + '-gmail'} type="email" value={guardianEmail} onChange={e => setGuardianEmail(e.target.value)} autoComplete="off"/>
        </div>}
        {message && <p className="flow-message" role="status">{message}</p>}
      </section>
    </div>
  </div>;
}
