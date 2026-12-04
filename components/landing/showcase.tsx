'use client';
import type {PointerEvent} from 'react';
import {MotionConfig,motion,useMotionValue,useReducedMotion,useSpring,useTransform,type Variants} from 'motion/react';
import {BookOpen,Clapperboard,Music2,Radio} from 'lucide-react';
import {spring} from './stagger';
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
  const {sx, sy, move, leave} = usePointer();
  const discX = useTransform(sx, v => v * 26), discY = useTransform(sy, v => v * 20);
  const bars = [.55, .9, .4, 1, .7, .5, .85, .35, .75, .6, .95, .45];
  return <motion.article className="bento bento-disco" variants={tile} onPointerMove={move} onPointerLeave={leave} whileHover={{y: -3}} transition={spring}>
    <header><span className="bento-chip"><Music2 size={14}/> Disco Voador</span></header>
    <motion.div className="bento-disc-stage" style={{x: discX, y: discY}}>
      <motion.div className="bento-vinyl" animate={calm ? undefined : {rotate: 360}} transition={{repeat: Infinity, ease: 'linear', duration: 6}}>
        <span className="bento-vinyl-label"><i/></span>
      </motion.div>
      <span className="bento-tonearm" aria-hidden="true"/>
    </motion.div>
    <div className="bento-eq" aria-hidden="true">
      {bars.map((peak, index) => <motion.b key={index} style={{originY: 1}} initial={{scaleY: .2}} animate={calm ? {scaleY: peak * .6} : {scaleY: [.2, peak, .3, peak * .8, .2]}} transition={calm ? undefined : {repeat: Infinity, duration: 1.1 + (index % 4) * .22, ease: 'easeInOut', delay: index * .05}}/>)}
    </div>
    <footer><strong>Sua trilha flutua pela tela</strong><span>O player segue você do feed às salas, sem cortar a música.</span></footer>
  </motion.article>;
}

// Retratos de banco de imagem (Wikimedia Commons, CC0 e CC BY-SA). Créditos no rodapé da página.
const people = [1, 2, 3, 4, 5].map(n => `/landing/avatar-${n}.webp`);
function RoomsModule() {
  const calm = useReducedMotion();
  return <motion.article className="bento bento-rooms" variants={tile} whileHover={{y: -3}} transition={spring}>
    <header>
      <span className="bento-chip"><Radio size={14}/> Salas ao vivo</span>
      <span className="bento-live"><motion.i animate={calm ? undefined : {scale: [1, 1.9, 1], opacity: [1, 0, 1]}} transition={{repeat: Infinity, duration: 1.6, ease: 'easeOut'}}/><i/>No ar agora</span>
    </header>
    <div className="bento-avatars" aria-hidden="true">
      {people.map((src, index) => <motion.span key={src} animate={calm ? undefined : {y: [0, -7, 0]}} transition={{repeat: Infinity, duration: 2.6 + index * .35, ease: 'easeInOut', delay: index * .2}}><img src={src} alt="" width={52} height={52} loading="lazy" decoding="async"/></motion.span>)}
      <span className="bento-avatars-more">+28</span>
    </div>
    <footer><strong>Estreias da semana</strong><span>Voz e vídeo com a galera, direto do palco.</span></footer>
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
  return <motion.article className="bento bento-culture" variants={tile} onPointerMove={move} onPointerLeave={leave}>
    <header><span className="bento-chip"><Clapperboard size={14}/> Cultura pop</span></header>
    <motion.div className="bento-stack" style={{rotateX, rotateY}}>
      {covers.map(({key, label, icon: Icon, className}, index) => {const cover = art[key];
        return <motion.div key={label} className={`bento-cover ${className}${cover ? ' has-art' : ''}`} style={{zIndex: index + 1}} initial={false} animate={{rotate: (index - 1) * 8, x: (index - 1) * 64, y: index === 1 ? -6 : 4}} whileHover={{y: -14, rotate: 0, scale: 1.04, zIndex: 9}} transition={spring}>
        {cover ? <img src={cover.src} alt={`${label}: ${cover.title}`} loading="lazy" decoding="async" referrerPolicy="no-referrer"/> : <Icon size={20}/>}<span>{label}</span>
      </motion.div>;})}
    </motion.div>
    <footer><strong>Filmes, discos e livros no mesmo papo</strong><span>Catálogos de verdade para comentar, salvar e indicar.</span></footer>
  </motion.article>;
}

export default function Showcase({art}: {art: CultureArt}) {
  return <MotionConfig reducedMotion="user">
    <motion.div className="bento-grid" variants={grid} initial="hidden" animate="show" aria-label="O que rola no Apollux" role="group">
      <DiscoModule/><RoomsModule/><CultureModule art={art}/>
    </motion.div>
  </MotionConfig>;
}
