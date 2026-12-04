'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {motion} from 'motion/react';
import {supabase} from '../../lib/supabase';
import {authMessage} from './auth-messages';
import SignupModal from './signup-modal';
import ForgotPasswordModal from './forgot-password-modal';

export default function AuthCard() {
  const router = useRouter();
  const [signupOpen, setSignupOpen] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    // O link de "Esqueci minha senha" volta para a home (?code=… ou #type=recovery, ou ?error_code=… se expirou).
    // O cliente troca o código pela sessão de recuperação; aqui só encaminhamos para a tela de nova senha.
    const query = new URLSearchParams(window.location.search), hash = new URLSearchParams(window.location.hash.slice(1));
    if (query.get('error_code') || hash.get('error_code')) { router.replace('/redefinir-senha?link=invalido'); return; }
    if (query.get('code') || hash.get('type') === 'recovery') { router.replace('/redefinir-senha'); return; }
    let alive = true;
    // Preserva sessões criadas pelo cliente antigo baseado em localStorage.
    async function restore() {
      try {
        const { data } = await supabase!.auth.getSession();
        if (data.session) { router.replace('/feed'); return; }
        const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0];
        const key = `sb-${project}-auth-token`;
        const legacy = localStorage.getItem(key);
        if (legacy) {
          const tokens = JSON.parse(legacy);
          if (tokens.access_token && tokens.refresh_token) {
            const { error } = await supabase!.auth.setSession(tokens);
            if (!error) { localStorage.removeItem(key); router.replace('/feed'); return; }
          }
        }
      } catch { /* Armazenamento legado indisponível não pode impedir o login. */ }
      finally { if (alive) setChecking(false); }
    }
    void restore();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') router.replace('/redefinir-senha');
      else if (session) router.replace('/feed');
    });
    if (new URLSearchParams(window.location.search).get('auth_error')) setMessage('O link de confirmação expirou ou não é válido. Tente entrar ou solicite um novo cadastro.');
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [router]);

  async function authenticate(event: FormEvent) {
    event.preventDefault();
    if (!supabase) { setMessage('A conexão está indisponível. Tente novamente mais tarde.'); return; }
    setBusy(true); setMessage('');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) { setMessage(authMessage(error.code)); return; }
      setPassword('');
      if (data.session) router.replace('/feed');
    } catch { setMessage('Sem conexão no momento. Tente novamente.'); }
    finally { setBusy(false); }
  }

  const locked = busy || checking;
  return <section className="auth-card" aria-label="Entrar no Apollux">
    <form onSubmit={authenticate} aria-label="Entrar no Apollux">
      <label htmlFor="email">E-mail</label>
      <input id="email" type="email" placeholder="voce@email.com" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} disabled={busy}/>
      <label htmlFor="password">Senha</label>
      <input id="password" type="password" placeholder="Sua senha" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} disabled={busy}/>
      <button type="button" className="auth-forgot" onClick={() => setForgotOpen(true)} disabled={busy} aria-haspopup="dialog">Esqueci minha senha</button>
      <motion.button className="auth-submit" whileTap={{scale: .97}} disabled={locked || !supabase}>{checking ? 'Preparando seu espaço…' : busy ? 'Entrando…' : 'Entrar no Apollux'}</motion.button>
      {message && <p className="form-message" role="status">{message}</p>}
      {!supabase && <p className="form-message" role="status">A conexão está temporariamente indisponível.</p>}
    </form>
    <div className="auth-or" aria-hidden="true"><span/>novo por aqui?<span/></div>
    <motion.button type="button" className="auth-secondary" whileTap={{scale: .97}} disabled={busy} onClick={() => setSignupOpen(true)} aria-haspopup="dialog">Criar nova conta</motion.button>
    <SignupModal open={signupOpen} onClose={() => setSignupOpen(false)}/>
    <ForgotPasswordModal open={forgotOpen} initialEmail={email} onClose={() => setForgotOpen(false)}/>
  </section>;
}
