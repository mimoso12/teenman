'use client';
import {useState} from 'react';
import {motion} from 'motion/react';
import {BookOpen,Clapperboard,Disc3,Pause,Play,Plus} from 'lucide-react';
import {useSpin} from './use-spin';
import {pinnedLabel,type PinnedItem} from '../lib/profile-culture';

type Props={item:PinnedItem|null;live:boolean;playing:boolean;isOwner:boolean;onPlay:()=>void;onEdit:()=>void};
/** Card "Vibe" do perfil: capa borrada no fundo e, se for música, disco girando com play de um toque. */
export default function ProfileVibeCard({item,live,playing,isOwner,onPlay,onEdit}:Props){
  const [broken,setBroken]=useState<string|null>(null);
  const cover=item?.cover&&item.cover!==broken?item.cover:null;
  const music=item?.kind==='music';
  const rotate=useSpin(music&&playing,{playingMs:2600,idleMs:16000});
  if(!item){
    if(!isOwner)return null;
    return <motion.button type="button" className="pf-vibe pf-vibe-empty" whileTap={{scale:.96}} onClick={onEdit}>
      <span className="pf-vibe-empty-icon" aria-hidden="true"><Plus size={18}/></span>
      <span><strong>Fixe sua vibe</strong><small>Uma música, um filme ou um livro que diz quem você é.</small></span>
    </motion.button>;
  }
  const label=music&&live&&playing?'Tocando agora':pinnedLabel[item.kind];
  return <section className={`pf-vibe pf-vibe-${item.kind}`} aria-label={`${label}: ${item.title}`}>
    {cover&&<img className="pf-vibe-backdrop" src={cover} alt="" aria-hidden="true" referrerPolicy="no-referrer"/>}
    {music
      ?<motion.div className="pf-vibe-disc" style={{rotate}} aria-hidden="true">
          <span className="pf-vibe-label">{cover?<img src={cover} alt="" referrerPolicy="no-referrer" onError={()=>setBroken(cover)}/>:<Disc3 size={18}/>}</span>
          <span className="pf-vibe-hole"/>
        </motion.div>
      :<div className={`pf-vibe-poster${item.kind==='book'?' is-book':''}`} aria-hidden="true">{cover?<img src={cover} alt="" referrerPolicy="no-referrer" onError={()=>setBroken(cover)}/>:item.kind==='book'?<BookOpen size={22}/>:<Clapperboard size={22}/>}</div>}
    <div className="pf-vibe-text">
      <span className="pf-vibe-kicker">{music&&live&&playing&&<span className="pf-eq is-on" aria-hidden="true"><i/><i/><i/></span>}{label}</span>
      <strong>{item.title}</strong>
      {item.subtitle&&<small>{item.subtitle}</small>}
    </div>
    {music&&<motion.button type="button" className="pf-vibe-play" whileTap={{scale:.96}} onClick={onPlay} aria-label={playing?`Pausar ${item.title}`:`Ouvir ${item.title}`}>{playing?<Pause size={18} fill="currentColor"/>:<Play size={18} fill="currentColor"/>}</motion.button>}
  </section>;
}
