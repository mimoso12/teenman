'use client';
import { useCallback,useEffect,useRef,useState,type ChangeEvent,type FormEvent } from 'react';
import { Camera,ImagePlus,X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { fullProfileColumns,normalizeProfile,profileImage,isAllowedProfileImage,type ProfileData } from '../lib/profile';
import { cultureTags,saveProfileCulture,type CultureTag,type ProfileCulture } from '../lib/profile-culture';
import { userHandle } from '../lib/post-media';
import CropFrame,{initialCrop,renderCrop,type Crop} from './landing/crop-frame';
import ProfilePinPicker from './profile-pin-picker';

type Picked={file:File;src:string;crop:Crop}|null;
type Props={profile:ProfileData;culture:ProfileCulture;open:boolean;onClose:()=>void;onSaved:(profile:ProfileData,culture:ProfileCulture)=>void};
export default function ProfileEditor({profile,culture,open,onClose,onSaved}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [name,setName]=useState(profile.display_name),[username,setUsername]=useState(profile.username||userHandle(profile.display_name,profile.id).slice(1));
  const [bio,setBio]=useState(profile.bio),[category,setCategory]=useState(profile.category);
  const [tags,setTags]=useState<CultureTag[]>(culture.tags),[pinned,setPinned]=useState(culture.pinned);
  const [avatar,setAvatar]=useState<Picked>(null),[banner,setBanner]=useState<Picked>(null);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>{if(open){setName(profile.display_name);setUsername(profile.username||userHandle(profile.display_name,profile.id).slice(1));setBio(profile.bio);setCategory(profile.category);setTags(culture.tags);setPinned(culture.pinned);setAvatar(null);setBanner(null);setMessage('');dialog.current?.showModal();}else dialog.current?.close();},[open]);
  useEffect(()=>()=>{if(avatar)URL.revokeObjectURL(avatar.src);},[avatar?.src]);
  useEffect(()=>()=>{if(banner)URL.revokeObjectURL(banner.src);},[banner?.src]);
  const setAvatarCrop=useCallback((crop:Crop)=>setAvatar(value=>value&&{...value,crop}),[]);
  const setBannerCrop=useCallback((crop:Crop)=>setBanner(value=>value&&{...value,crop}),[]);
  function pick(event:ChangeEvent<HTMLInputElement>,kind:'avatar'|'banner'){
    const file=event.target.files?.[0];event.target.value='';
    if(!file)return;
    if(!isAllowedProfileImage(file)){setMessage('Escolha uma imagem JPG, PNG, WebP ou GIF de até 5 MB.');return;}
    setMessage('');const next={file,src:URL.createObjectURL(file),crop:initialCrop};
    if(kind==='avatar')setAvatar(next);else setBanner(next);
  }
  function toggleTag(tag:CultureTag){setTags(list=>list.includes(tag)?list.filter(item=>item!==tag):[...list,tag]);}
  async function save(event:FormEvent){
    event.preventDefault();if(!supabase||busy)return;
    const clean=username.trim().toLowerCase().replace(/^@/,'');
    if(!name.trim()||! /^[a-z0-9_]{3,24}$/.test(clean)){setMessage('Informe seu nome e um @usuario com 3 a 24 letras, números ou _.');return;}
    setBusy(true);setMessage('');const uploaded:string[]=[];let saved=false;
    try{
      const auth=await supabase.auth.getUser();if(auth.data.user?.id!==profile.id)throw new Error('session');
      async function upload(picked:Picked,out:{w:number;h:number},old:string|null){
        if(!picked)return old;
        let blob:Blob;try{blob=await renderCrop(picked.file,picked.crop,out);}catch{throw new Error('crop');}
        const path=`${profile.id}/${crypto.randomUUID()}.jpg`;
        const result=await supabase!.storage.from('profile-media').upload(path,blob,{contentType:'image/jpeg',upsert:false,cacheControl:'3600'});
        if(result.error)throw new Error('upload');uploaded.push(path);return supabase!.storage.from('profile-media').getPublicUrl(path).data.publicUrl;
      }
      const avatarUrl=await upload(avatar,{w:400,h:400},profile.avatar_url),bannerUrl=await upload(banner,{w:1500,h:500},profile.banner_url);
      const result=await supabase.from('profiles').upsert({id:profile.id,display_name:name.trim(),username:clean,bio:bio.trim(),category:category.trim(),avatar_url:avatarUrl,banner_url:bannerUrl},{onConflict:'id'}).select(fullProfileColumns).single();
      if(result.error){if(result.error.code==='23505')throw new Error('username');throw new Error('profile');}
      saved=true;
      const nextCulture={tags,pinned},cultureSaved=await saveProfileCulture(supabase,profile.id,nextCulture);
      const authUpdate=await supabase.auth.updateUser({data:{display_name:name.trim()}});
      const next=normalizeProfile(result.data as unknown as ProfileData);onSaved(next,cultureSaved?nextCulture:culture);
      if(!cultureSaved)setMessage('Perfil salvo. Afinidades e vibe fixada ainda não estão ativadas neste servidor.');
      else if(authUpdate.error)setMessage('Perfil salvo. Não foi possível atualizar o nome da sessão agora; entre novamente para sincronizar.');
      else onClose();
    }catch(error){const kind=error instanceof Error?error.message:'';setMessage(kind==='username'?'Este @usuario já está em uso. Escolha outro.':kind==='crop'?'Não foi possível recortar a imagem. Tente outro arquivo.':kind==='upload'?'Não foi possível enviar a imagem. Confira a conexão e tente novamente.':'Não foi possível salvar o perfil. Confira a conexão e se a atualização do perfil já foi ativada.');}
    finally{try{if(!saved&&uploaded.length)await supabase.storage.from('profile-media').remove(uploaded);}catch{}setBusy(false);}
  }
  const cover=profileImage(profile.banner_url),picture=profileImage(profile.avatar_url);
  return <dialog ref={dialog} className="profile-edit-dialog pf-edit" aria-labelledby="profile-edit-title" onCancel={event=>{if(busy)event.preventDefault();else onClose();}} onClick={event=>{if(event.target===dialog.current&&!busy)onClose();}}><form onSubmit={save}>
    <header><button type="button" aria-label="Fechar edição" onClick={onClose} disabled={busy}><X size={21}/></button><h2 id="profile-edit-title">Editar perfil</h2><button className="pill solid" disabled={busy}>{busy?'Salvando…':'Salvar'}</button></header>
    <div className="pf-edit-media">
      {banner?<CropFrame className="pf-crop-banner" src={banner.src} crop={banner.crop} onCrop={setBannerCrop} label="Capa do perfil" empty={null}/>:<div className="pf-crop-banner pf-crop-static">{cover?<img src={cover} alt="Capa atual"/>:<span className="pf-crop-empty"><ImagePlus size={20}/> Sua capa</span>}</div>}
      {avatar?<CropFrame className="pf-crop-avatar" src={avatar.src} crop={avatar.crop} onCrop={setAvatarCrop} label="Foto de perfil" empty={null}/>:<div className="pf-crop-avatar pf-crop-static">{picture?<img src={picture} alt="Foto atual"/>:<span className="pf-crop-empty">{name.slice(0,1).toUpperCase()}</span>}</div>}
    </div>
    <div className="pf-edit-crop">
      <div><label className="pf-edit-pick"><ImagePlus size={16}/>{banner?'Trocar capa':'Nova capa'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event=>pick(event,'banner')} disabled={busy}/></label>
        {banner&&<input className="pf-edit-zoom" aria-label="Zoom da capa" type="range" min={1} max={3} step={.01} value={banner.crop.zoom} onChange={e=>setBannerCrop({...banner.crop,zoom:Number(e.target.value)})} disabled={busy}/>}</div>
      <div><label className="pf-edit-pick"><Camera size={16}/>{avatar?'Trocar foto':'Nova foto'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event=>pick(event,'avatar')} disabled={busy}/></label>
        {avatar&&<input className="pf-edit-zoom" aria-label="Zoom da foto" type="range" min={1} max={3} step={.01} value={avatar.crop.zoom} onChange={e=>setAvatarCrop({...avatar.crop,zoom:Number(e.target.value)})} disabled={busy}/>}</div>
    </div>
    {(avatar||banner)&&<p className="pf-edit-hint">Arraste a imagem para enquadrar e ajuste o zoom.</p>}
    <div className="profile-edit-fields">
      <label>Nome<input value={name} onChange={event=>setName(event.target.value)} maxLength={60} required disabled={busy}/></label>
      <label>@usuario<input value={username} onChange={event=>setUsername(event.target.value)} maxLength={24} minLength={3} pattern="[a-zA-Z0-9_]{3,24}" required disabled={busy}/></label>
      <label>Bio<textarea value={bio} onChange={event=>setBio(event.target.value)} maxLength={300} rows={3} disabled={busy}/></label>
      <label>Categoria / Especialidade<input value={category} onChange={event=>setCategory(event.target.value)} maxLength={80} placeholder="Ex.: Escritora, cinema e literatura" disabled={busy}/></label>
      <fieldset className="pf-edit-tags" disabled={busy}><legend>Suas afinidades</legend><div>{cultureTags.map(tag=><button key={tag.id} type="button" aria-pressed={tags.includes(tag.id)} onClick={()=>toggleTag(tag.id)}>{tag.label}</button>)}</div></fieldset>
      <ProfilePinPicker value={pinned} onChange={setPinned} disabled={busy}/>
      <small>Imagens de até 5 MB. Seu perfil e suas imagens são públicos.</small>{message&&<p className="vibe-message" role="status">{message}</p>}
    </div>
  </form></dialog>;
}
