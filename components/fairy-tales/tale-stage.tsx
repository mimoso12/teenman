'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {X} from 'lucide-react';
import {isOverlayTale,taleById,type TaleId} from '../../lib/fairy-tales';
import type {Plaque,Pointer,SceneAction,SceneFactory,SceneKit,Stat,TaleScene} from './scenes/kit';
import {disposeTree,setOutput} from './scenes/kit';
import TalePlayer,{type StageAudio} from './tale-player';
import CatalogPlayer from './catalog-player';

type CatalogTrack={query:string;label:string;start:number;match:(track:{name:string;artist:string})=>boolean};
/** Contos que tocam a faixa real do catálogo do Disco Voador em vez de uma trilha sintetizada. */
const catalogTracks:Partial<Record<TaleId,CatalogTrack>>={
  authentic:{query:'Spektrem Shine',label:'Spektrem — Shine',start:45,match:track=>/shine/i.test(track.name)&&/spektrem/i.test(track.artist)},
  tacos:{query:"Parry Gripp It's Raining Tacos",label:"Parry Gripp — It's Raining Tacos",start:0,match:track=>/raining\s+tacos/i.test(track.name)},
};
import './tale-stage.css';

const scenes:Record<TaleId,()=>Promise<{default:SceneFactory}>>={
  neverland:()=>import('./scenes/neverland'),
  'jolly-roger':()=>import('./scenes/jolly-roger'),
  wonderland:()=>import('./scenes/wonderland'),
  mirror:()=>import('./scenes/mirror'),
  rose:()=>import('./scenes/rose'),
  lamp:()=>import('./scenes/lamp'),
  authentic:()=>import('./scenes/authentic'),
  tacos:()=>import('./scenes/tacos'),
};

type Props={id:TaleId;sealed:boolean;onUnlock:(id:TaleId)=>boolean;onClose:()=>void};
type Line={text:string;from:'ai'|'tale'};

/**
 * Dois jeitos de contar: `overlay` passa por cima do feed real, transparente e sem bloquear a rolagem;
 * `portal` é uma tela de imersão própria, com fundo preto e foco preso no diálogo.
 */
export default function TaleStage({id,sealed,onUnlock,onClose}:Props){
  const tale=taleById(id),overlay=isOverlayTale(id);
  const host=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDivElement>(null),closeButton=useRef<HTMLButtonElement>(null);
  const audio=useRef<StageAudio|null>(null);
  const [line,setLine]=useState<Line|null>(null),[hint,setHint]=useState(''),[action,setAction]=useState<SceneAction>(null);
  const [toast,setToast]=useState(''),[plaque,setPlaque]=useState<Plaque|null>(null),[stats,setStats]=useState<Stat[]|null>(null),[status,setStatus]=useState<'loading'|'ready'|'failed'>('loading'),[leaving,setLeaving]=useState(false);
  const unlocked=useRef(sealed),closing=useRef(false);

  const close=useCallback(()=>{if(closing.current)return;closing.current=true;setLeaving(true);window.setTimeout(onClose,overlay?600:280);},[onClose,overlay]);
  const ensureAudio=useCallback(()=>{
    if(audio.current)return audio.current;
    try{
      const Ctx=window.AudioContext||(window as unknown as {webkitAudioContext:typeof AudioContext}).webkitAudioContext;
      const ctx=new Ctx(),master=ctx.createGain(),analyser=ctx.createAnalyser();
      master.gain.value=.8;analyser.fftSize=256;analyser.smoothingTimeConstant=.8;
      master.connect(analyser);analyser.connect(ctx.destination);setOutput(ctx,master);void ctx.resume().catch(()=>{});
      audio.current={ctx,master,analyser};
    }catch{audio.current=null;}
    return audio.current;
  },[]);

  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
    if(!overlay){document.body.style.overflow='hidden';closeButton.current?.focus();}
    const onKey=(event:KeyboardEvent)=>{
      const typing=event.target instanceof HTMLElement&&event.target.matches('input,textarea,[contenteditable=true]');
      if(event.key==='Escape'&&!(overlay&&typing)){event.preventDefault();close();}
      if(!overlay&&event.key==='Tab'&&dialog.current){
        const items=[...dialog.current.querySelectorAll<HTMLElement>('button,input,[tabindex="0"]')].filter(el=>!el.hasAttribute('disabled'));
        if(!items.length)return;const first=items[0],last=items[items.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    };
    window.addEventListener('keydown',onKey);
    return()=>{window.removeEventListener('keydown',onKey);if(!overlay){document.body.style.overflow=overflow;previous?.focus?.();}};
  },[overlay,close]);

  useEffect(()=>{
    const mount=host.current;if(!mount)return;
    let disposed=false,frame=0,scene:TaleScene|null=null,renderer:THREE.WebGLRenderer|null=null;
    const three=new THREE.Scene();if(!overlay)three.background=new THREE.Color('#000000');
    const camera=new THREE.PerspectiveCamera(50,1,.1,400);camera.position.set(0,0,10);
    const pointer:Pointer={x:0,y:0,active:false,travel:0,tiltX:0,tiltY:0};
    const tapHandlers:((hit:boolean)=>void)[]=[];
    const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2();
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:overlay,premultipliedAlpha:true,powerPreference:'high-performance'});}
    catch{setStatus('failed');return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=overlay?THREE.NoToneMapping:THREE.ACESFilmicToneMapping;
    if(overlay)renderer.setClearColor(0x000000,0);
    mount.appendChild(renderer.domElement);
    const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');

    function resize(){if(!renderer||!mount)return;const w=mount.clientWidth,h=mount.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();}
    resize();const observer=new ResizeObserver(resize);observer.observe(mount);

    // No overlay o canvas não recebe cliques (o feed continua rolando); o gesto é lido na janela inteira.
    const target:Window|HTMLCanvasElement=overlay?window:canvas;
    function toPointer(event:PointerEvent){
      const rect=canvas.getBoundingClientRect(),x=((event.clientX-rect.left)/rect.width)*2-1,y=-((event.clientY-rect.top)/rect.height)*2+1;
      pointer.travel+=Math.hypot(x-pointer.x,y-pointer.y);pointer.x=x;pointer.y=y;pointer.active=true;
    }
    const onMove=(event:Event)=>toPointer(event as PointerEvent);
    const onLeave=()=>{pointer.active=false;};
    let downAt=0;
    const onDown=(event:Event)=>{toPointer(event as PointerEvent);downAt=performance.now();};
    const onUp=(event:Event)=>{toPointer(event as PointerEvent);if(!overlay&&performance.now()-downAt<400){const hit=!!kit.pick(three.children);tapHandlers.forEach(handler=>handler(hit));}};
    const onTilt=(event:DeviceOrientationEvent)=>{if(event.gamma==null||event.beta==null)return;pointer.tiltX=THREE.MathUtils.clamp(event.gamma/35,-1,1);pointer.tiltY=THREE.MathUtils.clamp((event.beta-45)/35,-1,1);};
    target.addEventListener('pointermove',onMove);target.addEventListener('pointerdown',onDown);target.addEventListener('pointerup',onUp);
    if(overlay)document.addEventListener('pointerleave',onLeave);else canvas.addEventListener('pointerleave',onLeave);
    window.addEventListener('deviceorientation',onTilt);

    const kit:SceneKit={
      scene:three,camera,renderer,pointer,reduced,compact:mount.clientWidth<700,overlay,
      unlock(){if(unlocked.current)return;unlocked.current=true;if(onUnlock(id)){setToast(tale.seal);window.setTimeout(()=>setToast(''),4200);}},
      say(text,from='tale'){setLine({text,from});},
      hint:setHint,
      plaque:setPlaque,
      stats:setStats,
      setAction,
      audio:()=>ensureAudio()?.ctx??null,
      pick(objects){ndc.set(pointer.x,pointer.y);raycaster.setFromCamera(ndc,camera);return raycaster.intersectObjects(objects,true)[0]??null;},
      onTap(handler){tapHandlers.push(handler);},
      viewport(){const h=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.position.z;return{width:h*camera.aspect,height:h};},
      close,
    };

    scenes[id]().then(module=>{
      if(disposed||!renderer)return;
      try{scene=module.default(kit);}catch{setStatus('failed');return;}
      setStatus('ready');
      const timer=new THREE.Timer();let elapsed=0;
      const loop=()=>{
        frame=requestAnimationFrame(loop);timer.update();
        const dt=Math.min(timer.getDelta(),1/20)*(reduced?.45:1);elapsed+=dt;
        scene?.update(elapsed,dt);renderer?.render(three,camera);
      };
      loop();
    }).catch(()=>{if(!disposed)setStatus('failed');});

    return()=>{
      disposed=true;cancelAnimationFrame(frame);observer.disconnect();
      target.removeEventListener('pointermove',onMove);target.removeEventListener('pointerdown',onDown);target.removeEventListener('pointerup',onUp);
      document.removeEventListener('pointerleave',onLeave);canvas.removeEventListener('pointerleave',onLeave);
      window.removeEventListener('deviceorientation',onTilt);
      scene?.dispose?.();disposeTree(three);renderer?.dispose();renderer?.forceContextLoss();canvas.remove();
      const a=audio.current;audio.current=null;if(a)window.setTimeout(()=>void a.ctx.close().catch(()=>{}),700);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[id]);

  return <div ref={dialog} className={`tale-stage${overlay?' is-overlay':''}`} data-tale={id} data-leaving={leaving||undefined}
    role={overlay?'region':'dialog'} aria-modal={overlay?undefined:true} aria-labelledby="tale-title">
    <div ref={host} className="tale-canvas"/>
    <header className="tale-top">
      <div><h2 id="tale-title">{tale.title}</h2>{hint&&<p>{hint}</p>}</div>
      <button ref={closeButton} type="button" className="tale-close" onClick={close} aria-label="Fechar conto"><X size={20}/></button>
    </header>
    {status==='loading'&&<p className="tale-status" role="status">{overlay?'Algo se mexe no céu do feed…':'Abrindo o portal…'}</p>}
    {status==='failed'&&<p className="tale-status" role="alert">Este aparelho não conseguiu abrir a cena 3D. Feche e tente num navegador com WebGL ativo.</p>}
    <div className="tale-bottom">
      {line&&<div className="tale-line" data-from={line.from} aria-live="polite" key={line.text}>{line.from==='ai'&&<span className="tale-line-from">Apollux AI</span>}<p>{line.text}</p></div>}
      <div className="tale-controls">
        {(()=>{const track=catalogTracks[id];return track?<CatalogPlayer query={track.query} match={track.match} start={track.start} label={track.label}/>:id!=='authentic'&&id!=='tacos'&&<TalePlayer id={id} audio={ensureAudio}/>;})()}
        {action&&<button type="button" className="tale-action" onClick={action.run}>{action.label}</button>}
      </div>
    </div>
    {stats&&<div className="tale-hud" role="group" aria-label="Placar">{stats.map(stat=><div key={stat.label} className="tale-hud-stat"><small>{stat.label}</small><strong>{stat.value}</strong>{stat.meter!=null&&<span className="tale-hud-meter" aria-hidden="true"><i style={{transform:`scaleX(${stat.meter})`}}/></span>}</div>)}</div>}
    {plaque&&<div className="tale-plaque" data-badge={plaque.badge||undefined} role="status" key={plaque.text}><span className="tale-plaque-icon" aria-hidden="true"/><div><span className="tale-plaque-kicker">{plaque.kicker}</span><p>{plaque.text}</p>{plaque.signature&&<small>{plaque.signature}</small>}</div></div>}
    {toast&&<div className="tale-toast" data-trophy={tale.trophy||undefined} role="status"><span className="tale-seal" aria-hidden="true"/><div><small>{tale.trophy?'Troféu desbloqueado':'Selo desbloqueado'}</small><strong>{toast}</strong></div></div>}
  </div>;
}
