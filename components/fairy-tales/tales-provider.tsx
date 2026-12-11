'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import {usePathname,useRouter} from 'next/navigation';
import type {User} from '@supabase/supabase-js';
import {BookOpen} from 'lucide-react';
import {OPEN_EVENT,SEALS_EVENT,cleanSeals,isOverlayTale,readSeals,syncSeals,tales,unlockSeal,writeSeals,type TaleId} from '../../lib/fairy-tales';
import './tales-shell.css';

// three.js, cenas, trilhas e o livro só baixam quando alguém descobre um segredo.
const TaleStage=dynamic(()=>import('./tale-stage'),{ssr:false});
const TaleBook=dynamic(()=>import('./tale-book'),{ssr:false});

export default function TalesProvider({user}:{user:User|null}){
  const router=useRouter(),pathname=usePathname();
  const [seals,setSeals]=useState<TaleId[]>([]),[active,setActive]=useState<TaleId|null>(null),[book,setBook]=useState(false);
  const sealsRef=useRef<TaleId[]>([]),pathRef=useRef(pathname);
  pathRef.current=pathname;
  const commit=useCallback((next:TaleId[])=>{sealsRef.current=next;setSeals(next);},[]);

  useEffect(()=>{
    commit(readSeals());
    const onOpen=(event:Event)=>{
      const id=(event as CustomEvent<TaleId>).detail;setBook(false);
      // Terra do Nunca e Jolly Roger acontecem por cima do feed; os demais contos abrem um portal.
      if(isOverlayTale(id)){if(pathRef.current!=='/feed')router.push('/feed');setActive(id);}
      else{setActive(null);router.push(`/contos/${id}`);}
    };
    const onSeals=(event:Event)=>commit(cleanSeals((event as CustomEvent<TaleId[]>).detail));
    window.addEventListener(OPEN_EVENT,onOpen);window.addEventListener(SEALS_EVENT,onSeals);
    return()=>{window.removeEventListener(OPEN_EVENT,onOpen);window.removeEventListener(SEALS_EVENT,onSeals);};
  },[commit,router]);

  // Selos acompanham a conta: une o que está no aparelho com o que está no perfil.
  useEffect(()=>{
    if(!user)return;
    const remote=cleanSeals(user.user_metadata?.apollux_contos),local=readSeals();
    const merged=cleanSeals([...local,...remote]);
    if(merged.length!==local.length)writeSeals(merged);
    if(merged.length!==remote.length)void syncSeals(merged);
  },[user]);

  useEffect(()=>{
    const root=document.documentElement;
    if(seals.includes('mirror'))root.dataset.taleFrame='crystal';else delete root.dataset.taleFrame;
  },[seals]);

  return <>
    {seals.length>0&&!active&&<button type="button" className="tale-book-button" onClick={()=>setBook(true)} aria-label={`Livro de Contos, ${seals.length} de ${tales.length} segredos`} title="Livro de Contos"><BookOpen size={16}/><span>{seals.length}/{tales.length}</span></button>}
    {book&&<TaleBook seals={seals} onClose={()=>setBook(false)}/>}
    {active&&<TaleStage key={active} id={active} sealed={seals.includes(active)} onUnlock={unlockSeal} onClose={()=>setActive(null)}/>}
  </>;
}
