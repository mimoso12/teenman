import * as THREE from 'three';
import {GOLD,LIME,canvasTexture,chime,damp,glowSprite,glowTexture,particles,rand,type SceneFactory} from './kit';
import {pulse} from './score';

// Shine — O Legado. Homenagem à Era de Ouro do AuthenticGames (2015), por cima do feed real:
// tudo é aditivo ou fica nas bordas, para os posts continuarem legíveis por baixo da luz.
const SKY = new THREE.Color('#8FD8FF'), DIAMOND = new THREE.Color('#7FF6FF'), PHONES = new THREE.Color('#2FA8FF');

// Herói encapuzado, de frente, erguendo a espada. Cada caractere é um voxel.
const HERO = [
  '...............W..',
  '..............DWD.',
  '..............DWD.',
  '..............DWD.',
  '..............DWD.',
  '..............DWD.',
  '..............DWD.',
  '..............DWD.',
  '..............DWD.',
  '..............DWD.',
  '.............KKKKK',
  '...............K..',
  '...............K..',
  '..............GGG.',
  '.............AA...',
  '.............AA...',
  '....BBBBBB..AA....',
  '...BHHHHHHB.A.....',
  '...PHHHHHHPA......',
  '...PHFFFFHPA......',
  '...PHFFFFHPA......',
  '....HHHHHHAA......',
  '...SSSSSSSSA......',
  '..ASSSSSSSS.......',
  '..ASSSSSSSS.......',
  '..ASSSSSSSS.......',
  '..GSSSSSSSS.......',
  '...SSSSSSSS.......',
  '...LLL..LLL.......',
  '...LLL..LLL.......',
  '...LLL..LLL.......',
  '...LLL..LLL.......',
  '..OOOO..OOOO......',
];
type Voxel = {color: string; depth: number; glow?: boolean; z?: number; opacity?: number};
const PALETTE: Record<string, Voxel> = {
  H: {color: '#1b2433', depth: 5}, F: {color: '#05070b', depth: 4, z: -.5}, S: {color: '#16202e', depth: 4},
  A: {color: '#1a2534', depth: 3}, G: {color: '#3a2a20', depth: 3}, L: {color: '#121a28', depth: 3}, O: {color: '#0d0f14', depth: 4},
  K: {color: '#2a1d12', depth: 2}, P: {color: '#2FA8FF', depth: 3, glow: true}, B: {color: '#2FA8FF', depth: 2, glow: true, z: .5},
  D: {color: '#7FF6FF', depth: 1, glow: true, opacity: .92}, W: {color: '#F2FFFF', depth: 1.2, glow: true},
};

/** Monta um mapa de caracteres em voxels instanciados, um draw call por cor. Pivô nos pés. */
function voxelSprite(map: string[], palette: Record<string, Voxel>, u: number) {
  const group = new THREE.Group(), rows = map.length, cols = Math.max(...map.map(r => r.length));
  const cells = new Map<string, [number, number][]>();
  map.forEach((row, r) => [...row].forEach((ch, c) => { if (palette[ch]) { const list = cells.get(ch) ?? []; list.push([c, r]); cells.set(ch, list); } }));
  const box = new THREE.BoxGeometry(1, 1, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  cells.forEach((list, ch) => {
    const v = palette[ch];
    const material = v.glow
      ? new THREE.MeshBasicMaterial({color: v.color, transparent: v.opacity != null, opacity: v.opacity ?? 1})
      : new THREE.MeshStandardMaterial({color: v.color, roughness: .85, metalness: .05});
    const mesh = new THREE.InstancedMesh(box, material, list.length);
    list.forEach(([c, r], i) => { p.set((c - cols / 2 + .5) * u, (rows - 1 - r + .5) * u, (v.z ?? 0) * u); s.set(u, u, v.depth * u); m.compose(p, q, s); mesh.setMatrixAt(i, m); });
    group.add(mesh);
  });
  return {group, at: (c: number, r: number) => new THREE.Vector3((c - cols / 2 + .5) * u, (rows - 1 - r + .5) * u, 0), height: rows * u, width: cols * u};
}

/** Faixa de luz: núcleo forte no eixo, some nas bordas e ao longo do comprimento. */
function beamTexture(fadeTo: 'top' | 'bottom') {
  return canvasTexture(64, 256, c => {
    for (let y = 0; y < 256; y++) {
      const along = fadeTo === 'top' ? 1 - y / 255 : y / 255, a = Math.pow(1 - along, 1.4);
      const g = c.createLinearGradient(0, 0, 64, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, y, 64, 1);
    }
  });
}

const authentic: SceneFactory = kit => {
  const {scene, pointer, camera} = kit;
  const compact = kit.compact, k = compact ? .6 : 1;
  let view = kit.viewport();
  const world = (depth: number) => { const h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - depth); return {hw: h * camera.aspect, hh: h}; };

  // Luz de cinema: ouro vindo de cima, azul-celeste de contra, um respiro de ambiente.
  scene.add(new THREE.AmbientLight('#9fb4d0', .55));
  const key = new THREE.DirectionalLight('#FFD27A', 2.4); key.position.set(-3, 8, 6); scene.add(key);
  const rim = new THREE.DirectionalLight('#8FD8FF', 3); rim.position.set(4, 3, -6); scene.add(rim);
  const swordLight = new THREE.PointLight('#7FF6FF', 6, 9, 1.6); scene.add(swordLight);

  // Raios volumétricos no topo, alternando dourado e azul-celeste.
  const rayTex = beamTexture('bottom');
  const rays = Array.from({length: compact ? 5 : 8}, (_, i) => {
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, -.5, 0);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: rayTex, color: i % 2 ? SKY : GOLD, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending}));
    mesh.userData = {slot: (i + .5) / (compact ? 5 : 8), tilt: rand(-.32, .32), width: rand(.9, 2.2), phase: rand(0, 6), heat: 0};
    mesh.renderOrder = -2; scene.add(mesh); return mesh;
  });

  // Dragão voxel cruzando o horizonte, bem ao fundo.
  const dragon = new THREE.Group(), dragonMat = new THREE.MeshStandardMaterial({color: '#0b0d12', roughness: .9}), eyeMat = new THREE.MeshBasicMaterial({color: LIME});
  const cube = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = dragonMat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); return b; };
  for (let i = -3; i <= 3; i++) dragon.add(cube(1, 1.1 - Math.abs(i) * .05, 1.2, i, 0, 0));
  dragon.add(cube(1, .8, .8, 3.9, .45, 0), cube(1.7, .9, 1, 5, .7, 0), cube(1.2, .35, .8, 5.3, .25, 0), cube(.18, .18, .1, 5.5, .95, .52, eyeMat), cube(.18, .18, .1, 5.5, .95, -.52, eyeMat));
  [[4.6, 1.3], [5.1, 1.3]].forEach(([x, y]) => dragon.add(cube(.25, .45, .25, x, y, .3), cube(.25, .45, .25, x, y, -.3)));
  const tail: THREE.Mesh[] = []; for (let i = 0; i < 7; i++) { const s = .9 - i * .1; const t = cube(.9, s, s, -3.9 - i * .85, 0, 0); tail.push(t); dragon.add(t); }
  const wings = [1, -1].map(side => {
    const wing = new THREE.Group(); wing.position.set(.2, .5, .5 * side);
    for (let i = 0; i < 6; i++) wing.add(cube(4.2 - i * .6, .12, .8, -i * .25, 0, (i * .8 + .4) * side));
    dragon.add(wing); return wing;
  });
  dragon.scale.setScalar(compact ? .32 : .42); dragon.position.z = -16; scene.add(dragon);
  const dragonTrail = particles(compact ? 260 : 500, .32); scene.add(dragonTrail.points);

  // Torre de castelo voxel da Polícia e Ladrão, imponente e discreta na borda esquerda.
  const tower = new THREE.Group(), tu = .32;
  const stone = new THREE.InstancedMesh(new THREE.BoxGeometry(tu, tu, tu), new THREE.MeshStandardMaterial({color: '#ffffff', roughness: .95, transparent: true, opacity: .82}), 900);
  const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(tu * 1.02, tu * 1.02, tu * 1.02), new THREE.MeshBasicMaterial({color: GOLD}), 60);
  let si = 0, wi = 0; const mat4 = new THREE.Matrix4(), tint = new THREE.Color();
  const ring = (y: number, half: number, every = 1) => {
    for (let x = -half; x <= half; x++) for (let z = -half; z <= half; z++) {
      if (Math.abs(x) !== half && Math.abs(z) !== half) continue;
      if (every > 1 && (x + z + half) % every) continue;
      const lit = every === 1 && z === half && x === 0 && y > 3 && y < 20 && y % 5 === 0;
      mat4.makeTranslation(x * tu, y * tu, z * tu);
      if (lit && wi < 60) { windows.setMatrixAt(wi++, mat4); continue; }
      if (si >= 900) return;
      stone.setMatrixAt(si, mat4); stone.setColorAt(si, tint.set('#1a1d24').offsetHSL(0, 0, rand(-.03, .05))); si++;
    }
  };
  for (let y = 0; y < 22; y++) ring(y, 3);
  ring(22, 4); ring(23, 4); ring(24, 4, 2);
  stone.count = si; windows.count = wi; if (stone.instanceColor) stone.instanceColor.needsUpdate = true;
  const door = cube(tu * 2, tu * 3, tu * .5, 0, tu * 1.5, tu * 3.3, new THREE.MeshBasicMaterial({color: '#FFB347'}));
  const pole = cube(tu * .3, tu * 6, tu * .3, 0, tu * 28, 0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(tu * 4, tu * 2.2, 8, 1), new THREE.MeshBasicMaterial({color: LIME, side: THREE.DoubleSide}));
  flag.geometry.translate(tu * 2, 0, 0); flag.position.set(tu * .15, tu * 30, 0);
  const towerHalo = glowSprite(GOLD, 6, .22); towerHalo.position.set(0, tu * 12, -tu * 4);
  tower.add(towerHalo, stone, windows, door, pole, flag); tower.position.z = -6; tower.rotation.y = .5; scene.add(tower);

  // Herói voxel, borda inferior direita, com fone azul brilhante e espada de diamante encantada.
  const heroHeight = compact ? Math.min(view.height * .3, 2.6) : Math.min(view.height * .44, 4.4);
  const hero = voxelSprite(HERO, PALETTE, heroHeight / HERO.length);
  const heroRoot = new THREE.Group(); heroRoot.add(hero.group); scene.add(heroRoot);
  const tipLocal = hero.at(15, 0).add(new THREE.Vector3(0, hero.height / HERO.length * .5, 0));
  const phoneGlow = [hero.at(3, 19), hero.at(10, 19)].map(at => { const g = glowSprite(PHONES, heroHeight * .22, .7); g.position.copy(at).setZ(.2); hero.group.add(g); return g; });
  const bladeGlow = glowSprite(DIAMOND, heroHeight * .5, .55); bladeGlow.position.copy(hero.at(15, 5)).setZ(.1); hero.group.add(bladeGlow);
  const groundGlow = glowSprite(GOLD, heroHeight * 1.1, .28); groundGlow.scale.y = heroHeight * .25; heroRoot.add(groundGlow);

  // Feixe da espada para o céu: núcleo branco e manto lime.
  const beamTex = beamTexture('top');
  const beam = new THREE.Group();
  const beamLayer = (color: THREE.ColorRepresentation, width: number, opacity: number) => { const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, .5, 0); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: beamTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending})); m.userData.width = width; m.userData.base = opacity; beam.add(m); return m; };
  const beamOuter = beamLayer(LIME, .9, .35), beamCore = beamLayer('#ffffff', .22, .9), beamSky = beamLayer(SKY, 1.8, .14);
  const tipFlare = glowSprite('#ffffff', 1.2, .9); beam.add(tipFlare); scene.add(beam);

  // Orbes de XP subindo em espiral, três camadas de profundidade para o paralaxe.
  type Orb = {x: number; y: number; r: number; a: number; spin: number; rise: number};
  const orbLayers = [0, 1, 2].map(layer => {
    const n = Math.round((compact ? 170 : 360) / 3), list: Orb[] = [];
    for (let i = 0; i < n; i++) list.push({x: rand(-.5, .5), y: rand(-.6, .6), r: rand(.05, .6), a: rand(0, Math.PI * 2), spin: rand(.4, 1.3) * (Math.random() < .5 ? -1 : 1), rise: rand(.35, .9) * (1 - layer * .22)});
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
    list.forEach((_, i) => { const c = Math.random() < .14 ? new THREE.Color('#F6FFC2') : LIME; col.set([c.r, c.g, c.b], i * 3); });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({size: (.26 - layer * .06) * (compact ? .85 : 1), map: glowTexture(), vertexColors: true, transparent: true, opacity: .9 - layer * .2, depthWrite: false, blending: THREE.AdditiveBlending}));
    points.frustumCulled = false; scene.add(points);
    return {points, list, pos, depth: -1 - layer * 4};
  });

  // Cristais de diamante translúcidos girando entre os orbes.
  const crystalCount = compact ? 16 : 38;
  const crystalGeo = new THREE.OctahedronGeometry(1, 0); crystalGeo.scale(.55, 1, .55);
  const crystals = new THREE.InstancedMesh(crystalGeo, new THREE.MeshStandardMaterial({color: '#bff8ff', emissive: '#1fb8e0', emissiveIntensity: .45, roughness: .08, metalness: .2, transparent: true, opacity: .55, flatShading: true, depthWrite: false}), crystalCount);
  const crystalData = Array.from({length: crystalCount}, () => ({x: rand(-.5, .5), y: rand(-.6, .6), z: rand(-7, 1), s: rand(.08, .22), rise: rand(.25, .6), rot: new THREE.Euler(rand(0, 6), rand(0, 6), 0), spin: rand(.5, 1.6)}));
  scene.add(crystals);

  const sparks = particles(compact ? 700 : 1400, .14 * (compact ? .85 : 1)); scene.add(sparks.points);

  const tip = new THREE.Vector3(), aim = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const last = {x: 0, y: 0, travel: 0};
  let energy = 0, entrance = 0, sparkle = 0, dragonT = rand(0, .3), said = 0, unlocked = false, plaqueShown = false, plaqueHidden = false, dropSeen = -1e9;
  kit.hint('Mova o cursor ou o dedo: a espada e a luz respondem com encantamento.');

  return {
    update(t, dt) {
      view = kit.viewport();
      const hw = view.width / 2, hh = view.height / 2, now = performance.now();
      const kickGlow = Math.exp(-(now - pulse.kickAt) / 180), drop = pulse.section === 'drop' ? 1 : pulse.section === 'build' ? .45 : 0;
      const moved = pointer.travel - last.travel; last.travel = pointer.travel;
      energy = damp(energy, Math.min(1, moved * 9) + drop * .35, moved > 0 ? 10 : 2.2, dt);
      const px = pointer.x * hw, py = pointer.y * hh;

      // Raios: balançam devagar, acendem no kick e perto do gesto.
      rays.forEach(ray => {
        const u = ray.userData, x = THREE.MathUtils.lerp(-hw * 1.1, hw * 1.1, u.slot) + Math.sin(t * .2 + u.phase) * .6;
        u.heat = damp(u.heat, pointer.active ? Math.max(0, 1 - Math.abs(px - x) / 2.4) * energy : 0, 4, dt);
        ray.position.set(x, hh + .4, -2.5); ray.rotation.z = u.tilt + Math.sin(t * .35 + u.phase) * .06 + (pointer.active ? -pointer.x * .12 : 0);
        ray.scale.set(u.width * (1 + u.heat * .6) * k, view.height * (1.05 + drop * .25), 1);
        (ray.material as THREE.MeshBasicMaterial).opacity = Math.min(1, entrance) * (.11 + Math.sin(t * .9 + u.phase) * .03 + kickGlow * .09 * drop + u.heat * .22);
      });

      // Herói entra subindo e encara o gesto.
      entrance = Math.min(1.4, entrance + dt * .7);
      const ease = 1 - Math.pow(1 - Math.min(1, entrance), 3);
      heroRoot.position.set(hw - hero.width * .55 - (compact ? .1 : .5), -hh + (compact ? 1.25 : .15) - (1 - ease) * 2.5, .5);
      hero.group.rotation.y = damp(hero.group.rotation.y, (pointer.active ? pointer.x * .45 : Math.sin(t * .4) * .15) - .2, 3, dt);
      hero.group.rotation.z = damp(hero.group.rotation.z, pointer.active ? -pointer.x * .06 : 0, 3, dt);
      hero.group.position.y = Math.sin(t * 1.6) * .03;
      phoneGlow.forEach((g, i) => { g.material.opacity = .45 + kickGlow * .45 + Math.sin(t * 3 + i) * .08; });
      bladeGlow.material.opacity = .4 + energy * .4 + kickGlow * .3;
      groundGlow.material.opacity = .2 + kickGlow * .15;

      // Feixe sai da ponta da espada e mira um pouco para onde o gesto aponta.
      hero.group.updateWorldMatrix(true, false);
      tip.copy(tipLocal).applyMatrix4(hero.group.matrixWorld);
      swordLight.position.copy(tip); swordLight.intensity = 4 + energy * 6 + kickGlow * 5 * drop;
      beam.position.copy(tip);
      beam.rotation.z = damp(beam.rotation.z, pointer.active ? THREE.MathUtils.clamp(Math.atan2(-(px - tip.x), Math.max(py - tip.y, 1.5)), -.5, .5) : Math.sin(t * .5) * .05, 3, dt);
      const beamLen = (hh - tip.y + 2) / Math.max(Math.cos(beam.rotation.z), .5), grow = Math.min(1, Math.max(0, entrance - .3) * 1.6);
      const flare = 1 + Math.exp(-(now - pulse.dropAt) / 900) * 2.4;
      [beamOuter, beamCore, beamSky].forEach(layer => {
        layer.scale.set(layer.userData.width * k * (1 + energy * .5 + kickGlow * .35 * drop) * (layer === beamCore ? 1 : flare * .7 + .3), beamLen * grow, 1);
        (layer.material as THREE.MeshBasicMaterial).opacity = layer.userData.base * (.75 + energy * .4 + kickGlow * .3);
      });
      tipFlare.scale.setScalar((.9 + energy * .8 + kickGlow * .6) * k * flare);
      if (pulse.dropAt > dropSeen) { dropSeen = pulse.dropAt; chime(kit.audio(), 1760, .03); for (let i = 0; i < 90; i++) sparks.emit(tip.clone(), new THREE.Vector3(rand(-3, 3), rand(-1, 4), rand(-1, 1)), Math.random() < .6 ? LIME : DIAMOND, rand(.8, 1.8)); }

      // Partículas de encantamento: na lâmina sempre, no gesto quando ele se move.
      sparkle += dt * (10 + energy * 70);
      while (sparkle > 1) {
        sparkle--;
        const along = hero.at(15, Math.floor(rand(1, 10))).applyMatrix4(hero.group.matrixWorld);
        sparks.emit(along.add(new THREE.Vector3(rand(-.08, .08), 0, .1)), new THREE.Vector3(rand(-.3, .3), rand(.2, .9), rand(-.2, .2)), Math.random() < .55 ? LIME : DIAMOND, rand(.6, 1.4));
        if (pointer.active && moved > .002) sparks.emit(new THREE.Vector3(px + rand(-.12, .12), py + rand(-.12, .12), .8), new THREE.Vector3(rand(-.7, .7), rand(-.2, 1), rand(-.3, .3)), Math.random() < .7 ? LIME : GOLD, rand(.5, 1.2));
      }
      sparks.update(dt, -.15, .97);

      // Orbes de XP sobem girando; cada camada desliza num ritmo para o paralaxe.
      orbLayers.forEach(({points, list, pos, depth}, layer) => {
        const w = world(depth), par = (layer + 1) * .25;
        list.forEach((o, i) => {
          o.y += o.rise * dt * (.08 + drop * .05) * (kit.reduced ? .4 : 1); if (o.y > .62) { o.y = -.62; o.x = rand(-.5, .5); }
          o.a += o.spin * dt;
          pos[i * 3] = o.x * w.hw * 2.1 + Math.cos(o.a) * o.r - pointer.x * par; pos[i * 3 + 1] = o.y * w.hh * 2.1 + Math.sin(o.a * 1.7) * .05 - pointer.y * par * .5; pos[i * 3 + 2] = depth + Math.sin(o.a) * o.r;
        });
        points.geometry.attributes.position.needsUpdate = true;
        (points.material as THREE.PointsMaterial).opacity = Math.min(1, entrance * 1.5) * ((.9 - layer * .2) * (.85 + kickGlow * .15));
      });

      crystalData.forEach((c, i) => {
        c.y += c.rise * dt * .06; if (c.y > .62) { c.y = -.62; c.x = rand(-.5, .5); }
        c.rot.x += dt * c.spin * .6; c.rot.y += dt * c.spin;
        const w = world(c.z), par = (1 - c.z) * .06;
        q.setFromEuler(c.rot); sc.setScalar(c.s * (1 + kickGlow * .12));
        m4.compose(aim.set(c.x * w.hw * 2.1 - pointer.x * par, c.y * w.hh * 2.1 - pointer.y * par * .5, c.z), q, sc);
        crystals.setMatrixAt(i, m4);
      });
      crystals.instanceMatrix.needsUpdate = true;

      // Dragão cruza o horizonte a cada ~18 s, batendo asas e deixando rastro.
      const dw = world(dragon.position.z);
      dragonT += dt / 18; if (dragonT > 1) dragonT = 0;
      dragon.position.x = THREE.MathUtils.lerp(-dw.hw - 4, dw.hw + 4, dragonT);
      dragon.position.y = dw.hh * .62 + Math.sin(t * .8) * .6;
      const flap = Math.sin(t * 4.2);
      wings.forEach((wing, i) => { wing.rotation.x = (i ? -1 : 1) * (.15 + flap * .7); });
      tail.forEach((seg, i) => { seg.position.y = Math.sin(t * 3 - i * .6) * .12 * i; });
      dragon.rotation.z = Math.cos(t * .8) * .06;
      if (Math.random() < .8) dragonTrail.emit(new THREE.Vector3(dragon.position.x - 3.5 * dragon.scale.x, dragon.position.y, dragon.position.z), new THREE.Vector3(rand(-.6, -.1), rand(-.3, .2), 0), Math.random() < .5 ? GOLD : LIME, rand(1, 2.4));
      dragonTrail.update(dt, .05, .99);

      // Torre na borda esquerda, ao fundo; a bandeira lime tremula.
      const tw = world(tower.position.z);
      tower.position.x = -tw.hw + (compact ? 1.2 : 2.4); tower.position.y = -tw.hh - (compact ? 1.5 : .4);
      tower.scale.setScalar(compact ? .6 : 1);
      const fp = flag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fp.count; i++) { const x = fp.getX(i); fp.setZ(i, Math.sin(t * 5 + x * 6) * x * .25); }
      fp.needsUpdate = true;
      towerHalo.material.opacity = .14 + kickGlow * .12;

      // Roteiro: placa de homenagem, troféu e a fala no primeiro drop.
      if (!plaqueShown && t > 2.2) { plaqueShown = true; kit.plaque({kicker: 'Era de Ouro · 2015', text: 'Fala aí galera! Em homenagem à Era de Ouro do AuthenticGames (2015)', signature: 'Troféu lendário: Oscar do Minecraft BR · Authentic'}); }
      if (!unlocked && t > 4) { unlocked = true; kit.unlock(); }
      if (!plaqueHidden && t > 24) { plaqueHidden = true; kit.plaque(null); }
      if (said === 0 && pulse.section === 'drop') { said = 1; kit.say('Ergue a espada, galera. O brilho é de quem estava lá em 2015.'); }
    },
  };
};

export default authentic;
