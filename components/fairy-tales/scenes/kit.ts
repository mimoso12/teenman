import * as THREE from 'three';

export const LIME = new THREE.Color('#D4FF00');
export const GOLD = new THREE.Color('#FFC94A');

export type Pointer = {x: number; y: number; active: boolean; travel: number; tiltX: number; tiltY: number};
export type SceneAction = {label: string; run: () => void} | null;
/** Placa de homenagem em HTML, por cima da cena (texto nítido e legível por leitor de tela). */
export type Plaque = {kicker: string; text: string; signature?: string; badge?: boolean};
/** Placar ao vivo da cena (velocidade, contadores); `meter` vai de 0 a 1. */
export type Stat = {label: string; value: string; meter?: number};

export type SceneKit = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  pointer: Pointer;
  reduced: boolean;
  compact: boolean;
  unlock: () => void;
  say: (text: string, from?: 'ai' | 'tale') => void;
  hint: (text: string) => void;
  plaque: (plaque: Plaque | null) => void;
  stats: (stats: Stat[] | null) => void;
  setAction: (action: SceneAction) => void;
  audio: () => AudioContext | null;
  pick: (objects: THREE.Object3D[]) => THREE.Intersection | null;
  onTap: (handler: (hit: boolean) => void) => void;
  /** Largura e altura visíveis no plano z = 0, em unidades do mundo. */
  viewport: () => {width: number; height: number};
  overlay: boolean;
  close: () => void;
};

export type TaleScene = {update: (t: number, dt: number) => void; dispose?: () => void};
export type SceneFactory = (kit: SceneKit) => TaleScene;

export const rand = (min: number, max: number) => min + Math.random() * (max - min);
export const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
export const damp = (current: number, target: number, lambda: number, dt: number) => THREE.MathUtils.damp(current, target, lambda, dt);

let glowCache: THREE.Texture | null = null;
/** Textura radial suave usada por estrelas, pó de pirlimpimpim e faíscas. */
export function glowTexture() {
  if (glowCache) return glowCache;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.75)'); g.addColorStop(.6, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  glowCache = new THREE.CanvasTexture(canvas); glowCache.colorSpace = THREE.SRGBColorSpace;
  return glowCache;
}

export function glowSprite(color: THREE.ColorRepresentation, size: number, opacity = 1) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending}));
  sprite.scale.setScalar(size);
  return sprite;
}

/** Campo de estrelas em camadas; cada camada anda num ritmo para o paralaxe. */
export function starLayers(count: number, layers = 3, spread = 60) {
  const group = new THREE.Group();
  for (let l = 0; l < layers; l++) {
    const n = Math.round(count / layers), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = rand(-spread, spread); pos[i * 3 + 1] = rand(-spread * .6, spread * .6); pos[i * 3 + 2] = -12 - l * 14 - rand(0, 10);
      const c = Math.random() < .08 ? LIME : Math.random() < .2 ? GOLD : new THREE.Color('#ffffff');
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({size: .32 - l * .06, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .95 - l * .2}));
    points.userData.depth = l;
    group.add(points);
  }
  return group;
}

/** Sistema de partículas com vida útil: rastros, faíscas, fumaça. */
export function particles(max: number, size: number, blending: THREE.Blending = THREE.AdditiveBlending) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), vel = new Float32Array(max * 3), life = new Float32Array(max), base = new Float32Array(max * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({size, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending}));
  points.frustumCulled = false;
  let cursor = 0;
  for (let i = 0; i < max; i++) pos[i * 3 + 1] = -9999;
  return {
    points,
    emit(at: THREE.Vector3, velocity: THREE.Vector3, color: THREE.Color, ttl = 1.4) {
      const i = cursor; cursor = (cursor + 1) % max;
      pos.set([at.x, at.y, at.z], i * 3); vel.set([velocity.x, velocity.y, velocity.z], i * 3);
      base.set([color.r, color.g, color.b], i * 3); life[i] = ttl;
    },
    update(dt: number, gravity = 0, drag = .985) {
      for (let i = 0; i < max; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { pos[i * 3 + 1] = -9999; continue; }
        vel[i * 3 + 1] -= gravity * dt;
        for (let k = 0; k < 3; k++) { vel[i * 3 + k] *= drag; pos[i * 3 + k] += vel[i * 3 + k] * dt; }
        const fade = Math.min(1, life[i] * 1.6);
        col[i * 3] = base[i * 3] * fade; col[i * 3 + 1] = base[i * 3 + 1] * fade; col[i * 3 + 2] = base[i * 3 + 2] * fade;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
}

export function disposeTree(object: THREE.Object3D) {
  object.traverse(child => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose?.();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    (Array.isArray(material) ? material : material ? [material] : []).forEach(m => {
      Object.values(m).forEach(value => { if (value instanceof THREE.Texture && value !== glowCache) value.dispose(); });
      m.dispose();
    });
  });
}

const outputs = new WeakMap<AudioContext, AudioNode>();
/** Efeitos passam pelo mesmo volume da trilha, para o mute valer para tudo. */
export function setOutput(ctx: AudioContext, node: AudioNode) { outputs.set(ctx, node); }
const out = (ctx: AudioContext) => outputs.get(ctx) ?? ctx.destination;

/** Tecla de relógio curta, feita na hora com WebAudio. */
export function tick(ctx: AudioContext | null, pitch = 1800, gain = .08, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when, osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = 'square'; osc.frequency.setValueAtTime(pitch, t);
  amp.gain.setValueAtTime(gain, t); amp.gain.exponentialRampToValueAtTime(.0001, t + .05);
  osc.connect(amp).connect(out(ctx)); osc.start(t); osc.stop(t + .06);
}

/** Tilim de espadas / brilho: dois parciais metálicos rápidos. */
export function chime(ctx: AudioContext | null, base = 1320, gain = .05) {
  if (!ctx) return;
  const t = ctx.currentTime;
  [1, 2.76, 5.4].forEach((ratio, i) => {
    const osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = base * ratio;
    amp.gain.setValueAtTime(gain / (i + 1), t); amp.gain.exponentialRampToValueAtTime(.0001, t + .6 - i * .12);
    osc.connect(amp).connect(out(ctx)); osc.start(t); osc.stop(t + .7);
  });
}

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}
