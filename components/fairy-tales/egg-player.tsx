'use client';
import {useEffect} from 'react';
import {Volume2,VolumeX} from 'lucide-react';
import type {TaleId} from '../../lib/fairy-tales';
import {useEasterEggTrack} from './use-easter-egg-track';

/**
 * Som do easter egg: um botão de mutar/desmutar e o player oficial do Spotify compacto ao lado
 * (o Spotify exige o embed visível; é ele quem toca a faixa).
 */
export default function EggPlayer({id,onMute}:{id:TaleId;onMute:(muted:boolean)=>void}){
  const {host,track,state,toggle,playing,ready}=useEasterEggTrack(id);
  const label=state==='missing'?'Faixa indisponível agora':playing?'Silenciar a trilha':'Ligar a trilha';
  // Efeitos sonoros da cena acompanham o botão: mutado é mutado de verdade.
  useEffect(()=>{onMute(state==='paused');},[state,onMute]);
  return <div className="egg-player" data-state={state}>
    <button type="button" onClick={toggle} disabled={!ready} aria-label={label} aria-pressed={!playing} title={track?`${track.artist} — ${track.name}`:label}>
      {playing?<Volume2 size={18}/>:<VolumeX size={18}/>}
    </button>
    {state==='blocked'&&<span className="egg-player-hint">Toque para ouvir</span>}
    <div ref={host} className="egg-player-embed" hidden={!ready}/>
  </div>;
}
