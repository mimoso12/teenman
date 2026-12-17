'use client';
import {useEffect,useRef,useState} from 'react';
import {motion} from 'motion/react';
import {ArrowLeft} from 'lucide-react';
import {LegalContent,TERMS_UPDATED} from '../legal/legal-content';
import {spring} from './stagger';

/**
 * Leitura obrigatória dos Termos dentro do cadastro: o "Li e concordo" só libera
 * depois que a pessoa rola o documento até o fim.
 */
export default function TermsReader({read, onAgree, onClose}: {read: boolean; onAgree: () => void; onClose: () => void}) {
  const scroller = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [progress, setProgress] = useState(read ? 1 : 0);
  const reachedEnd = read || progress >= 0.985;

  function measure() {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setProgress(value => Math.max(value, max <= 4 ? 1 : el.scrollTop / max));
  }
  useEffect(() => {
    back.current?.focus();
    measure();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopImmediatePropagation(); onClose(); } };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return <motion.div className="terms-reader" role="dialog" aria-modal="true" aria-labelledby="terms-reader-title" initial={{opacity: 0, y: 24}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: 16}} transition={spring}>
    <header className="terms-reader-head">
      <button ref={back} type="button" className="signup-icon" aria-label="Voltar para o cadastro" onClick={onClose}><ArrowLeft size={18}/></button>
      <div><h2 id="terms-reader-title">Termos e Privacidade</h2><p>Atualizado em {TERMS_UPDATED} · <a href="/termos" target="_blank" rel="noreferrer" style={{color: '#c9c7d0'}}>abrir em nova aba</a></p></div>
    </header>
    <div className="terms-reader-meter" aria-hidden="true"><span style={{width: `${Math.round(progress * 100)}%`}}/></div>
    <div ref={scroller} className="terms-reader-scroll" onScroll={measure} tabIndex={0} aria-label="Texto dos Termos e da Política de Privacidade">
      <LegalContent/>
    </div>
    <footer className="terms-reader-foot">
      <small aria-live="polite">{reachedEnd ? 'Você chegou ao fim do documento.' : `Role até o fim para liberar o aceite (${Math.round(progress * 100)}% lido)`}</small>
      <motion.button type="button" className="auth-submit" whileTap={{scale: .97}} disabled={!reachedEnd} onClick={onAgree}>Li e concordo</motion.button>
    </footer>
  </motion.div>;
}
