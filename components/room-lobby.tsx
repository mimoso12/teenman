'use client';
import {useMemo, useState} from 'react';
import {LayoutGroup, motion} from 'motion/react';
import {Plus, Radio} from 'lucide-react';
import type {Room} from './rooms';
import type {ActiveRoom} from './live-rooms-provider';
import {roomTopic, roomTopics, topicName, type RoomTopic} from '../lib/room-topics';
import {AvatarStack, topicIcons} from './room-avatar';

type Filter = RoomTopic | 'all';

export default function RoomLobby({rooms, live, onEnter, onCreate}: {rooms: Room[]; live: ActiveRoom[]; onEnter: (id: string) => void; onCreate: () => void}) {
  const [filter, setFilter] = useState<Filter>('all');
  const liveById = useMemo(() => new Map(live.map(item => [item.id, item])), [live]);
  // Salas com gente no palco sobem; o resto mantém a ordem de criação.
  const list = useMemo(() => rooms
    .map(room => ({room, topic: roomTopic(room), live: liveById.get(room.id)}))
    .filter(item => filter === 'all' || item.topic === filter)
    .sort((a, b) => (b.live?.count || 0) - (a.live?.count || 0)), [rooms, liveById, filter]);
  const liveTotal = rooms.filter(room => liveById.has(room.id)).length;
  const tabs: {id: Filter; name: string}[] = [{id: 'all', name: 'Todas'}, ...roomTopics];

  return <div className="rx-lobby">
    <header className="rx-lobby-head">
      <div>
        <h1>Salas ao vivo</h1>
        <p>{liveTotal ? `${liveTotal} ${liveTotal === 1 ? 'sala com palco aberto agora' : 'salas com palco aberto agora'}` : 'Puxe um assunto, abra o microfone e chame a galera.'}</p>
      </div>
      <motion.button type="button" className="rx-btn rx-btn-lime" whileTap={{scale: .94}} onClick={onCreate}><Plus size={18} aria-hidden="true"/>Criar sala</motion.button>
    </header>

    <LayoutGroup id="rx-filter">
      <div className="rx-filters" role="group" aria-label="Filtrar salas por tema">
        {tabs.map(tab => {
          const selected = filter === tab.id;
          return <motion.button key={tab.id} type="button" aria-pressed={selected} whileTap={{scale: .94}} onClick={() => setFilter(tab.id)}>
            {selected && <motion.span layoutId="rx-filter-pill" className="rx-filter-pill" transition={{type: 'spring', stiffness: 520, damping: 38}}/>}
            <span>{tab.name}</span>
          </motion.button>;
        })}
      </div>
    </LayoutGroup>

    {list.length === 0 ? <div className="rx-empty">
      <Radio size={28} aria-hidden="true"/>
      <h2>{rooms.length ? `Nenhuma sala de ${topicName(filter as RoomTopic)} aberta.` : 'Nenhuma sala aberta ainda.'}</h2>
      <p>Crie a primeira e ela aparece aqui para todo mundo.</p>
      <motion.button type="button" className="rx-btn rx-btn-lime" whileTap={{scale: .94}} onClick={onCreate}><Plus size={18} aria-hidden="true"/>Criar sala</motion.button>
    </div> : <ul className="rx-grid">
      {list.map(({room, topic, live: active}, index) => {
        const Icon = topicIcons[topic];
        const featured = index === 0 && Boolean(active);
        return <li key={room.id} className={featured ? 'rx-card rx-card-feature' : 'rx-card'} data-live={active ? 'true' : undefined}>
          <div className="rx-card-top">
            <span className="rx-topic"><Icon size={15} aria-hidden="true"/>{topicName(topic)}</span>
            {active && <span className="rx-live"><i aria-hidden="true"/>Ao vivo</span>}
          </div>
          <h2>{room.name}</h2>
          {room.agenda ? <p className="rx-agenda"><span>Em pauta</span>{room.agenda}</p> : <p className="rx-agenda rx-agenda-empty">Sem pauta fixa. Chega e puxa o assunto.</p>}
          <div className="rx-card-foot">
            {active ? <span className="rx-onstage">
              <AvatarStack people={active.people || []} count={active.count} label={`${active.count} ${active.count === 1 ? 'pessoa' : 'pessoas'} no palco`}/>
              <small>{active.count} no palco</small>
            </span> : <small className="rx-quiet">Palco livre, chat aberto</small>}
            <motion.button type="button" className={active ? 'rx-btn rx-btn-lime' : 'rx-btn'} whileTap={{scale: .94}} onClick={() => onEnter(room.id)} aria-label={`Entrar na sala ${room.name}`}>Entrar na sala</motion.button>
          </div>
        </li>;
      })}
    </ul>}
  </div>;
}
