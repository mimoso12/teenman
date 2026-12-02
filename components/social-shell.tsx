'use client';
import { useEffect,useRef,useState,type FormEvent,type ReactNode } from 'react';
import Link from 'next/link';
import Mark from './mark';
import { usePathname,useRouter,useSearchParams } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { Bell,Home,LogOut,Radio,Search,MoreHorizontal,Sparkles,UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {disableDevicePush} from '../lib/push-device';
import { useMusic } from './music-provider';
import { userHandle } from '../lib/post-media';
import { profileImage } from '../lib/profile';
import TrendingCinema from './trending-cinema';
import {useNotifications,NotificationBadge} from './notifications-provider';
import PostComposerProvider,{GlobalPostButton} from './post-composer';
import LiveRoomsProvider,{useLiveRooms} from './live-rooms-provider';

const dockLinks = [
  {href:'/feed',name:'Início',icon:Home,view:'home'},
  {href:'/explore',name:'Explorar',icon:Search,view:'explore'},
  {href:'/rooms',name:'Salas',icon:Radio,view:'rooms'},
  {href:'/notifications',name:'Notificações',icon:Bell,view:'notifications'},
];
const extraLinks = [
  {href:'/feed#apollux-ai',name:'Apollux AI',icon:Sparkles,view:'ai'},
  {href:'/profile',name:'Perfil',icon:UserRound,view:'profile'},
];
type ShellProps = {children: ReactNode; initialUser: User | null};

export default function SocialShell(props: ShellProps) {
  const {user, ready} = useMusic();
  return <LiveRoomsProvider userId={(user || (!ready ? props.initialUser : null))?.id}>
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
  useEffect(() => {more.current?.removeAttribute('open');}, [pathname, params]);
  const name=profile?.display_name||String(user?.user_metadata?.display_name||'Visitante');
  const handle=profile?.username?`@${profile.username}`:user?userHandle(name,user.id):'Entre na comunidade';
  const selected=['/books','/sports','/news','/explore','/notifications','/rooms'].includes(pathname)?pathname.slice(1):pathname==='/games'?'games':pathname==='/civic'?'civic':pathname==='/music'?'music':pathname.startsWith('/profile')?'profile':['following','latest'].includes(params.get('view')||'')?'home':params.get('view')||'home';
  async function logout(){if(!supabase)return;setLeaving(true);setMessage('');try{await disableDevicePush();const {error}=await supabase.auth.signOut();if(error)setMessage('Não foi possível sair. Tente novamente.');else{router.replace('/');}}catch{setMessage('Não foi possível concluir a saída e desativar as notificações. Tente novamente.');}finally{setLeaving(false);}}
  function search(event:FormEvent){event.preventDefault();router.push(`/explore?q=${encodeURIComponent(query.trim())}`);}
  function navLabel(name:string,view:string){
    if(view==='notifications'&&notifications.unread)return `${name}, ${notifications.unread} não lidas`;
    if(view==='rooms'&&liveCount)return `${name}, ${liveCount} ${liveCount===1?'sala ao vivo':'salas ao vivo'}`;
    return name;
  }
  function navBadge(view:string){
    if(view==='notifications')return <NotificationBadge count={notifications.unread}/>;
    if(view==='rooms'&&liveCount)return <span className="live-nav-badge" aria-hidden="true"/>;
    return null;
  }
  return <PostComposerProvider user={user}><div className="social-shell">
    <aside className="social-sidebar">
      <Link className="social-logo" href={user?'/feed':'/'} aria-label="Apollux início"><Mark/></Link>
      <nav aria-label="Navegação principal">{[...dockLinks,...extraLinks].map(({href,name,icon:Icon,view})=>
        <Link key={view} href={href} className={selected===view?'active':''} title={name} aria-label={navLabel(name,view)} aria-current={selected===view?'page':undefined}>
          <span className="nav-icon"><Icon size={27} strokeWidth={1.8}/>{navBadge(view)}</span>
          <span className="nav-label">{name}</span>
        </Link>
      )}</nav>
      <GlobalPostButton/>
      <div className="social-account"><span className="avatar">{profileImage(profile?.avatar_url)?<img src={profileImage(profile?.avatar_url)!} alt=""/>:name.slice(0,1).toUpperCase()}</span><div><strong>{name}</strong><span>{handle}</span></div>{user?<button aria-label="Sair da conta" title="Sair" onClick={logout} disabled={leaving}><LogOut size={20}/></button>:<Link href="/" aria-label="Entrar"><LogOut size={20}/></Link>}</div>
      {message&&<small role="status">{message}</small>}
    </aside>
    {children}
    <aside className="social-discovery">
      <form className="discovery-search" role="search" onSubmit={search}><Search size={19}/><input aria-label="Buscar no Apollux" placeholder="Buscar no Apollux" value={query} onChange={event=>setQuery(event.target.value)}/></form>
      <TrendingCinema/>
    </aside>
    <nav className="mobile-dock" aria-label="Navegação móvel">
      {dockLinks.map(({href,name,icon:Icon,view})=><Link key={view} href={href} title={name}
        aria-current={selected===view?'page':undefined} aria-label={navLabel(name,view)}>
        <Icon size={21}/>{navBadge(view)}
      </Link>)}
      <GlobalPostButton mobile/>
      <details ref={more} className="dock-more" onKeyDown={event=>{if(event.key==='Escape')more.current?.removeAttribute('open');}}>
        <summary aria-label="Mais destinos"><MoreHorizontal size={23}/></summary>
        <div className="dock-more-menu">
          {extraLinks.map(({href,name,icon:Icon,view})=><Link key={view} href={href} aria-current={selected===view?'page':undefined} onClick={()=>more.current?.removeAttribute('open')}><Icon size={18}/>{name}</Link>)}
          {user?<button type="button" disabled={leaving} onClick={logout}><LogOut size={18}/>Sair da conta</button>:<Link href="/"><LogOut size={18}/>Entrar</Link>}
          {message&&<small role="status">{message}</small>}
        </div>
      </details>
    </nav>
  </div></PostComposerProvider>;
}
