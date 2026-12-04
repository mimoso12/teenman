'use client';
import {useCallback,useEffect,useId,useRef,useState,type FormEvent} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {X} from 'lucide-react';
import {supabase} from '../../lib/supabase';
import {authMessage} from './auth-messages';
import {spring} from './stagger';

const RESET_REDIRECT = 'https://apollux.com.br';

export default function ForgotPasswordModal({open, initialEmail, onClose}: {open: boolean; initialEmail: string; onClose: () => void}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [email, setEmail] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [sentTo, setSentTo] = useState('');

  // Ao abrir, recomeça do zero com o e-mail já digitado no login.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { setEmail(initialEmail.trim()); setMessage(''); setSentTo(''); }
  }

  const close = useCallback(() => { if (!busy) onClose(); }, [busy, onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => panel.current?.querySelector<HTMLElement>('input,button.auth-submit')?.focus(), 60);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { clearTimeout(timer); document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; previous?.focus?.(); };
  }, [open, close]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    if (!address) return setMessage('Informe o e-mail da sua conta.');
    if (!supabase) return setMessage('A conexão está indisponível. Tente novamente mais tarde.');
    setBusy(true); setMessage('');
    try {
      const {error} = await supabase.auth.resetPasswordForEmail(address, {redirectTo: RESET_REDIRECT});
      if (error) { setMessage(error.name === 'AuthRetryableFetchError' || error.status === 0 ? 'Sem conexão com o servidor de contas. Tente novamente.' : authMessage(error.code)); return; }
      setSentTo(address);
    } catch { setMessage('Sem conexão no momento. Tente novamente.'); }
    finally { setBusy(false); }
  }

  return <AnimatePresence>{open && <motion.div className="signup-backdrop" initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
    <motion.div ref={panel} className="signup-panel forgot-panel" role="dialog" aria-modal="true" aria-labelledby={id + '-title'} initial={{opacity: 0, y: 26, scale: .97}} animate={{opacity: 1, y: 0, scale: 1}} exit={{opacity: 0, y: 16, scale: .98}} transition={spring}>
      <header className="signup-head">
        <span className="signup-step-dot" aria-hidden="true"/>
        <div><h2 id={id + '-title'}>{sentTo ? 'Link enviado' : 'Esqueceu a senha?'}</h2><p>{sentTo ? 'Confira sua caixa de entrada' : 'A gente te manda um link para criar outra'}</p></div>
        <button type="button" className="signup-icon" aria-label="Fechar" disabled={busy} onClick={close}><X size={18}/></button>
      </header>
      <div className="signup-body">
        <AnimatePresence mode="wait" initial={false}>
          {sentTo ? <motion.div key="sent" className="signup-done" initial={{opacity: 0, x: 36}} animate={{opacity: 1, x: 0}} exit={{opacity: 0, x: -36}} transition={spring}>
              <p role="status">Se existir uma conta com <strong className="forgot-email">{sentTo}</strong>, o link para redefinir a senha já está a caminho. Abra o e-mail <strong>neste mesmo navegador</strong> e confira também o spam.</p>
              <motion.button type="button" className="auth-submit" whileTap={{scale: .97}} onClick={onClose}>Voltar para o login</motion.button>
              <button type="button" className="forgot-resend" onClick={() => setSentTo('')}>Usar outro e-mail</button>
            </motion.div>
          : <motion.form key="ask" className="signup-fields" initial={{opacity: 0, x: -36}} animate={{opacity: 1, x: 0}} exit={{opacity: 0, x: 36}} transition={spring} onSubmit={send} noValidate>
              <label htmlFor={id + '-email'}>E-mail da conta</label>
              <input id={id + '-email'} type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="voce@email.com" required disabled={busy}/>
              {message && <p className="form-message" role="alert">{message}</p>}
              <motion.button className="auth-submit" whileTap={{scale: .97}} disabled={busy || !supabase || !email.trim()}>{busy ? 'Enviando link…' : 'Enviar link de redefinição'}</motion.button>
            </motion.form>}
        </AnimatePresence>
      </div>
    </motion.div>
  </motion.div>}</AnimatePresence>;
}
