import * as THREE from 'three';
import {canvasTexture,glowSprite} from './kit';

// Travessia no tronco — lua cheia dourada ao fundo e um tronco cruzando o meio da tela, por onde
// um suricato (na frente, gingando em pé), um javali (no meio) e um leãozinho (atrás, com a juba
// crescendo durante a travessia) andam de um lado ao outro. Silhuetas próprias, desenhadas aqui com
// formas vetoriais articuladas; a borda dourada é a lua batendo por trás.

type Mats = {fill: THREE.MeshBasicMaterial; far: THREE.MeshBasicMaterial; rim: THREE.MeshBasicMaterial; line: THREE.LineBasicMaterial; ivory: THREE.MeshBasicMaterial};

const ellipse = (cx: number, cy: number, rx: number, ry: number, rot = 0) => { const s = new THREE.Shape(); s.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, false, rot); return s; };
const poly = (points: [number, number][]) => { const s = new THREE.Shape(); s.moveTo(...points[0]); points.slice(1).forEach(p => s.lineTo(...p)); s.closePath(); return s; };
/** Cauda/membro afinando: polígono ao longo de uma curva com largura que diminui. */
function taper(points: [number, number][], w0: number, w1: number) {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))), n = 16, left: THREE.Vector2[] = [], right: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = curve.getPoint(u), tg = curve.getTangent(u), w = THREE.MathUtils.lerp(w0, w1, u) / 2, nx = -tg.y * w, ny = tg.x * w;
    left.push(new THREE.Vector2(p.x + nx, p.y + ny)); right.push(new THREE.Vector2(p.x - nx, p.y - ny));
  }
  return new THREE.Shape([...left, ...right.reverse()]);
}
function spiky(cx: number, cy: number, r: number, spikes: number, depth: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < spikes * 2; i++) { const a = i / (spikes * 2) * Math.PI * 2, rr = i % 2 ? r * (1 - depth) : r * (1 + Math.sin(i * 2.3) * .06); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  return poly(pts);
}

/** Uma peça articulada: preenchimento escuro, borda dourada deslocada (contraluz) e contorno fino. */
function piece(shapes: THREE.Shape[], mats: Mats, pivot: [number, number] = [0, 0], options: {far?: boolean; ivory?: boolean; z?: number} = {}) {
  const geo = new THREE.ShapeGeometry(shapes, 20); geo.translate(-pivot[0], -pivot[1], 0);
  const g = new THREE.Group(); g.position.set(pivot[0], pivot[1], options.z ?? 0);
  const fill = new THREE.Mesh(geo, options.ivory ? mats.ivory : options.far ? mats.far : mats.fill);
  if (!options.ivory) { const rim = new THREE.Mesh(geo, mats.rim); rim.position.set(-.016, .02, -.002); g.add(rim); }
  g.add(fill);
  shapes.forEach(shape => { const pts = shape.getPoints(20).map(p => new THREE.Vector3(p.x - pivot[0], p.y - pivot[1], .002)); g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mats.line)); });
  return g;
}

type Walker = {root: THREE.Group; update: (phase: number, grow: number) => void; offset: number};

function meerkat(m: Mats): Walker {
  const root = new THREE.Group(), hips = new THREE.Group(); root.add(hips);
  const tail = piece([taper([[-.1, .4], [-.3, .22], [-.42, .06], [-.5, .02]], .07, .015)], m, [-.1, .4], {far: true, z: -.03});
  const farLeg = piece([taper([[0, .4], [.02, .2], [.0, .02], [.08, 0]], .09, .05)], m, [0, .4], {far: true, z: -.02});
  const nearLeg = piece([taper([[0, .4], [.02, .2], [.0, .02], [.09, 0]], .1, .055)], m, [0, .4], {z: .03});
  const torso = new THREE.Group(); torso.position.set(0, .4, 0); hips.add(torso);
  const body = piece([ellipse(0, .24, .15, .3, .08)], m);
  const farArm = piece([taper([[.06, .42], [.12, .3], [.16, .2]], .06, .035)], m, [.06, .42], {far: true, z: -.01});
  const nearArm = piece([taper([[.06, .42], [.13, .3], [.18, .22]], .065, .04)], m, [.06, .42], {z: .02});
  const head = piece([ellipse(.04, .66, .12, .1, .15), poly([[.1, .7], [.27, .63], [.12, .59]]), ellipse(-.03, .75, .035, .04), poly([[0, .75], [.03, .84], [.06, .76], [.09, .82], [.1, .74]])], m, [.02, .58], {z: .01});
  torso.add(farArm, body, head, nearArm);
  hips.add(tail, farLeg, nearLeg);
  return {root, offset: 1.9, update(ph) {
    // Ginga: quadril balança, cabeça acompanha o passo, braços no contratempo.
    hips.rotation.z = Math.sin(ph) * .09; hips.position.y = Math.abs(Math.sin(ph)) * .035;
    torso.rotation.z = -Math.sin(ph) * .12; head.rotation.z = Math.sin(ph * 2) * .08;
    nearLeg.rotation.z = Math.sin(ph) * .5; farLeg.rotation.z = -Math.sin(ph) * .5;
    nearArm.rotation.z = -Math.sin(ph) * .6 - .2; farArm.rotation.z = Math.sin(ph) * .6 - .2;
    tail.rotation.z = Math.sin(ph * .5) * .15;
  }};
}

function warthog(m: Mats): Walker {
  const root = new THREE.Group(), bodyG = new THREE.Group(); root.add(bodyG);
  const leg = (x: number, far: boolean) => piece([taper([[x, .36], [x + .02, .18], [x, .02]], far ? .1 : .12, .07), ellipse(x + .01, .02, .055, .03)], m, [x, .36], {far, z: far ? -.03 : .04});
  const legs = [leg(-.4, true), leg(.36, true), leg(-.34, false), leg(.42, false)];
  const tail = piece([taper([[-.6, .66], [-.72, .8], [-.74, .94]], .035, .02), ellipse(-.74, .98, .03, .05)], m, [-.6, .66], {z: -.02});
  const body = piece([ellipse(0, .6, .6, .33), poly([[-.4, .88], [-.34, 1.02], [-.26, .9], [-.18, 1.04], [-.1, .92], [-.02, 1.05], [.06, .93], [.14, 1.03], [.22, .9], [.3, .98], [.34, .86]])], m);
  const head = new THREE.Group(); head.position.set(.55, .62, .01);
  const skull = piece([ellipse(.1, -.04, .27, .24, -.2), poly([[.2, -.12], [.48, -.2], [.5, -.02], [.24, .08]]), ellipse(.48, -.11, .06, .1), poly([[-.04, .14], [.02, .34], [.12, .16]])], m);
  const tusks = piece([taper([[.36, -.18], [.42, -.06], [.36, .02]], .045, .01), taper([[.3, -.18], [.34, -.1], [.3, -.04]], .03, .008)], m, [0, 0], {ivory: true, z: .01});
  head.add(skull, tusks);
  bodyG.add(tail, legs[0], legs[1], body, head, legs[2], legs[3]);
  return {root, offset: 0, update(ph) {
    bodyG.position.y = Math.abs(Math.sin(ph)) * .03; bodyG.rotation.z = Math.sin(ph) * .025;
    legs[0].rotation.z = Math.sin(ph + Math.PI) * .38; legs[3].rotation.z = Math.sin(ph + Math.PI) * .38;
    legs[1].rotation.z = Math.sin(ph) * .38; legs[2].rotation.z = Math.sin(ph) * .38;
    head.rotation.z = Math.sin(ph * 2) * .05; tail.rotation.z = Math.sin(ph * 3) * .3;
  }};
}

function lion(m: Mats): Walker {
  const root = new THREE.Group(), bodyG = new THREE.Group(); root.add(bodyG);
  const leg = (x: number, far: boolean) => piece([taper([[x, .46], [x + .03, .22], [x, .03]], far ? .11 : .13, .08), ellipse(x + .03, .03, .07, .035)], m, [x, .46], {far, z: far ? -.03 : .04});
  const legs = [leg(-.38, true), leg(.34, true), leg(-.32, false), leg(.4, false)];
  const tail = piece([taper([[-.5, .62], [-.72, .6], [-.86, .74], [-.88, .86]], .05, .02), ellipse(-.89, .9, .05, .06)], m, [-.5, .62], {z: -.02});
  const body = piece([ellipse(0, .56, .52, .21), ellipse(.3, .62, .2, .2)], m);
  const head = new THREE.Group(); head.position.set(.6, .82, .01);
  const mane = piece([spiky(0, 0, .3, 13, .28), spiky(-.04, -.02, .26, 11, .2)], m, [0, 0], {z: -.005});
  const skull = piece([ellipse(.02, 0, .19, .17), ellipse(.19, -.07, .11, .075), ellipse(-.07, .16, .055, .06), ellipse(.06, .17, .05, .055)], m, [0, 0], {z: .005});
  head.add(mane, skull);
  bodyG.add(tail, legs[0], legs[1], body, head, legs[2], legs[3]);
  return {root, offset: -1.9, update(ph, grow) {
    bodyG.position.y = Math.abs(Math.sin(ph)) * .03;
    legs[0].rotation.z = Math.sin(ph + Math.PI) * .42; legs[3].rotation.z = Math.sin(ph + Math.PI) * .42;
    legs[1].rotation.z = Math.sin(ph) * .42; legs[2].rotation.z = Math.sin(ph) * .42;
    head.rotation.z = Math.sin(ph * 2) * .05; tail.rotation.z = Math.sin(ph * 1.5) * .22;
    // Juba crescendo: de filhote a jovem leão ao longo da travessia.
    mane.scale.setScalar(.3 + grow * .8); (bodyG.scale as THREE.Vector3).setScalar(.82 + grow * .2);
  }};
}

export type LogWalk = {group: THREE.Group; update: (t: number, view: {width: number; height: number}, compact: boolean) => void};

export function logWalk(): LogWalk {
  const group = new THREE.Group();
  const mats: Mats = {
    fill: new THREE.MeshBasicMaterial({color: '#1A0F07', toneMapped: false}),
    far: new THREE.MeshBasicMaterial({color: '#0E0804', toneMapped: false}),
    rim: new THREE.MeshBasicMaterial({color: '#FFB84A', toneMapped: false}),
    line: new THREE.LineBasicMaterial({color: '#FFD27A', transparent: true, opacity: .75, toneMapped: false}),
    ivory: new THREE.MeshBasicMaterial({color: '#F1E2C2', toneMapped: false}),
  };

  // Lua cheia dourada com crateras suaves e halo.
  const moon = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({toneMapped: false, transparent: true, map: canvasTexture(512, 512, c => {
    const g = c.createRadialGradient(220, 220, 20, 256, 256, 256); g.addColorStop(0, '#FFF4C8'); g.addColorStop(.6, '#FFD978'); g.addColorStop(1, '#F0A93A');
    c.fillStyle = g; c.beginPath(); c.arc(256, 256, 255, 0, Math.PI * 2); c.fill();
    [[180, 200, 46], [320, 160, 30], [290, 330, 58], [170, 340, 24], [370, 270, 20], [240, 260, 16]].forEach(([x, y, r]) => { c.fillStyle = 'rgba(190,120,40,.16)'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,248,220,.12)'; c.beginPath(); c.arc(x - r * .15, y - r * .15, r * .7, 0, Math.PI * 2); c.fill(); });
  })}));
  moon.add(glowSprite('#FFC860', 3.6, .3), glowSprite('#FFE7A0', 2.4, .35), disc);
  moon.position.z = -4; group.add(moon);

  // Tronco caído atravessando a tela, levemente arqueado, com tocos de galho.
  const logGroup = new THREE.Group(); group.add(logGroup);
  let builtWidth = 0, logLeft = 0, logRight = 0, logBase = 0, arch = 0;
  const logTop = (x: number) => logBase + arch * Math.cos(((x - (logLeft + logRight) / 2) / ((logRight - logLeft) / 2)) * Math.PI / 2);
  function buildLog(view: {width: number; height: number}, compact: boolean) {
    builtWidth = view.width;
    logGroup.children.forEach(child => child.traverse(o => { const mesh = o as THREE.Mesh; mesh.geometry?.dispose?.(); }));
    logGroup.clear();
    logLeft = -view.width * .58; logRight = view.width * .58; logBase = -view.height * (compact ? .02 : .06); arch = view.height * .035;
    const thick = view.height * .045, top: [number, number][] = [], bottom: [number, number][] = [];
    for (let i = 0; i <= 40; i++) { const x = THREE.MathUtils.lerp(logLeft, logRight, i / 40), y = logTop(x); top.push([x, y + Math.sin(i * 2.7) * thick * .04]); bottom.push([x, y - thick * (1 + Math.sin(i * 1.3) * .08)]); }
    const trunk = poly([...top, ...bottom.reverse()]);
    const stub = (x: number, up: boolean, len: number) => { const y = logTop(x); return taper(up ? [[x, y - thick * .2], [x + len * .3, y + len * .6], [x + len * .55, y + len]] : [[x, y - thick * .8], [x - len * .3, y - thick - len * .5], [x - len * .45, y - thick - len]], thick * .38, thick * .12); };
    const scale = view.height;
    logGroup.add(piece([trunk, stub(-view.width * .32, true, scale * .07), stub(view.width * .18, false, scale * .06), stub(view.width * .41, true, scale * .05)], mats));
    // Veios de casca em dourado bem sutil.
    const grain = new THREE.LineBasicMaterial({color: '#C98A3A', transparent: true, opacity: .35});
    for (let r = 0; r < 3; r++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 60; i++) { const x = THREE.MathUtils.lerp(logLeft, logRight, i / 60); pts.push(new THREE.Vector3(x, logTop(x) - thick * (.28 + r * .22) + Math.sin(i * .9 + r) * thick * .04, .003)); }
      logGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), grain));
    }
  }

  const walkers = [lion(mats), warthog(mats), meerkat(mats)];
  walkers.forEach((w, i) => { w.root.position.z = .05 + i * .06; group.add(w.root); });

  const START = 1.5, CROSS = 20, REST = 3;
  return {
    group,
    update(t, view, compact) {
      if (Math.abs(view.width - builtWidth) > .1) buildLog(view, compact);
      const hw = view.width / 2, s = view.height * (compact ? .1 : .14);
      const ms = (10 - moon.position.z) / 10, R = view.height * (compact ? .2 : .26) * ms;
      disc.scale.setScalar(R); moon.children.slice(0, 2).forEach((g, i) => g.scale.setScalar(R * (i ? 2.4 : 3.6)));
      moon.position.set(0, (logBase + view.height * .14) * ms, -4);

      const local = t - START, cycle = CROSS + REST, p = local < 0 ? -1 : (local % cycle) / CROSS;
      const visible = p >= 0 && p <= 1;
      const span = hw + 2.6 * s, center = THREE.MathUtils.lerp(-span, span, Math.max(0, Math.min(1, p)));
      const grow = THREE.MathUtils.smoothstep(p, .12, .88);
      // Passo no pulso da música: ~1,4 passo por segundo.
      const phase = t * Math.PI * 2 * .7;
      walkers.forEach((w, i) => {
        w.root.visible = visible;
        const x = center + w.offset * s;
        w.root.scale.setScalar(s); w.root.position.x = x; w.root.position.y = logTop(x);
        w.update(phase + i * .9, grow);
      });
    },
  };
}
