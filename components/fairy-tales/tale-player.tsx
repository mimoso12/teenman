'use client';
import {useEffect,useRef,useState} from 'react';
import {Volume2,VolumeX} from 'lucide-react';
import {playScore,scores,type ScoredTale} from './scenes/score';

export type StageAudio={ctx:AudioContext;master:GainNode;analyser:AnalyserNode};

/** Player discreto: título da trilha original, ondas em lime, mute e volume. */
export default function TalePlayer({id,audio}:{id:ScoredTale;audio:()=>StageAudio|null}){
  const wave=useRef<HTMLCanvasElement>(null);
  const [muted,setMuted]=useState(false),[volume,setVolume]=useState(.8),[waiting,setWaiting]=useState(false);
  const mutedRef=useRef(false);

  useEffect(()=>{
    const a=audio();if(!a)return;
    const stop=playScore(id,a.ctx,a.master);
    // Navegadores que seguram o som até um toque: o primeiro gesto libera a trilha.
    const resume=()=>{if(a.ctx.state!=='closed')void a.ctx.resume().then(()=>setWaiting(false)).catch(()=>{});};
    if(a.ctx.state!=='running'){setWaiting(true);void a.ctx.resume().then(()=>setWaiting(a.ctx.state!=='running')).catch(()=>{});}
    window.addEventListener('pointerdown',resume);window.addEventListener('keydown',resume);
    const canvas=wave.current,c2d=canvas?.getContext('2d'),bins=new Uint8Array(a.analyser.frequencyBinCount);let raf=0;
    const draw=()=>{
      raf=requestAnimationFrame(draw);if(!canvas||!c2d)return;
      const w=canvas.width,h=canvas.height,bars=18,gap=3,bw=(w-gap*(bars-1))/bars;
      c2d.clearRect(0,0,w,h);a.analyser.getByteFrequencyData(bins);c2d.fillStyle='#D4FF00';
      for(let i=0;i<bars;i++){
        const level=mutedRef.current?0:bins[Math.floor(Math.pow(i/bars,1.6)*bins.length*.6)]/255;
        const bh=Math.max(2,level*h);c2d.globalAlpha=.35+level*.65;
        c2d.beginPath();c2d.roundRect(i*(bw+gap),(h-bh)/2,bw,bh,bw/2);c2d.fill();
      }
    };
    draw();
    return()=>{cancelAnimationFrame(raf);stop();window.removeEventListener('pointerdown',resume);window.removeEventListener('keydown',resume);};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[id]);

  useEffect(()=>{mutedRef.current=muted;const a=audio();if(a)a.master.gain.setTargetAtTime(muted?0:volume,a.ctx.currentTime,.12);},[muted,volume,audio]);

  return <div className="tale-player">
    <button type="button" onClick={()=>setMuted(value=>!value)} aria-label={muted?'Ligar a trilha':'Silenciar a trilha'} aria-pressed={muted}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button>
    <div className="tale-player-meta"><strong>{scores[id].title}</strong><span>{waiting?'Toque para ouvir':'Trilha original'}</span></div>
    <canvas ref={wave} width={108} height={28} aria-hidden="true"/>
    <label className="sr-only" htmlFor="tale-volume">Volume da trilha</label>
    <input id="tale-volume" type="range" min={0} max={1} step={.01} value={muted?0:volume} onChange={event=>{setVolume(Number(event.target.value));setMuted(false);}}/>
  </div>;
}
