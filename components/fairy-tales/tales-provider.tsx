'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import type {User} from '@supabase/supabase-js';
import {BookOpen} from 'lucide-react';
import {supabase} from '../../lib/supabase';
import {OPEN_EVENT,SEALS_EVENT,cleanSeals,readSeals,writeSeals,type TaleId} from '../../lib/fairy-tales';
import './tales-shell.css';

// three.js, cenas, trilha e o livro só baixam quando alguém descobre um segredo.
const TaleStage=dynamic(()=>import('./tale-stage'),{ssr:false});
const TaleBook=dynamic(()=>import('./tale-book'),{ssr:false});

export default function TalesProvider({user}:{user:User|null}){
  const [seals,setSeals]=useState<TaleId[]>([]),[active,setActive]=useState<TaleId|null>(null),[book,setBook]=useState(false);
  const sealsRef=useRef<TaleId[]>([]);
  const commit=useCallback((next:TaleId[])=>{sealsRef.current=next;setSeals(next);},[]);

  useEffect(()=>{
    commit(readSeals());
    const onOpen=(event:Event)=>{setBook(false);setActive((event as CustomEvent<TaleId>).detail);};
    const onSeals=(event:Event)=>commit(cleanSeals((event as CustomEvent<TaleId[]>).detail));
    window.addEventListener(OPEN_EVENT,onOpen);window.addEventListener(SEALS_EVENT,onSeals);
    return()=>{window.removeEventListener(OPEN_EVENT,onOpen);window.removeEventListener(SEALS_EVENT,onSeals);};
  },[commit]);

  // Selos acompanham a conta: une o que está no aparelho com o que está no perfil.
  useEffect(()=>{
    if(!user||!supabase)return;
    const remote=cleanSeals(user.user_metadata?.apollux_contos);
    const merged=cleanSeals([...readSeals(),...remote]);
    if(merged.length!==readSeals().length)writeSeals(merged);
    if(merged.length!==remote.length)void supabase.auth.updateUser({data:{apollux_contos:merged}}).catch(()=>{});
  },[user]);

  useEffect(()=>{
    const root=document.documentElement;
    if(seals.includes('mirror'))root.dataset.taleFrame='crystal';else delete root.dataset.taleFrame;
  },[seals]);

  const unlock=useCallback((id:TaleId)=>{
    if(sealsRef.current.includes(id))return false;
    const next=[...sealsRef.current,id];
    writeSeals(next);
    if(user&&supabase)void supabase.auth.updateUser({data:{apollux_contos:next}}).catch(()=>{});
    return true;
  },[user]);

  return <>
    {seals.length>0&&!active&&<button type="button" className="tale-book-button" onClick={()=>setBook(true)} aria-label={`Livro de Contos, ${seals.length} de 6 segredos`} title="Livro de Contos"><BookOpen size={16}/><span>{seals.length}/6</span></button>}
    {book&&<TaleBook seals={seals} onClose={()=>setBook(false)} onOpen={id=>{setBook(false);setActive(id);}}/>}
    {active&&<TaleStage key={active} id={active} sealed={seals.includes(active)} onUnlock={unlock} onClose={()=>setActive(null)}/>}
  </>;
}
