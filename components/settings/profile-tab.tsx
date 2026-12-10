'use client';
import {useCallback,useEffect,useState,type ChangeEvent,type FormEvent} from 'react';
import Link from 'next/link';
import {motion} from 'motion/react';
import {AtSign,Camera,Check,ImagePlus,LoaderCircle,X} from 'lucide-react';
import {supabase} from '../../lib/supabase';
import {isAllowedProfileImage,profileImage,type ProfileData} from '../../lib/profile';
import {cultureTags,emptyCulture,loadProfileCulture,type CultureTag,type ProfileCulture} from '../../lib/profile-culture';
import {checkUsername,cleanUsername,profileSaveMessage,saveProfile,type PickedImage} from '../../lib/profile-save';
import {userHandle} from '../../lib/post-media';
import CropFrame,{initialCrop,type Crop} from '../landing/crop-frame';
import ProfilePinPicker from '../profile-pin-picker';
import {useMusic} from '../music-provider';
import {SettingsCard,tap} from './controls';

type Availability='idle'|'checking'|'available'|'taken'|'invalid'|'unknown'|'own';
type Props={profile:ProfileData;onProfile:(profile:ProfileData)=>void;notify:(text:string,tone?:'ok'|'error')=>void};

export default function ProfileTab({profile,onProfile,notify}:Props){
  const music=useMusic();
  const [name,setName]=useState(profile.display_name),[username,setUsername]=useState(profile.username||userHandle(profile.display_name,profile.id).slice(1));
  const [bio,setBio]=useState(profile.bio),[category,setCategory]=useState(profile.category);
  const [culture,setCulture]=useState<ProfileCulture>(emptyCulture),[savedCulture,setSavedCulture]=useState<ProfileCulture>(emptyCulture);
  const [avatar,setAvatar]=useState<PickedImage>(null),[banner,setBanner]=useState<PickedImage>(null);
  const [availability,setAvailability]=useState<Availability>('own'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>{if(!supabase)return;let active=true;void loadProfileCulture(supabase,profile.id).then(result=>{if(active){setCulture(result);setSavedCulture(result);}});return()=>{active=false;};},[profile.id]);
  useEffect(()=>()=>{if(avatar)URL.revokeObjectURL(avatar.src);},[avatar?.src]);
  useEffect(()=>()=>{if(banner)URL.revokeObjectURL(banner.src);},[banner?.src]);
  // Disponibilidade do @ conferida 450ms depois de parar de digitar.
  useEffect(()=>{
    const clean=cleanUsername(username);
    if(clean===(profile.username||'')){setAvailability('own');return;}
    if(!/^[a-z0-9_]{3,24}$/.test(clean)){setAvailability('invalid');return;}
    if(!supabase){setAvailability('unknown');return;}
    setAvailability('checking');let active=true;const client=supabase;
    const timer=setTimeout(()=>{void checkUsername(client,clean,profile.id).then(result=>{if(active)setAvailability(result);});},450);
    return()=>{active=false;clearTimeout(timer);};
  },[username,profile.username,profile.id]);
  const setAvatarCrop=useCallback((crop:Crop)=>setAvatar(value=>value&&{...value,crop}),[]);
  const setBannerCrop=useCallback((crop:Crop)=>setBanner(value=>value&&{...value,crop}),[]);
  function pick(event:ChangeEvent<HTMLInputElement>,kind:'avatar'|'banner'){
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    if(!isAllowedProfileImage(file)){setMessage('Escolha uma imagem JPG, PNG, WebP ou GIF de até 5 MB.');return;}
    setMessage('');const next={file,src:URL.createObjectURL(file),crop:initialCrop};
    if(kind==='avatar')setAvatar(next);else setBanner(next);
  }
  const toggleTag=(tag:CultureTag)=>setCulture(value=>({...value,tags:value.tags.includes(tag)?value.tags.filter(item=>item!==tag):[...value.tags,tag]}));
  const dirty=Boolean(avatar||banner)||name!==profile.display_name||cleanUsername(username)!==(profile.username||cleanUsername(username))&&availability!=='own'||bio!==profile.bio||category!==profile.category||JSON.stringify(culture)!==JSON.stringify(savedCulture);
  async function save(event:FormEvent){
    event.preventDefault();if(!supabase||busy)return;
    if(availability==='taken'){setMessage(profileSaveMessage('username'));return;}
    setBusy(true);setMessage('');
    try{
      const result=await saveProfile(supabase,profile,{name,username,bio,category,avatar,banner,culture});
      onProfile(result.profile);setAvatar(null);setBanner(null);setAvailability('own');
      if(result.cultureSaved)setSavedCulture(result.culture);
      void music.refreshOwner();
      notify(result.cultureSaved?'Perfil salvo':'Perfil salvo. Badges e vibe fixada ainda não estão ativados no servidor.',result.cultureSaved?'ok':'error');
    }catch(error){const text=profileSaveMessage(error instanceof Error?error.message:'');setMessage(text);notify(text,'error');}
    finally{setBusy(false);}
  }
  function reset(){setName(profile.display_name);setUsername(profile.username||userHandle(profile.display_name,profile.id).slice(1));setBio(profile.bio);setCategory(profile.category);setCulture(savedCulture);setAvatar(null);setBanner(null);setMessage('');}
  const cover=profileImage(profile.banner_url),picture=profileImage(profile.avatar_url);
  const handleHint={idle:'',own:'Este é o seu @ atual.',checking:'Conferindo…',available:'Disponível',taken:'Já está em uso',invalid:'Use 3 a 24 letras minúsculas, números ou _.',unknown:'Não deu para conferir agora; confirmamos ao salvar.'}[availability];
  return <form className="st-stack" onSubmit={save} aria-busy={busy}>
    <SettingsCard title="Capa e foto" description="Arraste a imagem para enquadrar e ajuste o zoom antes de salvar.">
      <div className="st-media">
        {banner?<CropFrame className="st-crop-banner" src={banner.src} crop={banner.crop} onCrop={setBannerCrop} label="Capa do perfil" empty={null}/>:<div className="st-crop-banner st-crop-static">{cover?<img src={cover} alt="Capa atual"/>:<span className="st-crop-empty"><ImagePlus size={20}/>Sem capa ainda</span>}</div>}
        {avatar?<CropFrame className="st-crop-avatar" src={avatar.src} crop={avatar.crop} onCrop={setAvatarCrop} label="Foto de perfil" empty={null}/>:<div className="st-crop-avatar st-crop-static">{picture?<img src={picture} alt="Foto atual"/>:<span className="st-crop-empty is-initial">{name.slice(0,1).toUpperCase()}</span>}</div>}
      </div>
      <div className="st-media-actions">
        <div><label className="st-pick"><ImagePlus size={16}/>{banner?'Trocar capa':'Nova capa'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event=>pick(event,'banner')} disabled={busy}/></label>
          {banner&&<input className="st-zoom" aria-label="Zoom da capa" type="range" min={1} max={3} step={.01} value={banner.crop.zoom} onChange={e=>setBannerCrop({...banner.crop,zoom:Number(e.target.value)})}/>}</div>
        <div><label className="st-pick"><Camera size={16}/>{avatar?'Trocar foto':'Nova foto'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event=>pick(event,'avatar')} disabled={busy}/></label>
          {avatar&&<input className="st-zoom" aria-label="Zoom da foto" type="range" min={1} max={3} step={.01} value={avatar.crop.zoom} onChange={e=>setAvatarCrop({...avatar.crop,zoom:Number(e.target.value)})}/>}</div>
      </div>
    </SettingsCard>

    <SettingsCard title="Identidade">
      <div className="st-fields">
        <label className="st-field"><span>Nome</span><input value={name} onChange={event=>setName(event.target.value)} maxLength={60} required disabled={busy} autoComplete="name"/></label>
        <label className="st-field"><span>@usuario</span>
          <span className="st-input-icon"><AtSign size={16} aria-hidden="true"/><input value={username} onChange={event=>setUsername(event.target.value.replace(/^@/,''))} maxLength={24} required disabled={busy} autoCapitalize="none" spellCheck={false} aria-describedby="st-username-hint" aria-invalid={availability==='taken'||availability==='invalid'}/></span>
          <small id="st-username-hint" className={`st-hint is-${availability}`}>{availability==='checking'?<LoaderCircle size={13} className="st-spin"/>:availability==='available'?<Check size={13}/>:availability==='taken'?<X size={13}/>:null}{handleHint}</small>
        </label>
        <label className="st-field"><span>Bio</span><textarea value={bio} onChange={event=>setBio(event.target.value)} maxLength={300} rows={3} disabled={busy}/><small className="st-hint">{bio.length}/300</small></label>
        <label className="st-field"><span>Categoria ou especialidade</span><input value={category} onChange={event=>setCategory(event.target.value)} maxLength={80} placeholder="Ex.: Crítica de cinema, produtora musical" disabled={busy}/></label>
      </div>
    </SettingsCard>

    <SettingsCard title="Badges de cultura pop" description="Aparecem no seu perfil, logo abaixo da bio.">
      <div className="st-chips" role="group" aria-label="Badges de cultura pop">{cultureTags.map(tag=><motion.button key={tag.id} type="button" whileTap={tap} aria-pressed={culture.tags.includes(tag.id)} onClick={()=>toggleTag(tag.id)} disabled={busy}>{tag.label}</motion.button>)}</div>
    </SettingsCard>

    <SettingsCard title="Vibe fixada" description="A música, o filme ou o livro que abre o seu perfil.">
      <ProfilePinPicker value={culture.pinned} onChange={pinned=>setCulture(value=>({...value,pinned}))} disabled={busy}/>
    </SettingsCard>

    {message&&<p className="st-error" role="alert">{message}</p>}
    <div className="st-actions">
      <Link className="st-btn st-btn-ghost" href="/profile">Ver meu perfil</Link>
      {dirty&&<motion.button type="button" className="st-btn st-btn-ghost" whileTap={tap} onClick={reset} disabled={busy}>Descartar</motion.button>}
      <motion.button type="submit" className="st-btn st-btn-lime" whileTap={tap} disabled={busy||!dirty||availability==='taken'||availability==='invalid'||availability==='checking'}>{busy?'Salvando…':'Salvar perfil'}</motion.button>
    </div>
  </form>;
}
