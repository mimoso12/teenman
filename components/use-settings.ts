'use client';
import {useEffect,useState} from 'react';
import type {User} from '@supabase/supabase-js';
import {supabase} from '../lib/supabase';
import {defaultSettings,loadSettings,loadHiddenAuthors,settingsEvent,type Settings} from '../lib/settings';

// Uma leitura por pessoa por sessão; a página de configurações avisa as outras telas quando salva.
const cache=new Map<string,Promise<Settings>>(),hiddenCache=new Map<string,Promise<string[]>>();
export const hiddenAuthorsEvent='apollux-hidden-authors-changed';

export function useSettings(user:User|null){
  const [state,setState]=useState<{id:string|null;settings:Settings;loaded:boolean}>({id:null,settings:defaultSettings,loaded:false});
  const id=user?.id||null;
  useEffect(()=>{
    if(!id||!user||!supabase)return;
    let active=true;const client=supabase;
    if(!cache.has(id))cache.set(id,loadSettings(client,user).then(result=>result.settings).catch(()=>defaultSettings));
    void cache.get(id)!.then(settings=>{if(active)setState({id,settings,loaded:true});});
    const changed=(event:Event)=>{const settings=(event as CustomEvent<Settings>).detail;cache.set(id,Promise.resolve(settings));setState({id,settings,loaded:true});};
    window.addEventListener(settingsEvent,changed);
    return()=>{active=false;window.removeEventListener(settingsEvent,changed);};
  },[id]);
  return state.id===id&&id?{settings:state.settings,loaded:state.loaded}:{settings:defaultSettings,loaded:false};
}

/** Autores silenciados ou bloqueados pela pessoa (somem do feed). */
export function useHiddenAuthors(userId:string|null){
  const [state,setState]=useState<{id:string|null;ids:string[]}>({id:null,ids:[]});
  useEffect(()=>{
    if(!userId||!supabase)return;
    let active=true;const client=supabase;
    const load=(force=false)=>{if(force||!hiddenCache.has(userId))hiddenCache.set(userId,loadHiddenAuthors(client,userId));void hiddenCache.get(userId)!.then(ids=>{if(active)setState({id:userId,ids});});};
    load();const changed=()=>load(true);window.addEventListener(hiddenAuthorsEvent,changed);
    return()=>{active=false;window.removeEventListener(hiddenAuthorsEvent,changed);};
  },[userId]);
  return state.id===userId?state.ids:[];
}
