'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {TaleId} from '../../lib/fairy-tales';
import {useOptionalMusic} from '../music-provider';
import {loadAPI,type Controller} from '../spotify-player';
import {taleTracks,type FoundTrack} from './tale-tracks';

export type EggTrackState='searching'|'loading'|'playing'|'paused'|'blocked'|'missing';

/**
 * Faixa real de um easter egg: busca no catálogo do Disco Voador, toca pelo player oficial do Spotify
 * assim que fica pronta e pausa o Disco Voador enquanto o conto está aberto (retomando ao fechar).
 * O player oficial não expõe volume: mutar é pausar, desmutar é voltar a tocar.
 */
export function useEasterEggTrack(id:TaleId){
  const spec=taleTracks[id];
  const host=useRef<HTMLDivElement>(null),controller=useRef<Controller|null>(null),muted=useRef(false);
  const [track,setTrack]=useState<FoundTrack|null>(null),[state,setState]=useState<EggTrackState>('searching');
  const suspend=useOptionalMusic()?.suspendPlayback;

  // O Disco Voador cala no instante em que o easter egg abre e volta quando ele fecha.
  useEffect(()=>suspend?.(),[suspend]);

  useEffect(()=>{
    let disposed=false;const abort=new AbortController();
    setTrack(null);setState('searching');
    void (async()=>{
      let fallback:FoundTrack|null=null;
      for(const query of spec.queries){
        try{
          const response=await fetch('/api/spotify/search?'+new URLSearchParams({q:query}),{signal:abort.signal});
          const data=await response.json() as {tracks?:FoundTrack[]};
          const list=Array.isArray(data.tracks)?data.tracks:[];
          const found=list.find(spec.match);
          if(found){if(!disposed){setTrack(found);setState('loading');}return;}
          fallback??=list[0]??null;
        }catch{if(abort.signal.aborted)return;}
      }
      if(disposed)return;
      if(fallback){setTrack(fallback);setState('loading');}else setState('missing');
    })();
    return()=>{disposed=true;abort.abort();};
  },[spec]);

  useEffect(()=>{
    const mount=host.current;if(!track||!mount)return;
    let disposed=false,created:Controller|null=null,started=false,seeked=false;
    const target=document.createElement('div');mount.replaceChildren(target);
    // Navegador que segura o autoplay: o botão de som vira o "toque para ouvir".
    const blocked=window.setTimeout(()=>{if(!disposed&&!started)setState('blocked');},4000);
    loadAPI().then(api=>{
      if(disposed)return;
      api.createController(target,{url:`https://open.spotify.com/track/${track.id}?utm_source=generator&theme=0`,width:'100%',height:80},result=>{
        if(disposed){result.destroy();return;}
        created=result;controller.current=result;
        result.addListener('ready',()=>{if(disposed||muted.current)return;try{result.play();}catch{/* O botão de som continua disponível. */}});
        result.addListener('playback_update',event=>{
          if(disposed)return;
          const data=event.data,duration=Number(data.duration)||0;
          if(!data.isPaused)started=true;
          setState(data.isPaused?(started||muted.current?'paused':'loading'):'playing');
          // Sem login no Spotify o embed toca só a prévia de 30 s: aí não há trecho para onde pular.
          if(!seeked&&!data.isPaused&&duration>0){seeked=true;if(spec.start>0&&duration>spec.start*1000+5000)result.seek(spec.start);}
        });
      });
    }).catch(()=>{if(!disposed)setState('missing');});
    return()=>{disposed=true;window.clearTimeout(blocked);controller.current=null;created?.destroy();target.remove();};
  },[track,spec]);

  const toggle=useCallback(()=>{
    const c=controller.current;if(!c)return;
    try{
      if(state==='playing'){muted.current=true;c.pause();setState('paused');}
      else{muted.current=false;c.play();}
    }catch{/* Player oficial continua disponível. */}
  },[state]);

  return {host,track,state,toggle,playing:state==='playing',ready:Boolean(track)&&state!=='searching'&&state!=='missing'};
}
