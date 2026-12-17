'use client';
import {useEffect,useState} from 'react';
import {LegalContent,MIN_AGE,TERMS_UPDATED} from '../../../components/legal/legal-content';
import {termsMetadata} from '../../../lib/terms-consent';
import {supabase} from '../../../lib/supabase';

/**
 * Conta nova criada pelo login social (Google, Discord ou Twitch) sem passar pelo modal de cadastro:
 * antes do feed, a pessoa lê os Termos até o fim e aceita, ou desiste e sai.
 */
export default function AcceptTerms() {
  const [reachedEnd, setReachedEnd] = useState(false), [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 8 || window.scrollY >= max - 120) setReachedEnd(true);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  async function accept() {
    if (!supabase || !checked || busy) return;
    setBusy(true); setMessage('');
    const {error} = await supabase.auth.updateUser({data: termsMetadata()});
    if (error) { setBusy(false); setMessage(`Não foi possível registrar seu aceite. Tente de novo. (${error.message})`); return; }
    window.location.replace('/feed');
  }
  async function decline() {
    setBusy(true);
    await supabase?.auth.signOut().catch(() => undefined);
    window.location.replace('/?auth_error=terms_declined');
  }

  return <div className="legal-page">
    <header className="legal-top"><span className="legal-brand">Apollux</span><span className="legal-kicker" style={{margin: 0}}>Último passo</span></header>
    <div className="legal-hero">
      <p className="legal-kicker">Atualizado em {TERMS_UPDATED}</p>
      <h1>Antes de entrar, <em>leia isso</em></h1>
      <p>Sua conta foi criada pelo login social. Para usar o Apollux, leia os Termos e a Política de Privacidade até o fim e confirme o aceite.</p>
    </div>
    <div className="legal-grid is-single"><main><LegalContent/></main></div>
    <div className="legal-accept-bar" role="region" aria-label="Aceite dos Termos">
      <label className={`legal-accept-check${reachedEnd ? '' : ' is-locked'}`}>
        <input type="checkbox" checked={checked} disabled={!reachedEnd || busy} onChange={event => setChecked(event.target.checked)}/>
        <span>{reachedEnd ? `Li e concordo com os Termos de Uso e a Política de Privacidade e declaro ter ${MIN_AGE} anos ou mais.` : 'Role até o fim do documento para liberar o aceite.'}</span>
      </label>
      <div className="legal-accept-actions">
        <button type="button" className="legal-decline" onClick={() => void decline()} disabled={busy}>Não aceito, sair</button>
        <button type="button" className="legal-accept-go" onClick={() => void accept()} disabled={!checked || busy || !supabase}>{busy ? 'Registrando…' : 'Aceitar e entrar'}</button>
      </div>
      {message && <p className="form-message" role="alert">{message}</p>}
    </div>
  </div>;
}
