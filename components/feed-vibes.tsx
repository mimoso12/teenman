'use client';
import {useEffect, useState} from 'react';
import Link from 'next/link';
import {AudioLines, Disc3, Radio} from 'lucide-react';
import {useMusic} from './music-provider';
import {postCategories, type PostCategory} from '../lib/post-composer';

type ActiveRoom = {id: string; name: string; count: number};

export default function FeedVibes({topic, onTopic}: {topic: PostCategory | null; onTopic: (topic: PostCategory | null) => void}) {
  const {track, playing, openPlayer} = useMusic();
  const [rooms, setRooms] = useState<ActiveRoom[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (document.hidden || controller.signal.aborted || pending) return;
      pending = true;
      try {
        const response = await fetch('/api/feed/live', {signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])});
        if (!response.ok) throw new Error('Salas indisponíveis');
        const data = await response.json();
        if (!controller.signal.aborted) {setRooms(data.rooms); setStatus('ready');}
      } catch {
        if (!controller.signal.aborted) {setRooms([]); setStatus('unavailable');}
      } finally {pending = false;}
    }
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return <section className="feed-vibes" aria-labelledby="feed-vibes-title">
    <div className="feed-vibes-heading">
      <h2 id="feed-vibes-title">Vibes &amp; Ao Vivo Agora</h2>
      <Link href="/rooms">Ver salas <span aria-hidden="true">↗</span></Link>
    </div>
    <div className="feed-vibes-rail">
      <button className="vibe-tile vibe-tile-vinyl" type="button" onClick={openPlayer}>
        <span className="vibe-tile-icon">{track?.cover ? <img src={track.cover} alt=""/> : <Disc3 size={26}/>}</span>
        <span className="vibe-tile-copy"><small>{playing ? <><AudioLines size={14}/> Tocando agora</> : 'Disco Voador'}</small><strong>{track?.name || 'Escolha sua trilha'}</strong>{track?.artist && <span>{track.artist}</span>}</span>
      </button>
      {rooms.length ? rooms.map(room => <Link className="vibe-tile vibe-tile-room" key={room.id} href={`/rooms?room=${encodeURIComponent(room.id)}`}>
        <span className="vibe-tile-icon"><Radio size={23}/></span>
        <span className="vibe-tile-copy"><small><i/> Ao vivo</small><strong>{room.name}</strong><span>{room.count} {room.count === 1 ? 'pessoa' : 'pessoas'} no palco</span></span>
      </Link>) : <Link className="vibe-tile vibe-tile-room" href="/rooms">
        <span className="vibe-tile-icon"><Radio size={23}/></span>
        <span className="vibe-tile-copy"><small>Salas da comunidade</small><strong>{status === 'loading' ? 'Buscando salas ao vivo…' : status === 'ready' ? 'Nenhum palco ativo' : 'Ver salas disponíveis'}</strong><span>Explorar conversas ↗</span></span>
      </Link>}
    </div>
    <div className="feed-topic-rail" role="group" aria-label="Filtrar publicações por assunto">
      <button type="button" aria-pressed={topic === null} onClick={() => onTopic(null)}>Tudo</button>
      {postCategories.map(category => <button type="button" key={category.id} aria-pressed={topic === category.id} onClick={() => onTopic(category.id)}>{category.label}</button>)}
    </div>
  </section>;
}
