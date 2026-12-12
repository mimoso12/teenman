'use client';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import {motion} from 'motion/react';
import {X} from 'lucide-react';
import {roomTopics, type RoomTopic} from '../lib/room-topics';
import {topicIcons} from './room-avatar';

export type NewRoom = {name: string; topic: RoomTopic; agenda: string};

/** Modal nativo (<dialog>): Esc fecha, o foco fica preso dentro e volta ao botão que abriu. */
export default function RoomCreateDialog({open, onClose, onCreate}: {open: boolean; onClose: () => void; onCreate: (room: NewRoom) => Promise<string | null>}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(''), [topic, setTopic] = useState<RoomTopic>('music'), [agenda, setAgenda] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {setError(''); node.showModal();}
    if (!open && node.open) node.close();
  }, [open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true); setError('');
    const failure = await onCreate({name: name.trim(), topic, agenda: agenda.trim()});
    setBusy(false);
    if (failure) setError(failure);
    else {setName(''); setAgenda('');}
  }

  const hint = roomTopics.find(item => item.id === topic)!.agendaHint;
  return <dialog ref={dialog} className="rx-dialog" aria-labelledby="rx-create-title" onClose={onClose} onClick={event => {if (event.target === event.currentTarget) onClose();}}>
    <form className="rx-dialog-body" onSubmit={submit}>
      <header>
        <h2 id="rx-create-title">Criar sala ao vivo</h2>
        <motion.button type="button" className="rx-icon-btn" whileTap={{scale: .94}} onClick={onClose} aria-label="Fechar"><X size={18} aria-hidden="true"/></motion.button>
      </header>

      <label className="rx-field">
        <span>Nome da sala</span>
        <input value={name} onChange={event => setName(event.target.value)} maxLength={60} required autoComplete="off" placeholder="Ex.: Ouvindo o lançamento de sexta"/>
      </label>

      <fieldset className="rx-field">
        <legend>Tema</legend>
        <div className="rx-topic-picker">
          {roomTopics.map(item => {
            const Icon = topicIcons[item.id];
            return <label key={item.id} className="rx-topic-option">
              <input type="radio" name="topic" value={item.id} checked={topic === item.id} onChange={() => setTopic(item.id)}/>
              <span><Icon size={16} aria-hidden="true"/>{item.name}</span>
            </label>;
          })}
        </div>
      </fieldset>

      <label className="rx-field">
        <span>Em pauta <small>(opcional)</small></span>
        <input value={agenda} onChange={event => setAgenda(event.target.value)} maxLength={80} autoComplete="off" placeholder={hint}/>
      </label>

      {error && <p className="rx-form-error" role="alert">{error}</p>}

      <footer>
        <motion.button type="button" className="rx-btn" whileTap={{scale: .94}} onClick={onClose}>Cancelar</motion.button>
        <motion.button type="submit" className="rx-btn rx-btn-lime" whileTap={{scale: .94}} disabled={busy || !name.trim()}>{busy ? 'Criando…' : 'Criar e entrar'}</motion.button>
      </footer>
    </form>
  </dialog>;
}
