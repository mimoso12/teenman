import * as THREE from 'three';
import {canvasTexture,glowSprite} from './kit';

// Torre do Relógio de Londres, iluminada à noite: pedra cor de mel lavada por holofotes,
// painéis góticos perpendiculares, janelas acesas, mostradores de vidro opalino dourado
// com ponteiros que marcam a hora real de Londres, telhado de ardósia e flecha com remate dourado.
// Tudo procedural (canvas + geometria): nada de imagem externa. Unidades: altura ≈ 1.

const STONE = '#D6B77E', STONE_LIGHT = '#F2DDB0', STONE_SHADOW = 'rgba(92,62,24,.35)', GLASS_LIT = '#FFD36E';
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

function archPath(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  // Arco ogival: retângulo com topo pontudo.
  const top = y + w * .7;
  c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, top);
  c.quadraticCurveTo(x, y, x + w / 2, y); c.quadraticCurveTo(x + w, y, x + w, top);
  c.lineTo(x + w, y + h); c.closePath();
}

/** Fachada de pedra (map) e a mesma fachada só com o que brilha (emissiveMap). */
/** Também usada pelo castelo da Estrela dos Desejos (com `stone` mais clara). */
export function facade(width: number, height: number, opts: {cols: number; rowEvery: number; windowH: number; lit: number; seed: number; floodTop: number; stone?: string}) {
  const windows: [number, number, number, number, boolean][] = [];
  const colW = width / opts.cols;
  for (let col = 0; col < opts.cols && opts.windowH > 0; col++) {
    for (let y = opts.rowEvery * .55, row = 0; y < height - opts.windowH; y += opts.rowEvery, row++) {
      const w = colW * .34, x = col * colW + (colW - w) / 2;
      windows.push([x, y, w, opts.windowH, hash(col + opts.seed, row) < opts.lit]);
    }
  }
  const map = canvasTexture(width, height, c => {
    c.fillStyle = opts.stone ?? STONE; c.fillRect(0, 0, width, height);
    // Fiadas de pedra com leve variação de tom.
    for (let y = 0, row = 0; y < height; y += 9, row++) for (let x = (row % 2) * 14; x < width; x += 28) {
      c.fillStyle = `rgba(${hash(x, y) > .5 ? '255,240,210' : '120,86,40'},${.06 + hash(y, x) * .08})`; c.fillRect(x, y, 27, 8);
    }
    c.fillStyle = 'rgba(110,76,32,.28)'; for (let y = 0; y < height; y += 9) c.fillRect(0, y, width, 1.2);
    // Pilastras verticais: luz de um lado, sombra do outro — o relevo gótico da fachada.
    for (let col = 0; col <= opts.cols; col++) {
      const x = col * colW;
      c.fillStyle = STONE_LIGHT; c.fillRect(x - 3, 0, 4, height);
      c.fillStyle = STONE_SHADOW; c.fillRect(x + 1, 0, 3, height);
    }
    // Painéis cegos (tracery) entre as janelas e as próprias janelas.
    windows.forEach(([x, y, w, h, lit]) => {
      c.fillStyle = 'rgba(120,84,36,.32)'; archPath(c, x - w * .45, y - h * .18, w * 1.9, h * 1.36); c.fill();
      c.strokeStyle = 'rgba(255,238,200,.55)'; c.lineWidth = 1.4; archPath(c, x - w * .45, y - h * .18, w * 1.9, h * 1.36); c.stroke();
      c.fillStyle = lit ? GLASS_LIT : '#2B2433'; archPath(c, x, y, w, h); c.fill();
      c.strokeStyle = '#6B4A1E'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + w / 2, y + 4); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h * .55); c.lineTo(x + w, y + h * .55); c.stroke();
    });
  });
  const emissive = canvasTexture(width, height, c => {
    // Holofotes de baixo: a pedra brilha mais no pé de cada trecho e escurece rumo ao topo.
    const g = c.createLinearGradient(0, height, 0, 0);
    g.addColorStop(0, 'rgb(120,82,34)'); g.addColorStop(1, `rgb(${Math.round(120 * opts.floodTop)},${Math.round(82 * opts.floodTop)},${Math.round(34 * opts.floodTop)})`);
    c.fillStyle = g; c.fillRect(0, 0, width, height);
    windows.forEach(([x, y, w, h, lit]) => {
      if (!lit) { c.fillStyle = '#000'; archPath(c, x, y, w, h); c.fill(); return; }
      const glow = c.createRadialGradient(x + w / 2, y + h * .6, 1, x + w / 2, y + h * .6, h * .9);
      glow.addColorStop(0, '#FFE6A8'); glow.addColorStop(1, '#FF9F2E');
      c.fillStyle = glow; archPath(c, x, y, w, h); c.fill();
    });
  });
  return {map, emissive};
}

function clockFaceTexture() {
  const S = 512;
  return canvasTexture(S, S, c => {
    // Moldura quadrada dourada com cantos rendados.
    c.fillStyle = '#B88A34'; c.fillRect(0, 0, S, S);
    const frame = c.createLinearGradient(0, 0, S, S); frame.addColorStop(0, '#F4D88A'); frame.addColorStop(.5, '#C89A3E'); frame.addColorStop(1, '#8C6422');
    c.fillStyle = frame; c.fillRect(10, 10, S - 20, S - 20);
    c.fillStyle = '#5A3E14'; c.fillRect(30, 30, S - 60, S - 60);
    [[60, 60], [S - 60, 60], [60, S - 60], [S - 60, S - 60]].forEach(([x, y]) => {
      c.fillStyle = '#E9C56E'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 10 : 22; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill();
    });
    const cx = S / 2, R = S / 2 - 44;
    c.fillStyle = '#E9C56E'; c.beginPath(); c.arc(cx, cx, R + 12, 0, Math.PI * 2); c.fill();
    // Vidro opalino iluminado por dentro.
    const glass = c.createRadialGradient(cx, cx, R * .1, cx, cx, R);
    glass.addColorStop(0, '#FFFBEA'); glass.addColorStop(.7, '#FFEDB8'); glass.addColorStop(1, '#F7C866');
    c.fillStyle = glass; c.beginPath(); c.arc(cx, cx, R, 0, Math.PI * 2); c.fill();
    // Caixilhos do vidro: anéis e raios finos, como os vitrais do mostrador.
    c.strokeStyle = 'rgba(140,96,30,.35)'; c.lineWidth = 2;
    [.32, .55, .72].forEach(f => { c.beginPath(); c.arc(cx, cx, R * f, 0, Math.PI * 2); c.stroke(); });
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * R * .32, cx + Math.sin(a) * R * .32); c.lineTo(cx + Math.cos(a) * R * .74, cx + Math.sin(a) * R * .74); c.stroke(); }
    // Anel dos minutos e numerais romanos.
    c.strokeStyle = '#2A1C0C'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cx, R * .97, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(cx, cx, R * .9, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, r0 = R * (i % 5 ? .92 : .9); c.lineWidth = i % 5 ? 2 : 5; c.beginPath(); c.moveTo(cx + Math.sin(a) * r0, cx - Math.cos(a) * r0); c.lineTo(cx + Math.sin(a) * R * .96, cx - Math.cos(a) * R * .96); c.stroke(); }
    const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    c.fillStyle = '#2A1C0C'; c.font = `700 ${Math.round(R * .15)}px Georgia, 'Times New Roman', serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    numerals.forEach((n, i) => { const a = i / 12 * Math.PI * 2; c.save(); c.translate(cx + Math.sin(a) * R * .79, cx - Math.cos(a) * R * .79); c.rotate(a); c.fillText(n, 0, 0); c.restore(); });
    c.fillStyle = '#C89A3E'; c.beginPath(); c.arc(cx, cx, R * .07, 0, Math.PI * 2); c.fill();
  });
}

function slateTexture() {
  return canvasTexture(256, 256, c => {
    c.fillStyle = '#262B36'; c.fillRect(0, 0, 256, 256);
    for (let y = 0, row = 0; y < 256; y += 10, row++) for (let x = (row % 2) * 8; x < 256; x += 16) {
      c.fillStyle = `rgba(${hash(x, y) > .5 ? '120,135,165' : '10,12,18'},${.25 + hash(y, x) * .25})`;
      c.beginPath(); c.arc(x + 8, y + 5, 8, 0, Math.PI); c.fill();
    }
    // Nervuras douradas descendo o telhado.
    for (let x = 0; x < 256; x += 64) { c.fillStyle = '#9C7A34'; c.fillRect(x, 0, 3, 256); c.fillStyle = 'rgba(255,220,140,.6)'; c.fillRect(x, 0, 1, 256); }
  });
}

/** Hora atual em Londres (com fallback para o relógio do aparelho). */
function londonTime() {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'}).formatToParts(now);
    const get = (type: string) => Number(parts.find(p => p.type === type)?.value ?? 0);
    return {h: get('hour'), m: get('minute'), s: get('second')};
  } catch { return {h: now.getHours(), m: now.getMinutes(), s: now.getSeconds()}; }
}

export type BigBen = {group: THREE.Group; clockY: number; halfWidth: number; update: (t: number) => void};

export function bigBen(): BigBen {
  const group = new THREE.Group();
  const stoneOf = (f: {map: THREE.Texture; emissive: THREE.Texture}, repeatX = 1) => {
    [f.map, f.emissive].forEach(tex => { tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(repeatX, 1); });
    return new THREE.MeshStandardMaterial({map: f.map, emissiveMap: f.emissive, emissive: '#FFFFFF', emissiveIntensity: 1, roughness: .88, metalness: 0});
  };
  const plain = new THREE.MeshStandardMaterial({color: STONE_LIGHT, emissive: '#5A3C14', roughness: .85});
  const dark = new THREE.MeshStandardMaterial({color: '#20242E', emissive: '#0B0D14', roughness: .55, metalness: .3});
  const gold = new THREE.MeshStandardMaterial({color: '#E8B64C', emissive: '#7A4E10', roughness: .3, metalness: .85});
  const box = (w: number, h: number, d: number, mat: THREE.Material, y: number, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); group.add(m); return m; };

  // Pé, fuste e contrafortes.
  box(.18, .03, .18, plain, 0);
  const shaft = stoneOf(facade(256, 1024, {cols: 4, rowEvery: 120, windowH: 54, lit: .72, seed: 1, floodTop: .35}));
  box(.14, .53, .14, shaft, .03);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(.02, .53, .02, plain, .03, sx * .07, sz * .07));
  [.2, .38, .555].forEach(y => box(.152, .008, .152, plain, y));

  // Estágio do relógio: mais largo, com os quatro mostradores acesos.
  const stage = stoneOf(facade(256, 256, {cols: 2, rowEvery: 400, windowH: 0, lit: 0, seed: 7, floodTop: .7}));
  box(.165, .145, .165, stage, .56);
  box(.18, .012, .18, plain, .7);
  const faceTex = clockFaceTexture(), faceMat = new THREE.MeshBasicMaterial({map: faceTex, toneMapped: false});
  const clockY = .6325, faceSize = .138, hands: {hour: THREE.Mesh; minute: THREE.Mesh}[] = [];
  const handGeo = (len: number, width: number) => { const g = new THREE.BoxGeometry(width, len, .004); g.translate(0, len / 2 - width, 0); return g; };
  const hourGeo = handGeo(faceSize * .27, faceSize * .045), minuteGeo = handGeo(faceSize * .4, faceSize * .028);
  for (let i = 0; i < 4; i++) {
    const side = new THREE.Group(); side.rotation.y = i * Math.PI / 2;
    const face = new THREE.Group(); face.position.set(0, clockY, .0835); side.add(face);
    face.add(new THREE.Mesh(new THREE.PlaneGeometry(faceSize, faceSize), faceMat));
    if (i === 0) { const halo = glowSprite('#FFD27A', faceSize * 2.6, .55); halo.position.z = -.01; face.add(halo); }
    const hour = new THREE.Mesh(hourGeo, dark), minute = new THREE.Mesh(minuteGeo, dark);
    hour.position.z = .004; minute.position.z = .008; face.add(hour, minute);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(faceSize * .03, faceSize * .03, .01, 16), gold); hub.rotation.x = Math.PI / 2; hub.position.z = .01; face.add(hub);
    hands.push({hour, minute}); group.add(side);
  }
  // Pináculos nos cantos do estágio do relógio.
  const pinnacle = (x: number, z: number, y: number, h: number, r: number) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), dark); cone.position.set(x, y + h / 2, z); cone.rotation.y = Math.PI / 4; group.add(cone);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(r * .55, 10, 8), gold); tip.position.set(x, y + h, z); group.add(tip);
  };
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => pinnacle(sx * .082, sz * .082, .712, .05, .011));

  // Campanário: arcadas abertas com a luz quente lá dentro.
  const belfry = stoneOf(facade(256, 160, {cols: 3, rowEvery: 50, windowH: 120, lit: 1, seed: 3, floodTop: .8}));
  box(.15, .078, .15, belfry, .712);
  box(.166, .01, .166, plain, .79);

  // Telhado de ardósia em pirâmide, faixa da Ayrton Light acesa, flecha e remate dourado.
  const roofH = .17, roofR = .083 * Math.SQRT2;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(roofR, roofH, 4, 6), new THREE.MeshStandardMaterial({map: slateTexture(), color: '#ffffff', emissive: '#0E1220', roughness: .5, metalness: .35}));
  roof.rotation.y = Math.PI / 4; roof.position.y = .8 + roofH / 2; group.add(roof);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(.07, .022, .07), new THREE.MeshStandardMaterial({color: '#FFE3A0', emissive: '#FFB347', emissiveIntensity: 1.6}));
  lantern.position.y = .9; group.add(lantern);
  const lanternGlow = glowSprite('#FFC86A', .16, .5); lanternGlow.position.set(0, .9, .05); group.add(lanternGlow);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => pinnacle(sx * .075, sz * .075, .8, .09, .01));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(.012, .075, 8), gold); spire.position.y = .97 + .0375; group.add(spire);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.008, 12, 10), gold); orb.position.y = 1.05; group.add(orb);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(.003, .03, .003), gold); cross.position.y = 1.07; group.add(cross);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(.016, .003, .003), gold); bar.position.y = 1.075; group.add(bar);

  let lastTick = -1;
  return {
    group, clockY, halfWidth: .09,
    update(t) {
      if (t - lastTick < .5) return; lastTick = t;
      const {h, m, s} = londonTime(), minutes = m + s / 60, hours = (h % 12) + minutes / 60;
      hands.forEach(hand => { hand.hour.rotation.z = -hours / 12 * Math.PI * 2; hand.minute.rotation.z = -minutes / 60 * Math.PI * 2; });
    },
  };
}
