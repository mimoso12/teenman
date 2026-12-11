import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {GOLD,LIME,canvasTexture,chime,damp,glowSprite,particles,rand,tick,type SceneFactory} from './kit';

// Mega Slide — um escorregador gigante de blocos de plástico cruza o /feed na diagonal.
// Um bonequinho de blocos desce comemorando enquanto chovem tacos; o usuário guia com o mouse
// ou o dedo para pegar o almoço no caminho. Visual próprio da Apollux, no espírito dos jogos de
// escorregador: blocos com pinos, cores primárias e um final com splash lime.

const PALETTE = ['#E8382F', '#1F6FEB', '#F6C21C', '#22B455', '#FF8A1F'].map(c => new THREE.Color(c));
const UP = new THREE.Vector3(0, 1, 0);

/** Textura de pinos: base clara (a cor vem da instância) com pinos em relevo, luz no canto de cima. */
function studTexture(cols: number, rows: number) {
  const cell = 128;
  const texture = canvasTexture(cols * cell, rows * cell, c => {
    c.fillStyle = '#ececec'; c.fillRect(0, 0, cols * cell, rows * cell);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const cx = x * cell + cell / 2, cy = y * cell + cell / 2;
      // Sombra projetada, anel de borda, topo em degradê e reflexo especular: o pino lê nítido até de longe.
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(cx + 7, cy + 9, 38, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#bdbdbd'; c.beginPath(); c.arc(cx, cy, 38, 0, Math.PI * 2); c.fill();
      const g = c.createRadialGradient(cx - 14, cy - 14, 3, cx, cy, 34);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.6, '#f4f4f4'); g.addColorStop(1, '#d6d6d6');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 33, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, 25, Math.PI * 1.08, Math.PI * 1.55); c.stroke();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(cx - 13, cy - 14, 5, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 4; c.strokeRect(2, 2, cols * cell - 4, rows * cell - 4);
  });
  texture.anisotropy = 16; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

const pickOf = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

// Taco ---------------------------------------------------------------------------------------
/** Prepara uma peça para a fusão: sem índice, sem uv, cor por vértice com leve variação. */
function painted(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, jitter = .06) {
  const flat = geo.index ? geo.toNonIndexed() : geo; if (flat !== geo) geo.dispose();
  flat.deleteAttribute('uv'); if (!flat.attributes.normal) flat.computeVertexNormals();
  const base = new THREE.Color(color), n = flat.attributes.position.count, col = new Float32Array(n * 3), tmp = new THREE.Color();
  for (let i = 0; i < n; i++) { tmp.copy(base).offsetHSL(0, 0, rand(-jitter, jitter)); col.set([tmp.r, tmp.g, tmp.b], i * 3); }
  flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return flat;
}

/** Tortilla dobrada em U, com recheio de carne, alface, tomate e queijo: uma geometria só. */
function tacoGeometry() {
  const R = .55, a = .26, nu = 36, nv = 16;
  const rimAngle = (u: number) => Math.max(.12, Math.sqrt(Math.max(0, 1 - u * u))) * Math.PI / 2;
  const shellAt = (u: number, v: number) => { const th = v * rimAngle(u); return new THREE.Vector3(u * R, a * (1 - Math.cos(th)) * 2, a * Math.sin(th)); };
  const rimY = (u: number) => a * (1 - Math.cos(rimAngle(u))) * 2;

  const pos: number[] = [], col: number[] = [], index: number[] = [];
  const golden = new THREE.Color('#E8B04A'), toast = new THREE.Color('#B9772A'), tmp = new THREE.Color();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu * 2 - 1, v = j / nv * 2 - 1, p = shellAt(u * .98, v);
    pos.push(p.x, p.y, p.z);
    const spot = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453, s = spot - Math.floor(spot);
    const edge = Math.abs(v) > .85 || Math.abs(u) > .9, grill = Math.abs(Math.sin(u * 18)) > .94 && Math.abs(v) < .7;
    tmp.copy(golden).lerp(toast, edge ? .55 : grill ? .42 : s > .82 ? .5 : s * .15); col.push(tmp.r, tmp.g, tmp.b);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const k = i * (nv + 1) + j; index.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2);
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shell.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  shell.setIndex(index); shell.computeVertexNormals();
  const parts: THREE.BufferGeometry[] = [shell.toNonIndexed()]; shell.dispose();

  const place = (geo: THREE.BufferGeometry, color: string, u: number, lift: number, z: number, jitter = .06) => {
    geo.rotateX(rand(0, Math.PI)); geo.rotateY(rand(0, Math.PI)); geo.rotateZ(rand(-.5, .5));
    geo.translate(u * R, rimY(u) * lift, z);
    parts.push(painted(geo, color, jitter));
  };
  // Carne moída em grumos, alface em fitas que transbordam, cubos de tomate, queijo ralado e creme.
  for (let i = 0; i < 14; i++) { const u = rand(-.66, .66); place(new THREE.IcosahedronGeometry(rand(.05, .085), 1), pickOf(['#5E3218', '#6B3A1E', '#82461F']), u, rand(.66, .9), rand(-.1, .1)); }
  for (let i = 0; i < 18; i++) { const u = rand(-.72, .72); place(new THREE.BoxGeometry(rand(.1, .18), .02, rand(.06, .12)), pickOf(['#4FAE34', '#5DBB3A', '#8BD650', '#B4E57A']), u, rand(.95, 1.2), rand(-.24, .24), .06); }
  for (let i = 0; i < 9; i++) { const u = rand(-.58, .58); place(new THREE.BoxGeometry(.07, .06, .07), i % 3 ? '#E23B2E' : '#F0584A', u, rand(.95, 1.1), rand(-.14, .14)); }
  for (let i = 0; i < 16; i++) { const u = rand(-.64, .64); place(new THREE.BoxGeometry(.15, .016, .024), i % 2 ? '#FFC22E' : '#FFB01F', u, rand(1.02, 1.18), rand(-.16, .16), .04); }
  for (let i = 0; i < 4; i++) { const u = rand(-.4, .4); place(new THREE.SphereGeometry(.05, 8, 6), '#FFF8EC', u, rand(1.06, 1.14), rand(-.06, .06), .02); }

  const merged = mergeGeometries(parts) ?? parts[0];
  parts.forEach(p => { if (p !== merged) p.dispose(); });
  merged.translate(0, -.22, 0);
  return merged;
}

// Bonequinho ---------------------------------------------------------------------------------
function faceTexture() {
  return canvasTexture(256, 256, c => {
    c.clearRect(0, 0, 256, 256); c.fillStyle = '#111111';
    c.beginPath(); c.ellipse(92, 104, 13, 22, 0, 0, Math.PI * 2); c.ellipse(164, 104, 13, 22, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#111111'; c.lineWidth = 13; c.lineCap = 'round';
    c.beginPath(); c.arc(128, 128, 58, Math.PI * .2, Math.PI * .8); c.stroke();
  });
}

type Avatar = {root: THREE.Group; body: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Mesh; legR: THREE.Mesh};
function avatar(plastic: (color: string) => THREE.MeshStandardMaterial): Avatar {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const yellow = plastic('#F5CD30'), blue = plastic('#2156E0'), green = plastic('#3DA34A');
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1, 1, .5), blue); torso.position.y = .5; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.42, 32, 20), yellow); head.scale.set(1.08, .98, 1.02); head.position.y = 1.43; body.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.16, .18, .12, 16), yellow); neck.position.y = 1.05; body.add(neck);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.43, 24, 12, Math.PI / 2 - .62, 1.24, Math.PI / 2 - .55, 1.1),
    new THREE.MeshStandardMaterial({map: faceTexture(), transparent: true, roughness: .4, polygonOffset: true, polygonOffsetFactor: -2}));
  face.scale.copy(head.scale); face.position.copy(head.position); body.add(face);
  const limb = () => { const geo = new THREE.BoxGeometry(.48, 1, .48); geo.translate(0, -.5, 0); return geo; };
  const arm = (side: number) => { const g = new THREE.Group(); g.position.set(side * .74, .96, 0); g.add(new THREE.Mesh(limb(), yellow)); body.add(g); return g; };
  const legL = new THREE.Mesh(limb(), green), legR = new THREE.Mesh(limb(), green);
  legL.position.set(-.25, .02, 0); legR.position.set(.25, .02, 0); legL.rotation.x = legR.rotation.x = -Math.PI / 2 + .1;
  body.add(legL, legR);
  return {root, body, armL: arm(-1), armR: arm(1), legL, legR};
}

// Cena ---------------------------------------------------------------------------------------
const megaSlide: SceneFactory = kit => {
  const {scene, camera, renderer, pointer} = kit;
  const k = kit.compact ? .78 : 1, far = kit.compact ? 1.2 : 1;
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environment = env;
  const hemi = new THREE.HemisphereLight('#dff3ff', '#3a3a3a', 1.2), sun = new THREE.DirectionalLight('#fff1c9', 2.6);
  sun.position.set(9, 14, 4); scene.add(hemi, sun);
  camera.position.set(0, 9, 12); camera.lookAt(0, 0, -6); camera.updateMatrixWorld(); camera.updateProjectionMatrix();

  const plastic = (color: string, map: THREE.Texture | null = null) => new THREE.MeshStandardMaterial({color, map, roughness: .3, metalness: 0, envMapIntensity: .55});

  // Escorregador: piso com pinos, trilhos laterais e pinos de verdade em cima dos trilhos.
  const SEG = kit.compact ? 56 : 72, WIDTH = 2.5 * k;
  const FLOOR_STUDS = 5, STUDS = 4 + FLOOR_STUDS;
  const floorMap = studTexture(1, FLOOR_STUDS), padMap = studTexture(6, 6);
  const floorGeo = new THREE.BoxGeometry(1, .2, WIDTH), railGeo = new THREE.BoxGeometry(1, .34, .2 * k), studGeo = new THREE.CylinderGeometry(.075 * k, .075 * k, .07, 12);
  const floors = new THREE.InstancedMesh(floorGeo, plastic('#ffffff', floorMap), SEG);
  const rails = new THREE.InstancedMesh(railGeo, plastic('#ffffff'), SEG * 2);
  const studs = new THREE.InstancedMesh(studGeo, new THREE.MeshStandardMaterial({color: '#ffffff', roughness: .16, metalness: 0, envMapIntensity: .9}), SEG * STUDS);
  [floors, rails, studs].forEach(m => { m.frustumCulled = false; scene.add(m); });
  for (let i = 0; i < SEG; i++) {
    const c = PALETTE[Math.floor(i / 5) % PALETTE.length], rail = c.clone().offsetHSL(0, 0, -.08);
    floors.setColorAt(i, c); rails.setColorAt(i * 2, rail); rails.setColorAt(i * 2 + 1, rail);
    for (let s = 0; s < STUDS; s++) studs.setColorAt(i * STUDS + s, s < 4 ? rail : c);
  }
  // Pista de pouso lime no fim, com pinos.
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.4 * k, .3, 2.4 * k), plastic('#D4FF00', padMap)); scene.add(pad);

  type Seg = {pos: THREE.Vector3; quat: THREE.Quaternion; len: number; T: THREE.Vector3; N: THREE.Vector3; L: THREE.Vector3};
  let curve: THREE.CatmullRomCurve3, segs: Seg[] = [], builtAspect = 0;
  const frame = (u: number) => {
    const p = curve.getPointAt(u), T = curve.getTangentAt(u).normalize();
    const L = new THREE.Vector3().crossVectors(T, UP).normalize(), N = new THREE.Vector3().crossVectors(L, T).normalize();
    return {p, T, L, N};
  };
  const onRay = (sx: number, sy: number, d: number) => {
    const dir = new THREE.Vector3(sx, sy, .5).unproject(camera).sub(camera.position).normalize();
    return camera.position.clone().addScaledVector(dir, d * far);
  };
  /** Ponto da tela (NDC) levado até a altura y do mundo: a descida fica garantida em qualquer proporção. */
  const atHeight = (sx: number, sy: number, y: number) => {
    const dir = new THREE.Vector3(sx, sy, .5).unproject(camera).sub(camera.position).normalize();
    return camera.position.clone().addScaledVector(dir, (y - camera.position.y) / Math.min(-.02, dir.y));
  };
  function build() {
    builtAspect = camera.aspect;
    const pts: [number, number, number][] = kit.compact
      ? [[-.95, .7, 6.5], [-.7, .5, 5.4], [-.45, .32, 4.3], [-.2, .12, 3.1], [-.02, .04, 2.7], [.18, -.12, 1.8], [.36, -.3, .9], [.52, -.46, .2], [.62, -.58, -.2]]
      : [[-.92, .74, 6.5], [-.72, .54, 5.4], [-.5, .38, 4.3], [-.3, .16, 3.1], [-.12, .08, 2.7], [.08, -.08, 1.8], [.28, -.28, .9], [.48, -.44, .2], [.64, -.56, -.2]];
    curve = new THREE.CatmullRomCurve3(pts.map(([x, y, h]) => atHeight(x, y, h)), false, 'centripetal');
    segs = [];
    const basis = new THREE.Matrix4();
    for (let i = 0; i < SEG; i++) {
      const a = curve.getPointAt(i / SEG), b = curve.getPointAt((i + 1) / SEG), f = frame((i + .5) / SEG);
      basis.makeBasis(f.T, f.N, f.L);
      segs.push({pos: f.p, quat: new THREE.Quaternion().setFromRotationMatrix(basis), len: a.distanceTo(b), T: f.T, N: f.N, L: f.L});
    }
    const end = frame(1);
    pad.position.copy(end.p).addScaledVector(end.T.clone().setY(0).normalize(), 1.7 * k).addScaledVector(UP, -.12);
    pad.rotation.set(0, Math.atan2(end.T.x, end.T.z), 0);
  }
  build();

  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), at = new THREE.Vector3(), q = new THREE.Quaternion();
  function placeSlide(grow: (i: number) => number) {
    segs.forEach((s, i) => {
      const g = grow(i);
      m4.compose(s.pos, s.quat, sc.set(s.len * 1.06 * g, g, g)); floors.setMatrixAt(i, m4);
      [-1, 1].forEach((side, r) => {
        at.copy(s.pos).addScaledVector(s.L, side * WIDTH / 2).addScaledVector(s.N, .12 * g);
        m4.compose(at, s.quat, sc.set(s.len * 1.06 * g, g, g)); rails.setMatrixAt(i * 2 + r, m4);
        [-.25, .25].forEach((off, o) => {
          const p = at.clone().addScaledVector(s.N, .205 * g).addScaledVector(s.T, off * s.len);
          q.setFromUnitVectors(UP, s.N); m4.compose(p, q, sc.setScalar(g)); studs.setMatrixAt(i * STUDS + r * 2 + o, m4);
        });
      });
      // Pinos de verdade no piso, alinhados com os da textura.
      q.setFromUnitVectors(UP, s.N);
      for (let j = 0; j < FLOOR_STUDS; j++) {
        const p = s.pos.clone().addScaledVector(s.L, ((j + .5) / FLOOR_STUDS - .5) * WIDTH).addScaledVector(s.N, .135 * g);
        m4.compose(p, q, sc.set(1.5 * g, g, 1.5 * g)); studs.setMatrixAt(i * STUDS + 4 + j, m4);
      }
    });
    floors.instanceMatrix.needsUpdate = rails.instanceMatrix.needsUpdate = studs.instanceMatrix.needsUpdate = true;
  }
  const easeBack = (x: number) => { if (x <= 0) return 0; if (x >= 1) return 1; const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  // Céu ensolarado de blocos: sol de pixels e nuvens voxel que atravessam o topo, sem tampar o feed.
  const sunBlocks = new THREE.Group(), cube = new THREE.BoxGeometry(1, 1, 1);
  const sunMat = new THREE.MeshStandardMaterial({color: '#FFD23F', emissive: '#FFB000', emissiveIntensity: .75, roughness: .4});
  const sunCore = new THREE.MeshStandardMaterial({color: '#FFF3B0', emissive: '#FFE27A', emissiveIntensity: .9, roughness: .4});
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
    if (x * x + y * y > 11) continue;
    const b = new THREE.Mesh(cube, x * x + y * y < 4 ? sunCore : sunMat); b.position.set(x, y, (x + y) % 2 ? .15 : 0); sunBlocks.add(b);
  }
  [[0, 5], [0, -5], [5, 0], [-5, 0], [3.8, 3.8], [-3.8, 3.8], [3.8, -3.8], [-3.8, -3.8]].forEach(([x, y]) => { const ray = new THREE.Mesh(cube, sunMat); ray.position.set(x, y, 0); ray.scale.setScalar(.8); sunBlocks.add(ray); });
  sunBlocks.add(glowSprite('#FFE9A0', 18, .45), glowSprite(GOLD, 9, .5));
  sunBlocks.scale.setScalar(.34 * k); scene.add(sunBlocks);
  const cloudMat = new THREE.MeshStandardMaterial({color: '#ffffff', emissive: '#dff3ff', emissiveIntensity: .18, roughness: .85});
  type Cloud = {group: THREE.Group; sx: number; sy: number; d: number; speed: number};
  const clouds: Cloud[] = Array.from({length: kit.compact ? 4 : 6}, (_, i) => {
    const group = new THREE.Group(), w = 3 + Math.floor(rand(0, 3));
    for (let x = 0; x < w; x++) for (let z = 0; z < 2; z++) { const b = new THREE.Mesh(cube, cloudMat); b.position.set(x - w / 2, 0, z); group.add(b); }
    for (let x = 1; x < w - 1; x++) { const b = new THREE.Mesh(cube, cloudMat); b.position.set(x - w / 2 + rand(-.3, .3), 1, .5); group.add(b); }
    group.scale.setScalar(rand(.55, .9) * k); scene.add(group);
    return {group, sx: -1.3 + i * (2.6 / (kit.compact ? 4 : 6)) + rand(-.1, .1), sy: rand(.62, .95), d: rand(26, 40), speed: rand(.01, .025)};
  });

  // Bonequinho.
  const hero = avatar(c => plastic(c)); hero.root.scale.setScalar(.95 * k); scene.add(hero.root);

  // Chuva de tacos: uma geometria, um draw call.
  const TACOS = kit.compact ? 24 : 40;
  const tacoGeo = tacoGeometry();
  const tacoMesh = new THREE.InstancedMesh(tacoGeo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .62, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .5}), TACOS);
  tacoMesh.frustumCulled = false; scene.add(tacoMesh);
  type Taco = {floor: number; pos: THREE.Vector3; fall: number; drift: number; axis: THREE.Vector3; spin: number; angle: number; size: number; pop: number};
  const tacos: Taco[] = Array.from({length: TACOS}, () => ({floor: -99, pos: new THREE.Vector3(), fall: 1, drift: 0, axis: new THREE.Vector3(0, 1, 0), spin: 1, angle: 0, size: 1, pop: 0}));

  const sparks = particles(520, .16 * k), trail = particles(260, .09 * k);
  scene.add(sparks.points, trail.points);

  let u = 0, v = 2, lat = 0, latVel = 0, caught = 0, peak = 0, elapsed = 0, buildDone = false;
  let phase: 'build' | 'ride' | 'land' | 'party' = 'build', phaseAt = 0, statsAt = 0, lastStats = '';
  const timers: number[] = [];
  const later = (ms: number, fn: () => void) => { timers.push(window.setTimeout(fn, ms)); };
  const kmh = () => Math.round(v * 28);

  function spawn(t: Taco, fresh: boolean) {
    const nearPath = Math.random() < (phase === 'ride' || phase === 'build' ? .6 : .15);
    if (nearPath) {
      const f = frame(Math.min(.98, u + rand(.06, .42)));
      t.pos.copy(f.p).addScaledVector(f.L, rand(-.5, .5) * WIDTH).addScaledVector(UP, rand(2.6, 6.5) + (fresh ? 0 : rand(0, 2)));
      // Passou do escorregador sem ser pego: some logo abaixo da pista, sem empilhar no feed.
      t.floor = f.p.y - 1.6;
    } else {
      t.pos.copy(onRay(rand(-1, 1), fresh ? rand(.95, 1.25) : rand(-.2, 1.2), rand(9, 30))); t.floor = -99;
    }
    t.fall = rand(.9, 1.8); t.drift = rand(-.25, .25); t.axis.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
    t.spin = rand(1.2, 3.2) * (Math.random() < .5 ? -1 : 1); t.angle = rand(0, 6.28); t.size = rand(.62, .82) * k; t.pop = 0;
  }
  tacos.forEach(t => spawn(t, false));

  const stats = (force = false) => {
    const speed = kmh(), text = `${speed}|${caught}`;
    if (!force && text === lastStats) return; lastStats = text;
    kit.stats([{label: 'Velocidade', value: `${speed} km/h`, meter: Math.min(1, v / 5.2)}, {label: 'Tacos', value: String(caught)}]);
  };

  function restart() {
    timers.splice(0).forEach(id => window.clearTimeout(id));
    u = 0; v = 2; lat = 0; caught = 0; peak = 0; phase = 'ride'; phaseAt = elapsed;
    kit.plaque(null); kit.setAction(null); stats(true);
    kit.say('Mais uma volta! Guia pelos lados e enche a barriga de tacos.', 'ai');
  }

  kit.hint('Mova o mouse ou o dedo para guiar o bonequinho e pegar tacos.');
  kit.say(`Mega Slide liberado: ${SEG} blocos de queda livre e o céu servindo o almoço.`, 'ai');

  const ndcA = new THREE.Vector3(), ndcB = new THREE.Vector3(), chest = new THREE.Vector3(), fwd = new THREE.Vector3(), side = new THREE.Vector3(), basis = new THREE.Matrix4();
  const tacoQ = new THREE.Quaternion(), tacoS = new THREE.Vector3();

  function poseHero(p: THREE.Vector3, T: THREE.Vector3, N: THREE.Vector3, t: number, cheer: number) {
    // Olha ladeira abaixo, girado 3/4 para a câmera, para o sorriso aparecer.
    const toCam = camera.position.clone().sub(p).normalize();
    fwd.copy(T).multiplyScalar(.4).addScaledVector(toCam, .6); fwd.addScaledVector(N, -fwd.dot(N)).normalize();
    side.crossVectors(N, fwd).normalize();
    basis.makeBasis(side, N, fwd); hero.root.quaternion.setFromRotationMatrix(basis); hero.root.position.copy(p);
    const wave = Math.sin(t * 9) * .22 * cheer;
    hero.armL.rotation.z = -(Math.PI - .38) + wave; hero.armR.rotation.z = Math.PI - .38 - wave;
    hero.armL.rotation.x = hero.armR.rotation.x = Math.sin(t * 4.5) * .12;
  }

  return {
    update(t, dt) {
      elapsed = t;
      if (Math.abs(camera.aspect - builtAspect) > .03) { build(); buildDone = false; }

      // O escorregador se monta bloco a bloco, de cima para baixo.
      if (!buildDone) {
        const span = phase === 'build' ? t : 99;
        placeSlide(i => easeBack((span - .15 - i * .018) / .32));
        if (span > SEG * .018 + .6) buildDone = true;
        pad.scale.setScalar(easeBack((span - SEG * .018) / .4) || .0001);
      }
      if (phase === 'build' && t > SEG * .018 + .25) { phase = 'ride'; phaseAt = t; stats(true); }

      // Direção: o ponteiro é projetado na largura do escorregador; no celular, o giroscópio ajuda.
      if (phase === 'build' || phase === 'ride') {
        const f = frame(Math.min(u, 1));
        ndcA.copy(f.p).project(camera); ndcB.copy(f.p).add(f.L).project(camera);
        const dx = (ndcB.x - ndcA.x) * camera.aspect, dy = ndcB.y - ndcA.y, len2 = dx * dx + dy * dy || 1;
        const limit = WIDTH / 2 - .5 * k;
        let target = pointer.active ? ((pointer.x - ndcA.x) * camera.aspect * dx + (pointer.y - ndcA.y) * dy) / len2 : pointer.tiltX * limit;
        target = THREE.MathUtils.clamp(target, -limit, limit);
        const prev = lat; lat = damp(lat, target, 7, dt); latVel = damp(latVel, (lat - prev) / Math.max(dt, 1e-3), 8, dt);

        if (phase === 'ride') {
          const slope = Math.max(-.2, -f.T.y);
          // Velocidade em escala de jogo; a descida dura ~10 s em qualquer tela.
          v = THREE.MathUtils.clamp(v + (3.8 * slope - .16 * v) * dt, 1.8, 5.2);
          u += v / 40 * dt; peak = Math.max(peak, kmh());
          if (t - statsAt > .1) { statsAt = t; stats(); }
          for (let n = 0; n < 2; n++) if (Math.random() < v * dt * 9) trail.emit(f.p.clone().addScaledVector(f.L, lat + rand(-.3, .3) * k).addScaledVector(f.N, .15), f.T.clone().multiplyScalar(-v * .4).addScaledVector(UP, rand(.2, .7)), v > 4 ? LIME : new THREE.Color('#ffffff'), .6);
          if (u >= 1) {
            u = 1; phase = 'land'; phaseAt = t;
            const end = frame(1);
            for (let i = 0; i < 220; i++) sparks.emit(end.p.clone().addScaledVector(end.T, .9), new THREE.Vector3(rand(-3.4, 3.4), rand(2.5, 7.5), rand(-3.4, 3.4)).addScaledVector(end.T, 1.6), Math.random() < .82 ? LIME : GOLD, rand(1.1, 2));
            const ctx = kit.audio(); [0, .09, .18, .3].forEach((w, i) => tick(ctx, [880, 1175, 1480, 1760][i], .06, w)); chime(ctx, 1568, .06);
            kit.stats(null);
            later(900, () => kit.plaque({kicker: 'Badge Awarded!', text: 'Chuva de Tacos · Mega Slide', signature: `${caught} ${caught === 1 ? 'taco' : 'tacos'} no caminho · pico de ${peak} km/h`, badge: true}));
            later(5600, () => { kit.plaque(null); kit.unlock(); });
            later(6200, () => {
              kit.say(caught >= 15 ? `${caught} tacos! Isso não é escorregador, é rodízio.` : caught > 0 ? `${caught} tacos no bucho. Dá pra bater esse recorde.` : 'Nenhum taco? A chuva não para, tenta de novo.', 'ai');
              kit.setAction({label: 'Descer de novo', run: restart});
            });
          }
        }
        const pose = frame(Math.min(u, 1));
        const p = pose.p.clone().addScaledVector(pose.L, lat).addScaledVector(pose.N, .1 + Math.abs(Math.sin(t * 14)) * .02 * v / 6);
        poseHero(p, pose.T, pose.N, t, 1);
        hero.body.rotation.z = THREE.MathUtils.clamp(-latVel * .12, -.45, .45);
        hero.body.rotation.x = -.42 - Math.min(.12, v * .03);
      } else {
        // Sai do escorregador, pousa na pista lime e comemora pulando.
        const end = frame(1), s = Math.min(1, (t - phaseAt) / .7), flat = end.T.clone().setY(0).normalize();
        const hop = phase === 'land' ? Math.sin(s * Math.PI) * 1.1 : Math.abs(Math.sin((t - phaseAt) * 5)) * .32;
        const p = end.p.clone().addScaledVector(end.L, lat * (1 - s)).addScaledVector(flat, 1.7 * k * s).addScaledVector(UP, hop + .06 * s);
        const N = end.N.clone().lerp(UP, s).normalize(), T = end.T.clone().lerp(flat, s).normalize();
        poseHero(p, T, N, t, 1.4);
        hero.body.rotation.z = damp(hero.body.rotation.z, 0, 6, dt); hero.body.rotation.x = damp(hero.body.rotation.x, -.3, 6, dt);
        hero.legL.rotation.x = hero.legR.rotation.x = -Math.PI / 2 + .1 + (Math.PI / 2 - .1) * s;
        if (phase === 'land' && s >= 1) { phase = 'party'; phaseAt = t; }
      }
      if (phase === 'ride' || phase === 'build') hero.legL.rotation.x = hero.legR.rotation.x = -Math.PI / 2 + .1;

      // Tacos caem girando; perto do bonequinho, viram ponto.
      chest.copy(hero.root.position).addScaledVector(hero.root.up.clone().applyQuaternion(hero.root.quaternion), .75 * k);
      const floorY = Math.min(curve.getPointAt(1).y, pad.position.y) - 5;
      tacos.forEach((taco, i) => {
        taco.pos.y -= taco.fall * dt; taco.pos.x += taco.drift * dt; taco.angle += taco.spin * dt;
        if (taco.pop > 0) { taco.pop -= dt * 4; if (taco.pop <= 0) spawn(taco, true); }
        else if (phase === 'ride' && taco.pos.distanceTo(chest) < 1.15 * k) {
          caught++; taco.pop = 1; v = Math.min(5.2, v + .15);
          for (let n = 0; n < 16; n++) sparks.emit(taco.pos, new THREE.Vector3(rand(-2, 2), rand(.5, 3), rand(-2, 2)), n % 3 ? GOLD : LIME, .7);
          const ctx = kit.audio(); tick(ctx, 1320 + Math.min(caught, 24) * 40, .05); tick(ctx, 1980 + Math.min(caught, 24) * 40, .035, .05);
          stats();
        } else if (taco.pos.y < Math.max(floorY, taco.floor)) spawn(taco, true);
        const grow = taco.pop > 0 ? taco.pop * 1.4 : 1;
        tacoQ.setFromAxisAngle(taco.axis, taco.angle);
        m4.compose(taco.pos, tacoQ, tacoS.setScalar(taco.size * grow)); tacoMesh.setMatrixAt(i, m4);
      });
      tacoMesh.instanceMatrix.needsUpdate = true;
      sunBlocks.position.copy(onRay(kit.compact ? .62 : .8, kit.compact ? .7 : .76, 38)); sunBlocks.lookAt(camera.position); sunBlocks.rotateZ(t * .15);
      clouds.forEach(cloud => { cloud.sx += cloud.speed * dt; if (cloud.sx > 1.4) cloud.sx = -1.4; cloud.group.position.copy(onRay(cloud.sx, cloud.sy, cloud.d)); cloud.group.lookAt(camera.position); });
      sparks.update(dt, 6.5, .97); trail.update(dt, 1.2, .95);
    },
    dispose() {
      timers.forEach(id => window.clearTimeout(id));
      kit.stats(null);
      scene.environment = null; env.dispose(); pmrem.dispose();
      camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0);
    },
  };
};

export default megaSlide;
