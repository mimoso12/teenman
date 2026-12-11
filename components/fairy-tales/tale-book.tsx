'use client';
import {useEffect,useRef} from 'react';
import {X} from 'lucide-react';
import {isOverlayTale,openTale,tales,type TaleId} from '../../lib/fairy-tales';
import './tale-stage.css';

export default function TaleBook({seals,onClose}:{seals:TaleId[];onClose:()=>void}){
  const closeButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;closeButton.current?.focus();
    const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();};
    window.addEventListener('keydown',onKey);
    return()=>{window.removeEventListener('keydown',onKey);previous?.focus?.();};
  },[onClose]);
  return <div className="tale-book" role="dialog" aria-modal="true" aria-labelledby="tale-book-title" onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className="tale-book-panel">
      <div className="tale-book-head">
        <div><h2 id="tale-book-title">Livro de Contos</h2><p>{seals.length} de {tales.length} segredos encontrados. Toque num conto para viver de novo.</p></div>
        <button ref={closeButton} type="button" className="tale-close" onClick={onClose} aria-label="Fechar Livro de Contos"><X size={20}/></button>
      </div>
      <ul className="tale-book-list">
        {tales.map(tale=>seals.includes(tale.id)
          ?<li key={tale.id} data-trophy={tale.trophy||undefined}><button type="button" onClick={()=>openTale(tale.id)}><span className="tale-seal" aria-hidden="true"/><div><strong>{tale.seal}</strong><span>{tale.trophy?'Troféu lendário · ':''}{tale.title}{isOverlayTale(tale.id)?', por cima do feed':', em portal próprio'}</span></div></button></li>
          :<li key={tale.id} data-trophy={tale.trophy||undefined}><div><span className="tale-seal" aria-hidden="true"/><div><strong>{tale.trophy?'Troféu escondido':'Página em branco'}</strong><span>{tale.hint}</span></div></div></li>)}
      </ul>
    </div>
  </div>;
}
