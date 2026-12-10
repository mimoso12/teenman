'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {motion} from 'motion/react';
import {BookOpen,Clapperboard,Gamepad2,Music2,Sparkles} from 'lucide-react';
import {supabase} from '../../lib/supabase';
import {profileImage} from '../../lib/profile';
import {aiTones,interestOptions,loadBlocks,setBlock,type BlockedAccount,type Interest,type ReplyPolicy,type Settings,type SettingsSource} from '../../lib/settings';
import {hiddenAuthorsEvent} from '../use-settings';
import {Segmented,SettingsCard,SettingsRow,Switch,tap} from './controls';

type Common={settings:Settings;update:(patch:Partial<Settings>)=>void;source:SettingsSource|null};
const replyOptions:{id:ReplyPolicy;label:string}[]=[{id:'everyone',label:'Todo mundo'},{id:'following',label:'Quem eu sigo'},{id:'nobody',label:'Ninguém'}];

function AccountOnlyNote({source}:{source:SettingsSource|null}){
  return source==='account'?<p className="st-note">Salvo na sua conta. A regra passa a valer para as outras pessoas quando a atualização de configurações for ativada no servidor.</p>:null;
}

export function PrivacyTab({settings,update,source,userId,notify}:Common&{userId:string;notify:(text:string,tone?:'ok'|'error')=>void}){
  const [blocks,setBlocks]=useState<BlockedAccount[]|null|undefined>(undefined),[busy,setBusy]=useState<string|null>(null);
  useEffect(()=>{if(!supabase)return;let active=true;void loadBlocks(supabase,userId).then(list=>{if(active)setBlocks(list);});return()=>{active=false;};},[userId]);
  async function change(account:BlockedAccount,kind:'mute'|'block'|null){
    if(!supabase)return;setBusy(account.id);
    const ok=await setBlock(supabase,userId,account.id,kind);setBusy(null);
    if(!ok){notify('Não foi possível atualizar agora. Tente novamente.','error');return;}
    setBlocks(list=>kind?(list||[]).map(item=>item.id===account.id?{...item,kind}:item):(list||[]).filter(item=>item.id!==account.id));
    window.dispatchEvent(new Event(hiddenAuthorsEvent));
    notify(kind===null?`${account.name} liberado`:kind==='block'?`${account.name} bloqueado`:`${account.name} silenciado`);
  }
  return <div className="st-stack">
    <SettingsCard title="Quem vê seus posts">
      <SettingsRow label="Conta privada" description="Seus posts ficam visíveis só para você e para as pessoas que você segue." control={<Switch label="Conta privada" checked={settings.isPrivate} onChange={isPrivate=>update({isPrivate})}/>}/>
      <AccountOnlyNote source={source}/>
    </SettingsCard>
    <SettingsCard title="Respostas e menções" description="Quem pode responder aos seus posts e puxar você para a conversa.">
      <div className="st-pad"><Segmented name="replies" label="Quem pode responder" options={replyOptions} value={settings.replyPolicy} onChange={replyPolicy=>update({replyPolicy})}/></div>
    </SettingsCard>
    <SettingsCard title="Salas ao vivo">
      <SettingsRow label="Mostrar salas ao vivo" description="Exibe as salas abertas no feed e o aviso de ao vivo na navegação." control={<Switch label="Mostrar salas ao vivo" checked={settings.liveRooms} onChange={liveRooms=>update({liveRooms})}/>}/>
    </SettingsCard>
    <SettingsCard title="Silenciadas e bloqueadas" description="Silenciar tira a pessoa do seu feed e das suas notificações. Bloquear também esconde seus posts dela e impede que ela responda a você.">
      {blocks===undefined?<p className="st-empty">Carregando…</p>
        :blocks===null?<p className="st-empty">Esta lista fica disponível quando a atualização de configurações for ativada no servidor.</p>
        :blocks.length===0?<p className="st-empty">Ninguém por aqui. Para silenciar ou bloquear alguém, abra o perfil da pessoa.</p>
        :<ul className="st-people">{blocks.map(account=>{const avatar=profileImage(account.avatar);return <li key={account.id}>
          <Link href={`/profile/${account.id}`} className="st-person">{avatar?<img src={avatar} alt=""/>:<span aria-hidden="true">{account.name.slice(0,1).toUpperCase()}</span>}<span><strong>{account.name}</strong><small>{account.username?`@${account.username}`:'Membro Apollux'} · {account.kind==='block'?'Bloqueada':'Silenciada'}</small></span></Link>
          <div className="st-person-actions">
            <motion.button type="button" className="st-btn st-btn-ghost is-small" whileTap={tap} disabled={busy===account.id} onClick={()=>void change(account,account.kind==='block'?'mute':'block')}>{account.kind==='block'?'Só silenciar':'Bloquear'}</motion.button>
            <motion.button type="button" className="st-btn st-btn-ghost is-small" whileTap={tap} disabled={busy===account.id} onClick={()=>void change(account,null)}>{account.kind==='block'?'Desbloquear':'Reativar'}</motion.button>
          </div>
        </li>;})}</ul>}
    </SettingsCard>
  </div>;
}

export function NotificationsTab({settings,update,source,effects}:Common&{effects:boolean}){
  const rows:{key:'notifyComment'|'notifyLike'|'notifyRepost'|'notifyFollow';label:string;description:string}[]=[
    {key:'notifyComment',label:'Respostas',description:'Quando alguém responde a um post seu.'},
    {key:'notifyLike',label:'Curtidas',description:'Quando alguém curte um post seu.'},
    {key:'notifyRepost',label:'Republicações',description:'Quando alguém republica um post seu.'},
    {key:'notifyFollow',label:'Novos seguidores',description:'Quando alguém começa a seguir você.'},
  ];
  return <div className="st-stack">
    <SettingsCard title="Alertas" description="Vale para a central de notificações e para os avisos no aparelho.">
      {rows.map(row=><SettingsRow key={row.key} label={row.label} description={row.description} control={<Switch label={row.label} checked={settings[row.key]} onChange={value=>update({[row.key]:value})}/>}/>)}
      <SettingsRow label="Salas ao vivo" description="Selo de ao vivo na navegação quando uma sala abre." control={<Switch label="Avisos de salas ao vivo" checked={settings.liveRooms} onChange={liveRooms=>update({liveRooms})}/>}/>
      <AccountOnlyNote source={source}/>
      <p className="st-note">Para ligar ou desligar os avisos neste aparelho, use o sino na <Link href="/notifications">central de notificações</Link>.</p>
    </SettingsCard>
    <SettingsCard title="Disco Voador">
      <SettingsRow label="Efeitos do palco" description={`Cores e luzes que acompanham a faixa tocando. Agora: ${effects?'ligados':'desligados'} neste aparelho.`} control={<Switch label="Efeitos do palco" checked={settings.stageEffects} onChange={stageEffects=>update({stageEffects})}/>}/>
    </SettingsCard>
  </div>;
}

const interestIcons:Record<Interest,typeof Music2>={music:Music2,cinema:Clapperboard,games:Gamepad2,books:BookOpen};
const interestHints:Record<Interest,string>={music:'Faixas, álbuns e artistas',cinema:'Lançamentos, trailers e maratonas',games:'Lançamentos e gameplay',books:'Leituras e autores'};

export function CultureTab({settings,update}:Common){
  const toggle=(id:Interest)=>update({interests:settings.interests.includes(id)?settings.interests.filter(item=>item!==id):[...settings.interests,id]});
  return <div className="st-stack">
    <SettingsCard title="Seus interesses" description="Puxam para cima, no Para você, os posts sobre o que você curte e orientam as sugestões da Apollux AI.">
      <div className="st-tiles" role="group" aria-label="Interesses favoritos">{interestOptions.map(option=>{const Icon=interestIcons[option.id],on=settings.interests.includes(option.id);
        return <motion.button key={option.id} type="button" className="st-tile" aria-pressed={on} whileTap={tap} onClick={()=>toggle(option.id)}>
          <Icon size={26} strokeWidth={1.8}/><strong>{option.label}</strong><small>{interestHints[option.id]}</small>
        </motion.button>;})}</div>
    </SettingsCard>
    <SettingsCard title="Jeito da Apollux AI" description="Como a AI escreve as sugestões de post no composer.">
      <div className="st-tones" role="radiogroup" aria-label="Tom da Apollux AI">{aiTones.map(tone=><motion.button key={tone.id} type="button" role="radio" aria-checked={settings.aiTone===tone.id} whileTap={tap} onClick={()=>update({aiTone:tone.id})}>
        <Sparkles size={16}/><strong>{tone.label}</strong><small>{tone.hint}</small>
      </motion.button>)}</div>
    </SettingsCard>
  </div>;
}
