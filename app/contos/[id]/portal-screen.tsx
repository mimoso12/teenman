'use client';
import {useEffect,useState} from 'react';
import dynamic from 'next/dynamic';
import {useRouter} from 'next/navigation';
import {OPEN_EVENT,readSeals,unlockSeal,type TaleId} from '../../../lib/fairy-tales';

const TaleStage=dynamic(()=>import('../../../components/fairy-tales/tale-stage'),{ssr:false,loading:()=><p style={{position:'fixed',inset:'50% 0 auto',textAlign:'center',color:'#a3a3ad',fontSize:15,margin:0}}>Abrindo o portal…</p>});

export default function PortalScreen({id}:{id:TaleId}){
  const router=useRouter();
  const [sealed,setSealed]=useState<boolean|null>(null);
  useEffect(()=>{setSealed(readSeals().includes(id));},[id]);
  // Fora do shell, um conto pedido de dentro do portal (ex.: Livro) segue pelo mesmo caminho.
  useEffect(()=>{
    const onOpen=(event:Event)=>{const next=(event as CustomEvent<TaleId>).detail;router.push(next==='neverland'||next==='jolly-roger'?'/feed':`/contos/${next}`);};
    window.addEventListener(OPEN_EVENT,onOpen);return()=>window.removeEventListener(OPEN_EVENT,onOpen);
  },[router]);
  function leave(){if(window.history.length>1)router.back();else router.push('/feed');}
  return <main style={{minHeight:'100svh',background:'#000'}}>
    {sealed!==null&&<TaleStage id={id} sealed={sealed} onUnlock={unlockSeal} onClose={leave}/>}
  </main>;
}
