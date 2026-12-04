'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {AnimatePresence,LayoutGroup,motion} from 'motion/react';
import {supabase} from '../../lib/supabase';
import {spring} from './stagger';

type Mode = 'login' | 'signup';
function authMessage(code?: string) {
  switch (code) {
    case 'invalid_credentials': return 'E-mail ou senha incorretos. Confira e tente novamente.';
    case 'email_not_confirmed': return 'Confirme seu e-mail antes de entrar. Confira também a caixa de spam.';
    case 'user_already_exists': return 'Já existe uma conta com esse e-mail. Entre com sua senha.';
    case 'weak_password': return 'Escolha uma senha mais forte, com pelo menos 8 caracteres.';
    case 'over_email_send_rate_limit': case 'over_request_rate_limit': return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    case 'signup_disabled': return 'O cadastro está temporariamente indisponível.';
    default: return 'Não foi possível concluir. Confira os dados e tente novamente.';
  }
}

export default function AuthCard() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [signupMessage, setSignupMessage] = useState('');
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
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
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace('/feed');
    });
    if (new URLSearchParams(window.location.search).get('auth_error')) setMessage('O link de confirmação expirou ou não é válido. Tente entrar ou solicite um novo cadastro.');
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [router]);

  async function authenticate(event: FormEvent, signup = false) {
    event.preventDefault();
    const notify = signup ? setSignupMessage : setMessage;
    if (!supabase) { notify('A conexão está indisponível. Tente novamente mais tarde.'); return; }
    if (signup && !name.trim()) { notify('Informe seu nome.'); return; }
    setBusy(true); notify('');
    try {
      const { data, error } = signup
        ? await supabase.auth.signUp({ email: signupEmail.trim(), password: signupPassword, options: { data: { display_name: name.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback` } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) { notify(authMessage(error.code)); return; }
      if (signup && data.session) {
        void fetch('/api/emails/welcome', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({email: signupEmail.trim(), name: name.trim()}),
          keepalive: true,
        }).catch(() => {});
      }
      setPassword(''); setSignupPassword('');
      if (data.session) { router.replace('/feed'); }
      else notify('Confira seu e-mail para confirmar o cadastro. Depois, entre com sua senha.');
    } catch { notify('Sem conexão no momento. Tente novamente.'); }
    finally { setBusy(false); }
  }

  const locked = busy || checking;
  const fade = {initial: {opacity: 0, y: 10}, animate: {opacity: 1, y: 0}, exit: {opacity: 0, y: -8}, transition: spring};
  return <section className="auth-card" aria-label="Acesso ao Apollux">
    <LayoutGroup id="auth-mode"><div className="auth-switch" role="tablist" aria-label="Escolha como acessar">
      {(['login', 'signup'] as Mode[]).map(value => <button key={value} type="button" role="tab" aria-selected={mode === value} aria-controls="auth-panel" disabled={busy} onClick={() => setMode(value)}>
        {mode === value && <motion.span layoutId="auth-pill" className="auth-pill" transition={spring}/>}
        <span>{value === 'login' ? 'Entrar' : 'Criar conta'}</span>
      </button>)}
    </div></LayoutGroup>
    <div id="auth-panel" role="tabpanel" className="auth-panel">
      <AnimatePresence mode="wait" initial={false}>
        {mode === 'login'
          ? <motion.form key="login" {...fade} onSubmit={event => authenticate(event)} aria-label="Entrar no Apollux">
              <label htmlFor="email">E-mail</label>
              <input id="email" type="email" placeholder="voce@email.com" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} disabled={busy}/>
              <label htmlFor="password">Senha</label>
              <input id="password" type="password" placeholder="Sua senha" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} disabled={busy}/>
              <motion.button className="auth-submit" whileTap={{scale: .97}} disabled={locked || !supabase}>{checking ? 'Preparando seu espaço…' : busy ? 'Entrando…' : 'Entrar no Apollux'}</motion.button>
              {message && <p className="form-message" role="status">{message}</p>}
            </motion.form>
          : <motion.form key="signup" {...fade} onSubmit={event => authenticate(event, true)} aria-label="Criar conta no Apollux">
              <label htmlFor="signup-name">Nome</label>
              <input id="signup-name" placeholder="Como a galera vai te chamar" value={name} onChange={e => setName(e.target.value)} required maxLength={60} autoComplete="nickname" disabled={busy}/>
              <label htmlFor="signup-email">E-mail</label>
              <input id="signup-email" type="email" placeholder="voce@email.com" value={signupEmail} onChange={e => setSignupEmail(e.target.value)} required autoComplete="email" disabled={busy}/>
              <label htmlFor="signup-password">Senha</label>
              <input id="signup-password" type="password" placeholder="Pelo menos 8 caracteres" value={signupPassword} onChange={e => setSignupPassword(e.target.value)} minLength={8} required autoComplete="new-password" disabled={busy}/>
              <motion.button className="auth-submit" whileTap={{scale: .97}} disabled={locked || !supabase}>{busy ? 'Criando conta…' : 'Criar minha conta'}</motion.button>
              {signupMessage && <p className="form-message" role="status">{signupMessage}</p>}
            </motion.form>}
      </AnimatePresence>
      {!supabase && <p className="form-message" role="status">A conexão está temporariamente indisponível.</p>}
    </div>
    <p className="auth-legal">Respeito, privacidade e cuidado com a comunidade fazem parte do Apollux. Leia os <a href="/termos">Termos</a> e a <a href="/privacidade">Privacidade</a>.</p>
  </section>;
}
