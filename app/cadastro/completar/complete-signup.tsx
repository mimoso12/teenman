'use client';
import {useEffect,useId,useState} from 'react';
import AgeFields,{ageError,agePayload,emptyAge,groupOf,type AgeValue} from '../../../components/legal/age-fields';
import {LegalContent,TERMS_UPDATED,TERMS_VERSION} from '../../../components/legal/legal-content';
import {rememberTermsConsent,TERMS_COOKIE} from '../../../lib/terms-consent';
import {supabase} from '../../../lib/supabase';

/**
 * Quem entrou pelo login social (Google, Discord ou Twitch) completa aqui o que a lei pede
 * antes do feed: data de nascimento, aceite dos Termos e, de 13 a 15 anos, o responsável legal.
 */
export default function CompleteSignup() {
  const id = useId();
  const [email, setEmail] = useState('');
  const [age, setAge] = useState<AgeValue>(emptyAge);
  const [reachedEnd, setReachedEnd] = useState(false), [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [blocked, setBlocked] = useState('');

  useEffect(() => {
    void supabase?.auth.getUser().then(({data}) => { if (!data.user) window.location.replace('/'); else setEmail(data.user.email || ''); });
    // Já leu e aceitou no modal de cadastro antes de ir para o provedor.
    if (document.cookie.split('; ').includes(`${TERMS_COOKIE}=${TERMS_VERSION}`)) { setReachedEnd(true); setChecked(true); }
    const onScroll = () => {
      const doc = document.getElementById('completar-termos');
      if (doc && doc.getBoundingClientRect().bottom <= window.innerHeight + 80) setReachedEnd(true);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  async function submit() {
    if (busy) return;
    const problem = ageError(age, email);
    if (problem) { setMessage(problem); return; }
    if (!checked) { setMessage('Leia os Termos até o fim e marque o aceite.'); return; }
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/account/complete', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({acceptedTerms: TERMS_VERSION, ...agePayload(age)})});
      const result = await response.json().catch(() => ({})) as {ok?: boolean; code?: string; message?: string; gate?: string | null};
      if (result.code === 'age_blocked' || result.code === 'signup_blocked') { rememberTermsConsent(false); await supabase?.auth.signOut().catch(() => undefined); setBlocked(result.message || ''); return; }
      if (!response.ok || !result.ok) { setMessage(result.message || 'Não foi possível concluir agora. Tente de novo.'); return; }
      rememberTermsConsent(false);
      await supabase?.auth.refreshSession().catch(() => undefined);
      window.location.replace(result.gate === 'guardian' ? '/responsavel/aguardando' : '/feed');
    } catch { setMessage('Sem conexão. Tente de novo.'); }
    finally { setBusy(false); }
  }
  async function leave() {
    await supabase?.auth.signOut().catch(() => undefined);
    window.location.replace('/');
  }

  if (blocked) return <div className="legal-page"><div className="flow-wrap"><section className="flow-card">
    <p className="legal-kicker">Conta não criada</p>
    <h1>Ainda não dá.</h1>
    <p>{blocked}</p>
    <p className="flow-muted">Os dados recebidos do login social foram apagados.</p>
    <a className="legal-accept-go flow-link" href="/">Voltar ao início</a>
  </section></div></div>;

  const linked = groupOf(age) === 'teen_linked';
  return <div className="legal-page">
    <header className="legal-top"><span className="legal-brand">Apollux</span><button type="button" className="legal-jump" onClick={() => void leave()}>Sair</button></header>
    <div className="legal-hero">
      <p className="legal-kicker">Último passo</p>
      <h1>Falta <em>pouco</em></h1>
      <p>Sua conta foi criada pelo login social. A lei pede sua data de nascimento e o seu aceite dos Termos antes de liberar o Apollux.</p>
    </div>
    <div className="flow-wrap">
      <form className="flow-card flow-form" onSubmit={event => { event.preventDefault(); void submit(); }} noValidate>
        <AgeFields id={id} value={age} onChange={setAge} disabled={busy}/>
      </form>
    </div>
    <div className="legal-grid is-single" id="completar-termos"><main><p className="legal-kicker">Termos de Uso e Política de Privacidade · {TERMS_UPDATED}</p><LegalContent/></main></div>
    <div className="legal-accept-bar" role="region" aria-label="Aceite dos Termos">
      <label className={`legal-accept-check${reachedEnd ? '' : ' is-locked'}`}>
        <input type="checkbox" checked={checked} disabled={!reachedEnd || busy} onChange={event => setChecked(event.target.checked)}/>
        <span>{reachedEnd ? 'Li e concordo com os Termos de Uso e a Política de Privacidade do Apollux.' : 'Role até o fim dos Termos para liberar o aceite.'}</span>
      </label>
      <div className="legal-accept-actions">
        <button type="button" className="legal-decline" onClick={() => void leave()} disabled={busy}>Não aceito, sair</button>
        <button type="button" className="legal-accept-go" onClick={() => void submit()} disabled={!checked || busy || !supabase}>{busy ? 'Salvando…' : linked ? 'Pedir autorização' : 'Aceitar e entrar'}</button>
      </div>
      {message && <p className="form-message" role="alert">{message}</p>}
    </div>
  </div>;
}
