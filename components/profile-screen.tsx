'use client';
import {sendSocialNotification,removeSocialNotification} from '../lib/notifications';
import { useCallback,useEffect,useState } from 'react';
import Link from 'next/link';
import { ArrowLeft,BookOpen,Clapperboard,Gamepad2,Heart,MessageCircle,Music2,PencilLine,Repeat2,Trophy,Tv } from 'lucide-react';
import {cultureTags,emptyCulture,loadProfileCulture,type CultureTag,type ProfileCulture} from '../lib/profile-culture';
import ProfileTabs from './profile-tabs';
import ProfileSafetyMenu from './profile-safety-menu';
import { Settings as SettingsIcon } from 'lucide-react';
import ProfileVibeCard from './profile-vibe-card';
import TapButton from './tap-button';
import { supabase } from '../lib/supabase';
import { fetchProfile,profileImage,type ProfileData } from '../lib/profile';
import { trackFromProfile } from '../lib/vibe';
import { splitPost,userHandle } from '../lib/post-media';
import {loadPostAuthors,postPresentation,type FeedPost,type PostAuthor} from '../lib/post-composer';
import PostAvatar from './post-avatar';
import PostMedia from './post-media';
import ProfileEditor from './profile-editor';
import { useMusic } from './music-provider';
import {loadProfileTimeline} from '../lib/reposts';
import {useReposts} from './use-reposts';
import RepostButton from './repost-button';
type Post=FeedPost & {replyTo?:string;repostedAt?:string;timelineAt?:string};
type Tab='posts'|'culture'|'replies'|'likes';
// "Posts" já mistura publicações próprias e republicações (loadProfileTimeline).
const tabs:{id:Tab;label:string}[]=[{id:'posts',label:'Posts'},{id:'culture',label:'Cultura pop'},{id:'replies',label:'Respostas'},{id:'likes',label:'Curtidas'}];
const tagIcons:Record<CultureTag,typeof Music2>={musica:Music2,cinema:Clapperboard,series:Tv,games:Gamepad2,livros:BookOpen,esportes:Trophy};
const culturePost=/filme|livro|cinema|s[ée]rie|leitura|trailer|hist[óo]ria|m[úu]sica|[áa]lbum|disco|faixa|game|jogo|spotify|tmdb/i;
const emptyCopy:Record<Tab,{title:(owner:boolean)=>string;body:(owner:boolean)=>string}>={
  posts:{title:owner=>owner?'Seu mural está esperando o primeiro post.':'Nenhum post por aqui ainda.',body:owner=>owner?'Comente o filme de ontem ou a música que não sai da sua cabeça.':'Quando aparecer algo novo, você vê aqui.'},
  culture:{title:()=>'Nada de cultura pop por enquanto.',body:()=>'Posts sobre músicas, filmes, séries, livros e games aparecem nesta aba.'},
  replies:{title:()=>'Nenhuma resposta ainda.',body:()=>'Respostas em conversas do feed aparecem aqui.'},
  likes:{title:()=>'Nenhuma curtida ainda.',body:()=>'Os posts curtidos por este perfil aparecem aqui.'},
};
export default function ProfileScreen({initialProfile,viewerId}:{initialProfile:ProfileData;viewerId:string|null}){
  const music=useMusic();const [profile,setProfile]=useState(initialProfile);
  const userId=music.user?.id||viewerId,isOwner=userId===profile.id;
  const [tab,setTab]=useState<Tab>('posts'),[editing,setEditing]=useState(false);
  const [authors,setAuthors]=useState<Record<string,PostAuthor>>({}),[revision,setRevision]=useState(0);
  const [items,setItems]=useState<Post[]>([]),[loading,setLoading]=useState(true),[notice,setNotice]=useState('');
  const [postCount,setPostCount]=useState<number|null>(null),[counts,setCounts]=useState<{following:number|null;followers:number|null}>({following:null,followers:null});
  const republications=useReposts(items.filter(post=>!post.replyTo).map(post=>post.id),userId);
  const [following,setFollowing]=useState(false),[followBusy,setFollowBusy]=useState(false);
  const [culture,setCulture]=useState<ProfileCulture>(emptyCulture);
  useEffect(()=>{if(!supabase)return;let active=true;setCulture(emptyCulture);void loadProfileCulture(supabase,profile.id).then(result=>{if(active)setCulture(result);});return()=>{active=false;};},[profile.id]);
  const track=trackFromProfile(profile);
  useEffect(()=>{if(music.ownerProfile?.id===profile.id)setProfile(music.ownerProfile);},[music.ownerProfile,profile.id]);
  useEffect(()=>{if(track)music.offerTrack(track);},[profile.current_spotify_track_id]);
  const loadCounts=useCallback(async()=>{
    if(!supabase)return;
    const result=await supabase.rpc('profile_follow_counts',{target_id:profile.id});
    if(!result.error&&result.data?.[0])setCounts({following:Number(result.data[0].following),followers:Number(result.data[0].followers)});
    const posts=await supabase.from('posts').select('id',{count:'exact',head:true}).eq('author_id',profile.id);
    if(!posts.error)setPostCount(posts.count||0);
    if(userId&&userId!==profile.id){const follow=await supabase.from('follows').select('following_id').eq('follower_id',userId).eq('following_id',profile.id).maybeSingle();if(!follow.error)setFollowing(Boolean(follow.data));}
  },[profile.id,userId]);
  useEffect(()=>{void loadCounts();},[loadCounts,revision]);
  useEffect(()=>{const refresh=()=>setRevision(value=>value+1);window.addEventListener('teenman-post-created',refresh);window.addEventListener('teenman-reposts-changed',refresh);return()=>{window.removeEventListener('teenman-post-created',refresh);window.removeEventListener('teenman-reposts-changed',refresh);};},[]);
  useEffect(()=>{
    if(!supabase)return;
    const client=supabase;let active=true,timer:ReturnType<typeof setTimeout>;
    const channel=client.channel(`profile-page-${profile.id}`).on('postgres_changes',{event:'*',schema:'public',table:'profiles',filter:`id=eq.${profile.id}`},()=>{void fetchProfile(client,profile.id).then(result=>{if(active&&result.profile)setProfile(result.profile);});}).on('postgres_changes',{event:'*',schema:'public',table:'reposts'},()=>{clearTimeout(timer);timer=setTimeout(()=>{if(active)setRevision(value=>value+1);},200);}).subscribe();
    return()=>{active=false;clearTimeout(timer);void client.removeChannel(channel);};
  },[profile.id]);
  useEffect(()=>{
    let active=true;setLoading(true);setNotice('');
    async function load(){
      if(!supabase){setNotice('Não foi possível conectar ao perfil.');setLoading(false);return;}
      try{
        if((tab==='likes'||tab==='replies')&&!userId){setItems([]);setNotice('Entre no Apollux para ver esta atividade.');return;}
        if(tab==='replies'){
          const result=await supabase.from('post_comments').select('*').eq('author_id',profile.id).order('created_at',{ascending:false}).limit(50);
          if(result.error)throw result.error;
          const profiles=await loadPostAuthors(supabase,(result.data||[]).map(row=>row.author_id));if(active)setAuthors(profiles);
          if(active)setItems((result.data||[]).map(row=>({...row,id:`reply-${row.id}`,replyTo:row.post_id})));
        }else if(tab==='posts'){
          const posts=await loadProfileTimeline(supabase,profile.id);
          const profiles=await loadPostAuthors(supabase,posts.map(post=>post.author_id));if(active){setAuthors(profiles);setItems(posts);}
        }else{
          let ids:string[]|null=null;
          if(tab==='likes'){
            const result=await supabase.from('post_likes').select('post_id').eq('user_id',profile.id).order('created_at',{ascending:false}).limit(100);if(result.error)throw result.error;ids=(result.data||[]).map(row=>row.post_id);
            if(!ids.length){if(active)setItems([]);return;}
          }
          let query=supabase.from('posts').select('*').order('created_at',{ascending:false}).limit(100);
          query=ids?query.in('id',ids):query.eq('author_id',profile.id);
          const result=await query;if(result.error)throw result.error;
          const posts=(result.data||[]) as Post[];
          const profiles=await loadPostAuthors(supabase,posts.map(post=>post.author_id));if(active)setAuthors(profiles);
          if(active)setItems(tab==='culture'?posts.filter(post=>culturePost.test(post.content)||splitPost(post.content).media?.kind==='embed'):posts);
        }
      }catch{if(active){setItems([]);setNotice('Não foi possível carregar esta atividade. Tente novamente mais tarde.');}}
      finally{if(active)setLoading(false);}
    }
    void load();return()=>{active=false;};
  },[profile.id,tab,userId,revision]);
  async function follow(){
    if(!supabase||!userId||followBusy)return;setFollowBusy(true);setNotice('');
    try{
      const result=following?await supabase.from('follows').delete().eq('follower_id',userId).eq('following_id',profile.id):await supabase.from('follows').insert({follower_id:userId,following_id:profile.id});
      if(result.error)throw result.error;if(following)void removeSocialNotification(supabase,userId,profile.id,'follow');else void sendSocialNotification(supabase,{userId:profile.id,actorId:userId,type:'follow'});setFollowing(!following);await loadCounts();
    }catch{setNotice('Não foi possível atualizar sua conexão. Tente novamente.');}finally{setFollowBusy(false);}
  }
  const avatar=profileImage(profile.avatar_url),banner=profileImage(profile.banner_url);
  const pinned=culture.pinned||(track?{kind:'music' as const,id:track.id,title:track.name,subtitle:track.artist,cover:track.cover}:null);
  const pinnedIsLive=pinned?.kind==='music'&&music.track?.id===pinned.id,pinnedPlaying=pinnedIsLive&&music.playing;
  function playPinned(){
    if(!pinned||pinned.kind!=='music')return;
    if(pinnedIsLive){music.togglePlayback();return;}
    const next={id:pinned.id,name:pinned.title,artist:pinned.subtitle,cover:pinned.cover};
    if(isOwner)music.playTrack(next);else music.selectTrack(next,false);
  }
  const handle=profile.username?`@${profile.username}`:userHandle(profile.display_name,profile.id);
  const joined=profile.created_at?new Date(profile.created_at).toLocaleDateString('pt-BR',{month:'short',year:'numeric'}).replace('.',''):null;
  return <main className="social-main pf">
    <header className="pf-topbar"><Link href="/feed" aria-label="Voltar ao feed"><ArrowLeft size={20}/></Link><div><h1>{profile.display_name}</h1><span>{postCount===null?'Publicações':`${postCount} ${postCount===1?'post':'posts'}`}</span></div></header>
    <section className="pf-hero" aria-label={`Perfil de ${profile.display_name}`}>
      <div className="pf-banner">{banner?<img src={banner} alt={`Capa de ${profile.display_name}`}/>:<span className="pf-banner-empty" aria-hidden="true"/>}</div>
      <div className="pf-id">
        <div className="pf-avatar">{avatar?<img src={avatar} alt={`Foto de ${profile.display_name}`}/>:<span aria-hidden="true">{profile.display_name.slice(0,1).toUpperCase()}</span>}</div>
        <div className="pf-actions">{isOwner
          ?<><Link className="pf-btn pf-btn-ghost pf-btn-icon" href="/settings" aria-label="Configurações" title="Configurações"><SettingsIcon size={17}/></Link><TapButton className="pf-btn pf-btn-ghost" onClick={()=>setEditing(true)}><PencilLine size={15}/>Editar perfil</TapButton></>
          :userId?<><ProfileSafetyMenu viewerId={userId} targetId={profile.id} name={profile.display_name}/><TapButton className={`pf-btn ${following?'pf-btn-ghost':'pf-btn-lime'}`} disabled={followBusy} onClick={follow}>{followBusy?'Aguarde…':following?'Seguindo':'Seguir'}</TapButton></>
          :<Link className="pf-btn pf-btn-lime" href="/">Entrar para seguir</Link>}</div>
      </div>
      <div className="pf-info">
        <h2 className="pf-name">{profile.display_name}</h2>
        <p className="pf-handle"><span>{handle}</span>{profile.category&&<span className="pf-category">{profile.category}</span>}</p>
        {profile.bio&&<p className="pf-bio">{profile.bio}</p>}
        {culture.tags.length>0?<ul className="pf-tags" aria-label="Afinidades culturais">{culture.tags.map(tag=>{const Icon=tagIcons[tag];return <li key={tag}><Icon size={14} aria-hidden="true"/>{cultureTags.find(item=>item.id===tag)?.label}</li>;})}</ul>
          :isOwner&&<button type="button" className="pf-tags-add" onClick={()=>setEditing(true)}>Adicionar afinidades</button>}
        <dl className="pf-stats">
          <div><dt>Seguindo</dt><dd>{counts.following??'—'}</dd></div>
          <div><dt>{counts.followers===1?'Seguidor':'Seguidores'}</dt><dd>{counts.followers??'—'}</dd></div>
          {joined&&<div><dt>No Apollux desde</dt><dd className="pf-stats-date">{joined}</dd></div>}
        </dl>
        <ProfileVibeCard item={pinned} live={pinnedIsLive} playing={pinnedPlaying} isOwner={isOwner} onPlay={playPinned} onEdit={()=>setEditing(true)}/>
      </div>
    </section>
    <ProfileTabs tabs={tabs} value={tab} onSelect={setTab}/>
    <div id="pf-panel" role="tabpanel" aria-labelledby={`pf-tab-${tab}`} className="pf-panel">
    {notice&&<p className="social-message" role="status">{notice}</p>}{republications.error&&<p className="social-message" role="status">{republications.error}<button onClick={republications.retry}>Tentar novamente</button></p>}
    {loading?<p className="social-status" role="status">Carregando publicações…</p>:items.length===0&&!notice?<section className="pf-empty"><h2>{emptyCopy[tab].title(isOwner)}</h2><p>{emptyCopy[tab].body(isOwner)}</p></section>:items.map(post=>{const parsed=postPresentation(post),author=authors[post.author_id],authorName=author?.name||post.author_name,search=`/feed?view=explore&q=${encodeURIComponent(post.content.slice(0,35))}`;return <article className="social-post pf-post" key={post.id}><Link href={`/profile/${post.author_id}`}><PostAvatar name={authorName} url={author?.avatar||(post.author_id===profile.id?avatar:null)}/></Link><div className="social-post-body">{post.repostedAt&&<div className="profile-repost-label"><Repeat2 size={14}/>Republicado por {profile.display_name}</div>}<div className="social-post-heading"><strong><Link href={`/profile/${post.author_id}`}>{authorName}</Link></strong><span className="post-date">{new Date(post.created_at).toLocaleDateString('pt-BR',{day:'numeric',month:'short'})}</span></div>{post.replyTo&&<small className="profile-reply-label">Em resposta a uma conversa</small>}{parsed.text&&<p className="social-post-text">{parsed.text}</p>}{parsed.media&&<PostMedia media={parsed.media}/>}<div className="post-actions profile-post-actions"><Link aria-label={`Comentar publicação de ${authorName}`} href={search}><MessageCircle size={19}/></Link>{!post.replyTo&&<RepostButton count={republications.rows.filter(row=>row.post_id===post.id).length} active={republications.rows.some(row=>row.post_id===post.id&&row.user_id===userId)} disabled={!userId||republications.loading||Boolean(republications.busy)||Boolean(republications.error)} onClick={()=>void republications.toggle(post.id)}/>}<Link aria-label="Curtir no feed" href={search}><Heart size={19}/></Link><Link className="pf-post-open" href={search}>Ver conversa</Link></div></div></article>;})}
    </div>
    {isOwner&&<ProfileEditor profile={profile} culture={culture} open={editing} onClose={()=>setEditing(false)} onSaved={(next,nextCulture)=>{setProfile(next);setCulture(nextCulture);void music.refreshOwner();}}/>}
  </main>;
}
