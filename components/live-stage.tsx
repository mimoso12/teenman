'use client';
import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {LiveKitRoom, RoomAudioRenderer, VideoTrack, StartAudio, useTracks, useConnectionState, useParticipants, useIsSpeaking, useTrackVolume, useTrackToggle, useRoomContext, isTrackReference, type TrackReference, type TrackReferenceOrPlaceholder} from '@livekit/components-react';
import {ConnectionState, Track, type Participant} from 'livekit-client';
import {motion, useReducedMotion} from 'motion/react';
import {Crown, Hand, Headphones, Mic, MicOff, MonitorUp, PhoneOff, ScreenShare, ScreenShareOff, UserPlus, Video, VideoOff, type LucideIcon} from 'lucide-react';
import {profileImage} from '../lib/profile';
import {AvatarStack, RoomAvatar} from './room-avatar';

type Session = {token: string; serverUrl: string};
export type RoomMember = {id: string; name: string; avatar: string | null; hand: boolean};
type StageProps = {
  roomId: string; members: RoomMember[]; hand: boolean; onHand: () => void; onInvite: () => void; onLeaveRoom: () => void;
  preview?: {count: number; people: {name: string; avatar: string | null}[]};
};
const tap = {scale: .94};

function participantInfo(participant: Participant) {
  let avatar: string | null = null, isHost = false;
  try {const meta = JSON.parse(participant.metadata || '{}'); avatar = profileImage(meta.avatar); isHost = meta.isHost === true;} catch { /* Metadado opcional. */ }
  return {name: participant.name || 'Membro Apollux', avatar, isHost};
}

/** Cinco barras lime que seguem o volume real do microfone. */
function VoiceBars({trackRef}: {trackRef: TrackReference}) {
  const volume = useTrackVolume(trackRef);
  const level = Math.min(1, volume * 3.2);
  return <span className="rx-bars" aria-hidden="true">
    {[.55, .85, 1, .8, .5].map((weight, index) => <i key={index} style={{transform: `scaleY(${.18 + level * weight * .82})`}}/>)}
  </span>;
}

function StageTile({participant, camera, mic, hand}: {participant: Participant; camera?: TrackReferenceOrPlaceholder; mic?: TrackReference; hand: boolean}) {
  const speaking = useIsSpeaking(participant), reduce = useReducedMotion();
  const {name, avatar, isHost} = participantInfo(participant);
  const video = camera && isTrackReference(camera) && participant.isCameraEnabled ? camera : null;
  const micOn = participant.isMicrophoneEnabled;
  return <motion.li layout={!reduce} className="rx-tile" data-speaking={speaking ? 'true' : 'false'} data-video={video ? 'true' : 'false'}
    initial={reduce ? false : {opacity: 0, scale: .92}} animate={{opacity: 1, scale: 1}} transition={{type: 'spring', stiffness: 380, damping: 30}}>
    {video ? <VideoTrack trackRef={video} className="rx-tile-video"/> : <div className="rx-tile-face"><span className="rx-ring"><RoomAvatar name={name} src={avatar} className="rx-face"/></span></div>}
    <div className="rx-tile-meta">
      <span className="rx-tile-name">{name}{participant.isLocal ? ' (você)' : ''}</span>
      {isHost ? <span className="rx-badge rx-badge-host"><Crown size={12} aria-hidden="true"/>Host</span> : <span className="rx-badge">Palco</span>}
      {hand && <span className="rx-badge rx-badge-hand"><Hand size={12} aria-hidden="true"/><span className="sr-only">Mão levantada</span></span>}
      <span className="rx-tile-mic" aria-label={micOn ? (speaking ? 'Falando' : 'Microfone ligado') : 'Microfone desligado'}>
        {micOn && mic ? <VoiceBars trackRef={mic}/> : <MicOff size={14} aria-hidden="true"/>}
      </span>
    </div>
  </motion.li>;
}

function ScreenTile({track}: {track: TrackReference}) {
  const {name} = participantInfo(track.participant);
  return <li className="rx-tile rx-tile-screen">
    <VideoTrack trackRef={track} className="rx-tile-video"/>
    <div className="rx-tile-meta"><span className="rx-tile-name"><MonitorUp size={14} aria-hidden="true"/>Tela de {name}</span></div>
  </li>;
}

function Audience({people, hand, onHand, connectedIds}: {people: RoomMember[]; hand: boolean; onHand: () => void; connectedIds?: Set<string>}) {
  return <section className="rx-audience" aria-labelledby="rx-audience-title">
    <header>
      <h2 id="rx-audience-title">Plateia <span>{people.length}</span></h2>
      <motion.button type="button" className={hand ? 'rx-btn rx-btn-sm rx-btn-on' : 'rx-btn rx-btn-sm'} whileTap={tap} aria-pressed={hand} onClick={onHand}>
        <Hand size={15} aria-hidden="true"/>{hand ? 'Baixar a mão' : 'Pedir palco'}
      </motion.button>
    </header>
    {people.length ? <ul>
      {people.map(person => <li key={person.id} title={person.name}>
        <RoomAvatar name={person.name} src={person.avatar}/>
        <span className="rx-audience-name">{person.name}</span>
        {person.hand && <Hand className="rx-audience-hand" size={13} aria-label="Pediu palco"/>}
        {connectedIds?.has(person.id) && <Headphones className="rx-audience-ear" size={12} aria-label="Ouvindo o palco"/>}
      </li>)}
    </ul> : <p className="rx-audience-empty">Ninguém só ouvindo por enquanto.</p>}
  </section>;
}

function DockButton({icon: Icon, label, on, danger, onClick, disabled, pressed}: {icon: LucideIcon; label: string; on?: boolean; danger?: boolean; onClick: () => void; disabled?: boolean; pressed?: boolean}) {
  return <motion.button type="button" className={`rx-dock-btn${on ? ' on' : ''}${danger ? ' danger' : ''}`} whileTap={disabled ? undefined : tap} onClick={onClick} disabled={disabled} aria-pressed={pressed} title={label}>
    <Icon size={20} aria-hidden="true"/><span>{label}</span>
  </motion.button>;
}

function DockToggle({source, onIcon, offIcon, onLabel, offLabel, disabled, error, onError}: {
  source: Track.Source.Microphone | Track.Source.Camera | Track.Source.ScreenShare; onIcon: LucideIcon; offIcon: LucideIcon;
  onLabel: string; offLabel: string; disabled: boolean; error: string; onError: (message: string) => void;
}) {
  const {toggle, enabled, pending} = useTrackToggle({source, onDeviceError: () => onError(error)});
  return <DockButton icon={enabled ? onIcon : offIcon} label={enabled ? onLabel : offLabel} on={enabled} pressed={enabled} disabled={disabled || pending} onClick={() => void toggle()}/>;
}

function Dock({children}: {children: ReactNode}) {
  return <div className="rx-dock-wrap"><div className="rx-dock" role="toolbar" aria-label="Controles da sala">{children}</div></div>;
}

function StageContent({members, hand, onHand, onInvite, onLeaveRoom, onError}: Omit<StageProps, 'roomId' | 'preview'> & {onError: (message: string) => void}) {
  const room = useRoomContext(), state = useConnectionState(), participants = useParticipants();
  const connected = state === ConnectionState.Connected;
  const cameras = useTracks([{source: Track.Source.Camera, withPlaceholder: true}], {onlySubscribed: false});
  const screens = useTracks([{source: Track.Source.ScreenShare, withPlaceholder: false}], {onlySubscribed: false}).filter(isTrackReference);
  const mics = useTracks([{source: Track.Source.Microphone, withPlaceholder: false}], {onlySubscribed: false}).filter(isTrackReference);
  const screenSupported = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia);
  const hands = useMemo(() => new Set(members.filter(member => member.hand).map(member => member.id)), [members]);

  // No palco: host e quem abriu microfone, câmera ou tela. Conectado em silêncio fica na plateia.
  const onStage = participants.filter(participant => participantInfo(participant).isHost || participant.isMicrophoneEnabled || participant.isCameraEnabled || participant.isScreenShareEnabled)
    .sort((a, b) => Number(participantInfo(b).isHost) - Number(participantInfo(a).isHost));
  const stageIds = new Set(onStage.map(participant => participant.identity));
  const connectedIds = new Set(participants.map(participant => participant.identity));
  const audience = [
    ...members.filter(member => !stageIds.has(member.id)),
    ...participants.filter(participant => !stageIds.has(participant.identity) && !members.some(member => member.id === participant.identity))
      .map(participant => ({id: participant.identity, ...participantInfo(participant), hand: false})),
  ];
  const status = connected ? `${onStage.length} no palco` : state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting ? 'Reconectando…' : 'Conectando…';

  async function leave() {
    await room.disconnect();
    onLeaveRoom();
  }

  return <>
    <div className="rx-stage">
      <p className="rx-stage-status" role="status"><span className={connected ? 'rx-dot on' : 'rx-dot'} aria-hidden="true"/>{status}</p>
      {onStage.length || screens.length ? <ul className="rx-tiles" data-count={Math.min(onStage.length, 6)}>
        {screens.map(track => <ScreenTile key={track.participant.identity + ':screen'} track={track}/>)}
        {onStage.map(participant => <StageTile key={participant.identity} participant={participant} hand={hands.has(participant.identity)}
          camera={cameras.find(track => track.participant.identity === participant.identity)}
          mic={mics.find(track => track.participant.identity === participant.identity)}/>)}
      </ul> : <div className="rx-stage-idle"><p>Palco em silêncio.</p><small>Abra o microfone para subir ao palco.</small></div>}
    </div>
    <Audience people={audience} hand={hand} onHand={onHand} connectedIds={connectedIds}/>
    <RoomAudioRenderer/>
    <StartAudio label="Ativar som do palco" className="rx-start-audio"/>
    <Dock>
      <DockToggle source={Track.Source.Microphone} onIcon={Mic} offIcon={MicOff} onLabel="Mutar" offLabel="Falar" disabled={!connected} onError={onError} error="Não foi possível ativar o microfone. Confira a permissão e o dispositivo."/>
      <DockToggle source={Track.Source.Camera} onIcon={Video} offIcon={VideoOff} onLabel="Câmera" offLabel="Câmera" disabled={!connected} onError={onError} error="Não foi possível ativar a câmera. Confira a permissão e o dispositivo."/>
      {screenSupported && <DockToggle source={Track.Source.ScreenShare} onIcon={ScreenShare} offIcon={ScreenShareOff} onLabel="Parar tela" offLabel="Tela" disabled={!connected} onError={onError} error="O compartilhamento não começou. Escolha uma tela ou janela e tente de novo."/>}
      <DockButton icon={Hand} label={hand ? 'Baixar mão' : 'Mão'} on={hand} pressed={hand} onClick={onHand}/>
      <DockButton icon={UserPlus} label="Convidar" onClick={onInvite}/>
      <DockButton icon={PhoneOff} label="Sair" danger onClick={() => void leave()}/>
    </Dock>
  </>;
}

export default function LiveStage({roomId, members, hand, onHand, onInvite, onLeaveRoom, preview}: StageProps) {
  const [session, setSession] = useState<Session | null>(null), [joining, setJoining] = useState(false), [error, setError] = useState(''), [needsAge, setNeedsAge] = useState(false);
  const request = useRef<AbortController | null>(null), mounted = useRef(true);
  const connectionError = useCallback(() => setError('Não foi possível conectar ao palco. Confira sua conexão e tente novamente.'), []);
  const mediaError = useCallback(() => setError('Não foi possível acessar o dispositivo. Confira as permissões do navegador.'), []);
  const disconnected = useCallback(() => {if (mounted.current) {setSession(null); setError('Você saiu do palco. O chat continua aberto.');}}, []);
  useEffect(() => {mounted.current = true; return () => {mounted.current = false; request.current?.abort();};}, []);
  async function join() {
    if (joining || session) return;
    if (!window.isSecureContext || !('RTCPeerConnection' in window)) {setError('Abra o Apollux em HTTPS num navegador compatível para participar do palco.'); return;}
    setJoining(true); setError('');
    const controller = new AbortController(); request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('/api/livekit/token', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({roomId}), signal: controller.signal, cache: 'no-store'});
      const result = await response.json();
      if (result.code === 'age_verification_required' && mounted.current) setNeedsAge(true);
      if (!response.ok || !result.token || !result.serverUrl) throw new Error(result.error || 'Não foi possível entrar no palco.');
      if (mounted.current) setSession(result);
    } catch (error) {if (mounted.current) setError(error instanceof Error && error.name !== 'AbortError' ? error.message : 'A conexão demorou a responder. Tente novamente.');}
    finally {clearTimeout(timeout); if (mounted.current) setJoining(false);}
  }

  return <section className="rx-stage-area" aria-label="Palco ao vivo">
    {error && <p className="rx-stage-error" role="status">{error}{needsAge && <> <a href="/verificacao" className="rx-stage-verify">Comprovar idade</a></>}</p>}
    {session ? <LiveKitRoom className="rx-lk" serverUrl={session.serverUrl || process.env.NEXT_PUBLIC_LIVEKIT_URL} token={session.token} connect={true} audio={false} video={false} screen={false} options={{adaptiveStream: true, dynacast: true}} onError={connectionError} onMediaDeviceFailure={mediaError} onDisconnected={disconnected}>
      <StageContent members={members} hand={hand} onHand={onHand} onInvite={onInvite} onLeaveRoom={onLeaveRoom} onError={setError}/>
    </LiveKitRoom> : <>
      <div className="rx-stage">
        <div className="rx-stage-idle">
          {preview && preview.count > 0 ? <>
            <AvatarStack people={preview.people} count={preview.count} label={`${preview.count} ${preview.count === 1 ? 'pessoa' : 'pessoas'} no palco`}/>
            <p>{preview.count} {preview.count === 1 ? 'pessoa conectada' : 'pessoas conectadas'} ao palco.</p>
            <small>Entre para ouvir. Microfone e câmera começam desligados.</small>
          </> : <>
            <p>Palco livre.</p>
            <small>Entre, abra o microfone e puxe o assunto.</small>
          </>}
          <motion.button type="button" className="rx-btn rx-btn-lime rx-btn-lg" whileTap={tap} disabled={joining} onClick={() => void join()}>
            <Headphones size={18} aria-hidden="true"/>{joining ? 'Conectando…' : 'Entrar no palco'}
          </motion.button>
        </div>
      </div>
      <Audience people={members} hand={hand} onHand={onHand}/>
      <Dock>
        <DockButton icon={Mic} label="Entrar" on onClick={() => void join()} disabled={joining}/>
        <DockButton icon={Hand} label={hand ? 'Baixar mão' : 'Mão'} on={hand} pressed={hand} onClick={onHand}/>
        <DockButton icon={UserPlus} label="Convidar" onClick={onInvite}/>
        <DockButton icon={PhoneOff} label="Sair" danger onClick={onLeaveRoom}/>
      </Dock>
    </>}
  </section>;
}
