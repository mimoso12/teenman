'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {motion} from 'motion/react';
import {supabase} from '../../lib/supabase';
import {authMessage} from './auth-messages';
import {spring} from './stagger';

type Stage = 'checking' | 'ready' | 'invalid';

export default function ResetPasswordForm() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>('checking');
  const [password, setPassword] = useState(''), [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase) { setStage('invalid'); return; }
    const query = new URLSearchParams(window.location.search), hash = new URLSearchParams(window.location.hash.slice(1));
    if (query.get('link') === 'invalido' || query.get('error_code') || hash.get('error_code')) { setStage('invalid'); return; }
    let alive = true;
    // getSession espera o cliente terminar de trocar o código do e-mail pela sessão de recuperação.
    supabase.auth.getSession()
      .then(({data}) => { if (alive) setStage(current => current === 'ready' ? current : data.session ? 'ready' : 'invalid'); })
      .catch(() => { if (alive) setStage('invalid'); });
    const {data} = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN')) setStage('ready');
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) return setMessage('A nova senha precisa ter pelo menos 8 caracteres.');
    if (password !== confirm) return setMessage('As senhas não são iguais. Digite a mesma senha nos dois campos.');
    if (!supabase) return setMessage('A conexão está indisponível. Tente novamente mais tarde.');
    setBusy(true); setMessage('');
    try {
      const {error} = await supabase.auth.updateUser({password});
      if (error) { setMessage(error.name === 'AuthSessionMissingError' ? authMessage('session_not_found') : authMessage(error.code)); setBusy(false); return; }
      setPassword(''); setConfirm('');
      router.replace('/feed');
    } catch { setMessage('Sem conexão no momento. Tente novamente.'); setBusy(false); }
  }

  return <motion.section className="auth-card reset-card" aria-labelledby="reset-title" initial={{opacity: 0, y: 22}} animate={{opacity: 1, y: 0}} transition={spring}>
    <span className="signup-step-dot reset-dot" aria-hidden="true"/>
    <h1 id="reset-title">{stage === 'invalid' ? 'Link expirado' : 'Crie uma nova senha'}</h1>
    {stage === 'checking' && <p className="reset-sub" role="status">Validando seu link…</p>}
    {stage === 'invalid' && <>
      <p className="reset-sub">Esse link de redefinição expirou, já foi usado ou foi aberto em outro navegador. Peça um novo em <strong>Esqueci minha senha</strong> e abra o e-mail no mesmo navegador.</p>
      <motion.a className="auth-submit reset-back" href="/" whileTap={{scale: .97}}>Voltar para o login</motion.a>
    </>}
    {stage === 'ready' && <>
      <p className="reset-sub">Escolha uma senha com pelo menos 8 caracteres. Depois disso você entra direto no feed.</p>
      <form onSubmit={save} noValidate>
        <label htmlFor="new-password">Nova senha</label>
        <input id="new-password" type="password" placeholder="Pelo menos 8 caracteres" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} autoFocus/>
        <label htmlFor="confirm-password">Confirmar nova senha</label>
        <input id="confirm-password" type="password" placeholder="Digite de novo" autoComplete="new-password" minLength={8} required value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy}/>
        {message && <p className="form-message" role="alert">{message}</p>}
        <motion.button className="auth-submit" whileTap={{scale: .97}} disabled={busy || !password || !confirm}>{busy ? 'Salvando e entrando…' : 'Salvar e entrar no Apollux'}</motion.button>
      </form>
    </>}
  </motion.section>;
}
