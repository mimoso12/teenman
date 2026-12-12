'use client';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {Send, X} from 'lucide-react';
import {displayMemberName} from '../lib/brand';

export type ChatMessage = {id: string; room_id: string; author_id: string; author_name: string; content: string; created_at: string};
export type FloatingReaction = {id: number; emoji: string; x: number};
export const reactionEmojis = ['🔥', '⚡', '💀', '💚', '👏'] as const;
const reactionNames: Record<string, string> = {'🔥': 'fogo', '⚡': 'raio', '💀': 'caveira', '💚': 'coração verde', '👏': 'palmas'};

const time = (value: string) => new Date(value).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});

export function RoomChat({open, onClose, messages, userId, roomName, onSend, onReact}: {
  open: boolean; onClose: () => void; messages: ChatMessage[]; userId: string; roomName: string;
  onSend: (text: string) => Promise<boolean>; onReact: (emoji: string) => void;
}) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  useEffect(() => {end.current?.scrollIntoView({block: 'nearest'});}, [messages.length, open]);
  // Na gaveta (tablet/celular) o foco entra no campo ao abrir; no desktop o painel já está ao lado.
  useEffect(() => {if (open && window.matchMedia('(max-width: 1080px)').matches) input.current?.focus({preventScroll: true});}, [open]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    if (await onSend(text.trim())) setText('');
    setBusy(false);
  }

  return <>
    {open && <button type="button" className="rx-chat-scrim" aria-label="Fechar chat" tabIndex={-1} onClick={onClose}/>}
    <aside id="room-chat" className="rx-chat" data-open={open ? 'true' : 'false'} inert={!open} aria-label="Chat da sala">
      <header className="rx-chat-head">
        <h2>Chat</h2>
        <motion.button type="button" className="rx-icon-btn" whileTap={{scale: .94}} onClick={onClose} aria-label="Recolher chat"><X size={18} aria-hidden="true"/></motion.button>
      </header>
      <div className="rx-chat-list" aria-live="polite" aria-label="Mensagens da sala">
        {messages.length === 0 && <p className="rx-chat-empty">A conversa começa aqui. Manda o primeiro oi.</p>}
        {messages.map((item, index) => {
          const own = item.author_id === userId, previous = messages[index - 1];
          // Mensagens seguidas da mesma pessoa viram um bloco só, sem repetir nome.
          const grouped = previous?.author_id === item.author_id && new Date(item.created_at).getTime() - new Date(previous.created_at).getTime() < 120000;
          return <article key={item.id} className={`rx-msg${own ? ' own' : ''}${grouped ? ' grouped' : ''}`}>
            {!grouped && <header><strong>{own ? 'Você' : displayMemberName(item.author_name)}</strong><time dateTime={item.created_at}>{time(item.created_at)}</time></header>}
            <p>{item.content}</p>
          </article>;
        })}
        <div ref={end}/>
      </div>
      <div className="rx-react-bar" role="group" aria-label="Reagir ao vivo">
        {reactionEmojis.map(emoji => <motion.button key={emoji} type="button" whileTap={{scale: .8}} onClick={() => onReact(emoji)} aria-label={`Reagir com ${reactionNames[emoji]}`}>{emoji}</motion.button>)}
      </div>
      <form className="rx-chat-form" onSubmit={send}>
        <label className="sr-only" htmlFor="room-message">Mensagem para a sala</label>
        <input ref={input} id="room-message" onKeyDown={event => {if (event.key === 'Escape') onClose();}} placeholder={`Mensagem em ${roomName}`} value={text} onChange={event => setText(event.target.value)} maxLength={1000} required disabled={busy} autoComplete="off"/>
        <motion.button type="submit" className="rx-send" whileTap={{scale: .94}} disabled={busy || !text.trim()} aria-label="Enviar mensagem"><Send size={17} aria-hidden="true"/></motion.button>
      </form>
    </aside>
  </>;
}

/** Reações sobem pelo palco e somem. Sem animação, aparecem paradas por um instante. */
export function FloatingReactions({items, onDone}: {items: FloatingReaction[]; onDone: (id: number) => void}) {
  const reduce = useReducedMotion();
  return <div className="rx-floaters" aria-hidden="true">
    <AnimatePresence>
      {items.map(item => <motion.span key={item.id} className="rx-floater" style={{left: `${item.x}%`}}
        initial={{opacity: 0, y: 0, scale: .6}}
        animate={reduce ? {opacity: [0, 1, 1, 0], scale: 1} : {opacity: [0, 1, 1, 0], y: -260, scale: [.6, 1.15, 1], x: [0, item.x % 2 ? 14 : -14, 0]}}
        transition={{duration: reduce ? 1.2 : 2.2, ease: 'easeOut'}}
        onAnimationComplete={() => onDone(item.id)}>{item.emoji}</motion.span>)}
    </AnimatePresence>
  </div>;
}
