import type {SupabaseClient} from '@supabase/supabase-js';
import {fullProfileColumns,normalizeProfile,type ProfileData} from './profile';
import {saveProfileCulture,type ProfileCulture} from './profile-culture';
import {renderCrop,type Crop} from '../components/landing/crop-frame';

export type PickedImage={file:File;src:string;crop:Crop}|null;
export type ProfileDraft={name:string;username:string;bio:string;category:string;avatar:PickedImage;banner:PickedImage;culture:ProfileCulture};
export type ProfileSaveResult={profile:ProfileData;culture:ProfileCulture;cultureSaved:boolean;sessionSynced:boolean};

export const usernamePattern=/^[a-z0-9_]{3,24}$/;
export const cleanUsername=(value:string)=>value.trim().toLowerCase().replace(/^@/,'');

/** Disponibilidade do @: a própria pessoa pode manter o que já tem. */
export async function checkUsername(client:SupabaseClient,value:string,selfId:string):Promise<'invalid'|'taken'|'available'|'unknown'>{
  const clean=cleanUsername(value);if(!usernamePattern.test(clean))return 'invalid';
  const result=await client.from('profiles').select('id').eq('username',clean).neq('id',selfId).limit(1);
  if(result.error)return 'unknown';
  return result.data?.length?'taken':'available';
}

/** Mensagens com a mesma voz em todo lugar que salva o perfil. */
export function profileSaveMessage(kind:string){
  return kind==='invalid'?'Informe seu nome e um @usuario com 3 a 24 letras, números ou _.'
    :kind==='username'?'Este @usuario já está em uso. Escolha outro.'
    :kind==='crop'?'Não foi possível recortar a imagem. Tente outro arquivo.'
    :kind==='upload'?'Não foi possível enviar a imagem. Confira a conexão e tente novamente.'
    :'Não foi possível salvar o perfil. Confira a conexão e tente novamente.';
}

/** Recorta e envia as imagens, salva o perfil e as afinidades; desfaz os uploads se o perfil não salvar. */
export async function saveProfile(client:SupabaseClient,profile:ProfileData,draft:ProfileDraft):Promise<ProfileSaveResult>{
  const name=draft.name.trim(),username=cleanUsername(draft.username);
  if(!name||!usernamePattern.test(username))throw new Error('invalid');
  const auth=await client.auth.getUser();if(auth.data.user?.id!==profile.id)throw new Error('session');
  const uploaded:string[]=[];let saved=false;
  try{
    async function upload(picked:PickedImage,out:{w:number;h:number},old:string|null){
      if(!picked)return old;
      let blob:Blob;try{blob=await renderCrop(picked.file,picked.crop,out);}catch{throw new Error('crop');}
      const path=`${profile.id}/${crypto.randomUUID()}.jpg`;
      const result=await client.storage.from('profile-media').upload(path,blob,{contentType:'image/jpeg',upsert:false,cacheControl:'3600'});
      if(result.error)throw new Error('upload');uploaded.push(path);return client.storage.from('profile-media').getPublicUrl(path).data.publicUrl;
    }
    const avatarUrl=await upload(draft.avatar,{w:400,h:400},profile.avatar_url),bannerUrl=await upload(draft.banner,{w:1500,h:500},profile.banner_url);
    const result=await client.from('profiles').upsert({id:profile.id,display_name:name,username,bio:draft.bio.trim(),category:draft.category.trim(),avatar_url:avatarUrl,banner_url:bannerUrl},{onConflict:'id'}).select(fullProfileColumns).single();
    if(result.error)throw new Error(result.error.code==='23505'?'username':'profile');
    saved=true;
    const cultureSaved=await saveProfileCulture(client,profile.id,draft.culture);
    const session=await client.auth.updateUser({data:{display_name:name}});
    return {profile:normalizeProfile(result.data as unknown as ProfileData),culture:draft.culture,cultureSaved,sessionSynced:!session.error};
  }finally{
    try{if(!saved&&uploaded.length)await client.storage.from('profile-media').remove(uploaded);}catch{}
  }
}
