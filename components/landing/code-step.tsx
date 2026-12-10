'use client';
import {useEffect,useRef,useState,type ClipboardEvent,type KeyboardEvent} from 'react';
import {motion,useAnimationControls} from 'motion/react';

const size = 6;
type Props = {email: string; retryAfter?: number; notice?: string; busyLabel?: string; onVerified: () => Promise<void> | void};

async function post(path: string, body: unknown) {
  const response = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const data = await response.json().catch(() => ({})) as {ok?: boolean; message?: string; retryAfter?: number};
  return {...data, ok: response.ok && data.ok !== false};
}

/** Etapa de confirmação: 6 caixinhas que avançam sozinhas, colar o código inteiro e reenviar com contagem. */
export default function CodeStep({email, retryAfter = 60, notice = '', busyLabel = 'Entrando…', onVerified}: Props) {
  const [digits, setDigits] = useState<string[]>(Array(size).fill(''));
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(notice), [info, setInfo] = useState('');
  const [wait, setWait] = useState(retryAfter), [verified, setVerified] = useState(false);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const shake = useAnimationControls();

  useEffect(() => { const timer = setTimeout(() => boxes.current[0]?.focus(), 80); return () => clearTimeout(timer); }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function submit(code: string) {
    if (busy || code.length !== size) return;
    setBusy(true); setMessage(''); setInfo('');
    try {
      const result = await post('/api/auth/verify-code', {email, code});
      if (!result.ok) {
        setMessage(result.message || 'Código incorreto. Tente de novo.');
        setDigits(Array(size).fill(''));
        void shake.start({x: [0, -10, 10, -6, 6, 0], transition: {duration: .38}});
        setTimeout(() => boxes.current[0]?.focus(), 0);
        return;
      }
      setVerified(true);
      try { await onVerified(); }
      catch { setMessage('E-mail confirmado! Não deu para entrar agora: feche esta janela e entre com sua senha.'); }
    } catch { setMessage('Sem conexão no momento. Tente novamente.'); }
    finally { setBusy(false); }
  }

  function fill(from: number, raw: string, base = digits) {
    const typed = raw.replace(/\D/g, '');
    if (!typed) return;
    const next = [...base];
    typed.slice(0, size - from).split('').forEach((digit, offset) => { next[from + offset] = digit; });
    setDigits(next); setMessage('');
    const code = next.join('');
    if (code.length === size && !next.includes('')) { boxes.current[size - 1]?.blur(); void submit(code); }
    else boxes.current[Math.min(from + typed.length, size - 1)]?.focus();
  }
  function onKey(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault();
      const next = [...digits]; next[index - 1] = ''; setDigits(next);
      boxes.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) boxes.current[index - 1]?.focus();
    else if (event.key === 'ArrowRight' && index < size - 1) boxes.current[index + 1]?.focus();
  }
  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, size);
    if (pasted) fill(0, pasted, Array(size).fill(''));
  }

  async function resend() {
    if (wait > 0 || busy) return;
    setBusy(true); setMessage(''); setInfo('');
    try {
      const result = await post('/api/auth/send-verification', {email});
      setWait(result.retryAfter || 60);
      if (result.ok) setInfo('Código novo enviado. Confira a caixa de entrada e o spam.');
      else setMessage(result.message || 'Não foi possível reenviar agora.');
      setDigits(Array(size).fill(''));
      boxes.current[0]?.focus();
    } catch { setMessage('Sem conexão no momento. Tente novamente.'); }
    finally { setBusy(false); }
  }

  const code = digits.join('');
  return <div className="code-step">
    <p className="code-lead">Mandamos um código de 6 dígitos para <strong className="forgot-email">{email}</strong>. Ele vale por 15 minutos.</p>
    <motion.div className="code-boxes" role="group" aria-label="Código de verificação" animate={shake}>
      {digits.map((digit, index) => <motion.input key={index} ref={element => { boxes.current[index] = element; }}
        className="code-box" data-filled={digit ? 'true' : undefined} data-verified={verified ? 'true' : undefined}
        inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'} pattern="[0-9]*" maxLength={index === 0 ? size : 1}
        aria-label={`Dígito ${index + 1} de ${size}`} value={digit} disabled={busy || verified}
        animate={digit ? {scale: [1, 1.08, 1]} : {scale: 1}} transition={{duration: .18}}
        onFocus={event => event.currentTarget.select()}
        onChange={event => { const value = event.target.value; if (!value) { const next = [...digits]; next[index] = ''; setDigits(next); } else fill(index, value.slice(-size)); }}
        onKeyDown={event => onKey(event, index)} onPaste={onPaste}/>)}
    </motion.div>
    {message && <p className="form-message" role="alert">{message}</p>}
    {info && !message && <p className="code-info" role="status">{info}</p>}
    <motion.button type="button" className="auth-submit" whileTap={{scale: .97}} disabled={busy || verified || code.length !== size || digits.includes('')} onClick={() => void submit(code)}>
      {verified ? busyLabel : busy ? 'Conferindo…' : 'Confirmar código'}
    </motion.button>
    <button type="button" className="forgot-resend" disabled={wait > 0 || busy || verified} onClick={() => void resend()}>
      {wait > 0 ? `Reenviar código em ${wait}s` : 'Reenviar código'}
    </button>
  </div>;
}
