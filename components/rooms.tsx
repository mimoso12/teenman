'use client';
import {useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction} from 'react';
import type {User} from '@supabase/supabase-js';
import type {RealtimeChannel} from '@supabase/supabase-js';
import dynamic from 'next/dynamic';
import {motion} from 'motion/react';
import {ArrowLeft, Disc3, MessageCircle, Radio} from 'lucide-react';
import {supabase} from '../lib/supabase';
import {profileImage} from '../lib/profile';
import {assertNotBanned} from '../lib/moderation';
import {roomTopic, topicName} from '../lib/room-topics';
import ReportButton from './report-button';
import {useBanStatus} from './use-ban-status';
import {useOptionalMusic} from './music-provider';
import {useLiveRooms} from './live-rooms-provider';
import RoomLobby from './room-lobby';
import RoomCreateDialog, {type NewRoom} from './room-create-dialog';
import {FloatingReactions, RoomChat, reactionEmojis, type ChatMessage, type FloatingReaction} from './room-chat';
import {topicIcons} from './room-avatar';
import type {RoomMember} from './live-stage';

const LiveStage = dynamic(() => import('./live-stage'), {ssr: false, loading: () => <p className="rx-loading" role="status">Preparando palco…</p>});
export type Room = {id: string; name: string; created_by: string; created_at: string; topic?: string | null; agenda?: string | null};
type PresenceMeta = {name?: unknown; avatar?: unknown; hand?: unknown};

export default function Rooms({user, activeRoom, setActiveRoom, onRooms}: {user: User; activeRoom: string | null; setActiveRoom: Dispatch<SetStateAction<string | null>>; onRooms: Dispatch<SetStateAction<Room[]>>}) {
  const ban = useBanStatus(user.id), music = useOptionalMusic(), live = useLiveRooms();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [ready, setReady] = useState(false), [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [hand, setHand] = useState(false);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [chatOpen, setChatOpen] = useState(false), [creating, setCreating] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null), reactionId = useRef(0), lastReaction = useRef(0);

  const profile = music?.ownerProfile;
  const me = useRef({name: 'Membro Apollux', avatar: null as string | null});
  me.current = {name: String(profile?.display_name || user.user_metadata?.display_name || 'Membro Apollux').slice(0, 60), avatar: profile?.avatar_url || null};

  // Chat aberto de cara no desktop; no celular ele é uma gaveta que a pessoa abre.
  useEffect(() => {setChatOpen(window.matchMedia('(min-width: 1081px)').matches);}, [activeRoom]);

  const loadRooms = useCallback(async () => {
    if (!supabase) return;
    try {
      const {data, error} = await supabase.from('rooms').select('*').order('created_at', {ascending: false}).limit(50);
      setReady(!error);
      if (!error) {setRooms(data || []); onRooms(data || []);}
    } catch {setError('Não foi possível conectar às salas. Tente novamente.');}
    finally {setLoading(false);}
  }, [onRooms]);
  useEffect(() => {
    if (ban.blocked) return;
    void loadRooms();
    if (!supabase) return;
    const channel = supabase.channel('rooms-directory').on('postgres_changes', {event: '*', schema: 'public', table: 'rooms'}, () => void loadRooms()).subscribe();
    return () => {void supabase!.removeChannel(channel);};
  }, [loadRooms, ban.blocked]);

  const loadMessages = useCallback(async () => {
    if (!activeRoom || !supabase || ban.blocked) return;
    try {
      const {data, error} = await supabase.from('room_messages').select('*').eq('room_id', activeRoom).order('created_at', {ascending: false}).limit(100);
      if (error) setError('Não foi possível carregar a conversa.');
      else setMessages((data || []).reverse());
    } catch {setError('Sem conexão. Tente novamente.');}
  }, [activeRoom, ban.blocked]);

  const pushReaction = useCallback((emoji: string) => {
    const id = ++reactionId.current;
    setReactions(list => [...list.slice(-23), {id, emoji, x: 8 + Math.round(Math.random() * 80)}]);
  }, []);

  useEffect(() => {
    setMessages([]); setConnected(false); setMembers([]); setError(''); setHand(false); setReactions([]);
    if (!activeRoom || !supabase || ban.blocked) return;
    let alive = true;
    const channel = supabase.channel(`room-${activeRoom}`, {config: {presence: {key: user.id}, broadcast: {self: false}}});
    channelRef.current = channel;
    channel.on('postgres_changes', {event: '*', schema: 'public', table: 'room_messages', filter: `room_id=eq.${activeRoom}`}, () => void loadMessages());
    channel.on('presence', {event: 'sync'}, () => {
      if (!alive) return;
      const state = channel.presenceState<PresenceMeta>();
      setMembers(Object.entries(state).map(([id, metas]) => {
        const meta = metas[metas.length - 1] || {};
        return {id, name: typeof meta.name === 'string' && meta.name.trim() ? meta.name.slice(0, 60) : 'Membro Apollux', avatar: typeof meta.avatar === 'string' ? profileImage(meta.avatar) : null, hand: metas.some(item => item.hand === true)};
      }));
    });
    channel.on('broadcast', {event: 'reaction'}, ({payload}) => {
      if (alive && reactionEmojis.includes(payload?.emoji)) pushReaction(payload.emoji);
    });
    channel.subscribe(status => {
      if (!alive) return;
      setConnected(status === 'SUBSCRIBED');
      if (status === 'SUBSCRIBED') {void loadMessages(); void channel.track({online_at: new Date().toISOString(), ...me.current, hand: false});}
    });
    void loadMessages();
    return () => {alive = false; channelRef.current = null; void supabase!.removeChannel(channel);};
  }, [activeRoom, loadMessages, user.id, ban.blocked, pushReaction]);

  function toggleHand() {
    const next = !hand;
    setHand(next);
    if (connected) void channelRef.current?.track({online_at: new Date().toISOString(), ...me.current, hand: next});
  }

  function react(emoji: string) {
    const now = Date.now();
    if (now - lastReaction.current < 180) return;
    lastReaction.current = now;
    pushReaction(emoji);
    void channelRef.current?.send({type: 'broadcast', event: 'reaction', payload: {emoji}});
  }

  async function create(input: NewRoom): Promise<string | null> {
    if (!supabase) return 'As salas estão indisponíveis agora.';
    setError('');
    try {
      await assertNotBanned(supabase, user.id);
      let result = await supabase.from('rooms').insert({name: input.name, created_by: user.id, topic: input.topic, agenda: input.agenda || null}).select().single();
      // Banco sem as colunas de tema/pauta (supabase/rooms-topics.sql): cria só com o nome.
      if (result.error && /topic|agenda|column|schema cache/i.test(result.error.message)) result = await supabase.from('rooms').insert({name: input.name, created_by: user.id}).select().single();
      if (result.error) return 'Não foi possível criar a sala. Tente novamente.';
      setCreating(false);
      await loadRooms();
      setActiveRoom(result.data.id);
      return null;
    } catch {return 'Sem conexão. Tente novamente.';}
  }

  async function send(text: string) {
    if (!supabase || !activeRoom) return false;
    setError('');
    try {
      await assertNotBanned(supabase, user.id);
      const {error} = await supabase.from('room_messages').insert({room_id: activeRoom, author_id: user.id, author_name: String(user.user_metadata?.display_name || 'Membro Teenman'), content: text});
      if (error) {setError('Não foi possível enviar. Sua mensagem foi mantida.'); return false;}
      await loadMessages();
      return true;
    } catch {setError('Sem conexão. Sua mensagem foi mantida.'); return false;}
  }

  async function invite(room: Room) {
    const url = `${window.location.origin}/rooms?room=${room.id}`;
    try {
      if (navigator.share) {await navigator.share({title: room.name, text: `Cola na sala ${room.name} na Apollux`, url}); return;}
      await navigator.clipboard.writeText(url);
      setNotice('Link da sala copiado.');
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setNotice('Não foi possível copiar. O link é ' + url);
    }
  }
  useEffect(() => {if (!notice) return; const timer = setTimeout(() => setNotice(''), 3200); return () => clearTimeout(timer);}, [notice]);

  if (ban.blocked) return <section className="moderation-notice" role="status"><p>{ban.loading ? 'Verificando acesso às salas…' : ban.message}</p>{!ban.loading && !ban.banned && <button className="pill outline" onClick={() => void ban.refresh()}>Tentar novamente</button>}</section>;
  if (loading) return <p className="rx-loading" role="status">Carregando salas…</p>;
  if (!ready) return <div className="rx-empty"><Radio size={28} aria-hidden="true"/><h2>As salas ainda não estão disponíveis.</h2><p>Este espaço está sendo preparado. Volte em breve.</p><button className="rx-btn" onClick={() => {setLoading(true); void loadRooms();}}>Tentar novamente</button></div>;

  const room = rooms.find(item => item.id === activeRoom);
  const dialog = <RoomCreateDialog open={creating} onClose={() => setCreating(false)} onCreate={create}/>;
  if (!room) return <section className="rx-rooms">
    {error && <p className="rx-banner-error" role="status">{error}</p>}
    <RoomLobby rooms={rooms} live={live.rooms} onEnter={id => setActiveRoom(id)} onCreate={() => setCreating(true)}/>
    {dialog}
  </section>;

  const topic = roomTopic(room), TopicIcon = topicIcons[topic];
  const activeLive = live.rooms.find(item => item.id === room.id);
  const track = music?.track;
  return <section className="rx-room" data-chat={chatOpen ? 'open' : 'closed'}>
    <header className="rx-room-head">
      <motion.button type="button" className="rx-icon-btn" whileTap={{scale: .94}} aria-label="Voltar para as salas" onClick={() => setActiveRoom(null)}><ArrowLeft size={20} aria-hidden="true"/></motion.button>
      <div className="rx-room-title">
        <h1>{room.name}</h1>
        <p><span className="rx-topic"><TopicIcon size={14} aria-hidden="true"/>{topicName(topic)}</span><span>{connected ? `${members.length} na sala` : 'Conectando…'}</span></p>
      </div>
      <ReportButton targetType="room" targetId={room.id}/>
      <motion.button type="button" className={chatOpen ? 'rx-btn rx-btn-sm rx-btn-on' : 'rx-btn rx-btn-sm'} whileTap={{scale: .94}} aria-expanded={chatOpen} aria-controls="room-chat" onClick={() => setChatOpen(open => !open)}>
        <MessageCircle size={16} aria-hidden="true"/><span>Chat</span>{!chatOpen && messages.length > 0 && <span className="rx-count">{messages.length > 99 ? '99+' : messages.length}</span>}
      </motion.button>
    </header>
    {error && <p className="rx-banner-error" role="status">{error}</p>}
    {notice && <p className="rx-toast" role="status">{notice}</p>}
    <div className="rx-room-body">
      <div className="rx-stage-col">
        {(room.agenda || track) && <div className="rx-now">
          {room.agenda && <p className="rx-now-agenda"><span>Em pauta</span><strong>{room.agenda}</strong></p>}
          {track && <p className="rx-now-track" data-playing={music?.playing ? 'true' : 'false'}>
            <span className="rx-now-disc" aria-hidden="true">{track.cover ? <img src={track.cover} alt=""/> : <Disc3 size={18}/>}</span>
            <span className="rx-now-copy"><small>{music?.playing ? 'Tocando no seu Disco Voador' : 'Pausado no seu Disco Voador'}</small><strong>{track.name}</strong><span>{track.artist}</span></span>
          </p>}
        </div>}
        <div className="rx-stage-wrap">
          <LiveStage key={user.id + room.id} roomId={room.id} members={members} hand={hand} onHand={toggleHand} onInvite={() => void invite(room)} onLeaveRoom={() => setActiveRoom(null)} preview={activeLive ? {count: activeLive.count, people: activeLive.people || []} : undefined}/>
          <FloatingReactions items={reactions} onDone={id => setReactions(list => list.filter(item => item.id !== id))}/>
        </div>
      </div>
      <RoomChat open={chatOpen} onClose={() => setChatOpen(false)} messages={messages} userId={user.id} roomName={room.name} onSend={send} onReact={react}/>
    </div>
  </section>;
}
