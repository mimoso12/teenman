'use client';
import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {X} from 'lucide-react';
import {taleById,type TaleId} from '../../lib/fairy-tales';
import type {Pointer,SceneAction,SceneFactory,SceneKit,TaleScene} from './scenes/kit';
import {disposeTree} from './scenes/kit';
import WasItRealPlayer from './was-it-real-player';
import './tale-stage.css';

const scenes:Record<TaleId,()=>Promise<{default:SceneFactory}>>={
  neverland:()=>import('./scenes/neverland'),
  'jolly-roger':()=>import('./scenes/jolly-roger'),
  wonderland:()=>import('./scenes/wonderland'),
  mirror:()=>import('./scenes/mirror'),
  rose:()=>import('./scenes/rose'),
  lamp:()=>import('./scenes/lamp'),
};

type Props={id:TaleId;sealed:boolean;onUnlock:(id:TaleId)=>boolean;onClose:()=>void};
type Line={text:string;from:'ai'|'tale'};

export default function TaleStage({id,sealed,onUnlock,onClose}:Props){
  const tale=taleById(id);
  const host=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDivElement>(null),closeButton=useRef<HTMLButtonElement>(null);
  const audio=useRef<AudioContext|null>(null);
  const [line,setLine]=useState<Line|null>(null),[hint,setHint]=useState(''),[action,setAction]=useState<SceneAction>(null);
  const [toast,setToast]=useState(''),[status,setStatus]=useState<'loading'|'ready'|'failed'>('loading'),[leaving,setLeaving]=useState(false);
  const unlocked=useRef(sealed);

  function close(){setLeaving(true);window.setTimeout(onClose,280);}

  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';closeButton.current?.focus();
    const onKey=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();close();}
      if(event.key==='Tab'&&dialog.current){
        const items=[...dialog.current.querySelectorAll<HTMLElement>('button,input,[tabindex="0"]')].filter(el=>!el.hasAttribute('disabled'));
        if(!items.length)return;const first=items[0],last=items[items.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    };
    window.addEventListener('keydown',onKey);
    return()=>{window.removeEventListener('keydown',onKey);document.body.style.overflow=overflow;previous?.focus?.();};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  useEffect(()=>{
    const mount=host.current;if(!mount)return;
    let disposed=false,frame=0,scene:TaleScene|null=null,renderer:THREE.WebGLRenderer|null=null;
    const three=new THREE.Scene();three.background=new THREE.Color('#000000');
    const camera=new THREE.PerspectiveCamera(50,1,.1,400);camera.position.set(0,0,10);
    const pointer:Pointer={x:0,y:0,active:false,travel:0,tiltX:0,tiltY:0};
    const tapHandlers:((hit:boolean)=>void)[]=[];
    const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2();
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try{
      renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    }catch{setStatus('failed');return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);
    const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');

    function resize(){if(!renderer||!mount)return;const w=mount.clientWidth,h=mount.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();}
    resize();const observer=new ResizeObserver(resize);observer.observe(mount);

    function toPointer(event:PointerEvent){
      const rect=canvas.getBoundingClientRect(),x=((event.clientX-rect.left)/rect.width)*2-1,y=-((event.clientY-rect.top)/rect.height)*2+1;
      pointer.travel+=Math.hypot(x-pointer.x,y-pointer.y);pointer.x=x;pointer.y=y;pointer.active=true;
    }
    const onMove=(event:PointerEvent)=>toPointer(event);
    const onLeave=()=>{pointer.active=false;};
    let downAt=0;
    const onDown=(event:PointerEvent)=>{toPointer(event);downAt=performance.now();};
    const onUp=(event:PointerEvent)=>{toPointer(event);if(performance.now()-downAt<400){const hit=!!kit.pick(three.children);tapHandlers.forEach(handler=>handler(hit));}};
    const onTilt=(event:DeviceOrientationEvent)=>{if(event.gamma==null||event.beta==null)return;pointer.tiltX=THREE.MathUtils.clamp(event.gamma/35,-1,1);pointer.tiltY=THREE.MathUtils.clamp((event.beta-45)/35,-1,1);};
    canvas.addEventListener('pointermove',onMove);canvas.addEventListener('pointerdown',onDown);canvas.addEventListener('pointerup',onUp);canvas.addEventListener('pointerleave',onLeave);
    window.addEventListener('deviceorientation',onTilt);

    const kit:SceneKit={
      scene:three,camera,renderer,pointer,reduced,compact:mount.clientWidth<700,
      unlock(){if(unlocked.current)return;unlocked.current=true;if(onUnlock(id)){setToast(tale.seal);window.setTimeout(()=>setToast(''),4200);}},
      say(text,from='tale'){setLine({text,from});},
      hint:setHint,
      setAction,
      audio(){
        if(audio.current)return audio.current;
        try{const Ctx=window.AudioContext||(window as unknown as {webkitAudioContext:typeof AudioContext}).webkitAudioContext;audio.current=new Ctx();void audio.current.resume();}catch{audio.current=null;}
        return audio.current;
      },
      pick(objects){ndc.set(pointer.x,pointer.y);raycaster.setFromCamera(ndc,camera);return raycaster.intersectObjects(objects,true)[0]??null;},
      onTap(handler){tapHandlers.push(handler);},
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
      canvas.removeEventListener('pointermove',onMove);canvas.removeEventListener('pointerdown',onDown);canvas.removeEventListener('pointerup',onUp);canvas.removeEventListener('pointerleave',onLeave);
      window.removeEventListener('deviceorientation',onTilt);
      scene?.dispose?.();disposeTree(three);renderer?.dispose();renderer?.forceContextLoss();canvas.remove();
      void audio.current?.close().catch(()=>{});audio.current=null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[id]);

  return <div ref={dialog} className="tale-stage" data-tale={id} data-leaving={leaving||undefined} role="dialog" aria-modal="true" aria-labelledby="tale-title">
    <div ref={host} className="tale-canvas"/>
    <header className="tale-top">
      <div><h2 id="tale-title">{tale.title}</h2>{hint&&<p>{hint}</p>}</div>
      <button ref={closeButton} type="button" className="tale-close" onClick={close} aria-label="Fechar conto"><X size={20}/></button>
    </header>
    {status==='loading'&&<p className="tale-status" role="status">Abrindo o livro…</p>}
    {status==='failed'&&<p className="tale-status" role="alert">Este aparelho não conseguiu abrir a cena 3D. Feche e tente num navegador com WebGL ativo.</p>}
    <div className="tale-bottom">
      {line&&<div className="tale-line" data-from={line.from} aria-live="polite" key={line.text}>{line.from==='ai'&&<span className="tale-line-from">Apollux AI</span>}<p>{line.text}</p></div>}
      <div className="tale-controls">
        {id==='neverland'&&<WasItRealPlayer audio={()=>{
          if(audio.current)return audio.current;
          try{audio.current=new AudioContext();void audio.current.resume();}catch{audio.current=null;}
          return audio.current;
        }}/>}
        {action&&<button type="button" className="tale-action" onClick={action.run}>{action.label}</button>}
      </div>
    </div>
    {toast&&<div className="tale-toast" role="status"><span className="tale-seal" aria-hidden="true"/><div><small>Selo desbloqueado</small><strong>{toast}</strong></div></div>}
  </div>;
}
