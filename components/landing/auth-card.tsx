'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {motion} from 'motion/react';
import {supabase} from '../../lib/supabase';
import {authMessage} from './auth-messages';
import SignupModal from './signup-modal';
import ForgotPasswordModal from './forgot-password-modal';
import {SIGNUP_EVENT} from './signup-event';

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
    // Links de e-mail do Supabase voltam para a home: ?code=… (PKCE), #access_token=… (implícito) ou ?error_code=… (expirado).
    // O cliente troca o código sozinho e avisa o tipo pelo evento: PASSWORD_RECOVERY vai para /redefinir-senha, SIGNED_IN para o feed.
    const query = new URLSearchParams(window.location.search), hash = new URLSearchParams(window.location.hash.slice(1));
    const callback = Boolean(query.get('code') || hash.get('access_token'));
    const linkFailed = Boolean(query.get('error_code') || hash.get('error_code'));
    if (linkFailed) {
      setMessage('Esse link expirou ou já foi usado. Para redefinir a senha, peça um novo em "Esqueci minha senha"; se era a confirmação do cadastro, tente entrar com sua senha.');
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    let alive = true, routed = false;
    const go = (path: string) => { if (routed) return; routed = true; router.replace(path); };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') go('/redefinir-senha');
      // Durante a troca do código, a sessão inicial ainda não diz se é recuperação: espera o evento definitivo.
      else if (session && (!callback || event === 'SIGNED_IN')) go('/feed');
    });
    // Preserva sessões criadas pelo cliente antigo baseado em localStorage.
    async function restore() {
      try {
        const { data } = await supabase!.auth.getSession();
        if (callback) {
          if (!data.session) { if (alive) setMessage('Esse link expirou, já foi usado ou foi aberto em outro navegador. Peça um novo e abra o e-mail neste navegador.'); return; }
          // O evento chega logo após a troca; se a assinatura perdeu o evento, segue para o feed.
          setTimeout(() => { if (alive) go('/feed'); }, 2500);
          return;
        }
        if (data.session) { go('/feed'); return; }
        const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0];
        const key = `sb-${project}-auth-token`;
        const legacy = localStorage.getItem(key);
        if (legacy) {
          const tokens = JSON.parse(legacy);
          if (tokens.access_token && tokens.refresh_token) {
            const { error } = await supabase!.auth.setSession(tokens);
            if (!error) { localStorage.removeItem(key); go('/feed'); return; }
          }
        }
      } catch { /* Armazenamento legado indisponível não pode impedir o login. */ }
      finally { if (alive) setChecking(false); }
    }
    void restore();
    if (query.get('auth_error')) setMessage('Não deu para concluir a confirmação neste navegador. Se você abriu o link em outro aparelho, seu e-mail provavelmente já foi confirmado: entre com sua senha.');
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [router]);

  // Os cards da vitrine (Salas ao vivo, Cultura pop) abrem o cadastro por este evento.
  useEffect(() => {
    const open = () => setSignupOpen(true);
    window.addEventListener(SIGNUP_EVENT, open);
    return () => window.removeEventListener(SIGNUP_EVENT, open);
  }, []);

  async function authenticate(event: FormEvent) {
    event.preventDefault();
    if (!supabase) { setMessage('A conexão está indisponível. Tente novamente mais tarde.'); return; }
    setBusy(true); setMessage('');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) { setMessage(error.name === 'AuthRetryableFetchError' || error.status === 0 ? 'Sem conexão com o servidor de contas. Confira sua internet e tente novamente.' : authMessage(error.code)); return; }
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
