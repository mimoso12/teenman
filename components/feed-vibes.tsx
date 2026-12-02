'use client';
import Link from 'next/link';
import {Disc3, Pause, Play, Radio} from 'lucide-react';
import {useMusic} from './music-provider';
import {useLiveRooms} from './live-rooms-provider';
import {postCategories, type PostCategory} from '../lib/post-composer';

export default function FeedVibes({topic, onTopic}: {topic: PostCategory | null; onTopic: (topic: PostCategory | null) => void}) {
  const {track, playing, openPlayer, togglePlayback} = useMusic();
  const {rooms, status} = useLiveRooms();

  return <section className="feed-vibes" aria-labelledby="feed-vibes-title">
    <div className="feed-vibes-heading">
      <h2 id="feed-vibes-title">Vibes &amp; ao vivo</h2>
      <Link href="/rooms">Ver salas <span aria-hidden="true">↗</span></Link>
    </div>
    <div className="feed-vibes-rail">
      <div className="vibe-tile vibe-tile-vinyl" data-playing={playing}>
        {track?.cover && <img className="vibe-vinyl-backdrop" src={track.cover} alt="" aria-hidden="true"/>}
        <button className="vibe-vinyl-open" type="button" onClick={openPlayer} aria-label="Abrir Disco Voador">
          <span className="vibe-tile-icon">
            <Disc3 size={25}/>
            {track?.cover && <img key={track.cover} src={track.cover} alt="" onError={event => {event.currentTarget.hidden = true;}}/>}
          </span>
          <span className="vibe-tile-copy">
            <small>{playing ? <><span className="vibe-vinyl-wave" aria-hidden="true"><b/><b/><b/></span> No ar agora</> : 'Disco Voador'}</small>
            <strong>{track?.name || 'Solta o som'}</strong>
            {track?.artist && <span>{track.artist}</span>}
          </span>
        </button>
        {track && <button className="vibe-vinyl-play" type="button" onClick={togglePlayback} aria-label={playing ? 'Pausar faixa' : 'Tocar faixa'}>
          {playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}
        </button>}
      </div>
      {rooms.length ? rooms.map(room => <Link className="vibe-tile vibe-tile-room" key={room.id} href={`/rooms?room=${encodeURIComponent(room.id)}`}>
        <span className="vibe-tile-icon"><Radio size={23}/></span>
        <span className="vibe-tile-copy"><small><i/> Ao vivo</small><strong>{room.name}</strong><span>{room.count} {room.count === 1 ? 'pessoa' : 'pessoas'} no palco</span></span>
      </Link>) : <Link className="vibe-tile vibe-tile-room" href="/rooms">
        <span className="vibe-tile-icon"><Radio size={23}/></span>
        <span className="vibe-tile-copy"><small>Salas da comunidade</small><strong>{status === 'loading' ? 'Buscando salas…' : status === 'ready' ? 'Sem palco agora' : 'Ver salas'}</strong><span>Explorar conversas ↗</span></span>
      </Link>}
    </div>
    <div className="feed-topic-rail" role="group" aria-label="Filtrar publicações por assunto">
      <button type="button" aria-pressed={topic === null} onClick={() => onTopic(null)}>Tudo</button>
      {postCategories.map(category => <button type="button" key={category.id} aria-pressed={topic === category.id} onClick={() => onTopic(category.id)}>{category.label}</button>)}
    </div>
  </section>;
}
