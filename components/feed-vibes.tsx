'use client';
import {useState} from 'react';
import Link from 'next/link';
import {motion} from 'motion/react';
import {Pause,Play,Radio} from 'lucide-react';
import {useMusic} from './music-provider';
import {useLiveRooms} from './live-rooms-provider';
import {useSpin} from './use-spin';

export default function FeedVibes() {
  const {track, playing, openPlayer, togglePlayback} = useMusic();
  const {rooms, status} = useLiveRooms();
  const rotate = useSpin(playing);
  // Capa que falhou ao carregar some do fundo e do selo, e volta a tentar quando a faixa muda.
  const [brokenCover, setBrokenCover] = useState<string | null>(null);
  const cover = track?.cover && track.cover !== brokenCover ? track.cover : null;
  const hideCover = () => setBrokenCover(track?.cover ?? null);

  return <section className="feed-vibes" aria-label="Vibes e ao vivo">
    <div className="feed-vibes-rail">
      <div className="vibe-tile vibe-tile-vinyl" data-playing={playing}>
        {cover && <img key={cover} className="vibe-vinyl-backdrop" src={cover} alt="" aria-hidden="true" referrerPolicy="no-referrer" onError={hideCover}/>}
        <button className="vibe-vinyl-open" type="button" onClick={openPlayer} aria-label="Abrir Disco Voador">
          <span className="vinyl-disc-wrap">
            <motion.span className="vinyl-disc" style={{rotate}}>
              {cover && <img key={cover} src={cover} alt="" referrerPolicy="no-referrer" onError={hideCover}/>}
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
