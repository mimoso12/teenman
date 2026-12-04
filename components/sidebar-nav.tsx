'use client';
import {useState,type ReactNode} from 'react';
import Link from 'next/link';
import {AnimatePresence,LayoutGroup,motion} from 'motion/react';
import {Bell,BookOpen,ChevronDown,Clapperboard,Film,Gamepad2,Home,Landmark,Music2,Newspaper,Radio,Search,Sparkles,Trophy,UserRound,Vote,type LucideIcon} from 'lucide-react';

export type NavLeaf={href:string;name:string;icon:LucideIcon;id:string};
export type NavGroup={id:string;name:string;icon:LucideIcon;items:NavLeaf[]};
export type NavEntry=NavLeaf|NavGroup;
export const isGroup=(entry:NavEntry):entry is NavGroup=>'items' in entry;

const home:NavLeaf={href:'/feed',name:'Início',icon:Home,id:'home'};
const explore:NavLeaf={href:'/explore',name:'Explorar',icon:Search,id:'explore'};
const rooms:NavLeaf={href:'/rooms',name:'Salas',icon:Radio,id:'rooms'};
const notifications:NavLeaf={href:'/notifications',name:'Notificações',icon:Bell,id:'notifications'};
const ai:NavLeaf={href:'/feed#apollux-ai',name:'Apollux AI',icon:Sparkles,id:'ai'};
const profile:NavLeaf={href:'/profile',name:'Perfil',icon:UserRound,id:'profile'};
export const popGroup:NavGroup={id:'pop',name:'Cultura pop',icon:Clapperboard,items:[
  {href:'/music',name:'Música',icon:Music2,id:'music'},
  {href:'/feed?view=catalog',name:'Séries e filmes',icon:Film,id:'catalog'},
  {href:'/books',name:'Livros',icon:BookOpen,id:'books'},
  {href:'/games',name:'Games',icon:Gamepad2,id:'games'},
  {href:'/sports',name:'Esportes',icon:Trophy,id:'sports'},
]};
export const civicGroup:NavGroup={id:'civic-group',name:'Cidadania',icon:Landmark,items:[
  {href:'/civic',name:'Radar cívico',icon:Vote,id:'civic'},
  {href:'/news',name:'Notícias',icon:Newspaper,id:'news'},
]};
// Exatamente 8 botões na sidebar.
export const sidebarEntries:NavEntry[]=[home,explore,popGroup,civicGroup,rooms,notifications,ai,profile];
export const dockLinks:NavLeaf[]=[home,explore,rooms,notifications];
export const moreEntries:NavEntry[]=[popGroup,civicGroup,ai,profile];

type Props={selected:string;label:(name:string,id:string)=>string;badge:(id:string)=>ReactNode};

export default function SidebarNav({selected,label,badge}:Props){
  const [toggled,setToggled]=useState<Record<string,boolean>>({});
  function leaf({href,name,icon:Icon,id}:NavLeaf,sub=false){
    const active=selected===id;
    return <Link key={id} href={href} className={`${active?'active ':''}${sub?'nav-sub':''}`.trim()} title={name} aria-label={label(name,id)} aria-current={active?'page':undefined}>
      {active&&<motion.span layoutId="sidebar-pill" className="nav-pill" transition={{type:'spring',stiffness:520,damping:38}}/>}
      <motion.span className="nav-row" whileTap={{scale:.96}}>
        <span className="nav-icon"><Icon size={sub?17:21} strokeWidth={1.9}/>{badge(id)}</span>
        <span className="nav-label">{name}</span>
      </motion.span>
    </Link>;
  }
  return <nav aria-label="Navegação principal"><LayoutGroup id="sidebar">{sidebarEntries.map(entry=>{
    if(!isGroup(entry))return leaf(entry);
    const childActive=entry.items.some(item=>item.id===selected);
    const open=toggled[entry.id]??childActive;
    const Icon=entry.icon;
    return <div className="nav-group" key={entry.id} data-open={open}>
      <motion.button type="button" whileTap={{scale:.96}} className={childActive?'group-toggle has-active':'group-toggle'} aria-expanded={open} aria-controls={`sub-${entry.id}`} title={entry.name} onClick={()=>setToggled(state=>({...state,[entry.id]:!open}))}>
        <span className="nav-row"><span className="nav-icon"><Icon size={21} strokeWidth={1.9}/></span><span className="nav-label">{entry.name}</span></span>
        <ChevronDown className="nav-chevron" size={16} aria-hidden="true"/>
      </motion.button>
      <AnimatePresence initial={false}>{open&&<motion.div id={`sub-${entry.id}`} className="nav-sublist" initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}} transition={{duration:.22,ease:[.2,.8,.2,1]}}>
        {entry.items.map(item=>leaf(item,true))}
      </motion.div>}</AnimatePresence>
    </div>;
  })}</LayoutGroup></nav>;
}
