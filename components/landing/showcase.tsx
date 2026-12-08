'use client';
import {useState, type PointerEvent} from 'react';
import {MotionConfig, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type Variants} from 'motion/react';
import {ArrowUpRight, BookOpen, Clapperboard, Music2, Pause, Play, Radio} from 'lucide-react';
import {spring} from './stagger';
import {openSignup} from './signup-event';
import {usePreviewLoop} from './use-preview-loop';
import {useSpin} from '../use-spin';
import type {CultureArt} from '../../lib/landing-art';

const grid: Variants = {hidden: {}, show: {transition: {staggerChildren: .12, delayChildren: .25}}};
const tile: Variants = {hidden: {opacity: 0, y: 28, scale: .97}, show: {opacity: 1, y: 0, scale: 1, transition: spring}};

/** Valor -0.5..0.5 da posição do ponteiro dentro do elemento, suavizado por mola. */
function usePointer() {
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, spring), sy = useSpring(y, spring);
  function move(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - box.left) / box.width - .5);
    y.set((event.clientY - box.top) / box.height - .5);
  }
  function leave() {x.set(0); y.set(0);}
  return {sx, sy, move, leave};
}

function DiscoModule() {
  const calm = useReducedMotion();
  const {playing, toggle} = usePreviewLoop();
  const {sx, sy, move, leave} = usePointer();
  const discX = useTransform(sx, v => v * 26), discY = useTransform(sy, v => v * 20);
  const rotate = useSpin(playing, {playingMs: 1800, idleMs: 12000});
  const bars = [.55, .9, .4, 1, .7, .5, .85, .35, .75, .6, .95, .45];
  const label = playing ? 'Pausar prévia do Disco Voador' : 'Tocar prévia do Disco Voador';
  return <motion.article className="bento bento-disco is-interactive" data-playing={playing} variants={tile} onPointerMove={move} onPointerLeave={leave} onClick={toggle} whileHover={{y: -3}} transition={spring}>
    <header>
      <span className="bento-chip"><Music2 size={14}/> Disco Voador</span>
      <motion.button type="button" className="bento-play" aria-pressed={playing} aria-label={label} title={label} whileTap={{scale: .92}}>
        {playing ? <Pause size={16} fill="currentColor"/> : <Play size={16} fill="currentColor"/>}
        <span>{playing ? 'Tocando' : 'Ouvir'}</span>
      </motion.button>
    </header>
    <motion.div className="bento-disc-stage" style={{x: discX, y: discY}}>
      <motion.div className="bento-vinyl" style={{rotate}}>
        <span className="bento-vinyl-label"><i/></span>
      </motion.div>
      <motion.span className="bento-tonearm" aria-hidden="true" initial={false} animate={{rotate: playing ? 34 : 18}} transition={spring}/>
    </motion.div>
    <div className="bento-eq" aria-hidden="true">
      {bars.map((peak, index) => <motion.b key={index} style={{originY: 1}} initial={{scaleY: .2}}
        animate={playing && !calm ? {scaleY: [.2, peak, .3, peak * .8, .2]} : {scaleY: playing ? peak * .6 : .14}}
        transition={playing && !calm ? {repeat: Infinity, duration: 1.1 + (index % 4) * .22, ease: 'easeInOut', delay: index * .05} : {duration: .4}}/>)}
    </div>
    <footer><strong>{playing ? 'Tá tocando. Agora imagina com a galera.' : 'Toque para ouvir uma prévia'}</strong><span>No Disco Voador todo mundo ouve junto, e a música segue você do feed às salas.</span></footer>
  </motion.article>;
}

// Retratos de banco de imagem (Wikimedia Commons, CC0 e CC BY-SA). Créditos no rodapé da página.
const people = [1, 2, 3, 4, 5].map(n => `/landing/avatar-${n}.webp`);
function RoomsModule() {
  const calm = useReducedMotion();
  return <motion.article className="bento bento-rooms is-interactive" variants={tile} onClick={openSignup} whileHover={{y: -3}} transition={spring}>
    <header>
      <span className="bento-chip"><Radio size={14}/> Salas ao vivo</span>
      <span className="bento-live"><motion.i animate={calm ? undefined : {scale: [1, 1.9, 1], opacity: [1, 0, 1]}} transition={{repeat: Infinity, duration: 1.6, ease: 'easeOut'}}/><i/>No ar agora</span>
    </header>
    <div className="bento-avatars" aria-hidden="true">
      {people.map((src, index) => <motion.span key={src} animate={calm ? undefined : {y: [0, -7, 0]}} transition={{repeat: Infinity, duration: 2.6 + index * .35, ease: 'easeInOut', delay: index * .2}}><img src={src} alt="" width={52} height={52} loading="lazy" decoding="async"/></motion.span>)}
      <span className="bento-avatars-more">+28</span>
    </div>
    <footer>
      <strong>Estreias da semana</strong><span>Voz e vídeo com a galera, direto do palco.</span>
      <motion.button type="button" className="bento-cta" aria-haspopup="dialog" whileTap={{scale: .96}}>Entrar na sala <ArrowUpRight size={15}/></motion.button>
    </footer>
  </motion.article>;
}

const covers = [
  {key: 'cinema', label: 'Cinema', icon: Clapperboard, className: 'cover-cinema'},
  {key: 'music', label: 'Música', icon: Music2, className: 'cover-music'},
  {key: 'books', label: 'Livros', icon: BookOpen, className: 'cover-books'},
] as const;
function CultureModule({art}: {art: CultureArt}) {
  const {sx, sy, move, leave} = usePointer();
  const rotateY = useTransform(sx, v => v * 14), rotateX = useTransform(sy, v => v * -12);
  const [active, setActive] = useState(1);
  const picked = covers[active], pickedArt = art[picked.key];
  // A capa escolhida vem para o centro; as outras ficam nos lados, na ordem original.
  const left = active === 0 ? 1 : 0;
  const slots = covers.map((_, index) => index === active ? 0 : index === left ? -1 : 1);
  return <motion.article className="bento bento-culture" variants={tile} onPointerMove={move} onPointerLeave={leave}>
    <header><span className="bento-chip"><Clapperboard size={14}/> Cultura pop</span></header>
    <motion.div className="bento-stack" style={{rotateX, rotateY}} role="radiogroup" aria-label="Escolha uma capa">
      {covers.map(({key, label, icon: Icon, className}, index) => {const cover = art[key], slot = slots[index], on = index === active;
        return <motion.button type="button" key={key} role="radio" aria-checked={on} aria-label={cover ? `${label}: ${cover.title}` : label}
          className={`bento-cover ${className}${cover ? ' has-art' : ''}`} onClick={() => setActive(index)}
          style={{zIndex: on ? 5 : 2}} initial={false} animate={{rotate: slot * 8, x: slot * 64, y: on ? -6 : 4, scale: on ? 1.06 : .94}} whileHover={{y: -14, rotate: 0}} whileTap={{scale: .97}} transition={spring}>
          {cover ? <img src={cover.src} alt="" decoding="async" referrerPolicy="no-referrer"/> : <Icon size={20}/>}<span>{label}</span>
        </motion.button>;})}
    </motion.div>
    <footer>
      <strong>{pickedArt ? pickedArt.title : 'Filmes, discos e livros no mesmo papo'}</strong>
      <span>{pickedArt ? `Em alta em ${picked.label.toLowerCase()}. Comente, salve e indique.` : 'Catálogos de verdade para comentar, salvar e indicar.'}</span>
      <motion.button type="button" className="bento-cta" aria-haspopup="dialog" onClick={openSignup} whileTap={{scale: .96}}>Comentar {picked.label.toLowerCase()} <ArrowUpRight size={15}/></motion.button>
    </footer>
  </motion.article>;
}

export default function Showcase({art}: {art: CultureArt}) {
  return <MotionConfig reducedMotion="user">
    <motion.div className="bento-grid" variants={grid} initial="hidden" animate="show" aria-label="O que rola no Apollux" role="group">
      <DiscoModule/><RoomsModule/><CultureModule art={art}/>
    </motion.div>
  </MotionConfig>;
}
