'use client';
import Link from 'next/link';
import {motion,useReducedMotion} from 'motion/react';
import {Pause,Play,Radio} from 'lucide-react';
import {useMusic} from './music-provider';
import {useLiveRooms} from './live-rooms-provider';

export default function FeedVibes() {
  const {track, playing, openPlayer, togglePlayback} = useMusic();
  const {rooms, status} = useLiveRooms();
  const calm = useReducedMotion();

  return <section className="feed-vibes" aria-label="Vibes e ao vivo">
    <div className="feed-vibes-rail">
      <div className="vibe-tile vibe-tile-vinyl" data-playing={playing}>
        {track?.cover && <img key={track.cover} className="vibe-vinyl-backdrop" src={track.cover} alt="" aria-hidden="true"/>}
        <button className="vibe-vinyl-open" type="button" onClick={openPlayer} aria-label="Abrir Disco Voador">
          <span className="vinyl-disc-wrap">
            <motion.span className="vinyl-disc" animate={calm ? undefined : {rotate: 360}} transition={calm ? undefined : {repeat: Infinity, ease: 'linear', duration: playing ? 3.2 : 14}}>
              {track?.cover && <img key={track.cover} src={track.cover} alt="" onError={event => {event.currentTarget.hidden = true;}}/>}
              <i/>
            </motion.span>
          </span>
          <span className="vibe-tile-copy">
            <small>{playing ? <><span className="vibe-vinyl-wave" aria-hidden="true"><b/><b/><b/><b/></span> No ar agora</> : 'Disco Voador'}</small>
            <strong>{track?.name || 'Solta o som'}</strong>
            {track?.artist && <span>{track.artist}</span>}
          </span>
        </button>
        {track && <motion.button whileTap={{scale: .92}} className="vibe-vinyl-play" type="button" onClick={togglePlayback} aria-label={playing ? 'Pausar faixa' : 'Tocar faixa'}>
          {playing ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}
        </motion.button>}
      </div>
      {rooms.length ? rooms.map(room => <motion.div whileTap={{scale: .96}} className="vibe-tile-motion" key={room.id}><Link className="vibe-tile vibe-tile-room" href={`/rooms?room=${encodeURIComponent(room.id)}`}>
        <span className="vibe-tile-icon"><Radio size={23}/></span>
        <span className="vibe-tile-copy"><small><i/> Ao vivo</small><strong>{room.name}</strong><span>{room.count} {room.count === 1 ? 'pessoa' : 'pessoas'} no palco</span></span>
      </Link></motion.div>) : <motion.div whileTap={{scale: .96}} className="vibe-tile-motion"><Link className="vibe-tile vibe-tile-room" href="/rooms">
        <span className="vibe-tile-icon"><Radio size={23}/></span>
        <span className="vibe-tile-copy"><small>Salas da comunidade</small><strong>{status === 'loading' ? 'Buscando salas…' : status === 'ready' ? 'Sem palco agora' : 'Ver salas'}</strong><span>Explorar conversas</span></span>
      </Link></motion.div>}
    </div>
  </section>;
}
