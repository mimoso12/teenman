'use client';
import {LayoutGroup,motion} from 'motion/react';

export type ProfileTabItem<T extends string>={id:T;label:string};
/** Abas do perfil: a pílula lime desliza entre as abas com layoutId. */
export default function ProfileTabs<T extends string>({tabs,value,onSelect}:{tabs:ProfileTabItem<T>[];value:T;onSelect:(id:T)=>void}){
  return <LayoutGroup id="profile-tabs"><div className="pf-tabs" role="tablist" aria-label="Atividade do perfil">
    {tabs.map(item=>{const selected=value===item.id;
      return <motion.button key={item.id} type="button" role="tab" id={`pf-tab-${item.id}`} aria-selected={selected} aria-controls="pf-panel" tabIndex={selected?0:-1} whileTap={{scale:.96}} onClick={()=>onSelect(item.id)}
        onKeyDown={event=>{const index=tabs.findIndex(tab=>tab.id===item.id),step=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;if(!step)return;event.preventDefault();const next=tabs[(index+step+tabs.length)%tabs.length];onSelect(next.id);document.getElementById(`pf-tab-${next.id}`)?.focus();}}>
        {selected&&<motion.span layoutId="pf-tab-pill" className="pf-tab-pill" transition={{type:'spring',stiffness:520,damping:38}}/>}
        <span className="pf-tab-text">{item.label}</span>
      </motion.button>;})}
  </div></LayoutGroup>;
}
