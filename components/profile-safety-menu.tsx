'use client';
import {useEffect,useRef,useState} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {Ban,Ellipsis,VolumeX,Undo2} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {setBlock,type BlockKind} from '../lib/settings';
import {hiddenAuthorsEvent} from './use-settings';

/** Silenciar ou bloquear a pessoa deste perfil; a lista completa fica em Configurações > Privacidade. */
export default function ProfileSafetyMenu({viewerId,targetId,name}:{viewerId:string;targetId:string;name:string}){
  const [open,setOpen]=useState(false),[state,setState]=useState<BlockKind|null|'unavailable'>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(!supabase)return;let active=true;void supabase.from('user_blocks').select('kind').eq('blocker_id',viewerId).eq('blocked_id',targetId).maybeSingle().then(({data,error})=>{if(active)setState(error?'unavailable':(data?.kind as BlockKind|undefined)||null);});return()=>{active=false;};},[viewerId,targetId]);
  useEffect(()=>{if(!open)return;const close=(event:Event)=>{if(event instanceof KeyboardEvent?event.key==='Escape':!root.current?.contains(event.target as Node))setOpen(false);};document.addEventListener('pointerdown',close);document.addEventListener('keydown',close);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',close);};},[open]);
  useEffect(()=>{if(!message)return;const timer=setTimeout(()=>setMessage(''),3200);return()=>clearTimeout(timer);},[message]);
  async function apply(kind:BlockKind|null){
    if(!supabase||busy)return;setBusy(true);setMessage('');
    const ok=await setBlock(supabase,viewerId,targetId,kind);setBusy(false);
    if(!ok){setMessage('Não foi possível atualizar agora.');return;}
    setState(kind);setOpen(false);window.dispatchEvent(new Event(hiddenAuthorsEvent));
    setMessage(kind==='block'?`${name} foi bloqueado.`:kind==='mute'?`${name} foi silenciado.`:`${name} voltou ao seu feed.`);
  }
  const current=state==='unavailable'?null:state;
  return <div className="pf-safety" ref={root}>
    <motion.button type="button" className="pf-btn pf-btn-ghost pf-btn-icon" whileTap={{scale:.96}} aria-label={`Mais opções para ${name}`} aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(value=>!value)}><Ellipsis size={18}/></motion.button>
    <AnimatePresence>{open&&<motion.div className="pf-safety-menu" role="menu" initial={{opacity:0,y:-6,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:-6,scale:.98}} transition={{duration:.16}}>
      {state==='unavailable'?<p>Silenciar e bloquear ainda não estão ativados no servidor.</p>:<>
        {current!=='mute'&&<button type="button" role="menuitem" disabled={busy} onClick={()=>void apply('mute')}><VolumeX size={16}/><span><strong>Silenciar</strong><small>Some do seu feed e das notificações.</small></span></button>}
        {current!=='block'&&<button type="button" role="menuitem" disabled={busy} onClick={()=>void apply('block')} className="is-danger"><Ban size={16}/><span><strong>Bloquear</strong><small>Também não vê seus posts nem responde a você.</small></span></button>}
        {current&&<button type="button" role="menuitem" disabled={busy} onClick={()=>void apply(null)}><Undo2 size={16}/><span><strong>{current==='block'?'Desbloquear':'Deixar de silenciar'}</strong></span></button>}
      </>}
    </motion.div>}</AnimatePresence>
    {message&&<p className="pf-safety-status" role="status">{message}</p>}
  </div>;
}
