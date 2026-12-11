import * as THREE from 'three';

// Personagens como arte vetorial sombreada: cada parte é um path SVG pintado em canvas,
// com luz de contorno (rim light) vinda do alto à direita, sombreamento suave e um halo
// desfocado em camada separada para dar volume e luz volumétrica dentro da cena 3D.

type Part = [d: string, color: string, stroke?: number];
export type Art = {w: number; h: number; parts: Part[]; rim: string; glow: string};

const SKIN = '#e9b893', SKIN_SHADE = '#d39d78';

function paint(c: CanvasRenderingContext2D, [d, color, stroke]: Part, override?: string) {
  const path = new Path2D(d);
  if (stroke) { c.lineWidth = stroke; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = override || color; c.stroke(path); }
  else { c.fillStyle = override || color; c.fill(path); }
}

const textures = new Map<Art, {body: THREE.CanvasTexture; glow: THREE.CanvasTexture}>();

function renderArt(art: Art) {
  const cached = textures.get(art); if (cached) return cached;
  const scale = 2, pad = 24;
  const make = () => { const canvas = document.createElement('canvas'); canvas.width = (art.w + pad * 2) * scale; canvas.height = (art.h + pad * 2) * scale; const c = canvas.getContext('2d')!; c.scale(scale, scale); c.translate(pad, pad); return {canvas, c}; };

  const body = make();
  art.parts.forEach(part => paint(body.c, part, art.rim));
  body.c.globalCompositeOperation = 'source-atop';
  body.c.save(); body.c.translate(-4.5, 4.5); art.parts.forEach(part => paint(body.c, part)); body.c.restore();
  // Sombreamento: luz do alto à direita, sombra embaixo à esquerda, como numa ilustração de cinema.
  const shade = body.c.createLinearGradient(art.w, 0, 0, art.h);
  shade.addColorStop(0, 'rgba(255,248,220,.16)'); shade.addColorStop(.45, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,12,.5)');
  body.c.fillStyle = shade; body.c.fillRect(-pad, -pad, art.w + pad * 2, art.h + pad * 2);

  const glow = make();
  glow.c.shadowColor = art.glow; glow.c.shadowBlur = 22; glow.c.globalAlpha = .75;
  art.parts.forEach(part => paint(glow.c, part, art.glow));

  const toTexture = (canvas: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const result = {body: toTexture(body.canvas), glow: toTexture(glow.canvas)};
  textures.set(art, result);
  return result;
}

/** Camadas: halo volumétrico atrás, arte sombreada na frente. `pivot` desloca a origem (ex.: ombro de um braço). */
export function layered(art: Art, width: number, options: {pivot?: [number, number]; glowOpacity?: number} = {}) {
  const {body, glow} = renderArt(art);
  const pad = 24, w = width * (art.w + pad * 2) / art.w, h = w * (art.h + pad * 2) / (art.w + pad * 2);
  const [px, py] = options.pivot ?? [art.w / 2, art.h / 2];
  const ox = (art.w / 2 - px) / art.w * width, oy = -(art.h / 2 - py) / art.w * width;
  const group = new THREE.Group();
  const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.04, h * 1.04), new THREE.MeshBasicMaterial({map: glow, transparent: true, opacity: options.glowOpacity ?? .55, depthWrite: false, blending: THREE.AdditiveBlending}));
  const bodyMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: body, transparent: true, depthWrite: false}));
  glowMesh.position.set(ox, oy, -.01); bodyMesh.position.set(ox, oy, 0);
  group.add(glowMesh, bodyMesh);
  group.userData = {glow: glowMesh, body: bodyMesh, height: width * art.h / art.w, width};
  return group;
}

/** Converte um ponto do desenho (px) para coordenadas locais da camada criada com `layered`. */
export function artPoint(art: Art, width: number, x: number, y: number) {
  return new THREE.Vector2((x - art.w / 2) / art.w * width, -(y - art.h / 2) / art.w * width);
}

/** Tecido esvoaçante: plano com ondas que crescem a partir da borda presa. */
export function cloth(colorTop: string, colorTip: string, width: number, height: number, pinned: 'right' | 'top', jagged = false) {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const g = pinned === 'right' ? c.createLinearGradient(256, 0, 0, 0) : c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, colorTop); g.addColorStop(1, colorTip);
  c.fillStyle = g; c.beginPath();
  if (pinned === 'right') {
    c.moveTo(256, 30); c.bezierCurveTo(170, 20, 90, 30, 0, 58);
    if (jagged) { for (let x = 0; x <= 256; x += 32) c.lineTo(x, 70 + (x / 32 % 2 ? 14 : 0) + x * .12); }
    else c.bezierCurveTo(90, 92, 170, 104, 256, 98);
  } else {
    c.moveTo(40, 0); c.lineTo(216, 0); c.bezierCurveTo(230, 50, 240, 90, 250, 128);
    if (jagged) for (let x = 250; x >= 6; x -= 30) c.lineTo(x, x / 30 % 2 ? 112 : 128);
    else c.lineTo(6, 128);
    c.bezierCurveTo(16, 90, 26, 50, 40, 0);
  }
  c.closePath(); c.fill();
  c.globalCompositeOperation = 'source-atop'; c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3;
  for (let i = 1; i < 5; i++) { c.beginPath(); if (pinned === 'right') { c.moveTo(256, 30 + i * 14); c.bezierCurveTo(170, 30 + i * 15, 90, 40 + i * 12, 0, 58 + i * 6); } else { c.moveTo(40 + i * 36, 0); c.lineTo(30 + i * 44, 128); } c.stroke(); }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(width, height, 20, 6);
  if (pinned === 'right') geo.translate(-width / 2, 0, 0); else geo.translate(0, -height / 2, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false}));
  const base = Float32Array.from(geo.attributes.position.array as Float32Array);
  mesh.userData.flutter = (t: number, amp = 1, speed = 1) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1];
      const f = pinned === 'right' ? -x / width : -y / height;
      const w = Math.sin(f * 7 - t * 7 * speed) * f * .18 * amp * Math.max(width, height);
      if (pinned === 'right') { pos.setY(i, y + w * .55); pos.setZ(i, Math.cos(f * 5 - t * 6 * speed) * f * .08 * amp); }
      else { pos.setX(i, x + w * .5); pos.setZ(i, Math.sin(f * 4 - t * 5 * speed) * f * .12 * amp); }
    }
    pos.needsUpdate = true;
  };
  return mesh;
}

const circle = (x: number, y: number, r: number) => `M${x + r} ${y} A${r} ${r} 0 1 1 ${x - r} ${y} A${r} ${r} 0 1 1 ${x + r} ${y} Z`;

// Voo: todos de perfil, cabeça à direita, rumo à segunda estrela.
export const peterFlying: Art = {w: 512, h: 256, rim: '#f4ffb0', glow: '#D4FF00', parts: [
  ['M300 142 C250 152 210 154 162 170', '#28552a', 20], ['M164 170 L130 180', '#4a2e1a', 13],
  ['M392 120 C410 140 426 150 444 150', SKIN_SHADE, 13],
  ['M298 118 C322 98 382 94 406 108 L410 142 C382 158 332 162 300 152 L290 166 L282 146 L266 156 L274 132 L262 128 Z', '#3f8f3a'],
  ['M300 130 C252 122 214 116 170 110', '#367d34', 22], ['M172 110 L134 100', '#4a2e1a', 13],
  ['M320 108 L326 156', '#4a2e1a', 6], ['M312 154 L280 176', '#cfd8e0', 4],
  ['M398 110 C430 98 460 90 494 84', SKIN, 15], [circle(430, 100, 24), SKIN],
  ['M408 98 C402 80 420 70 440 72 C432 80 420 88 408 98 Z', '#b5532a'],
  ['M404 94 C410 68 440 58 464 70 C472 76 472 86 462 90 C444 82 424 84 404 94 Z', '#2f6b2c'],
  ['M412 86 C392 70 372 62 348 58 C370 72 390 86 406 98 Z', '#2f6b2c'],
  ['M424 72 C404 52 382 42 356 42', '#d0213a', 6], ['M418 100 L402 90 L414 110 Z', SKIN],
]};

export const wendyFlying: Art = {w: 512, h: 256, rim: '#fff6d8', glow: '#FFC94A', parts: [
  ['M392 120 C410 138 430 146 448 146', SKIN_SHADE, 10],
  ['M412 102 C380 96 340 102 300 110 C262 116 228 128 196 150 C230 152 262 148 292 152 C332 156 382 148 414 136 Z', '#a9c7ee'],
  ['M380 112 C340 122 280 132 220 146', '#86a8d8', 3], ['M360 136 C320 142 270 146 240 150', '#86a8d8', 3],
  ['M206 144 L176 150', SKIN, 8], ['M214 150 L186 160', SKIN_SHADE, 8],
  ['M402 112 C432 104 458 106 484 112', SKIN, 11],
  ['M412 92 C400 96 380 102 352 116 C376 112 398 108 416 104 Z', '#5a3a22'],
  [circle(428, 102, 21), SKIN],
  ['M408 98 C406 80 424 74 440 78 C450 82 452 90 450 96 C440 88 424 88 408 98 Z', '#5a3a22'],
  ['M414 82 L402 72 L404 88 Z M414 82 L424 70 L422 86 Z', '#3f6fb5'],
]};

export const johnFlying: Art = {w: 512, h: 256, rim: '#fff6d8', glow: '#FFC94A', parts: [
  ['M300 140 C260 148 230 152 200 160', '#bcc6d6', 17], ['M202 160 L178 166', '#3a2a20', 12],
  ['M298 112 C328 100 380 100 404 108 L406 140 C372 150 330 152 298 146 Z', '#e9ecf2'],
  ['M320 106 L322 150 M344 104 L346 152 M368 102 L370 150 M392 104 L394 146', '#b4bfd4', 3],
  ['M300 128 C260 124 228 122 196 124', '#d3dae6', 18], ['M198 124 L172 120', '#3a2a20', 12],
  ['M458 100 L506 52', '#141414', 4], ['M470 92 C482 74 496 58 510 44 L500 66 C492 78 484 88 476 98 Z', '#1b1b1b'],
  ['M396 112 C420 104 440 100 460 98', '#e9ecf2', 12], [circle(462, 98, 6), SKIN],
  [circle(424, 102, 20), SKIN], ['M406 98 C404 86 414 80 426 82 L412 104 Z', '#2a1d14'],
  ['M400 86 L450 78', '#111', 7], ['M408 84 L402 44 L440 38 L446 80 Z', '#121212'], ['M406 74 L445 68', '#3a3a3a', 4],
  [circle(438, 100, 6), '#2a2a2a', 2],
]};

export const michaelFlying: Art = {w: 512, h: 256, rim: '#fff6d8', glow: '#FFC94A', parts: [
  ['M322 138 C290 146 268 150 248 154', '#e3a9bc', 17],
  ['M318 116 C340 102 382 102 398 112 L400 138 C372 148 342 148 318 142 Z', '#f2c6d4'],
  ['M320 126 C292 120 272 118 252 118', '#f2c6d4', 18], ['M254 118 L238 116 M250 154 L234 156', '#e3a9bc', 14],
  [circle(428, 150, 18), '#8a5a32'], [circle(446, 136, 12), '#8a5a32'], [circle(440, 124, 5) + circle(456, 128, 5), '#7a4e2a'], [circle(452, 140, 4), '#c89a6a'],
  ['M394 120 C404 138 416 150 432 152', SKIN, 11],
  [circle(420, 110, 22), SKIN],
  ['M400 106 C396 88 414 80 432 84 C440 86 444 94 442 98 C430 92 414 94 400 106 Z', '#e0b04a'], ['M432 84 C438 76 446 78 444 86', '#e0b04a', 4],
]};

export const tinkFlying: Art = {w: 512, h: 256, rim: '#ffffff', glow: '#D4FF00', parts: [
  ['M330 132 L292 126 M332 138 L296 146', '#f6d6b8', 6],
  ['M326 128 C340 116 368 114 384 120 L384 134 C368 142 342 142 326 136 L316 142 L320 130 L310 126 Z', '#c4ef72'],
  ['M382 120 C398 110 410 106 424 102', '#f6d6b8', 6],
  [circle(398, 116, 12), '#f6d6b8'], [circle(390, 103, 9), '#ffe27a'], ['M386 112 C388 102 400 100 410 106 Z', '#ffe27a'],
]};

// Duelo: de pé no convés. Gancho olha para a esquerda; Peter, para a direita.
export const hookStanding: Art = {w: 256, h: 512, rim: '#ffe9b8', glow: '#FFC94A', parts: [
  ['M146 360 L160 456', '#1b1414', 22], ['M150 436 L172 436 L178 486 L148 486 Z', '#0e0b0b'],
  ['M94 188 C80 258 72 328 66 402 L122 394 L128 362 L138 394 L196 404 C190 330 180 258 166 188 Z', '#8e1b2c'],
  ['M118 362 L104 456', '#221818', 22], ['M88 436 L114 436 L114 486 L66 488 C68 478 78 472 88 470 Z', '#0e0b0b'],
  ['M100 190 L128 250 L118 190 Z M160 190 L132 250 L142 190 Z', '#5a0f1b'],
  ['M130 252 L132 352', '#d9a441', 4], ['M124 270 L125 271 M124 300 L125 301 M124 330 L125 331', '#d9a441', 7],
  ['M116 186 C124 214 136 214 146 186 Z', '#f3f3f3'],
  ['M102 150 C92 190 90 230 100 262 C110 240 114 210 118 180 Z M158 150 C170 190 172 230 162 262 C152 240 148 210 144 180 Z', '#120c0a'],
  [circle(130, 160, 26), '#e8c4a0'], ['M110 172 C120 165 140 165 152 172', '#120c0a', 4], ['M104 160 C100 152 102 146 108 142', '#120c0a', 5],
  ['M100 200 C86 240 80 270 86 298', '#7c1626', 22], [circle(86, 302, 10), '#f3f3f3'],
  ['M86 308 L86 322 C86 344 60 346 58 326', '#e6eef5', 6],
  ['M66 132 C98 118 162 118 194 132 C174 110 162 94 130 94 C98 94 88 110 66 132 Z', '#3a0d16'],
  ['M66 132 C98 118 162 118 194 132', '#d9a441', 3],
  ['M150 100 C180 66 222 66 244 90 C212 82 186 92 158 112 Z', '#f6f6f6'],
]};

export const peterStanding: Art = {w: 256, h: 512, rim: '#f4ffb0', glow: '#D4FF00', parts: [
  ['M124 320 C128 372 140 420 150 462', '#28552a', 18], ['M150 462 L172 474', '#4a2e1a', 12],
  ['M98 196 C112 184 150 184 162 196 L172 312 L160 300 L150 330 L138 306 L126 334 L114 306 L102 330 L92 304 L84 312 Z', '#3f8f3a'],
  ['M110 320 C104 370 96 412 90 460', '#367d34', 19], ['M90 460 L112 472', '#4a2e1a', 12],
  ['M94 262 L170 262', '#4a2e1a', 6], ['M100 206 C80 230 76 250 92 266', SKIN_SHADE, 14],
  [circle(132, 158, 26), SKIN], ['M106 154 C104 136 118 128 132 130 C120 138 112 146 106 154 Z', '#b5532a'],
  ['M104 146 C110 118 146 108 168 122 C174 130 172 140 164 142 C146 134 124 136 104 146 Z', '#2f6b2c'],
  ['M110 138 C96 120 84 110 64 104 C80 122 94 136 104 150 Z', '#2f6b2c'],
  ['M126 124 C108 102 90 94 70 92', '#d0213a', 6], ['M108 156 L94 146 L104 168 Z', SKIN],
]};

/** Braço com espada, desenhado esticado para a direita; o pivô fica no ombro (x = 0). */
export const hookSwordArm: Art = {w: 320, h: 64, rim: '#ffe9b8', glow: '#D4FF00', parts: [
  ['M4 32 C40 30 70 32 94 34', '#7c1626', 20], [circle(98, 34, 9), '#f3f3f3'], [circle(108, 34, 8), '#e8c4a0'],
  ['M104 34 C104 16 122 16 122 34', '#d9a441', 4], ['M114 16 L114 52', '#d9a441', 5], ['M118 34 L316 32', '#e6eef5', 4],
]};
export const peterSwordArm: Art = {w: 260, h: 64, rim: '#f4ffb0', glow: '#D4FF00', parts: [
  ['M4 32 C34 30 60 32 80 34', SKIN, 15], [circle(86, 34, 8), SKIN_SHADE], ['M94 18 L94 50', '#9a7a3a', 5], ['M98 34 L256 32', '#e6eef5', 4],
]};

export const crocodile: Art = {w: 512, h: 160, rim: '#9fdc7a', glow: '#D4FF00', parts: [
  ['M20 100 C80 70 200 64 300 72 C360 76 420 82 500 92 L500 102 C430 106 360 108 300 112 C200 120 90 122 20 108 Z', '#123a20'],
  ['M120 74 L128 60 M160 70 L168 56 M200 68 L208 54 M240 68 L248 54 M280 70 L288 56', '#0b2414', 7],
  ['M330 98 L500 98', '#06120a', 3], ['M360 98 L364 104 L368 98 M400 98 L404 104 L408 98 M440 98 L444 104 L448 98', '#f3f3f3', 2],
  [circle(334, 76, 9), '#0b2414'],
]};

const sail = (x: number, y1: number, y2: number) => { const k = (y2 - y1) * .35; return `M${x - 100} ${y1} C${x - 120} ${y1 + k} ${x - 120} ${y2 - k} ${x - 92} ${y2} L${x + 92} ${y2} C${x + 120} ${y2 - k} ${x + 120} ${y1 + k} ${x + 100} ${y1} Z`; };

export const shipBack: Art = {w: 1024, h: 768, rim: '#fff4c8', glow: '#fff4c8', parts: [
  ['M300 70 L80 400 M300 70 L560 30 M560 30 L800 110 M800 110 L1000 350 M560 30 L1010 330 M300 70 L250 430 M800 110 L860 430', '#2a1a10', 2],
  ['M300 440 L300 70 M560 440 L560 18 M800 440 L800 110', '#4a2e1a', 12],
  [sail(300, 100, 240) + sail(300, 262, 404), '#e8dcc0'], [sail(560, 58, 222) + sail(560, 244, 414), '#efe4c8'], [sail(800, 140, 272) + sail(800, 292, 414), '#e8dcc0'],
  ['M240 104 L238 238 M360 104 L362 238 M500 62 L496 220 M620 62 L624 220 M740 144 L738 270 M860 144 L862 270', '#cbbd9b', 3],
  ['M196 100 L404 100 M196 262 L404 262 M456 58 L664 58 M456 244 L664 244 M696 140 L904 140 M696 292 L904 292', '#4a2e1a', 6],
]};

export const shipFront: Art = {w: 1024, h: 768, rim: '#fff4c8', glow: '#FFC94A', parts: [
  ['M940 412 L1020 344', '#4a2e1a', 10],
  ['M56 470 L140 470 L150 432 L236 428 L870 432 C912 430 950 420 990 398 L968 470 C910 560 806 604 700 612 L262 612 C178 600 118 560 56 470 Z', '#4a2c18'],
  ['M60 470 L56 372 L236 386 L238 430 L150 432 L140 470 Z', '#3b2314'],
  ['M120 540 C330 570 700 570 930 510 M170 580 C360 600 680 600 870 556', '#3a2214', 2],
  ['M236 428 L870 432 C912 430 950 420 990 398', '#2a1a10', 6], ['M56 372 L236 386', '#d9a441', 5],
  ['M86 520 C300 546 700 546 952 474', '#d9a441', 7],
  [[320, 410, 500, 590, 680, 770, 860].map(x => circle(x, 562 - (x - 320) * .06, 11)).join(' '), '#120a06'],
  ['M84 400 h24 v26 h-24 Z M124 402 h24 v26 h-24 Z M164 404 h24 v26 h-24 Z', '#ffc94a'],
]};
