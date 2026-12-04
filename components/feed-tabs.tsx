'use client';
import {LayoutGroup,motion} from 'motion/react';

export type FeedTabItem<T extends string>={id:T;label:string};
export default function FeedTabs<T extends string>({tabs,value,onSelect}:{tabs:FeedTabItem<T>[];value:T;onSelect:(id:T)=>void}){
  return <LayoutGroup id="feed-tabs"><div className="social-tabs" role="tablist" aria-label="Feed">
    {tabs.map(item=>{const selected=value===item.id;
      return <motion.button key={item.id} type="button" role="tab" aria-selected={selected} whileTap={{scale:.96}} onClick={()=>onSelect(item.id)}>
        {selected&&<motion.span layoutId="feed-tab-pill" className="tab-pill" transition={{type:'spring',stiffness:520,damping:38}}/>}
        <span className="tab-text">{item.label}</span>
      </motion.button>;})}
  </div></LayoutGroup>;
}
