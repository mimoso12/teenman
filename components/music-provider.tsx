'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { fetchProfile, normalizeProfile, type ProfileData } from '../lib/profile';
import { profileColumns, trackFromProfile, type Track } from '../lib/vibe';
import type { VibeResult } from '../lib/music-vibe';
import { useMusicVibe } from './use-music-vibe';
import VibeWidget from './vibe-widget';
import AiStageEffects from './AiStageEffects';
import GlobalVibePalette from './global-vibe-palette';
import {useMusicTaste} from './use-music-taste';
import type {TasteEntry} from '../lib/music-taste';
import {queueTrack,takeQueuedTrack} from '../lib/music-queue';
import {useSettings} from './use-settings';
type MusicContextValue = {
  taste:TasteEntry[];recordTaste:(kind:TasteEntry['kind'],term:string,genres?:string[])=>void;
  user:User|null; ready:boolean; ownerProfile:ProfileData|null; track:Track|null; playing:boolean;
  setPlaying:(value:boolean)=>void; selectTrack:(track:Track,pin?:boolean)=>void; offerTrack:(track:Track)=>void;
  playTrack:(track:Track)=>void;playRequest:number;
  togglePlayback:()=>void;
  /** Pausa o Disco Voador se estiver tocando; devolve a função que retoma (usada pelos easter eggs). */
  suspendPlayback:()=>()=>void;
  registerPlaybackControl:(control:((pause:boolean)=>void)|null)=>void;
  queue:Track[];addToQueue:(track:Track)=>void;playNext:(index?:number)=>void;removeFromQueue:(index:number)=>void;clearQueue:()=>void;
  pinTrack:()=>void; status:'idle'|'saving'|'saved'|'error'; message:string;
  vibe:VibeResult|null; analyzing:boolean; effects:boolean; toggleEffects:()=>void; openSignal:number;
  refreshOwner:()=>Promise<void>;
  openPlayer:()=>void;
};
const MusicContext=createContext<MusicContextValue|null>(null);
/** Igual a useMusic, mas sem exigir o provider (palcos isolados, testes). */
export function useOptionalMusic(){return useContext(MusicContext);}
export function useMusic(){const context=useContext(MusicContext);if(!context)throw new Error('MusicProvider ausente');return context;}
export default function MusicProvider({children}:{children:ReactNode}){
  const pathname=usePathname();
  const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false);
  const taste=useMusicTaste(user?.id||null);
  const [ownerProfile,setOwnerProfile]=useState<ProfileData|null>(null),[enhanced,setEnhanced]=useState(false);
  const [track,setTrack]=useState<Track|null>(null),[playing,setPlaying]=useState(false);
  const active=useRef<Track|null>(null),identity=useRef<string|null|undefined>(undefined);
  const [playRequest,setPlayRequest]=useState(0);
  const playbackControl=useRef<((pause:boolean)=>void)|null>(null),playingRef=useRef(false);
  playingRef.current=playing;
  const [upNext,setUpNext]=useState<Track[]>([]),upNextRef=useRef<Track[]>([]);
  const [effects,setEffects]=useState(true),[openSignal,setOpenSignal]=useState(0),[autoPin,setAutoPin]=useState(false);
  const [status,setStatus]=useState<MusicContextValue['status']>('idle'),[message,setMessage]=useState('');
  const queue=useRef(Promise.resolve()),revision=useRef(0),lastSaved=useRef('');
  const analysis=useMusicVibe(track,Boolean(track),true,playRequest);
  useEffect(()=>{try{const saved=localStorage.getItem('teenman-auto-effects-v2');if(saved!==null)setEffects(saved==='on');}catch{}},[]);
  // Efeitos do palco salvos em Configurações valem em qualquer aparelho da conta.
  const savedSettings=useSettings(user);
  useEffect(()=>{if(!savedSettings.loaded)return;setEffects(savedSettings.settings.stageEffects);try{localStorage.setItem('teenman-auto-effects-v2',savedSettings.settings.stageEffects?'on':'off');}catch{}},[savedSettings.loaded,savedSettings.settings.stageEffects]);
  useEffect(()=>{
    if(!supabase){setReady(true);return;}
    const {data}=supabase.auth.onAuthStateChange((_event,session)=>{
      const next=session?.user||null;
      if(identity.current!==undefined&&identity.current!==next?.id&&identity.current!==null){active.current=null;setTrack(null);setPlaying(false);setPlayRequest(0);setAutoPin(false);setOwnerProfile(null);setStatus('idle');upNextRef.current=[];setUpNext([]);}
      identity.current=next?.id||null;setUser(next);setReady(true);
    });
    return()=>data.subscription.unsubscribe();
  },[]);
  const refreshOwner=useCallback(async()=>{
    if(!supabase||!user)return;
    const result=await fetchProfile(supabase,user.id);
    if(identity.current!==user.id)return;
    setEnhanced(result.enhanced);
    if(result.profile){setOwnerProfile(result.profile);const pinned=trackFromProfile(result.profile);if(!active.current&&pinned){active.current=pinned;setTrack(pinned);}}
  },[user?.id]);
  useEffect(()=>{
    if(!user||!supabase)return;
    void refreshOwner();
    const channel=supabase.channel(`global-music-${user.id}`).on('postgres_changes',{event:'*',schema:'public',table:'profiles',filter:`id=eq.${user.id}`},()=>void refreshOwner()).subscribe();
    return()=>{void supabase!.removeChannel(channel);};
  },[user?.id,refreshOwner]);
  function persist(selected:Track,vibe:VibeResult|null){
    if(!user||!supabase)return;
    const owner=user.id,name=ownerProfile?.display_name||String(user.user_metadata?.display_name||'Membro Apollux');
    const version=++revision.current;
    setStatus('saving');setMessage('');
    queue.current=queue.current.catch(()=>{}).then(async()=>{
      try{
        const auth=await supabase!.auth.getUser();if(auth.data.user?.id!==owner)throw new Error('session');
        const payload={current_spotify_track_id:selected.id,current_track_name:selected.name,current_artist_name:selected.artist,current_album_cover:selected.cover,current_atmosphere:'normal',...(enhanced?{current_ai_vibe:vibe}:{})};
        let result=await supabase!.from('profiles').update(payload).eq('id',owner).select(profileColumns).maybeSingle();
        if(!result.error&&!result.data){
          result=await supabase!.from('profiles').insert({id:owner,display_name:name,...payload}).select(profileColumns).single();
          if(result.error?.code==='23505')result=await supabase!.from('profiles').update(payload).eq('id',owner).select(profileColumns).single();
        }
        if(result.error)throw result.error;
        if(identity.current===owner&&version===revision.current){setStatus('saved');setOwnerProfile(previous=>normalizeProfile({...previous,...result.data,current_ai_vibe:vibe} as ProfileData));}
      }catch{if(identity.current===owner&&version===revision.current){setStatus('error');setMessage('A música continua disponível, mas ainda não foi salva no perfil. Tente fixar novamente.');}}
    });
  }
  useEffect(()=>{
    if(!autoPin||!track||!analysis.vibe||!user||!enhanced)return;
    const signature=JSON.stringify([user.id,track.id,analysis.vibe]);
    if(lastSaved.current===signature)return;lastSaved.current=signature;persist(track,analysis.vibe);
  },[autoPin,track?.id,analysis.vibe,user?.id,enhanced]);
  function selectTrack(next:Track,pin=true){
    if(active.current?.id!==next.id)setPlaying(false);
    active.current=next;setTrack(next);setAutoPin(Boolean(user&&pin));setOpenSignal(value=>value+1);
    if(user&&pin){lastSaved.current='';persist(next,null);}
  }
  function playTrack(next:Track){taste.record('play',next.artist);selectTrack(next);setPlayRequest(value=>value+1);}
  const registerPlaybackControl=useCallback((control:((pause:boolean)=>void)|null) => {
    playbackControl.current=control;
  }, []);
  const suspendPlayback=useCallback(()=>{
    const control=playbackControl.current;
    if(!control||!playingRef.current)return()=>{};
    control(true);
    return()=>{playbackControl.current?.(false);};
  },[]);
  function togglePlayback(){
    if(!track)return;
    if(playbackControl.current){
      playbackControl.current(playing);
      return;
    }
    setOpenSignal(value=>value+1);
    setPlayRequest(value=>value+1);
  }
  function updateQueue(next:Track[]){upNextRef.current=next;setUpNext(next);}
  function addToQueue(next:Track){const valid=queueTrack(next);if(valid)updateQueue([...upNextRef.current,valid]);}
  function playNext(index=0){const next=takeQueuedTrack(upNextRef.current,index);if(!next.track)return;updateQueue(next.remaining);playTrack(next.track);}
  function removeFromQueue(index:number){if(Number.isInteger(index)&&index>=0)updateQueue(upNextRef.current.filter((_,position)=>position!==index));}
  function clearQueue(){updateQueue([]);}
  function offerTrack(next:Track){if(!active.current){active.current=next;setTrack(next);}}
  function pinTrack(){if(!track)return;setAutoPin(true);if(user&&analysis.vibe)lastSaved.current=JSON.stringify([user.id,track.id,analysis.vibe]);persist(track,analysis.vibe);}
  function toggleEffects(){setEffects(previous=>{const next=!previous;try{localStorage.setItem('teenman-auto-effects-v2',next?'on':'off');}catch{}return next;});}
  const visible=ready&&(Boolean(user)||(pathname!=='/'&&Boolean(track)));
  return <MusicContext.Provider value={{taste:taste.history,recordTaste:taste.record,user,ready,ownerProfile,track,playing,setPlaying,selectTrack,playTrack,playRequest,togglePlayback,suspendPlayback,registerPlaybackControl,queue:upNext,addToQueue,playNext,removeFromQueue,clearQueue,offerTrack,pinTrack,status,message,vibe:analysis.vibe,analyzing:analysis.loading,effects,toggleEffects,openSignal,refreshOwner,openPlayer:()=>setOpenSignal(value=>value+1)}}>
    {children}
    {visible&&<VibeWidget/>}
    <GlobalVibePalette active={visible&&Boolean(track)&&effects} vibe={analysis.vibe}/>
    <AiStageEffects playing={visible&&Boolean(track)} enabled={effects} vibe={analysis.vibe}/>
  </MusicContext.Provider>;
}
