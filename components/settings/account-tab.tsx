'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {AnimatePresence,motion} from 'motion/react';
import {BadgeCheck,Eye,EyeOff,LogOut,MailWarning,TriangleAlert} from 'lucide-react';
import type {User,UserIdentity} from '@supabase/supabase-js';
import {supabase} from '../../lib/supabase';
import {disableDevicePush} from '../../lib/push-device';
import {SettingsCard,SettingsRow,tap} from './controls';

type Provider='google'|'discord'|'twitch';
const providers:{id:Provider;label:string}[]=[{id:'google',label:'Google'},{id:'discord',label:'Discord'},{id:'twitch',label:'Twitch'}];
type Props={user:User;notify:(text:string,tone?:'ok'|'error')=>void};

export default function AccountTab({user,notify}:Props){
  const router=useRouter();
  const [identities,setIdentities]=useState<UserIdentity[]|null>(null),[linking,setLinking]=useState<string|null>(null);
  const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[show,setShow]=useState(false),[savingPassword,setSavingPassword]=useState(false),[passwordError,setPasswordError]=useState('');
  const [leaving,setLeaving]=useState(false);
  const [step,setStep]=useState<0|1>(0),[phrase,setPhrase]=useState(''),[deleting,setDeleting]=useState(false),[deleteError,setDeleteError]=useState('');
  const verified=Boolean(user.email_confirmed_at),hasEmailLogin=Boolean(user.identities?.some(identity=>identity.provider==='email'));
  useEffect(()=>{if(!supabase)return;let active=true;void supabase.auth.getUserIdentities().then(({data})=>{if(active)setIdentities(data?.identities||[]);});return()=>{active=false;};},[user.id]);

  async function changePassword(event:FormEvent){
    event.preventDefault();if(!supabase||savingPassword)return;
    if(password.length<8||password.length>72){setPasswordError('A senha precisa ter de 8 a 72 caracteres.');return;}
    if(password!==confirm){setPasswordError('As duas senhas não são iguais.');return;}
    setSavingPassword(true);setPasswordError('');
    const {error}=await supabase.auth.updateUser({password});
    setSavingPassword(false);
    if(error){setPasswordError(/reauth|recent/i.test(error.message)?'Por segurança, saia e entre de novo antes de trocar a senha.':/same|different/i.test(error.message)?'Escolha uma senha diferente da atual.':'Não foi possível trocar a senha. Tente novamente.');return;}
    setPassword('');setConfirm('');notify(hasEmailLogin?'Senha alterada':'Senha criada. Agora você também entra com e-mail.');
  }
  async function connect(provider:Provider){
    if(!supabase)return;setLinking(provider);
    const {error}=await supabase.auth.linkIdentity({provider,options:{redirectTo:`${window.location.origin}/auth/callback?next=${encodeURIComponent('/settings?tab=conta')}`}});
    if(error){setLinking(null);notify(/manual linking|disabled/i.test(error.message)?'Conectar contas ainda não está ativado no servidor.':'Não foi possível conectar agora. Tente novamente.','error');}
  }
  async function disconnect(identity:UserIdentity,label:string){
    if(!supabase||!identities||identities.length<2)return;setLinking(identity.provider);
    const {error}=await supabase.auth.unlinkIdentity(identity);setLinking(null);
    if(error){notify('Não foi possível desconectar agora. Tente novamente.','error');return;}
    setIdentities(list=>(list||[]).filter(item=>item.identity_id!==identity.identity_id));notify(`${label} desconectado`);
  }
  async function logout(){
    if(!supabase||leaving)return;setLeaving(true);
    try{await disableDevicePush();const {error}=await supabase.auth.signOut();if(error)throw error;router.replace('/');}
    catch{setLeaving(false);notify('Não foi possível sair. Tente novamente.','error');}
  }
  async function destroy(event:FormEvent){
    event.preventDefault();if(phrase!=='EXCLUIR'||deleting)return;
    setDeleting(true);setDeleteError('');
    try{
      const response=await fetch('/api/account/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:phrase})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Não foi possível excluir a conta agora.');
      try{await disableDevicePush();await supabase?.auth.signOut();}catch{}
      router.replace('/');
    }catch(error){setDeleteError(error instanceof Error?error.message:'Não foi possível excluir a conta agora.');setDeleting(false);}
  }

  return <div className="st-stack">
    <SettingsCard title="E-mail">
      <div className="st-email">
        <strong>{user.email||'Sem e-mail na conta'}</strong>
        {user.email&&(verified?<span className="st-badge is-ok"><BadgeCheck size={15}/>Verificado</span>:<span className="st-badge is-warn"><MailWarning size={15}/>Aguardando confirmação</span>)}
      </div>
    </SettingsCard>

    <SettingsCard title={hasEmailLogin?'Trocar senha':'Criar senha'} description={hasEmailLogin?'Use pelo menos 8 caracteres.':'Você entra por uma conta social. Crie uma senha para entrar também com e-mail.'}>
      <form className="st-fields" onSubmit={changePassword}>
        <label className="st-field"><span>Nova senha</span>
          <span className="st-input-icon is-trailing"><input type={show?'text':'password'} value={password} onChange={event=>setPassword(event.target.value)} minLength={8} maxLength={72} autoComplete="new-password" required/>
            <button type="button" onClick={()=>setShow(value=>!value)} aria-label={show?'Ocultar senha':'Mostrar senha'}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label>
        <label className="st-field"><span>Repita a nova senha</span><input type={show?'text':'password'} value={confirm} onChange={event=>setConfirm(event.target.value)} minLength={8} maxLength={72} autoComplete="new-password" required/></label>
        {passwordError&&<p className="st-error" role="alert">{passwordError}</p>}
        <div className="st-actions is-inline"><motion.button className="st-btn st-btn-lime" whileTap={tap} disabled={savingPassword||!password||!confirm}>{savingPassword?'Salvando…':hasEmailLogin?'Trocar senha':'Criar senha'}</motion.button></div>
      </form>
    </SettingsCard>

    <SettingsCard title="Contas conectadas" description="Entre na Apollux com qualquer uma delas.">
      {providers.map(provider=>{const identity=identities?.find(item=>item.provider===provider.id);
        return <SettingsRow key={provider.id} label={provider.label} description={identities===null?'Conferindo…':identity?(identity.identity_data?.email as string|undefined)||'Conectado':'Não conectado'}
          control={identities===null?null:identity
            ?<motion.button type="button" className="st-btn st-btn-ghost is-small" whileTap={tap} disabled={Boolean(linking)||identities.length<2} title={identities.length<2?'É a única forma de entrar nesta conta':undefined} onClick={()=>void disconnect(identity,provider.label)}>{linking===provider.id?'Aguarde…':'Desconectar'}</motion.button>
            :<motion.button type="button" className="st-btn st-btn-ghost is-small" whileTap={tap} disabled={Boolean(linking)} onClick={()=>void connect(provider.id)}>{linking===provider.id?'Abrindo…':'Conectar'}</motion.button>}/>;})}
    </SettingsCard>

    <SettingsCard title="Sessão">
      <SettingsRow label="Sair da conta" description="Encerra a sessão e desliga as notificações deste aparelho." control={<motion.button type="button" className="st-btn st-btn-ghost is-small" whileTap={tap} onClick={logout} disabled={leaving}><LogOut size={15}/>{leaving?'Saindo…':'Sair'}</motion.button>}/>
    </SettingsCard>

    <SettingsCard title="Zona de perigo" tone="danger">
      <SettingsRow label="Excluir conta" description="Apaga perfil, posts, respostas, curtidas, seguidores e imagens. Não dá para desfazer."
        control={step===0?<motion.button type="button" className="st-btn st-btn-danger is-small" whileTap={tap} onClick={()=>setStep(1)}>Excluir conta</motion.button>:null}/>
      <AnimatePresence initial={false}>{step===1&&<motion.form key="confirm" className="st-danger-confirm" onSubmit={destroy} initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}}>
        <p><TriangleAlert size={16}/><span>Para confirmar, digite <strong>EXCLUIR</strong></span></p>
        <input value={phrase} onChange={event=>setPhrase(event.target.value)} aria-label="Digite EXCLUIR para confirmar" autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={deleting}/>
        {deleteError&&<p className="st-error" role="alert">{deleteError}</p>}
        <div className="st-actions is-inline">
          <motion.button type="button" className="st-btn st-btn-ghost is-small" whileTap={tap} onClick={()=>{setStep(0);setPhrase('');setDeleteError('');}} disabled={deleting}>Cancelar</motion.button>
          <motion.button className="st-btn st-btn-danger is-small" whileTap={tap} disabled={phrase!=='EXCLUIR'||deleting}>{deleting?'Excluindo…':'Excluir para sempre'}</motion.button>
        </div>
      </motion.form>}</AnimatePresence>
    </SettingsCard>
  </div>;
}
