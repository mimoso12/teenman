'use client';
import { useEffect,useRef,useState,type FormEvent,type ReactNode } from 'react';
import Link from 'next/link';
import Mark from './mark';
import { usePathname,useRouter,useSearchParams } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { LogOut,Search,MoreHorizontal,Settings as SettingsIcon } from 'lucide-react';
import {motion} from 'motion/react';
import SidebarNav,{dockLinks,moreEntries,isGroup} from './sidebar-nav';
import { supabase } from '../lib/supabase';
import {disableDevicePush} from '../lib/push-device';
import { useMusic } from './music-provider';
import { userHandle } from '../lib/post-media';
import { profileImage } from '../lib/profile';
import TrendingCinema from './trending-cinema';
import {useNotifications,NotificationBadge} from './notifications-provider';
import PostComposerProvider,{GlobalPostButton} from './post-composer';
import LiveRoomsProvider,{useLiveRooms} from './live-rooms-provider';
import {useSettings} from './use-settings';
import TalesProvider from './fairy-tales/tales-provider';
import {createTaleWatcher,detectTale,openTale} from '../lib/fairy-tales';

type ShellProps = {children: ReactNode; initialUser: User | null};

export default function SocialShell(props: ShellProps) {
  const {user, ready} = useMusic();
  // Salas ao vivo desligadas em Configurações: sem consulta, sem selo na navegação e sem faixa no feed.
  const {settings} = useSettings(user);
  return <LiveRoomsProvider userId={settings.liveRooms ? (user || (!ready ? props.initialUser : null))?.id : undefined}>
    <SocialShellContent {...props}/>
  </LiveRoomsProvider>;
}

function SocialShellContent({children,initialUser}:ShellProps){
  const notifications=useNotifications();
  const {rooms}=useLiveRooms();
  const liveCount=rooms.length;
  const music=useMusic(),router=useRouter(),pathname=usePathname(),params=useSearchParams();
  const user=music.user||(!music.ready?initialUser:null),profile=music.ownerProfile;
  const [query,setQuery]=useState(''),[leaving,setLeaving]=useState(false),[message,setMessage]=useState('');
  const more = useRef<HTMLDetailsElement>(null);
  const taleWatch=useRef(createTaleWatcher('search')),logoTaps=useRef<number[]>([]);
  useEffect(() => {more.current?.removeAttribute('open');}, [pathname, params]);
  const name=profile?.display_name||String(user?.user_metadata?.display_name||'Visitante');
  const handle=profile?.username?`@${profile.username}`:user?userHandle(name,user.id):'Entre na comunidade';
  const selected=pathname==='/settings'?'settings':['/books','/sports','/explore','/notifications','/rooms'].includes(pathname)?pathname.slice(1):pathname==='/games'?'games':pathname==='/music'?'music':pathname.startsWith('/profile')?'profile':['following','latest'].includes(params.get('view')||'')?'home':params.get('view')||'home';
  async function logout(){if(!supabase)return;setLeaving(true);setMessage('');try{await disableDevicePush();const {error}=await supabase.auth.signOut();if(error)setMessage('Não foi possível sair. Tente novamente.');else{router.replace('/');}}catch{setMessage('Não foi possível concluir a saída e desativar as notificações. Tente novamente.');}finally{setLeaving(false);}}
  function search(event:FormEvent){event.preventDefault();const tale=detectTale(query,'search');if(tale){openTale(tale);return;}router.push(`/explore?q=${encodeURIComponent(query.trim())}`);}
  function navLabel(name:string,id:string){
    if(id==='notifications'&&notifications.unread)return `${name}, ${notifications.unread} não lidas`;
    if(id==='rooms'&&liveCount)return `${name}, ${liveCount} ${liveCount===1?'sala ao vivo':'salas ao vivo'}`;
    return name;
  }
  function navBadge(id:string){
    if(id==='notifications')return <NotificationBadge count={notifications.unread}/>;
    if(id==='rooms'&&liveCount)return <span className="live-nav-badge" aria-hidden="true"/>;
    return null;
  }
  return <PostComposerProvider user={user}><div className="social-shell">
    <aside className="social-sidebar">
      <Link className="social-logo" href={user?'/feed':'/'} aria-label="Apollux início" onClick={event=>{const now=performance.now();logoTaps.current=[...logoTaps.current.filter(at=>now-at<1800),now];if(logoTaps.current.length>=5){event.preventDefault();logoTaps.current=[];openTale('neverland');}}}><Mark/><span className="logo-word">Apollux</span></Link>
      <SidebarNav selected={selected} label={navLabel} badge={navBadge}/>
      <GlobalPostButton/>
      <div className="social-account"><span className="avatar">{profileImage(profile?.avatar_url)?<img src={profileImage(profile?.avatar_url)!} alt=""/>:name.slice(0,1).toUpperCase()}</span><div><strong>{name}</strong><span>{handle}</span></div>{user&&<Link className="account-settings" href="/settings" aria-label="Configurações" title="Configurações" aria-current={pathname==='/settings'?'page':undefined}><SettingsIcon size={20}/></Link>}{user?<button aria-label="Sair da conta" title="Sair" onClick={logout} disabled={leaving}><LogOut size={20}/></button>:<Link href="/" aria-label="Entrar"><LogOut size={20}/></Link>}</div>
      {message&&<small role="status">{message}</small>}
    </aside>
    {children}
    <aside className="social-discovery">
      <form className="discovery-search" role="search" onSubmit={search}><Search size={19}/><input aria-label="Buscar no Apollux" placeholder="Buscar no Apollux" value={query} onChange={event=>{setQuery(event.target.value);taleWatch.current(event.target.value);}}/></form>
      <TrendingCinema/>
    </aside>
    <nav className="mobile-dock" aria-label="Navegação móvel">
      {dockLinks.map(({href,name,icon:Icon,id})=><motion.span key={id} whileTap={{scale:.92}} className="dock-item"><Link href={href} title={name}
        aria-current={selected===id?'page':undefined} aria-label={navLabel(name,id)}>
        {selected===id&&<motion.span layoutId="dock-pill" className="dock-pill" transition={{type:'spring',stiffness:520,damping:38}}/>}
        <Icon size={21}/>{navBadge(id)}
      </Link></motion.span>)}
      <GlobalPostButton mobile/>
      <details ref={more} className="dock-more" onKeyDown={event=>{if(event.key==='Escape')more.current?.removeAttribute('open');}}>
        <summary aria-label="Mais destinos"><MoreHorizontal size={23}/></summary>
        <div className="dock-more-menu">
          {moreEntries.map(entry=>isGroup(entry)?<div className="dock-group" key={entry.id}><p>{entry.name}</p>{entry.items.map(({href,name,icon:Icon,id})=><Link key={id} href={href} aria-current={selected===id?'page':undefined} onClick={()=>more.current?.removeAttribute('open')}><Icon size={18}/>{name}</Link>)}</div>:<Link key={entry.id} href={entry.href} aria-current={selected===entry.id?'page':undefined} onClick={()=>more.current?.removeAttribute('open')}><entry.icon size={18}/>{entry.name}</Link>)}
          {user&&<Link href="/settings" aria-current={pathname==='/settings'?'page':undefined} onClick={()=>more.current?.removeAttribute('open')}><SettingsIcon size={18}/>Configurações</Link>}{user?<button type="button" disabled={leaving} onClick={logout}><LogOut size={18}/>Sair da conta</button>:<Link href="/"><LogOut size={18}/>Entrar</Link>}
          {message&&<small role="status">{message}</small>}
        </div>
      </details>
    </nav>
    <TalesProvider user={user}/>
  </div></PostComposerProvider>;
}
