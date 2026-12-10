'use client';
import {useId,type ReactNode} from 'react';
import {AnimatePresence,LayoutGroup,motion,useReducedMotion} from 'motion/react';
import {Check,TriangleAlert} from 'lucide-react';

export const tap={scale:.97};
const spring={type:'spring',stiffness:560,damping:36} as const;

/** Cartão de grupo: superfície sólida, raio de painel. */
export function SettingsCard({title,description,children,tone}:{title?:string;description?:string;children:ReactNode;tone?:'danger'}){
  const id=useId();
  return <section className={`st-card${tone==='danger'?' is-danger':''}`} aria-labelledby={title?id:undefined}>
    {title&&<header className="st-card-head"><h2 id={id}>{title}</h2>{description&&<p>{description}</p>}</header>}
    {children}
  </section>;
}

/** Linha com rótulo e descrição à esquerda e o controle à direita. */
export function SettingsRow({label,description,control,htmlFor}:{label:string;description?:string;control:ReactNode;htmlFor?:string}){
  return <div className="st-row">
    <div className="st-row-text">{htmlFor?<label htmlFor={htmlFor}>{label}</label>:<span className="st-row-label">{label}</span>}{description&&<p>{description}</p>}</div>
    <div className="st-row-control">{control}</div>
  </div>;
}

/** Interruptor acessível (role=switch); o botão desliza com mola. */
export function Switch({checked,onChange,label,disabled}:{checked:boolean;onChange:(value:boolean)=>void;label:string;disabled?:boolean}){
  return <motion.button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className="st-switch" data-on={checked} whileTap={disabled?undefined:tap} onClick={()=>onChange(!checked)}>
    <motion.span className="st-switch-knob" layout transition={spring}/>
  </motion.button>;
}

/** Escolha única em pílulas, com a seleção deslizando (layoutId). */
export function Segmented<T extends string>({options,value,onChange,label,name}:{options:{id:T;label:string}[];value:T;onChange:(value:T)=>void;label:string;name:string}){
  return <LayoutGroup id={`st-seg-${name}`}><div className="st-seg" role="radiogroup" aria-label={label}>
    {options.map(option=>{const selected=option.id===value;return <motion.button key={option.id} type="button" role="radio" aria-checked={selected} whileTap={tap} onClick={()=>onChange(option.id)}>
      {selected&&<motion.span layoutId={`st-seg-pill-${name}`} className="st-seg-pill" transition={spring}/>}
      <span>{option.label}</span>
    </motion.button>;})}
  </div></LayoutGroup>;
}

export type ToastState={id:number;text:string;tone:'ok'|'error'}|null;
/** Confirmação em lime, acima da Dock no mobile. */
export function Toast({toast}:{toast:ToastState}){
  const calm=useReducedMotion();
  return <div className="st-toast-region" aria-live="polite" role="status"><AnimatePresence>{toast&&<motion.div key={toast.id} className={`st-toast is-${toast.tone}`}
    initial={calm?{opacity:0}:{opacity:0,y:18,scale:.96}} animate={{opacity:1,y:0,scale:1}} exit={calm?{opacity:0}:{opacity:0,y:10,scale:.98}} transition={spring}>
    {toast.tone==='ok'?<Check size={17} strokeWidth={2.6}/>:<TriangleAlert size={17}/>}<span>{toast.text}</span>
  </motion.div>}</AnimatePresence></div>;
}

/** Barra de salvar que aparece quando há alterações pendentes. */
export function SaveBar({visible,busy,onSave,onDiscard}:{visible:boolean;busy:boolean;onSave:()=>void;onDiscard:()=>void}){
  return <AnimatePresence>{visible&&<motion.div className="st-savebar" initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} exit={{opacity:0,y:24}} transition={spring}>
    <span>Você tem alterações não salvas.</span>
    <motion.button type="button" className="st-btn st-btn-ghost" whileTap={tap} onClick={onDiscard} disabled={busy}>Descartar</motion.button>
    <motion.button type="button" className="st-btn st-btn-lime" whileTap={tap} onClick={onSave} disabled={busy}>{busy?'Salvando…':'Salvar alterações'}</motion.button>
  </motion.div>}</AnimatePresence>;
}
