'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {LayoutGroup,motion} from 'motion/react';
import {ArrowLeft,Bell,Lock,ShieldCheck,Sparkles,UserRound} from 'lucide-react';
import type {User} from '@supabase/supabase-js';
import {supabase} from '../../lib/supabase';
import type {ProfileData} from '../../lib/profile';
import {announceSettings,defaultSettings,loadSettings,saveSettings,type Settings,type SettingsSource} from '../../lib/settings';
import {useMusic} from '../music-provider';
import {SaveBar,Toast,type ToastState} from './controls';
import ProfileTab from './profile-tab';
import AccountTab from './account-tab';
import {CultureTab,NotificationsTab,PrivacyTab} from './preference-tabs';

const tabs=[
  {id:'perfil',label:'Perfil e identidade',short:'Perfil',icon:UserRound},
  {id:'conta',label:'Conta e segurança',short:'Conta',icon:ShieldCheck},
  {id:'privacidade',label:'Privacidade e salas',short:'Privacidade',icon:Lock},
  {id:'notificacoes',label:'Notificações e áudio',short:'Notificações',icon:Bell},
  {id:'cultura',label:'Cultura pop e Apollux AI',short:'Cultura pop',icon:Sparkles},
] as const;
type Tab=typeof tabs[number]['id'];
const isTab=(value:string|null):value is Tab=>tabs.some(tab=>tab.id===value);

export default function SettingsScreen({initialUser,initialProfile}:{initialUser:User;initialProfile:ProfileData}){
  const router=useRouter(),params=useSearchParams(),music=useMusic();
  const user=music.user?.id===initialUser.id?music.user:initialUser;
  const requested=params.get('tab'),tab:Tab=isTab(requested)?requested:'perfil';
  const [profile,setProfile]=useState(initialProfile);
  const [settings,setSettings]=useState<Settings>(defaultSettings),[saved,setSaved]=useState<Settings>(defaultSettings);
  const [source,setSource]=useState<SettingsSource|null>(null),[loadError,setLoadError]=useState(false),[saving,setSaving]=useState(false);
  const [toast,setToast]=useState<ToastState>(null);const toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  function notify(text:string,tone:'ok'|'error'='ok'){
    if(toastTimer.current)clearTimeout(toastTimer.current);
    setToast({id:Date.now(),text,tone});toastTimer.current=setTimeout(()=>setToast(null),tone==='ok'?2600:4200);
  }
  useEffect(()=>()=>{if(toastTimer.current)clearTimeout(toastTimer.current);},[]);
  useEffect(()=>{
    if(!supabase)return;let active=true;
    void loadSettings(supabase,initialUser).then(result=>{if(!active)return;setSettings(result.settings);setSaved(result.settings);setSource(result.source);}).catch(()=>{if(active)setLoadError(true);});
    return()=>{active=false;};
  },[initialUser.id]);
  const dirty=source!==null&&JSON.stringify(settings)!==JSON.stringify(saved);
  // Sair com alterações pendentes pede confirmação do navegador.
  useEffect(()=>{if(!dirty)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
  const update=(patch:Partial<Settings>)=>setSettings(value=>({...value,...patch}));
  async function save(){
    if(!supabase||saving)return;setSaving(true);
    try{const where=await saveSettings(supabase,initialUser.id,settings);setSaved(settings);setSource(where);announceSettings(settings);notify('Configurações salvas');}
    catch{notify('Não foi possível salvar. Confira a conexão e tente novamente.','error');}
    finally{setSaving(false);}
  }
  function select(id:Tab){router.replace(`/settings?tab=${id}`,{scroll:false});}
  const current=tabs.find(item=>item.id===tab)!;
  const preference=tab==='privacidade'||tab==='notificacoes'||tab==='cultura';
  return <main className="social-main st">
    <header className="st-head">
      <Link href="/profile" className="st-back" aria-label="Voltar ao perfil"><ArrowLeft size={20}/></Link>
      <div><h1>Configurações</h1><p>{current.label}</p></div>
    </header>
    <div className="st-layout">
      <LayoutGroup id="settings-nav"><nav className="st-nav" aria-label="Seções de configurações"><div role="tablist" aria-orientation="vertical">
        {tabs.map(item=>{const Icon=item.icon,selected=item.id===tab;return <motion.button key={item.id} type="button" role="tab" id={`st-tab-${item.id}`} aria-selected={selected} aria-controls="st-panel" tabIndex={selected?0:-1} whileTap={{scale:.97}} onClick={()=>select(item.id)}
          onKeyDown={event=>{const index=tabs.findIndex(t=>t.id===item.id),step=['ArrowDown','ArrowRight'].includes(event.key)?1:['ArrowUp','ArrowLeft'].includes(event.key)?-1:0;if(!step)return;event.preventDefault();const next=tabs[(index+step+tabs.length)%tabs.length];select(next.id);document.getElementById(`st-tab-${next.id}`)?.focus();}}>
          {selected&&<motion.span layoutId="st-nav-pill" className="st-nav-pill" transition={{type:'spring',stiffness:520,damping:38}}/>}
          <span className="st-nav-row"><Icon size={18} strokeWidth={1.9}/><span className="st-nav-long">{item.label}</span><span className="st-nav-short">{item.short}</span></span>
        </motion.button>;})}
      </div></nav></LayoutGroup>
      <section id="st-panel" className="st-panel" role="tabpanel" aria-labelledby={`st-tab-${tab}`}>
        {preference&&loadError&&<p className="st-error" role="alert">Não foi possível carregar suas configurações. Recarregue a página.</p>}
        {preference&&source===null&&!loadError&&<p className="st-empty">Carregando suas configurações…</p>}
        {tab==='perfil'&&<ProfileTab profile={profile} onProfile={setProfile} notify={notify}/>}
        {tab==='conta'&&<AccountTab user={user} notify={notify}/>}
        {tab==='privacidade'&&source!==null&&<PrivacyTab settings={settings} update={update} source={source} userId={initialUser.id} notify={notify}/>}
        {tab==='notificacoes'&&source!==null&&<NotificationsTab settings={settings} update={update} source={source} effects={music.effects}/>}
        {tab==='cultura'&&source!==null&&<CultureTab settings={settings} update={update} source={source}/>}
      </section>
    </div>
    <SaveBar visible={dirty} busy={saving} onSave={()=>void save()} onDiscard={()=>setSettings(saved)}/>
    <Toast toast={toast}/>
  </main>;
}
