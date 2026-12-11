import * as THREE from 'three';
import {GOLD,LIME,chime,damp,glowSprite,glowTexture,particles,rand,type SceneFactory} from './kit';

// Shine — homenagem à Era de Ouro do AuthenticGames (2015), no ritmo das intros de canal:
// dois heróis voxel correm, saltam em câmera lenta sobre blocos e a espada crava no chão.
// Acontece no centro, por cima do feed, e depois a tela fica livre de novo até a próxima volta.
const SKY = new THREE.Color('#8FD8FF'), BLUE = new THREE.Color('#2FA8FF'), DIAMOND = new THREE.Color('#7FF6FF'), FIRE = new THREE.Color('#FF8A1F'), EMBER = new THREE.Color('#FFD23F');
const LOOP = 20;

// Pixel art -----------------------------------------------------------------------------------
type Paint = (x: number, y: number) => string;
function pixels(w: number, h: number, paint: Paint) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d')!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { c.fillStyle = paint(x, y); c.fillRect(x, y, 1, 1); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false;
  return texture;
}
const noise = (x: number, y: number, seed = 1) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
const shade = (hex: string, amount: number) => `#${new THREE.Color(hex).offsetHSL(0, 0, amount).getHexString()}`;

/** Faces na ordem do BoxGeometry: +x, -x, +y, -y, +z (frente), -z (costas). */
function faced(faces: THREE.Texture[], options: {emissive?: THREE.ColorRepresentation} = {}) {
  return faces.map(map => new THREE.MeshStandardMaterial({map, roughness: .78, metalness: .02, emissive: options.emissive ?? '#000000', emissiveMap: options.emissive ? map : null, emissiveIntensity: options.emissive ? .25 : 0}));
}

// Heróis --------------------------------------------------------------------------------------
// Dois visuais próprios, desenhados para a Apollux a partir das descrições: flanela com headset e
// moletom verde de capuz. São interpretações, não cópias pixel a pixel de skins existentes.
type Look = {style: 'flannel' | 'hood'; hair: string; glow: THREE.Color};
const SKIN = '#E2AE88', SKIN_SHADE = '#C98F6A', EYE = '#2F7FE0';

function heroTextures(look: Look) {
  const hairAt = (x: number, y: number) => noise(x, y, 3) > .7 ? shade(look.hair, .05) : look.hair;
  const skinAt = (x: number, y: number) => y === 7 || x === 0 || x === 7 ? SKIN_SHADE : SKIN;
  const flannel = look.style === 'flannel';
  const HOOD = '#7BD13A', HOOD_DARK = '#5FAE2C';
  const hoodAt = (x: number, y: number) => noise(x, y, 41) > .7 ? HOOD_DARK : HOOD;

  // Rosto. Flanela: franja reta cobrindo a testa, mechas nas laterais, olhos grandes azuis.
  // Capuz: moldura verde, cabelo escuro na testa; os olhos brancos brilhantes são voxels à parte.
  const face = pixels(8, 8, (x, y) => {
    if (flannel) {
      if (y < 3) return hairAt(x, y);
      if ((x === 0 || x === 7) && y < 6) return hairAt(x, y);
      if (y === 4 || y === 5) { if (x === 1 || x === 6) return '#F4F4F4'; if (x === 2 || x === 5) return y === 4 ? EYE : shade(EYE, -.12); }
      if (y === 6 && (x === 3 || x === 4)) return '#A8644A';
      return skinAt(x, y);
    }
    if (y === 0 || x === 0 || x === 7) return hoodAt(x, y);
    if (y < 3) return hairAt(x, y);
    if (y === 6 && (x === 3 || x === 4)) return '#9A5A42';
    return skinAt(x, y);
  });
  const side = (backLeft: boolean) => pixels(8, 8, (x, y) => !flannel ? hoodAt(x, y) : (y < 3 || (backLeft ? x < 4 : x > 3) && y < 7) ? hairAt(x, y) : SKIN_SHADE);
  const back = pixels(8, 8, (x, y) => !flannel ? hoodAt(x, y) : y < 7 ? hairAt(x, y) : SKIN_SHADE);
  const top = pixels(8, 8, flannel ? hairAt : hoodAt), chin = pixels(8, 8, () => SKIN_SHADE);

  // Flanela xadrez petróleo/ciano, preto e branco, aberta sobre camiseta branca, com cinto quadriculado.
  const plaid = (x: number, y: number) => { const a = x % 4 === 1, b = y % 4 === 1; return a && b ? '#0E0E10' : a || b ? '#127A86' : (x + y) % 4 === 3 ? '#E6E6E6' : '#1F9FB0'; };
  const belt = (x: number) => x % 2 ? '#F2F2F2' : '#111111';
  const PANTS = '#141417', SHORTS = '#1B2440';
  // Moletom verde texturizado com um emblema próprio no peito (raio em pixel, preto).
  const bolt = new Set(['4,2', '5,2', '3,3', '4,3', '2,4', '3,4', '4,4', '5,4', '4,5', '3,6', '4,6', '3,7']);
  const torso = pixels(8, 12, (x, y) => {
    if (flannel) {
      if (y === 10) return belt(x);
      if (y === 11) return PANTS;
      if (x >= 2 && x <= 5) return x === 2 || x === 5 ? (y < 2 ? '#0E5E68' : '#E9E9E9') : '#F7F7F7';
      return plaid(x, y);
    }
    if (bolt.has(`${x},${y}`)) return '#101010';
    return hoodAt(x, y);
  });
  const torsoBack = pixels(8, 12, (x, y) => flannel ? (y === 10 ? belt(x) : y === 11 ? PANTS : plaid(x, y)) : (y < 3 && x > 0 && x < 7 ? HOOD_DARK : hoodAt(x, y)));
  const torsoSide = pixels(4, 12, (x, y) => flannel ? (y === 10 ? belt(x) : y === 11 ? PANTS : plaid(x, y)) : hoodAt(x, y));
  const plain = (hex: string) => pixels(4, 4, () => hex);
  // Braços. Flanela: xadrez no ombro, manga arregaçada branca no meio, antebraço de pele.
  const sleeve = pixels(4, 12, (x, y) => flannel ? (y < 4 ? plaid(x, y) : y < 6 ? (y === 4 ? '#F2F2F2' : '#D8D8D8') : SKIN) : (y >= 10 ? SKIN : hoodAt(x, y)));
  // Pernas. Flanela: calça preta, tênis preto com faixa branca. Capuz: short azul-marinho e pés descalços.
  const leg = pixels(4, 12, (x, y) => flannel ? (y === 11 ? '#F2F2F2' : y >= 9 ? '#0A0A0A' : noise(x, y, 9) > .85 ? '#1D1D21' : PANTS) : (y < 5 ? (noise(x, y, 43) > .85 ? '#222D50' : SHORTS) : y === 11 ? SKIN_SHADE : SKIN));
  return {
    head: [side(false), side(true), top, chin, face, back],
    body: [torsoSide, torsoSide, flannel ? pixels(8, 4, plaid) : pixels(8, 4, hoodAt), plain(flannel ? PANTS : SHORTS), torso, torsoBack],
    arm: [sleeve, sleeve, flannel ? pixels(4, 4, plaid) : pixels(4, 4, hoodAt), plain(SKIN), sleeve, sleeve],
    leg: [leg, leg, plain(flannel ? PANTS : SHORTS), plain(flannel ? '#0A0A0A' : SKIN_SHADE), leg, leg],
  };
}

type Hero = {
  root: THREE.Group; hips: THREE.Group; head: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group;
  sword: THREE.Group | null; swordTip: THREE.Object3D | null; blade: THREE.MeshStandardMaterial | null; glow: THREE.Sprite | null; eyes: THREE.Sprite[]; p: number;
};

function buildHero(look: Look, p: number, withSword: boolean): Hero {
  const t = heroTextures(look), root = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 12 * p; root.add(hips);
  const box = (w: number, h: number, d: number, mats: THREE.Material | THREE.Material[]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * p, h * p, d * p), mats); m.castShadow = true; m.receiveShadow = true; return m; };
  const body = box(8, 12, 4, faced(t.body)); body.position.y = 6 * p; hips.add(body);
  const head = new THREE.Group(); head.position.y = 12 * p; hips.add(head);
  const skull = box(8, 8, 8, faced(t.head)); skull.position.y = 4 * p; head.add(skull);
  const eyes: THREE.Sprite[] = [];
  if (look.style === 'flannel') {
    // Franja reta em relevo e headset fino por cima da cabeça, conchas pretas com detalhe ciano.
    const hairMat = new THREE.MeshStandardMaterial({color: look.hair, roughness: .9});
    const hairTop = box(8.5, 1, 8.5, hairMat); hairTop.position.set(0, 8.1 * p, -.1 * p); head.add(hairTop);
    const fringe = box(8.4, 2.2, .8, hairMat); fringe.position.set(0, 6.7 * p, 4.2 * p); head.add(fringe);
    const phoneMat = new THREE.MeshStandardMaterial({color: '#121316', roughness: .4, metalness: .45}), cyan = new THREE.MeshBasicMaterial({color: look.glow});
    const band = box(9.6, .7, 1, phoneMat); band.position.set(0, 8.95 * p, 0); head.add(band);
    [-1, 1].forEach(side => {
      const strap = box(.7, 4, 1, phoneMat); strap.position.set(side * 4.7 * p, 6.9 * p, 0); head.add(strap);
      const cup = box(1.4, 3, 3, phoneMat); cup.position.set(side * 4.75 * p, 3.8 * p, 0); head.add(cup);
      const ring = new THREE.Mesh(new THREE.BoxGeometry(.25 * p, 1.6 * p, 1.6 * p), cyan); ring.position.set(side * 5.5 * p, 3.8 * p, 0); head.add(ring);
    });
  } else {
    // Capuz: casca um pouco maior que a cabeça, aberta na frente; olhos brancos que brilham.
    const hoodMat = new THREE.MeshStandardMaterial({color: '#7BD13A', roughness: .95});
    const shell = [[9, 1, 9, 0, 8.4, 0], [.6, 8, 9, -4.6, 4.3, 0], [.6, 8, 9, 4.6, 4.3, 0], [9, 8, .6, 0, 4.3, -4.6]] as const;
    shell.forEach(([w, h, d, x, y, z]) => { const m = box(w, h, d, hoodMat); m.position.set(x * p, y * p, z * p); head.add(m); });
    const eyeMat = new THREE.MeshBasicMaterial({color: '#FFFFFF'});
    [-2, 2].forEach(x => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(2 * p, 1 * p, .3 * p), eyeMat); e.position.set(x * p, 4.5 * p, 4.05 * p); head.add(e);
      const g = glowSprite('#F4FFF8', 3 * p, .8); g.position.set(x * p, 4.5 * p, 4.4 * p); head.add(g); eyes.push(g);
    });
  }
  const limb = (x: number, y: number, mats: THREE.Material[]) => { const pivot = new THREE.Group(); pivot.position.set(x * p, y * p, 0); const m = box(4, 12, 4, mats); m.position.y = -4 * p; pivot.add(m); hips.add(pivot); return pivot; };
  const armL = limb(-6, 10, faced(t.arm)), armR = limb(6, 10, faced(t.arm));
  const legs = (x: number) => { const pivot = new THREE.Group(); pivot.position.set(x * p, 0, 0); const m = box(4, 12, 4, faced(t.leg)); m.position.y = -6 * p; pivot.add(m); hips.add(pivot); return pivot; };
  const legL = legs(-2), legR = legs(2);

  let sword: THREE.Group | null = null, swordTip: THREE.Object3D | null = null, blade: THREE.MeshStandardMaterial | null = null, glow: THREE.Sprite | null = null;
  if (withSword) {
    // Espada de diamante encantada: lâmina facetada, fio claro, guarda, empunhadura e pomo.
    sword = new THREE.Group(); sword.position.set(0, -10 * p, 1 * p); armR.add(sword);
    blade = new THREE.MeshStandardMaterial({color: '#9FF6FF', emissive: '#2BD6FF', emissiveIntensity: .7, roughness: .12, metalness: .35, flatShading: true});
    const edge = new THREE.MeshBasicMaterial({color: '#F2FFFF'}), dark = new THREE.MeshStandardMaterial({color: '#1C8FA8', roughness: .3, metalness: .4}), grip = new THREE.MeshStandardMaterial({color: '#4A2F1A', roughness: .9});
    const part = (w: number, h: number, d: number, z: number, mat: THREE.Material, y = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * p, h * p, d * p), mat); m.position.set(0, y * p, z * p); m.castShadow = true; sword!.add(m); return m; };
    part(1, 1, 3, -.5, grip); part(1.6, 1.6, 1.2, -2.4, dark);
    part(6, 1.2, 1.2, 1.4, dark); part(2.4, .8, 12, 8, blade); part(.6, .9, 12, 8, edge, 0);
    part(1.6, .8, 1.4, 14.6, blade); part(.8, .8, 1, 15.6, edge);
    swordTip = new THREE.Object3D(); swordTip.position.set(0, 0, 16 * p); sword.add(swordTip);
    glow = glowSprite(DIAMOND, 14 * p, .45); glow.position.set(0, 0, 8 * p); sword.add(glow);
  }
  return {root, hips, head, armL, armR, legL, legR, sword, swordTip, blade, glow, eyes, p};
}

// Blocos --------------------------------------------------------------------------------------
function blockMaterials() {
  const dirt = (x: number, y: number) => { const n = noise(x, y, 11); return n > .8 ? '#6B4A2E' : n > .45 ? '#5A3D25' : '#4C331F'; };
  const grassTop = pixels(16, 16, (x, y) => { const n = noise(x, y, 13); return n > .9 ? '#C9F25A' : n > .55 ? '#5FAE3A' : '#4C9530'; });
  const grassSide = pixels(16, 16, (x, y) => y < 3 + Math.floor(noise(x, 0, 17) * 3) ? (noise(x, y, 19) > .6 ? '#5FAE3A' : '#4C9530') : dirt(x, y));
  const dirtFace = pixels(16, 16, dirt);
  const stone = (x: number, y: number) => { const n = noise(x, y, 23); return n > .75 ? '#8A8D93' : n > .35 ? '#74777D' : '#62656B'; };
  const crystal = new Set<string>(); [[3, 3], [4, 3], [3, 4], [10, 5], [11, 5], [11, 6], [6, 10], [7, 10], [7, 11], [12, 12], [13, 12], [2, 12]].forEach(([x, y]) => crystal.add(`${x},${y}`));
  const ore = pixels(16, 16, (x, y) => crystal.has(`${x},${y}`) ? (noise(x, y, 29) > .5 ? '#7FF6FF' : '#3FD4E8') : crystal.has(`${x - 1},${y}`) || crystal.has(`${x},${y - 1}`) ? '#4E5157' : stone(x, y));
  // Bloco explosivo próprio: faixa escura com marcas lime, sem letreiro.
  const blastSide = pixels(16, 16, (x, y) => y >= 6 && y <= 9 ? (y === 6 || y === 9 ? '#1A1A1A' : (x % 5 === 1 ? '#D4FF00' : '#F2F2F2')) : (noise(x, y, 31) > .8 ? '#E0443A' : x % 4 === 0 ? '#A8231C' : '#C8302A'));
  const blastTop = pixels(16, 16, (x, y) => (x >= 6 && x <= 9 && y >= 6 && y <= 9) ? (x === 7 || x === 8) && (y === 7 || y === 8) ? '#1A1A1A' : '#5A5A5A' : (noise(x, y, 37) > .7 ? '#B02A22' : '#C8302A'));
  const std = (map: THREE.Texture) => new THREE.MeshStandardMaterial({map, roughness: .92});
  return {
    grass: [std(grassSide), std(grassSide), std(grassTop), std(dirtFace), std(grassSide), std(grassSide)],
    ore: Array.from({length: 6}, () => new THREE.MeshStandardMaterial({map: ore, roughness: .7, emissive: '#1FB8E0', emissiveMap: ore, emissiveIntensity: .18})),
    blast: [std(blastSide), std(blastSide), std(blastTop), std(blastTop), std(blastSide), std(blastSide)].map(m => { m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = 0; return m; }),
  };
}

// Cena ----------------------------------------------------------------------------------------
const authentic: SceneFactory = kit => {
  const {scene, pointer, camera, renderer} = kit;
  const compact = kit.compact, k = compact ? .62 : 1;
  let view = kit.viewport();

  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight('#bcd8ff', '#2a1d10', .9));
  const key = new THREE.DirectionalLight('#FFD9A0', 2.6); key.position.set(-4, 9, 7); key.castShadow = true;
  key.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, {left: -8, right: 8, top: 7, bottom: -7, near: .5, far: 30}); key.shadow.camera.updateProjectionMatrix();
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#8FD8FF', 2.2); rim.position.set(5, 3, -6); scene.add(rim);
  const swordLight = new THREE.PointLight('#7FF6FF', 0, 7, 1.6); scene.add(swordLight);
  const blastLight = new THREE.PointLight('#FF9A3C', 0, 8, 1.4); scene.add(blastLight);

  // Raios de cinema descendo do topo, dourado e azul-celeste.
  const rayTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d')!; for (let y = 0; y < 256; y++) { const a = Math.pow(1 - y / 255, 1.4), grad = g.createLinearGradient(0, 0, 64, 0); grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(.5, `rgba(255,255,255,${a})`); grad.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grad; g.fillRect(0, y, 64, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const rayCount = compact ? 4 : 7;
  const rays = Array.from({length: rayCount}, (_, i) => {
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, -.5, 0);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: rayTex, color: i % 2 ? SKY : GOLD, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending}));
    mesh.userData = {slot: (i + .5) / rayCount, tilt: rand(-.3, .3), width: rand(1, 2.2), phase: rand(0, 6)}; scene.add(mesh); return mesh;
  });

  // Dragão voxel cruzando o céu acima do feed, batendo asas e soltando partículas roxas e lime.
  const VIOLET = new THREE.Color('#9B5CFF');
  const dragon = new THREE.Group(), scaleMat = new THREE.MeshStandardMaterial({color: '#101016', roughness: .7, metalness: .2}), bellyMat = new THREE.MeshStandardMaterial({color: '#23232E', roughness: .8}), eyeMat = new THREE.MeshBasicMaterial({color: LIME}), spikeMat = new THREE.MeshStandardMaterial({color: '#3A3A48', roughness: .6});
  const dcube = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = scaleMat, parent: THREE.Object3D = dragon) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
  for (let i = -3; i <= 3; i++) { dcube(1, 1.1 - Math.abs(i) * .05, 1.2, i, 0, 0); dcube(.9, .3, 1, i, -.6, 0, bellyMat); if (i % 2 === 0) dcube(.3, .4, .3, i, .7, 0, spikeMat); }
  const neck = new THREE.Group(); neck.position.set(3.4, .3, 0); dragon.add(neck);
  for (let i = 0; i < 3; i++) dcube(.8, .75, .75, .6 + i * .7, i * .2, 0, scaleMat, neck);
  const headD = new THREE.Group(); headD.position.set(2.8, .6, 0); neck.add(headD);
  dcube(1.6, .9, 1, .4, 0, 0, scaleMat, headD); dcube(1.3, .35, .8, .9, -.5, 0, scaleMat, headD);
  dcube(.2, .2, .1, .7, .2, .52, eyeMat, headD); dcube(.2, .2, .1, .7, .2, -.52, eyeMat, headD);
  dcube(.25, .5, .25, -.2, .65, .3, spikeMat, headD); dcube(.25, .5, .25, -.2, .65, -.3, spikeMat, headD);
  const dTail: THREE.Mesh[] = []; for (let i = 0; i < 8; i++) { const sz = .9 - i * .09; dTail.push(dcube(.85, sz, sz, -3.9 - i * .8, 0, 0)); }
  const wingMat = new THREE.MeshStandardMaterial({color: '#191924', roughness: .8, side: THREE.DoubleSide});
  const dWings = [1, -1].map(side => { const wing = new THREE.Group(); wing.position.set(.4, .5, .55 * side); for (let i = 0; i < 6; i++) dcube(4.4 - i * .62, .1, .85, -i * .3, 0, (i * .85 + .4) * side, i % 2 ? wingMat : scaleMat, wing); dragon.add(wing); return wing; });
  const dEyes = [.52, -.52].map(z => { const g = glowSprite(LIME, .9, .7); g.position.set(.7, .2, z); headD.add(g); return g; });
  dragon.scale.setScalar(compact ? .3 : .4); dragon.position.z = -14; scene.add(dragon);
  const dragonTrail = particles(compact ? 300 : 600, .3); scene.add(dragonTrail.points);
  let dragonU = .15;

  // Plataformas: ilha de grama à esquerda, ilha central de minério com grama, ilha à direita.
  const b = .62 * k, mats = blockMaterials(), cubeGeo = new THREE.BoxGeometry(b, b, b);
  const stage = new THREE.Group(); scene.add(stage);
  type Block = {mesh: THREE.Mesh; home: THREE.Vector3; delay: number};
  const blocks: Block[] = [];
  const place = (col: number, row: number, kind: 'grass' | 'ore' | 'blast', depth = 0) => {
    const mesh = new THREE.Mesh(cubeGeo, kind === 'blast' ? mats.blast : mats[kind]); mesh.castShadow = mesh.receiveShadow = true;
    const home = new THREE.Vector3(col * b, row * b, depth * b); mesh.position.copy(home); stage.add(mesh);
    const block = {mesh, home, delay: Math.abs(col) * .04 + rand(0, .12)}; blocks.push(block); return block;
  };
  const span = (from: number, to: number, row: number, kind: 'grass' | 'ore', depths = [0, -1]) => { for (let c = from; c <= to; c++) depths.forEach(d => place(c, row, kind, d)); };
  span(-8, -4, 0, 'grass'); span(-7, -5, -1, 'ore', [0]);
  span(-2, 2, 0, 'ore'); span(-2, 2, 1, 'grass'); place(0, 2, 'ore', -1);
  span(4, 8, 0, 'grass'); span(5, 7, -1, 'ore', [0]);
  const blast = place(-3, 0, 'blast');
  const groundTop = (x: number) => (Math.abs(x) <= 2.5 * b ? 2 : 1) * b - b / 2;

  // Heróis lado a lado: flanela com headset e espada; parceiro de capuz verde e olhos brilhantes.
  const p = (compact ? 1.5 : 2.1) / 32;
  const hero = buildHero({style: 'flannel', hair: '#7A3F22', glow: new THREE.Color('#2FE0F0')}, p, true);
  const alt = buildHero({style: 'hood', hair: '#3A2416', glow: new THREE.Color('#F4FFF8')}, p, false);
  stage.add(hero.root, alt.root);

  // Partículas: XP, fogo, faíscas de encantamento.
  const xp = particles(compact ? 500 : 1000, .2 * k), fire = particles(compact ? 400 : 800, .34 * k), sparks = particles(compact ? 600 : 1200, .12 * k);
  scene.add(xp.points, fire.points, sparks.points);

  // Orbes de XP flutuando ao fundo, sempre subindo devagar.
  const ambientCount = compact ? 70 : 150, ambient = new Float32Array(ambientCount * 3), ambientSeed = Array.from({length: ambientCount}, () => ({x: rand(-.5, .5), y: rand(-.55, .55), z: rand(-6, -1), v: rand(.02, .06), a: rand(0, 6)}));
  const ambientGeo = new THREE.BufferGeometry(); ambientGeo.setAttribute('position', new THREE.BufferAttribute(ambient, 3));
  const ambientPts = new THREE.Points(ambientGeo, new THREE.PointsMaterial({size: .16 * k, map: glowTexture(), color: LIME, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending}));
  ambientPts.frustumCulled = false; scene.add(ambientPts);

  // Onda de luz: anel na tela inteira (azul e lime) e um anel rasteiro no chão.
  const waveGeo = new THREE.RingGeometry(.92, 1, 96);
  const waves = [BLUE, LIME, SKY].map((color, i) => { const m = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide})); m.userData.lag = i * .12; scene.add(m); return m; });
  const floorWave = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({color: LIME, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide})); floorWave.rotation.x = -Math.PI / 2; stage.add(floorWave);
  const flash = glowSprite('#ffffff', 1, 0); scene.add(flash);

  const tip = new THREE.Vector3(), impact = new THREE.Vector3(), tmp = new THREE.Vector3();
  const lastTravel = {v: 0};
  let loopIndex = -1, impactAt = -99, blastAt = -99, shakeT = 0, firstImpactDone = false, unlocked = false, plaqueGone = false;
  kit.hint('Mova o cursor ou o dedo: a espada responde com encantamento.');

  const ease = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const seg = (tau: number, a: number, z: number) => ease((tau - a) / (z - a));
  const run = (h: Hero, phase: number, amount: number, swordArm = false) => {
    const s = Math.sin(phase) * .95 * amount;
    h.legL.rotation.x = s; h.legR.rotation.x = -s; h.armL.rotation.x = -s * .9;
    if (!swordArm) h.armR.rotation.x = s * .9;
    h.hips.position.y = 12 * h.p + Math.abs(Math.cos(phase)) * .9 * h.p * amount;
  };

  /** Posição e pose de um herói no tempo τ da volta. */
  function choreograph(h: Hero, tau: number, lead: number, plan: {start: number; jumpFrom: number; land: number}, hw: number, isHero: boolean) {
    const t0 = .6 + lead, jump0 = 3 + lead, jump1 = 5.6 + lead, out0 = 11.8 + lead * .5, out1 = 14.6 + lead * .5;
    let x: number, y: number, facing = Math.PI / 2 - .55, runAmt = 0, air = 0;
    if (tau < jump0) { const drop = seg(tau, t0 - .2, t0 + .4), u = seg(tau, t0 + .4, jump0); x = THREE.MathUtils.lerp(plan.start, plan.jumpFrom, u); y = groundTop(x) + (1 - drop) * 4 * k; runAmt = tau > t0 + .4 ? 1 : 0; }
    else if (tau < jump1) { const u = (tau - jump0) / (jump1 - jump0); x = THREE.MathUtils.lerp(plan.jumpFrom, plan.land, u); air = Math.sin(u * Math.PI); y = THREE.MathUtils.lerp(groundTop(plan.jumpFrom), groundTop(plan.land), u) + air * 2.4 * k; }
    else if (tau < out0) { x = plan.land; y = groundTop(x); facing = isHero ? .25 : -.35; }
    else { const u = seg(tau, out0, out1); x = THREE.MathUtils.lerp(plan.land, hw + 2, u); const gap = Math.abs(Math.abs(x) - 3 * b) < b * .6 ? Math.sin((1 - Math.abs(Math.abs(x) - 3 * b) / (b * .6)) * Math.PI / 2) * b * .9 : 0; y = groundTop(x) + gap; runAmt = 1; }
    h.root.position.set(x, y, isHero ? .35 : -.45);
    h.root.rotation.y = damp(h.root.rotation.y, facing, 6, 1 / 60);
    if (runAmt) run(h, tau * 11 + lead * 3, runAmt, isHero);
    else if (air) { h.legL.rotation.x = -.9 * air; h.legR.rotation.x = .3 * air; h.armL.rotation.x = -2.4 * air; if (!isHero) h.armR.rotation.x = -2.6 * air; h.hips.rotation.x = .25 * air; h.hips.position.y = 12 * h.p; }
    else { [h.legL, h.legR, h.armL].forEach(limb => { limb.rotation.x = damp(limb.rotation.x, 0, 8, 1 / 60); }); h.hips.position.y = 12 * h.p; if (!isHero) h.armR.rotation.x = damp(h.armR.rotation.x, 0, 8, 1 / 60); }
    if (!air) h.hips.rotation.x = damp(h.hips.rotation.x, 0, 8, 1 / 60);
    return {x, y, inAir: air > 0};
  }

  return {
    update(t, dt) {
      view = kit.viewport();
      const hw = view.width / 2, hh = view.height / 2;
      const tau = t % LOOP, loop = Math.floor(t / LOOP);
      if (loop !== loopIndex) { loopIndex = loop; impactAt = blastAt = -99; blast.mesh.visible = true; blast.mesh.scale.setScalar(1); }

      // Câmera lenta durante o salto: as partículas desaceleram junto.
      const slow = tau > 3 && tau < 6.2 ? .35 : 1, pdt = dt * slow;
      const moved = pointer.travel - lastTravel.v; lastTravel.v = pointer.travel;

      // Palco no terço inferior, centralizado sobre o feed.
      stage.position.set(0, -hh + (compact ? 2.6 : 1.7), 0);
      key.target.position.copy(stage.position);
      const appear = seg(tau, 0, 1), vanish = seg(tau, 14.6, 15.6), present = appear * (1 - vanish);
      blocks.forEach(block => {
        const a = seg(tau, block.delay, block.delay + .7), v = seg(tau, 14.6 + block.delay, 15.4 + block.delay);
        block.mesh.visible = (block !== blast || tau < blastAt || blastAt < 0) && a > 0 && v < 1;
        const bounce = impactAt > 0 && tau > impactAt ? Math.exp(-(tau - impactAt) * 5) * Math.sin((tau - impactAt) * 22 - Math.abs(block.home.x) * 2) * .12 * Math.max(0, 1 - Math.abs(block.home.x) / 6) : 0;
        block.mesh.position.set(block.home.x, block.home.y - (1 - a) * 1.4 - v * 1.4 + bounce, block.home.z);
        block.mesh.scale.setScalar(Math.max(.001, Math.min(a, 1 - v)));
      });
      hero.root.visible = alt.root.visible = present > 0 && tau < 15;

      // Coreografia.
      const pa = choreograph(hero, tau, 0, {start: -7.4 * b, jumpFrom: -5 * b, land: -.6 * b}, hw, true);
      const pb = choreograph(alt, tau, .6, {start: -8.2 * b, jumpFrom: -6.6 * b, land: 1.6 * b}, hw, false);
      [hero, alt].forEach((h, i) => { const look = pointer.active ? THREE.MathUtils.clamp(pointer.x * .6, -.6, .6) : 0; h.head.rotation.y = damp(h.head.rotation.y, look - (i ? .2 : 0), 4, dt); });

      // Bloco explosivo: pavio aceso no salto, explode atrás deles no meio da câmera lenta.
      const blastWorld = blast.mesh.getWorldPosition(tmp.set(0, 0, 0)).clone();
      if (tau > 3 && tau < 4.6 && blast.mesh.visible) {
        (blast.mesh.material as THREE.MeshStandardMaterial[]).forEach(m => { m.emissiveIntensity = Math.sin(tau * 22) > 0 ? .55 : 0; });
        blast.mesh.scale.setScalar(1 + (tau - 3) * .06);
        if (Math.random() < .5) sparks.emit(blastWorld.clone().add(new THREE.Vector3(0, b * .55, 0)), new THREE.Vector3(rand(-.4, .4), rand(.6, 1.4), rand(-.3, .3)), Math.random() < .5 ? EMBER : FIRE, rand(.3, .7));
      }
      if (tau >= 4.6 && blastAt < 0) {
        blastAt = tau; blast.mesh.visible = false; shakeT = .5; blastLight.position.copy(blastWorld); blastLight.intensity = 14;
        for (let i = 0; i < (compact ? 160 : 320); i++) fire.emit(blastWorld.clone(), new THREE.Vector3(rand(-1, 1), rand(-.2, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(1.5, 5) * k), Math.random() < .4 ? EMBER : Math.random() < .7 ? FIRE : new THREE.Color('#FF4A1F'), rand(.6, 1.6));
        for (let i = 0; i < 60; i++) xp.emit(blastWorld.clone(), new THREE.Vector3(rand(-2.5, 2.5), rand(1.5, 4.5), rand(-1, 1)).multiplyScalar(k), LIME, rand(1.4, 2.4));
        chime(kit.audio(), 220, .02);
      }
      blastLight.intensity = damp(blastLight.intensity, 0, 3, dt);

      // Espada: erguida ao aterrissar e cravada no chão.
      const raise = seg(tau, 5.7, 6.4), slam = seg(tau, 6.4, 6.62), pull = seg(tau, 11.2, 11.8);
      if (hero.sword && tau > 5.6 && tau < 11.9) {
        const arm = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0, -2.9, raise), -1.15, slam), blade = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0, 1.33, raise), 2.77, slam);
        hero.armR.rotation.x = THREE.MathUtils.lerp(arm, 0, pull); hero.sword.rotation.x = THREE.MathUtils.lerp(blade, 0, pull);
        hero.hips.rotation.x = THREE.MathUtils.lerp(slam * .35, 0, pull); hero.hips.position.y = 12 * hero.p - slam * (1 - pull) * 2.2 * hero.p;
        hero.armL.rotation.x = -slam * (1 - pull) * .6;
      } else if (hero.sword) hero.sword.rotation.x = damp(hero.sword.rotation.x, 0, 8, dt);

      hero.root.updateMatrixWorld(true);
      if (hero.swordTip) hero.swordTip.getWorldPosition(tip);
      if (tau >= 6.62 && impactAt < 0) {
        impactAt = tau; impact.copy(tip); shakeT = .6;
        for (let i = 0; i < (compact ? 140 : 280); i++) { const a = rand(0, Math.PI * 2); xp.emit(impact.clone(), new THREE.Vector3(Math.cos(a) * rand(1, 5), rand(1, 5.5), Math.sin(a) * rand(.5, 2)).multiplyScalar(k), Math.random() < .75 ? LIME : DIAMOND, rand(1.4, 2.8)); }
        for (let i = 0; i < 120; i++) sparks.emit(impact.clone(), new THREE.Vector3(rand(-4, 4), rand(0, 3), rand(-1, 1)).multiplyScalar(k), Math.random() < .5 ? BLUE : LIME, rand(.5, 1.2));
        chime(kit.audio(), 1568, .045);
        if (!firstImpactDone) { firstImpactDone = true; kit.plaque({kicker: 'Conquista desbloqueada!', text: 'Fala aí galera · Era de Ouro AuthenticGames', signature: 'Troféu: Lenda do Minecraft BR · Authentic'}); }
      }
      if (firstImpactDone && !unlocked && tau > 7.4) { unlocked = true; kit.unlock(); kit.say('Espada cravada. Quem viu em 2015 sabe: o brilho nunca apagou.'); }
      if (firstImpactDone && !plaqueGone && t > 22) { plaqueGone = true; kit.plaque(null); }

      // Onda de luz pelo feed inteiro.
      const since = impactAt > 0 ? tau - impactAt : -1, reach = Math.hypot(hw, hh) * 1.25;
      waves.forEach(w => {
        const s = since - w.userData.lag, u = s > 0 ? Math.min(1, s / 1.6) : 0;
        w.position.set(impact.x, impact.y, 1.2); w.scale.setScalar(.2 + (1 - Math.pow(1 - u, 3)) * reach);
        (w.material as THREE.MeshBasicMaterial).opacity = s > 0 && u < 1 ? (1 - u) * .75 : 0;
      });
      { const u = since > 0 ? Math.min(1, since / 1.1) : 1; floorWave.position.set(-.6 * b, groundTop(0) + .01, 0); floorWave.scale.setScalar(.1 + u * 6 * k); (floorWave.material as THREE.MeshBasicMaterial).opacity = since > 0 && u < 1 ? (1 - u) * .9 : 0; }
      flash.position.set(impact.x, impact.y, 1); flash.scale.setScalar(since > 0 ? 2 + since * 10 : 1); flash.material.opacity = since > 0 ? Math.max(0, .9 - since * 1.6) : 0;

      // Brilho de encantamento na lâmina: pulsa, alterna ciano e lime, cresce com o gesto.
      const charge = THREE.MathUtils.clamp(raise + (since > 0 && since < 4 ? 1 - since / 4 : 0), 0, 1.4);
      if (hero.blade) { hero.blade.emissiveIntensity = .6 + Math.sin(t * 6) * .2 + charge * .8 + Math.min(1, moved * 8); hero.blade.emissive.lerpColors(new THREE.Color('#2BD6FF'), LIME, (Math.sin(t * 2.2) + 1) / 2 * .5); }
      if (hero.glow) hero.glow.material.opacity = .35 + charge * .4;
      swordLight.position.copy(tip); swordLight.intensity = hero.root.visible ? 2 + charge * 7 : 0;
      if (hero.root.visible && Math.random() < .5 + charge * .4) sparks.emit(tip.clone().add(new THREE.Vector3(rand(-.1, .1), rand(-.1, .3), rand(-.1, .1))), new THREE.Vector3(rand(-.3, .3), rand(.2, .9), rand(-.2, .2)), Math.random() < .5 ? LIME : DIAMOND, rand(.4, 1));
      if (pointer.active && moved > .002) for (let i = 0; i < 3; i++) sparks.emit(new THREE.Vector3(pointer.x * hw + rand(-.1, .1), pointer.y * hh + rand(-.1, .1), 1.5), new THREE.Vector3(rand(-.7, .7), rand(-.2, 1), 0), Math.random() < .7 ? LIME : SKY, rand(.4, 1));
      // Poeira de grama nos pés de quem corre.
      [pa, pb].forEach(pos => { if (!pos.inAir && hero.root.visible && Math.random() < .15 && ((tau > .6 && tau < 3.6) || tau > 11.8)) fire.emit(new THREE.Vector3(pos.x, pos.y, 0).add(stage.position), new THREE.Vector3(rand(-.6, -.1), rand(.1, .5), 0), new THREE.Color('#8FCB4A'), rand(.3, .6)); });

      // Dragão: cruza o céu a cada ~16 s, ondulando cauda e pescoço.
      { const h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - dragon.position.z), dw = h * camera.aspect;
        dragonU += dt / 16; if (dragonU > 1) dragonU = 0;
        dragon.position.x = THREE.MathUtils.lerp(-dw - 5, dw + 5, dragonU); dragon.position.y = h * .6 + Math.sin(t * .7) * .8;
        const flap = Math.sin(t * 4);
        dWings.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * (.2 + flap * .75); });
        dTail.forEach((seg, i) => { seg.position.y = Math.sin(t * 3 - i * .55) * .1 * i; });
        neck.rotation.z = Math.sin(t * 1.4) * .12; dragon.rotation.z = Math.cos(t * .7) * .06 - flap * .03;
        dEyes.forEach(g => { g.material.opacity = .5 + Math.sin(t * 5) * .2; });
        const tail = new THREE.Vector3(dragon.position.x - 4 * dragon.scale.x, dragon.position.y, dragon.position.z);
        for (let i = 0; i < 2; i++) dragonTrail.emit(tail.clone().add(new THREE.Vector3(rand(-.3, .3), rand(-.3, .3), 0)), new THREE.Vector3(rand(-.8, -.1), rand(-.4, .3), rand(-.2, .2)), Math.random() < .55 ? VIOLET : LIME, rand(1, 2.4));
        dragonTrail.update(dt, .05, .99); }
      alt.eyes.forEach(g => { g.material.opacity = .6 + Math.sin(t * 3) * .2; });

      xp.update(pdt, 3.2, .985); fire.update(pdt, -.6, .94); sparks.update(pdt, -.2, .97);

      // Raios e atmosfera: acendem com a cena e com o impacto.
      rays.forEach(ray => {
        const u = ray.userData, x = THREE.MathUtils.lerp(-hw * 1.1, hw * 1.1, u.slot) + Math.sin(t * .2 + u.phase) * .5;
        ray.position.set(x, hh + .4, -2.5); ray.rotation.z = u.tilt + Math.sin(t * .35 + u.phase) * .06 - (pointer.active ? pointer.x * .1 : 0);
        ray.scale.set(u.width * k, view.height * 1.1, 1);
        (ray.material as THREE.MeshBasicMaterial).opacity = (.06 + present * .08 + (since > 0 ? Math.max(0, .25 - since * .08) : 0)) * Math.min(1, t);
      });
      ambientSeed.forEach((o, i) => {
        o.y += o.v * pdt; if (o.y > .56) o.y = -.56; o.a += pdt;
        const h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - o.z);
        ambient.set([o.x * h * camera.aspect * 2 + Math.cos(o.a) * .2 - pointer.x * .3, o.y * h * 2, o.z], i * 3);
      });
      ambientGeo.attributes.position.needsUpdate = true; (ambientPts.material as THREE.PointsMaterial).opacity = Math.min(1, t) * .7;

      // Tremor curto de câmera na explosão e no impacto; volta ao lugar exato.
      shakeT = Math.max(0, shakeT - dt);
      camera.position.x = shakeT > 0 ? rand(-1, 1) * shakeT * .08 : 0; camera.position.y = shakeT > 0 ? rand(-1, 1) * shakeT * .08 : 0;
    },
    dispose() { key.shadow.dispose(); camera.position.set(0, 0, 10); renderer.shadowMap.enabled = false; },
  };
};

export default authentic;
