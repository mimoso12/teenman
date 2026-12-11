'use client';
import {useEffect,useRef,useState} from 'react';
import {Pause,Play} from 'lucide-react';
import {loadAPI,type Controller} from '../spotify-player';

type Found={id:string;name:string;artist:string};
type State='searching'|'loading'|'ready'|'playing'|'paused'|'missing';

/**
 * Toca uma faixa do catálogo da Apollux (o mesmo do Disco Voador) pelo player oficial do Spotify,
 * começando em `start` segundos. Controles próprios: play/pausa e barra de progresso com busca.
 * O embed oficial fica visível embaixo, como o Spotify exige; ele não expõe volume pela API.
 */
export default function CatalogPlayer({query,match,start,label}:{query:string;match:(track:Found)=>boolean;start:number;label:string}){
  const host=useRef<HTMLDivElement>(null),controller=useRef<Controller|null>(null),seeked=useRef(false);
  const [track,setTrack]=useState<Found|null>(null),[state,setState]=useState<State>('searching');
  const [position,setPosition]=useState(0),[duration,setDuration]=useState(0),[preview,setPreview]=useState(false);

  useEffect(()=>{
    let disposed=false;const abort=new AbortController();
    fetch('/api/spotify/search?'+new URLSearchParams({q:query}),{signal:abort.signal})
      .then(response=>response.json())
      .then((data:{tracks?:Found[]})=>{if(disposed)return;const list=Array.isArray(data.tracks)?data.tracks:[];const found=list.find(match)??null;setTrack(found);setState(found?'loading':'missing');})
      .catch(()=>{if(!disposed)setState('missing');});
    return()=>{disposed=true;abort.abort();};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[query]);

  useEffect(()=>{
    if(!track||!host.current)return;
    let disposed=false,created:Controller|null=null;
    const target=document.createElement('div');host.current.replaceChildren(target);
    loadAPI().then(api=>{
      if(disposed)return;
      api.createController(target,{url:`https://open.spotify.com/track/${track.id}?utm_source=generator&theme=0`,width:'100%',height:80},result=>{
        if(disposed){result.destroy();return;}
        created=result;controller.current=result;
        result.addListener('ready',()=>{if(disposed)return;setState('ready');try{result.play();}catch{/* O toque em Play continua disponível. */}});
        result.addListener('playback_update',event=>{
          if(disposed)return;
          const data=event.data,pos=Number(data.position)||0,dur=Number(data.duration)||0;
          setPosition(pos);setDuration(dur);setState(data.isPaused?'paused':'playing');
          // Sem login no Spotify o embed toca só a prévia de 30 s: não há 0:45 para onde pular.
          if(!seeked.current&&!data.isPaused&&dur>0){seeked.current=true;if(dur>start*1000+5000)result.seek(start);else setPreview(true);}
        });
      });
    }).catch(()=>{if(!disposed)setState('missing');});
    return()=>{disposed=true;controller.current=null;created?.destroy();target.remove();};
  },[track,start]);

  const toggle=()=>{const c=controller.current;if(!c)return;try{if(state==='playing')c.pause();else c.play();}catch{/* Player oficial continua disponível. */}};
  const seekTo=(value:number)=>{const c=controller.current;if(!c||!duration)return;setPosition(value);try{c.seek(value/1000);}catch{/* idem */}};
  const time=(ms:number)=>{const s=Math.max(0,Math.floor(ms/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
  const status=state==='searching'?'Buscando no catálogo…':state==='missing'?'Faixa indisponível agora':preview?'Prévia de 30 s · entre no Spotify para ouvir completa':state==='loading'?'Carregando…':state==='playing'?(start>0?'Tocando do refrão':'Tocando do catálogo'):'Toque para ouvir';

  return <div className="tale-player catalog-player">
    <div className="catalog-player-row">
      <button type="button" onClick={toggle} disabled={!controller.current} aria-label={state==='playing'?'Pausar':'Tocar'}>{state==='playing'?<Pause size={18}/>:<Play size={18}/>}</button>
      <div className="tale-player-meta"><strong>{track?`${track.artist} — ${track.name}`:label}</strong><span>{status}</span></div>
    </div>
    <div className="catalog-player-progress">
      <span>{time(position)}</span>
      <label className="sr-only" htmlFor="catalog-progress">Posição na faixa</label>
      <input id="catalog-progress" type="range" min={0} max={duration||1} step={500} value={Math.min(position,duration||1)} disabled={!duration} onChange={event=>seekTo(Number(event.target.value))} style={{['--fill' as string]:`${duration?position/duration*100:0}%`}}/>
      <span>{time(duration)}</span>
    </div>
    <div ref={host} className="catalog-player-embed" hidden={state==='missing'||state==='searching'}/>
  </div>;
}
