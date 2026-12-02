'use client';
import {displayMemberName} from '../lib/brand';
import {sendSocialNotification,removeSocialNotification} from '../lib/notifications';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { useRouter,useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Bell, BookOpen, Clapperboard, Heart, Home, MessageCircle, MoreHorizontal, Radio, Repeat2, Search, Send, UserRound, X, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {disableDevicePush} from '../lib/push-device';
import ReportButton from './report-button';
import { splitPost, userHandle } from '../lib/post-media';
import {loadPostAuthors,postPresentation,postCategories,type FeedPost as Post,type PostAuthor} from '../lib/post-composer';
import Avatar from './post-avatar';
import {PostComposerForm} from './post-composer';
import PostMedia from './post-media';
import MovieCatalog from './movie-catalog';
import {useReposts} from './use-reposts';
import RepostButton from './repost-button';
import {rankPostsForUser,followingTimeline,type FollowingRepost} from '../lib/feedAlgorithm';
import {loadPersonalizedFeed} from '../lib/feed-data';
import Rooms, { type Room } from './rooms';
import FeedVibes from './feed-vibes';
import type {PostCategory} from '../lib/post-composer';
import {spotifyTrackId} from '../lib/vibe';

type Interaction = { post_id: string; user_id: string; author_name: string; created_at: string };
type Comment = { id: string; post_id: string; author_id: string; author_name: string; content: string; created_at: string };
type View = 'home' | 'explore' | 'rooms' | 'catalog' | 'notifications' | 'profile';
type Tab = 'for-you' | 'following' | 'latest' | 'rooms' | 'catalog';
const tabs: { id: Tab; label: string }[] = [{ id: 'for-you', label: 'Para você' }, { id: 'following', label: 'Seguindo' }, { id: 'latest', label: 'Mais Recentes' }];
const navigation = [{ id: 'home', label: 'Página Inicial', icon: Home }, { id: 'explore', label: 'Explorar', icon: Search }, { id: 'rooms', label: 'Salas ao Vivo', icon: Radio }, { id: 'catalog', label: 'Filmes & Livros', icon: BookOpen }, { id: 'notifications', label: 'Notificações', icon: Bell }, { id: 'profile', label: 'Perfil', icon: UserRound }] as const;
const setupMessage = 'As interações ainda não estão disponíveis. Tente novamente mais tarde.';

export default function Feed({ initialUser }: { initialUser: User }) {
  const router = useRouter();
  const params=useSearchParams();
  const [user, setUser] = useState(initialUser);
  const [posts, setPosts] = useState<Post[]>([]);
  const [authors,setAuthors]=useState<Record<string,PostAuthor>>({});
  const loadVersion=useRef(0);
  const [likes, setLikes] = useState<Interaction[]>([]);
  const republications=useReposts(posts.map(post=>post.id),user.id),reposts=republications.rows;
  const [comments, setComments] = useState<Comment[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [followingReposts,setFollowingReposts]=useState<FollowingRepost[]>([]),[interactedPosts,setInteractedPosts]=useState<Post[]>([]),[rankTime,setRankTime]=useState(0),[sort,setSort]=useState<'algorithm'|'recent'>('algorithm');
  const [socialReady, setSocialReady] = useState(false);
  const [rooms, setRooms] = useState<Room[]>([]);

  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const [leaving, setLeaving] = useState(false);
  const [action, setAction] = useState<string | null>(null);
  const [view, setView] = useState<View>('home');
  const [tab, setTab] = useState<Tab>('for-you');
  const [query, setQuery] = useState('');
  const [topic,setTopic] = useState<PostCategory|null>(null);
  const [commentPost, setCommentPost] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [activeRoom, setActiveRoom] = useState<string | null>(null);

  const search = useRef<HTMLInputElement>(null);
  const focusedPost=params.get('post')||'';
  useEffect(()=>{if(focusedPost&&params.get('reply')==='1')setCommentPost(focusedPost);},[focusedPost]);
  useEffect(()=>{if(!focusedPost)return;const frame=requestAnimationFrame(()=>document.getElementById('post-'+focusedPost)?.scrollIntoView({block:'center',behavior:'smooth'}));return()=>cancelAnimationFrame(frame);},[focusedPost,posts.length]);

  useEffect(()=>{
    const next=params.get('view')||'home';
    if(next==='notifications'){router.replace('/notifications');return;}
    setView(['explore','rooms','catalog','notifications'].includes(next)?next as View:'home');
    setTab(next==='following'?'following':next==='latest'?'latest':next==='rooms'?'rooms':next==='catalog'?'catalog':'for-you');
    setQuery(params.get('q')||'');

  },[params]);
  const displayName = String(user.user_metadata?.display_name || 'Membro Teenman');
  const handle = userHandle(displayMemberName(displayName), user.id);

  const loadPosts = useCallback(async () => {
    if (!supabase) return;
    const version=++loadVersion.current;
    try {
      const data=await loadPersonalizedFeed(supabase,initialUser.id,focusedPost);if(version!==loadVersion.current)return;
      setPosts(data.posts);setFollowing(data.following);setFollowingReposts(data.followingReposts);setInteractedPosts(data.interactedPosts);setLikes(data.likes);setComments(data.comments);setSocialReady(data.socialReady);setRankTime(Date.now());
      if(data.unavailable.length)setMessage('Alguns dados estão indisponíveis: '+data.unavailable.join(', ')+'. As publicações continuam disponíveis.');
      const profiles=await loadPostAuthors(supabase,[...data.posts.map(post=>post.author_id),...data.followingReposts.map(row=>row.user_id),initialUser.id]);if(version===loadVersion.current)setAuthors(profiles);
    } catch { setMessage('Sem conexão. Tente atualizar o feed.'); }
    finally { if(version===loadVersion.current)setLoading(false); }
  }, [initialUser.id,focusedPost]);
  useEffect(() => {
    if (!supabase) { router.replace('/'); return; }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session && event === 'SIGNED_OUT') { setPosts([]); router.replace('/'); }
      else if (session) setUser(session.user);
    });
    void loadPosts();
    void supabase.from('rooms').select('*').order('created_at', { ascending: false }).limit(50).then(({ data, error }) => { if (!error) setRooms(data || []); });
    let timer: ReturnType<typeof setTimeout>;
    const channel = supabase.channel(`feed-${initialUser.id}`);
    for (const table of ['posts', 'post_likes', 'post_comments', 'reposts', 'follows', 'profiles']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => { clearTimeout(timer); timer = setTimeout(() => void loadPosts(), 200); });
    }
    channel.subscribe();
    return () => { clearTimeout(timer); data.subscription.unsubscribe(); void supabase!.removeChannel(channel); };
  }, [initialUser.id, loadPosts, router]);

  useEffect(() => { const refresh = (event:Event) => { const post=(event as CustomEvent<Post>).detail;if(post?.id)setPosts(current=>[post,...current.filter(item=>item.id!==post.id)]);void loadPosts(); }; window.addEventListener('teenman-post-created', refresh);window.addEventListener('teenman-reposts-changed',refresh);return()=>{window.removeEventListener('teenman-post-created',refresh);window.removeEventListener('teenman-reposts-changed',refresh);}; }, [loadPosts]);
  function navigate(next: View) {
    if (next === 'profile') { router.push('/profile'); return; }
    setView(next); setQuery(''); setMessage('');
    if (next === 'home') setTab('for-you');
    if (next === 'catalog') setTab('catalog');
    if (next === 'rooms') setTab('rooms');
    if (next === 'explore') requestAnimationFrame(() => search.current?.focus());
  }
  function selectTab(next: Tab) { router.push(`/feed?view=${next==='for-you'?'home':next}`); }
  async function interact(post: Post, kind: 'like' | 'follow' | 'delete' | 'comment') {
    if (!supabase || action) return;
    if (kind !== 'delete' && !socialReady) { setMessage(setupMessage); return; }
    if (kind === 'comment' && !comment.trim()) return;
    setAction(`${post.id}-${kind}`); setMessage('');
    try {
      let error;
      if (kind === 'delete') {
        if (!window.confirm('Excluir esta publicação?')) return;
        ({ error } = await supabase.from('posts').delete().eq('id', post.id).eq('author_id', user.id));
      } else if (kind === 'comment') {
        const replyId=crypto.randomUUID();
        ({ error } = await supabase.from('post_comments').insert({ id:replyId,post_id: post.id, author_id: user.id, author_name: displayName, content: comment.trim() }));
        if (!error){void sendSocialNotification(supabase,{userId:post.author_id,actorId:user.id,type:'comment',postId:post.id,preview:comment.trim(),sourceId:replyId});setComment('');}
      } else if (kind === 'follow') {
        const exists = following.includes(post.author_id);
        ({ error } = exists ? await supabase.from('follows').delete().eq('follower_id', user.id).eq('following_id', post.author_id) : await supabase.from('follows').insert({ follower_id: user.id, following_id: post.author_id }));
        if(!error){if(exists)void removeSocialNotification(supabase,user.id,post.author_id,'follow');else void sendSocialNotification(supabase,{userId:post.author_id,actorId:user.id,type:'follow'});}
      } else {
        const table = 'post_likes';
        const exists = likes.some(row => row.post_id === post.id && row.user_id === user.id);
        ({ error } = exists ? await supabase.from(table).delete().eq('post_id', post.id).eq('user_id', user.id) : await supabase.from(table).insert({ post_id: post.id, user_id: user.id, author_name: displayName }));
        if(!error){if(exists)void removeSocialNotification(supabase,user.id,post.author_id,'like',post.id);else void sendSocialNotification(supabase,{userId:post.author_id,actorId:user.id,type:'like',postId:post.id,preview:post.content});}
      }
      if (error) setMessage('Não foi possível concluir. Tente novamente.');
      else await loadPosts();
    } catch { setMessage('Falha de conexão. Tente novamente.'); }
    finally { setAction(null); }
  }
  async function logout() {
    if (!supabase || leaving) return;
    setLeaving(true); setMessage('');
    try {
      await disableDevicePush();
      const { error } = await supabase.auth.signOut();
      if (error) { setMessage('Não foi possível sair. Tente novamente.'); return; }
      router.replace('/');
    } catch { setMessage('Sem conexão. Tente sair novamente.'); }
    finally { setLeaving(false); }
  }
  const catalogPost = (post: Post) => /filme|cinema|livro|série|serie|leitura|trailer|história|historia|entretenimento/i.test(post.content) || splitPost(post.content).media?.kind === 'embed';
  const scoredPosts=useMemo(()=>{
    const counts=new Map<string,{likesCount:number;repostsCount:number;commentsCount:number}>();for(const post of posts)counts.set(post.id,{likesCount:0,repostsCount:0,commentsCount:0});
    const own=new Set<string>();for(const row of likes){const value=counts.get(row.post_id);if(value)value.likesCount++;if(row.user_id===user.id)own.add(row.post_id);}for(const row of reposts){const value=counts.get(row.post_id);if(value)value.repostsCount++;if(row.user_id===user.id)own.add(row.post_id);}for(const row of comments){const value=counts.get(row.post_id);if(value)value.commentsCount++;if(row.author_id===user.id)own.add(row.post_id);}
    const pool=new Set(posts.map(post=>post.id)),history=[...interactedPosts.filter(post=>!pool.has(post.id)),...posts.filter(post=>own.has(post.id))];
    return rankPostsForUser(posts.map(post=>({...post,...counts.get(post.id)!})),{interactedPosts:history,now:rankTime});
  },[posts,likes,reposts,comments,interactedPosts,rankTime,user.id]);
  const chronological=useMemo(()=>[...scoredPosts].sort((a,b)=>b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id)),[scoredPosts]);
  const followed=useMemo(()=>followingTimeline(scoredPosts,following,followingReposts),[scoredPosts,following,followingReposts]);
  const ordered=view==='home'&&tab==='following'?followed:view==='home'&&tab==='for-you'&&sort==='algorithm'?scoredPosts:chronological;
  const recommendations=new Map(scoredPosts.map(post=>[post.id,post]));
  const repostLabels=new Map(followed.filter(post=>post.repostedBy).map(post=>[post.id,post.repostedBy!]));
  const algorithmActive=view==='home'&&tab==='for-you'&&sort==='algorithm';
  const visiblePosts=ordered.filter(post=>{
    if(view==='home'&&topic&&!focusedPost&&(post.category||'general')!==topic)return false;
    if(view==='profile'&&post.author_id!==user.id&&!reposts.some(row=>row.user_id===user.id&&row.post_id===post.id))return false;
    if(view==='catalog'&&!catalogPost(post))return false;
    return (post.content+' '+post.author_name).toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'));
  });
  const topics = [...posts.reduce((map, post) => { for (const tag of new Set(post.content.match(/#[\p{L}\p{N}_]+/gu) || [])) map.set(tag, (map.get(tag) || 0) + 1); return map; }, new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const showPosts = !['rooms', 'notifications', 'catalog'].includes(view);

  return <>
    <main className={view==='home'?'social-main apollux-home':'social-main'} id="main-feed">
      {view==='home'&&<><h1 className="feed-title">Seu feed</h1><FeedVibes topic={focusedPost?null:topic} onTopic={value=>{setTopic(value);if(focusedPost){const next=new URLSearchParams(params.toString());next.delete('post');next.delete('reply');router.replace('/feed?'+next.toString(),{scroll:false});}}}/></>}
      {view === 'home' && <PostComposerForm user={user} feed/>}
      <header className="social-header"><div className="social-tabs" role="tablist" aria-label="Feed">{tabs.map(item => <button key={item.id} role="tab" aria-selected={tab === item.id && ['home', 'catalog', 'rooms'].includes(view)} onClick={() => selectTab(item.id)}>{item.label}</button>)}</div></header>
      {view==='home'&&<div className="feed-order"><span>{tab==='following'?'Posts e republicações de quem você segue · ordem cronológica':tab==='latest'?'Publicações em ordem cronológica':'Descobertas da comunidade'}</span>{tab==='for-you'&&<div role="group" aria-label="Ordenação do feed"><button aria-pressed={sort==='algorithm'} onClick={()=>setSort('algorithm')}>Algoritmo</button><button aria-pressed={sort==='recent'} onClick={()=>setSort('recent')}>Recentes</button></div>}</div>}
      {message && <div className="social-message" role="status"><span>{message}</span><button aria-label="Fechar aviso" onClick={() => setMessage('')}><X size={18}/></button></div>}
      {['explore', 'profile', 'notifications'].includes(view) && <div className="section-title"><h1>{view === 'explore' ? 'Explorar' : view === 'profile' ? 'Seu perfil' : 'Notificações'}</h1></div>}
      {(view === 'explore' || query) && <form className="inline-search" onSubmit={e => e.preventDefault()}><Search size={19}/><input ref={search} aria-label="Buscar publicações" placeholder="Buscar pessoas e assuntos" value={query} onChange={e => setQuery(e.target.value)}/>{query && <button type="button" aria-label="Limpar busca" onClick={() => setQuery('')}><X size={17}/></button>}</form>}
      {view === 'profile' && <section className="social-profile"><div className="social-profile-cover"><span>APOLLUX</span></div><Avatar name={displayName} large/><div className="social-profile-info"><h2>{displayMemberName(displayName)}</h2><p>{handle}</p><p>Conectando ideias, filmes e boas histórias.</p><small>Membro desde {new Date(user.created_at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</small><div><strong>{following.length}</strong> seguindo <span>·</span> <strong>{posts.filter(post => post.author_id === user.id).length}</strong> publicações no feed</div></div></section>}
      {showPosts && <button className="show-posts" onClick={() => { setLoading(true); setMessage(''); void loadPosts(); }} disabled={loading}><RefreshCw size={14}/>{loading ? 'Carregando publicações…' : 'Atualizar publicações'}</button>}
      {view === 'catalog' && <MovieCatalog user={user}/>}
      {view === 'rooms' && <Rooms user={user} activeRoom={activeRoom} setActiveRoom={setActiveRoom} onRooms={setRooms}/>}
      {republications.error&&<div className="social-message" role="status">{republications.error}<button onClick={republications.retry}>Tentar novamente</button></div>}
      {showPosts && !loading && visiblePosts.length === 0 && <div className="social-empty"><Clapperboard/><h2>{topic&&view==='home'&&!focusedPost ? 'Nenhuma publicação neste assunto.' : query ? 'Nenhum resultado por aqui.' : tab === 'following' && view === 'home' ? 'Sua próxima conexão começa aqui.' : 'Toda conversa tem um começo.'}</h2><p>{topic&&view==='home'&&!focusedPost ? 'Escolha outro assunto para continuar explorando.' : query ? 'Tente outro nome ou assunto.' : tab === 'following' && view === 'home' ? 'Siga pessoas pelo menu de cada publicação para acompanhar suas histórias.' : view === 'catalog' ? 'Compartilhe filmes, livros e trailers para começar o catálogo da comunidade.' : 'Compartilhe uma ideia, um filme ou uma história com a comunidade.'}</p></div>}
      {showPosts && visiblePosts.map(post => {
        const parsed = postPresentation(post),recommendation=recommendations.get(post.id),sharedBy=view==='home'&&tab==='following'?repostLabels.get(post.id):null;
        const lastLine=parsed.text.trimEnd().split('\n').at(-1)||'';
        const spotifyId=lastLine.startsWith('https://open.spotify.com/track/')?spotifyTrackId(lastLine):null;
        const postText=spotifyId?parsed.text.trimEnd().slice(0,-lastLine.length).trimEnd():parsed.text;
        const author=authors[post.author_id],authorName=displayMemberName(author?.name||post.author_name),authorHandle=author?.username?'@'+author.username:userHandle(authorName,post.author_id);
        const category=postCategories.find(item=>item.id===post.category&&item.id!=='general');
        const liked = likes.some(row => row.post_id === post.id && row.user_id === user.id);
        const reposted = reposts.some(row => row.post_id === post.id && row.user_id === user.id);
        const postComments = comments.filter(row => row.post_id === post.id);
        return <article key={post.id} id={'post-'+post.id} className={'social-post'+(post.id===focusedPost?' notification-focused-post':'')}><Link href={`/profile/${post.author_id}`} aria-label={`Perfil de ${authorName}`}><Avatar name={authorName} url={author?.avatar}/></Link><div className="social-post-body">{sharedBy&&<div className="profile-repost-label"><Repeat2 size={14}/>Republicado por <Link href={'/profile/'+sharedBy}>{authors[sharedBy]?.name||'uma pessoa que você segue'}</Link></div>}{algorithmActive&&post.author_id!==user.id&&recommendation&&(recommendation.affinityLabel?<small className="feed-recommendation">✨ Recomendado para você · {recommendation.affinityLabel}</small>:recommendation.trending?<small className="feed-recommendation">🔥 Em alta no feed</small>:null)}<div className="social-post-heading"><strong><Link href={`/profile/${post.author_id}`}>{authorName}</Link></strong><span className="post-handle">{authorHandle}</span><span className="post-date">· {new Date(post.created_at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' })}</span><details className="post-menu"><summary aria-label={`Opções da publicação de ${authorName}`}><MoreHorizontal size={20}/></summary><div>{post.author_id === user.id ? <button disabled={Boolean(action)} onClick={() => void interact(post, 'delete')}>Excluir publicação</button> : <button disabled={Boolean(action)} onClick={() => void interact(post, 'follow')}>{following.includes(post.author_id) ? 'Deixar de seguir' : 'Seguir autor'}</button>}<ReportButton targetType="post" targetId={post.id}/></div></details></div>{category&&<span className="post-category-badge">{category.label}</span>}{postText && <p className="social-post-text">{postText}</p>}{spotifyId&&<a className="feed-track-link" href={'https://open.spotify.com/track/'+spotifyId} target="_blank" rel="noopener noreferrer">♪ Ouvir faixa no Spotify ↗</a>}{parsed.media && <PostMedia key={parsed.media.url} media={parsed.media}/>}
          <div className="post-actions"><button aria-label={`Comentar publicação de ${authorName}`} aria-expanded={commentPost === post.id} onClick={() => { setCommentPost(current => current === post.id ? null : post.id); setComment(''); }}><MessageCircle size={19}/><span>{postComments.length || ''}</span></button><RepostButton count={reposts.filter(row=>row.post_id===post.id).length} active={reposted} disabled={republications.loading||Boolean(republications.busy)||Boolean(republications.error)} onClick={()=>void republications.toggle(post.id)}/><button className={liked ? 'liked' : ''} aria-label="Curtir" aria-pressed={liked} disabled={Boolean(action)} onClick={() => void interact(post, 'like')}><Heart size={19} fill={liked ? 'currentColor' : 'none'}/><span>{likes.filter(row => row.post_id === post.id).length || ''}</span></button><button aria-label="Copiar publicação" onClick={async () => { try { await navigator.clipboard.writeText(post.content); setMessage('Publicação copiada.'); } catch { setMessage('Não foi possível copiar a publicação.'); } }}><Send size={17}/></button></div>
          {commentPost === post.id && <div className="comments"><h3>Conversa</h3>{postComments.map(item => <div key={item.id} className="comment-row"><strong>{displayMemberName(item.author_name)}</strong><p>{item.content}</p></div>)}{!socialReady ? <p className="muted">Os comentários precisam da atualização do banco.</p> : <form onSubmit={e => { e.preventDefault(); void interact(post, 'comment'); }}><label className="sr-only" htmlFor={`comment-${post.id}`}>Sua resposta</label><input id={`comment-${post.id}`} placeholder="Escreva uma resposta" value={comment} onChange={e => setComment(e.target.value)} maxLength={500} required/><button className="pill solid" disabled={Boolean(action) || !comment.trim()}>Responder</button></form>}</div>}
        </div></article>;
      })}
    </main>

  </>;
}
