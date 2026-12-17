'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {X} from 'lucide-react';
import {supabase} from '../../lib/supabase';
import {authMessage} from './auth-messages';
import SignupModal from './signup-modal';
import CodeStep from './code-step';
import OAuthButton from './oauth-button';
import {spring} from './stagger';
import ForgotPasswordModal from './forgot-password-modal';
import {SIGNUP_EVENT} from './signup-event';

// Navegação completa ao entrar: o servidor renderiza o feed já com os cookies novos da sessão
// (sem reaproveitar do cache do roteador um redirecionamento antigo de /feed para /).
const enter = (path: string) => window.location.replace(path);

export default function AuthCard() {
  const [signupOpen, setSignupOpen] = useState(false);
  // Com o cadastro aberto, quem leva ao feed é o modal (depois de salvar capa e foto), não o listener abaixo.
  const signupActive = useRef(false);
  useEffect(() => { signupActive.current = signupOpen; }, [signupOpen]);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(true);
  const [verifying, setVerifying] = useState<{retryAfter: number; notice: string} | null>(null);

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
    const go = (path: string) => { if (routed) return; routed = true; enter(path); };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') go('/redefinir-senha');
      // Só um login novo navega daqui. A sessão inicial (INITIAL_SESSION) é conferida no servidor em restore():
      // um cookie vencido entrava aqui, o proxy devolvia para "/" e a trava `routed` impedia novas tentativas.
      else if (session && event === 'SIGNED_IN' && !signupActive.current) go('/feed');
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
        if (data.session) {
          // Confere a sessão com o Auth (como o proxy faz). Válida: feed. Vencida: limpa os cookies velhos para não ficar em vaivém.
          const checked = await supabase!.auth.getUser();
          if (checked.data.user) { go('/feed'); return; }
          if (checked.error?.status && checked.error.status < 500) await supabase!.auth.signOut({ scope: 'local' });
        }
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
    const authError = query.get('auth_error');
    if (authError) {
      setMessage(authError === 'age_blocked' ? 'O Apollux é para quem tem 13 anos ou mais. A conta não foi criada e os dados foram apagados.'
        : authError === 'terms_declined' ? 'Tudo bem. Sem aceitar os Termos não dá para usar o Apollux. Se mudar de ideia, é só entrar de novo.'
        : authError === 'oauth_cancelled' ? 'Login com Google cancelado. Tente de novo quando quiser.'
        : authError === 'oauth' ? 'O Google não concluiu o login. Tente de novo ou entre com e-mail e senha.'
        : 'Não deu para concluir o login neste navegador. Se você abriu o link em outro aparelho, tente entrar de novo por aqui.');
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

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
      if (error?.code === 'email_not_confirmed') {
        // Conta sem confirmação: manda um código novo e abre a etapa dos 6 dígitos.
        const response = await fetch('/api/auth/send-verification', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) });
        const result = await response.json().catch(() => ({})) as { retryAfter?: number; message?: string };
        setVerifying({ retryAfter: result.retryAfter ?? 60, notice: response.ok ? '' : result.message || '' });
        return;
      }
      if (error) { setMessage(error.name === 'AuthRetryableFetchError' || error.status === 0 ? 'Sem conexão com o servidor de contas. Confira sua internet e tente novamente.' : authMessage(error.code)); return; }
      setPassword('');
      if (data.session) enter('/feed');
    } catch { setMessage('Sem conexão no momento. Tente novamente.'); }
    finally { setBusy(false); }
  }

  async function afterVerified() {
    const { data, error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.session) { setVerifying(null); setMessage(`E-mail confirmado! ${error ? authMessage(error.code) : 'Entre com sua senha.'}`); return; }
    setPassword('');
    enter('/feed');
  }

  const locked = busy || checking;
  return <section className="auth-card" aria-label="Entrar no Apollux">
    <div className="auth-oauth-row is-compact">
      <OAuthButton provider="google" compact disabled={locked} onError={setMessage}/>
      <OAuthButton provider="discord" compact disabled={locked} onError={setMessage}/>
      <OAuthButton provider="twitch" compact disabled={locked} onError={setMessage}/>
    </div>
    <p className="auth-legal-note">Para ter conta é preciso ter <strong>13 anos ou mais</strong>. De 13 a 15 anos, a conta fica vinculada a um responsável legal, que autoriza por e-mail (<a href="/termos#idade" target="_blank" rel="noreferrer">ECA Digital</a>). Artistas mirins com menos de 13 anos só por conta de <a href="/termos#artistas" target="_blank" rel="noreferrer">Empresa ou do responsável</a>, operada por adulto. O palco ao vivo pede comprovação de idade. Ao criar a conta, você lê e aceita os <a href="/termos" target="_blank" rel="noreferrer">Termos e a Privacidade</a>.</p>
    <div className="auth-or" aria-hidden="true"><span/>ou com e-mail<span/></div>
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
    <AnimatePresence>{verifying && <motion.div className="signup-backdrop" initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} onMouseDown={event => { if (event.target === event.currentTarget) setVerifying(null); }}>
      <motion.div className="signup-panel forgot-panel" role="dialog" aria-modal="true" aria-labelledby="verify-title" initial={{opacity: 0, y: 26, scale: .97}} animate={{opacity: 1, y: 0, scale: 1}} exit={{opacity: 0, y: 16, scale: .98}} transition={spring}>
        <header className="signup-head">
          <span className="signup-step-dot" aria-hidden="true"/>
          <div><h2 id="verify-title">Confirme seu e-mail</h2><p>Falta só isso para entrar</p></div>
          <button type="button" className="signup-icon" aria-label="Fechar" onClick={() => setVerifying(null)}><X size={18}/></button>
        </header>
        <div className="signup-body"><CodeStep email={email.trim()} retryAfter={verifying.retryAfter} notice={verifying.notice} onVerified={afterVerified}/></div>
      </motion.div>
    </motion.div>}</AnimatePresence>
  </section>;
}
