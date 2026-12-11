'use client';
import {useEffect,useRef,useState} from 'react';
import {Volume2,VolumeX} from 'lucide-react';

// A prévia licenciada de "Was It Real" entra por NEXT_PUBLIC_WAS_IT_REAL_URL (ex.: /audio/was-it-real.mp3 em public/).
// Sem o arquivo, a cena toca uma atmosfera original gerada ao vivo, para nunca ficar muda.
const TRACK_URL=process.env.NEXT_PUBLIC_WAS_IT_REAL_URL||'';

// Acordes sonhadores em Ré: Dmaj9, Bm9, Gmaj7(#11), A6sus.
const CHORDS=[[146.83,220,277.18,329.63,440],[123.47,185,220,277.18,369.99],[98,196,246.94,277.18,369.99],[110,164.81,246.94,293.66,369.99]];
const BELLS=[587.33,659.25,739.99,880,987.77,1174.66];

function ambience(ctx:AudioContext,out:AudioNode){
  const bus=ctx.createGain();bus.gain.value=.0001;bus.gain.exponentialRampToValueAtTime(.9,ctx.currentTime+2.5);
  const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1500;filter.Q.value=.6;
  const delay=ctx.createDelay(1.5),feedback=ctx.createGain(),wet=ctx.createGain();
  delay.delayTime.value=.46;feedback.gain.value=.42;wet.gain.value=.35;
  bus.connect(filter);filter.connect(out);filter.connect(delay);delay.connect(feedback).connect(delay);delay.connect(wet).connect(out);
  let step=0,stopped=false;const timers:number[]=[];
  function pad(){
    if(stopped)return;
    const chord=CHORDS[step%CHORDS.length],t=ctx.currentTime;
    chord.forEach((freq,i)=>[-4,4].forEach(detune=>{
      const osc=ctx.createOscillator(),amp=ctx.createGain();
      osc.type=i===0?'triangle':'sine';osc.frequency.value=freq;osc.detune.value=detune;
      amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.05/(i*.6+1),t+1.6);amp.gain.exponentialRampToValueAtTime(.0001,t+5.6);
      osc.connect(amp).connect(bus);osc.start(t);osc.stop(t+5.8);
    }));
    step++;timers.push(window.setTimeout(pad,4600));
  }
  function bell(){
    if(stopped)return;
    const t=ctx.currentTime,osc=ctx.createOscillator(),amp=ctx.createGain();
    osc.type='sine';osc.frequency.value=BELLS[Math.floor(Math.random()*BELLS.length)]*(Math.random()<.3?2:1);
    amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.045,t+.02);amp.gain.exponentialRampToValueAtTime(.0001,t+1.8);
    osc.connect(amp).connect(bus);osc.start(t);osc.stop(t+1.9);
    timers.push(window.setTimeout(bell,280+Math.random()*900));
  }
  pad();timers.push(window.setTimeout(bell,1200));
  return()=>{stopped=true;timers.forEach(clearTimeout);bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setTargetAtTime(.0001,ctx.currentTime,.3);};
}

export default function WasItRealPlayer({audio}:{audio:()=>AudioContext|null}){
  const wave=useRef<HTMLCanvasElement>(null),element=useRef<HTMLAudioElement|null>(null),master=useRef<GainNode|null>(null);
  const [muted,setMuted]=useState(false),[volume,setVolume]=useState(.7),[live,setLive]=useState(false);

  useEffect(()=>{
    const ctx=audio();if(!ctx)return;
    const gain=ctx.createGain(),analyser=ctx.createAnalyser();
    gain.gain.value=.7;analyser.fftSize=256;analyser.smoothingTimeConstant=.82;
    gain.connect(analyser);analyser.connect(ctx.destination);master.current=gain;
    let stop=()=>{};
    if(TRACK_URL){
      const el=new Audio();el.crossOrigin='anonymous';el.src=TRACK_URL;el.loop=true;el.preload='auto';element.current=el;
      try{ctx.createMediaElementSource(el).connect(gain);}catch{/* Sem CORS o som segue, só as ondas ficam estimadas. */}
      void el.play().then(()=>setLive(true)).catch(()=>{stop=ambience(ctx,gain);setLive(true);});
      stop=()=>el.pause();
    }else{stop=ambience(ctx,gain);setLive(true);}

    const canvas=wave.current,c2d=canvas?.getContext('2d'),bins=new Uint8Array(analyser.frequencyBinCount);let raf=0;
    const draw=()=>{
      raf=requestAnimationFrame(draw);if(!canvas||!c2d)return;
      const w=canvas.width,h=canvas.height;c2d.clearRect(0,0,w,h);analyser.getByteFrequencyData(bins);
      const bars=22,gap=3,bw=(w-gap*(bars-1))/bars,now=performance.now()/1000;
      c2d.fillStyle='#D4FF00';
      for(let i=0;i<bars;i++){
        const real=bins[Math.floor(i*bins.length/bars*.7)]/255;
        const level=Math.max(real,gain.gain.value>.01?.12+.1*Math.sin(now*3+i*.7):0);
        const bh=Math.max(2,level*h);c2d.globalAlpha=.45+level*.55;
        c2d.beginPath();c2d.roundRect(i*(bw+gap),(h-bh)/2,bw,bh,bw/2);c2d.fill();
      }
    };
    draw();
    return()=>{cancelAnimationFrame(raf);stop();element.current?.pause();element.current=null;gain.disconnect();analyser.disconnect();};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  useEffect(()=>{const g=master.current;if(g)g.gain.setTargetAtTime(muted?0:volume,g.context.currentTime,.12);},[muted,volume]);

  return <div className="tale-player" data-live={live||undefined}>
    <button type="button" onClick={()=>setMuted(value=>!value)} aria-label={muted?'Ligar o som':'Silenciar'} aria-pressed={muted}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button>
    <div className="tale-player-meta"><strong>Was It Real</strong><span>{TRACK_URL?'prévia da trilha':'atmosfera da Terra do Nunca'}</span></div>
    <canvas ref={wave} width={132} height={30} aria-hidden="true"/>
    <label className="sr-only" htmlFor="tale-volume">Volume</label>
    <input id="tale-volume" type="range" min={0} max={1} step={.01} value={muted?0:volume} onChange={event=>{setVolume(Number(event.target.value));setMuted(false);}}/>
  </div>;
}
