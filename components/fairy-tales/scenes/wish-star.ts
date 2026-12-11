import * as THREE from 'three';
import {facade} from './big-ben';
import {GOLD,LIME,canvasTexture,chime,glowSprite,particles,rand,tick,type SceneFactory} from './kit';

// Castelo e a Estrela dos Desejos — por cima do feed: um castelo de conto de fadas iluminado na base
// direita, uma estrela cadente desenhando um arco de luz e fogos dourados e lime estourando no céu.
// Castelo próprio da Apollux (torres de pedra clara e telhados de ardósia azul), sem copiar nenhum real.

const PALE = '#EDE3D1';

function castle() {
  const group = new THREE.Group();
  const stone = (cols: number, rows: number, seed: number) => {
    const f = facade(256, 256 * rows, {cols, rowEvery: 110, windowH: 46, lit: .8, seed, floodTop: .45, stone: PALE});
    return new THREE.MeshStandardMaterial({map: f.map, emissiveMap: f.emissive, emissive: '#FFFFFF', emissiveIntensity: .85, roughness: .85});
  };
  const plain = new THREE.MeshStandardMaterial({color: PALE, emissive: '#4A3A22', roughness: .85});
  const slate = new THREE.MeshStandardMaterial({color: '#3B5BB5', emissive: '#0C1838', roughness: .38, metalness: .35});
  const gold = new THREE.MeshStandardMaterial({color: '#F2C25A', emissive: '#7A5010', roughness: .3, metalness: .85});

  const tower = (x: number, z: number, r: number, h: number, roofH: number, mat: THREE.Material, y = 0) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 28), mat); body.position.set(x, y + h / 2, z); group.add(body);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.16, r * 1.16, h * .05, 28), plain); ring.position.set(x, y + h, z); group.add(ring);
    // Ameias no topo da torre.
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(r * .28, h * .06, r * .2), plain); m.position.set(x + Math.cos(a) * r * 1.1, y + h + h * .05, z + Math.sin(a) * r * 1.1); m.rotation.y = -a; group.add(m); }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.32, roofH, 28), slate); roof.position.set(x, y + h + h * .05 + roofH / 2, z); group.add(roof);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r * .12, roofH * .28, 8), gold); tip.position.set(x, y + h + h * .05 + roofH + roofH * .12, z); group.add(tip);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(r * .13, 12, 10), gold); orb.position.set(x, y + h + h * .05 + roofH * 1.02, z); group.add(orb);
    return y + h + h * .05 + roofH;
  };

  // Muralha com portão aceso, torreão central e torres de alturas diferentes.
  const wall = new THREE.Mesh(new THREE.BoxGeometry(.86, .2, .22), stone(6, 1, 2)); wall.position.set(0, .1, .06); group.add(wall);
  for (let i = 0; i < 15; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.034, .03, .23), plain); m.position.set(-.42 + i * .06, .215, .06); group.add(m); }
  const gate = new THREE.Mesh(new THREE.PlaneGeometry(.11, .15), new THREE.MeshBasicMaterial({transparent: true, toneMapped: false, map: canvasTexture(128, 176, c => {
    const g = c.createRadialGradient(64, 130, 6, 64, 110, 110); g.addColorStop(0, '#FFF1C4'); g.addColorStop(.5, '#FFB347'); g.addColorStop(1, '#8A4A10');
    c.fillStyle = g; c.beginPath(); c.moveTo(6, 176); c.lineTo(6, 70); c.quadraticCurveTo(6, 4, 64, 4); c.quadraticCurveTo(122, 4, 122, 70); c.lineTo(122, 176); c.fill();
    c.strokeStyle = 'rgba(60,30,8,.55)'; c.lineWidth = 5; for (let x = 24; x < 122; x += 22) { c.beginPath(); c.moveTo(x, 12); c.lineTo(x, 176); c.stroke(); }
  })}));
  gate.position.set(0, .075, .172); group.add(gate);
  const keep = new THREE.Mesh(new THREE.BoxGeometry(.3, .48, .2), stone(3, 2, 5)); keep.position.set(0, .24, -.06); group.add(keep);
  let top = tower(0, -.06, .07, .36, .28, stone(2, 2, 9), .48);
  [[-1, .1], [1, .1]].forEach(([s]) => tower(s * .13, .02, .032, .12, .13, plain, .48));
  [[-1], [1]].forEach(([s]) => { tower(s * .27, .02, .058, .44, .22, stone(2, 2, 11 + s)); tower(s * .43, .07, .046, .3, .17, stone(2, 1, 21 + s)); });
  top = Math.max(top, .48 + .36 + .018 + .28);
  // Bandeirola lime no mastro mais alto.
  const flagGeo = new THREE.PlaneGeometry(.07, .03, 8, 1); flagGeo.translate(.035, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshBasicMaterial({color: LIME, side: THREE.DoubleSide, toneMapped: false}));
  flag.position.set(0, top + .07, -.06); group.add(flag);
  const flagBase = Float32Array.from(flagGeo.attributes.position.array as Float32Array);
  return {group, top, flag, flagBase};
}

const wishStar: SceneFactory = kit => {
  const {scene} = kit;
  const k = kit.compact ? .72 : 1;
  let view = kit.viewport();

  const c = castle(); scene.add(c.group);
  const flood = new THREE.PointLight('#FFC37A', 0, 0, 2), rim = new THREE.PointLight('#9EB8FF', 0, 0, 2);
  const sky = new THREE.HemisphereLight('#7F95FF', '#2A1A0A', .5), moon = new THREE.DirectionalLight('#B9CCFF', .6);
  moon.position.set(-5, 8, 6); scene.add(flood, rim, sky, moon);
  const H = () => view.height * (kit.compact ? .36 : .5);
  const place = () => {
    const h = H(); c.group.scale.setScalar(h);
    c.group.position.set(view.width / 2 - .56 * h - (kit.compact ? .25 : .7), -view.height / 2 - .005 * h, 0);
    c.group.rotation.y = -.18;
    flood.position.set(c.group.position.x - .1 * h, c.group.position.y + .1 * h, .7 * h); flood.intensity = 14 * h;
    rim.position.set(c.group.position.x + .5 * h, c.group.position.y + .9 * h, -.4 * h); rim.intensity = 4 * h;
  };
  place();

  const trail = particles(kit.compact ? 700 : 1400, .12 * k), sparks = particles(kit.compact ? 2200 : 4200, .17 * k), rockets = particles(600, .09 * k);
  scene.add(trail.points, sparks.points, rockets.points);
  const star = new THREE.Group(); star.add(glowSprite(GOLD, 2.2 * k, .55), glowSprite('#FFFFFF', .7 * k, 1), glowSprite(LIME, 1.1 * k, .35)); scene.add(star);

  // Estrela cadente: arco de Bézier do alto à esquerda até logo acima do castelo.
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), at = new THREE.Vector3(), prev = new THREE.Vector3();
  const STAR_EVERY = 11, STAR_TIME = 2.8;
  let starRun = -1, arrived = false;

  type Rocket = {from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; lime: boolean};
  const live: Rocket[] = [];
  let nextRocket = 3.2, said = false, unlocked = false;
  const white = new THREE.Color('#FFF6DA');

  function burst(where: THREE.Vector3, lime: boolean) {
    const n = kit.compact ? 110 : 170, speed = rand(2.2, 3.1) * k;
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-.4, .4)).normalize().multiplyScalar(speed * rand(.75, 1));
      const color = i % 9 === 0 ? white : lime ? (i % 3 ? LIME : GOLD) : (i % 3 ? GOLD : LIME);
      sparks.emit(where, dir, color, rand(1.5, 2.4));
    }
    const ctx = kit.audio(); tick(ctx, rand(140, 220), .05); tick(ctx, rand(2400, 3200), .02, .08);
  }

  kit.hint('Faça um pedido: a estrela passa de tempos em tempos sobre o castelo.');

  return {
    update(t, dt) {
      view = kit.viewport(); place();
      const hw = view.width / 2, hh = view.height / 2, h = H();

      // Bandeirola tremulando.
      const pos = c.flag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) { const x = c.flagBase[i * 3]; pos.setZ(i, Math.sin(x * 120 - t * 7) * x * .35); }
      pos.needsUpdate = true;

      // Estrela dos desejos.
      const run = Math.floor((t - .8) / STAR_EVERY);
      if (t > .8 && run !== starRun) {
        starRun = run; arrived = false;
        p0.set(-hw * .95, hh * .78, -1); p2.set(c.group.position.x - .05 * h, c.group.position.y + (c.top + .32) * h, .4);
        p1.set((p0.x + p2.x) / 2, hh * 1.05, 0); prev.copy(p0);
      }
      const s = (t - .8 - starRun * STAR_EVERY) / STAR_TIME;
      if (s >= 0 && s <= 1) {
        const e = 1 - Math.pow(1 - s, 2.2), u = 1 - e;
        at.set(u * u * p0.x + 2 * u * e * p1.x + e * e * p2.x, u * u * p0.y + 2 * u * e * p1.y + e * e * p2.y, u * u * p0.z + 2 * u * e * p1.z + e * e * p2.z);
        star.visible = true; star.position.copy(at); star.scale.setScalar(.8 + Math.sin(t * 30) * .08);
        // Rastro denso: o arco de luz fica desenhado no céu por alguns segundos.
        const steps = 6;
        for (let i = 0; i < steps; i++) {
          const q = prev.clone().lerp(at, i / steps);
          trail.emit(q, new THREE.Vector3(rand(-.08, .08), rand(-.18, -.02), 0), i % 3 ? GOLD : Math.random() < .4 ? LIME : white, rand(1.6, 2.6));
        }
        prev.copy(at);
      } else star.visible = false;
      if (s > 1 && !arrived && starRun >= 0) {
        arrived = true;
        for (let i = 0; i < 90; i++) sparks.emit(p2, new THREE.Vector3(rand(-1.4, 1.4), rand(-.4, 1.8), rand(-.4, .4)), i % 2 ? GOLD : white, rand(1, 1.8));
        chime(kit.audio(), 1568, .05);
        if (!said) { said = true; kit.say('Pedido anotado. A estrela passou bem em cima do castelo.'); }
        if (!unlocked) { unlocked = true; kit.unlock(); }
      }

      // Fogos: foguetes sobem do castelo e estouram em ouro e lime pelo céu do feed.
      if (t > nextRocket) {
        nextRocket = t + rand(.9, 2.1);
        const from = new THREE.Vector3(c.group.position.x + rand(-.4, .4) * h, c.group.position.y + .5 * h, rand(-.3, .3));
        const to = new THREE.Vector3(rand(-hw * .75, hw * .85), rand(hh * .05, hh * .82), rand(-1.2, .3));
        live.push({from, to, t: 0, dur: rand(1, 1.5), lime: Math.random() < .5});
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const r = live[i]; r.t += dt / r.dur;
        const e = 1 - Math.pow(1 - Math.min(r.t, 1), 2), p = r.from.clone().lerp(r.to, e);
        rockets.emit(p, new THREE.Vector3(rand(-.1, .1), rand(-.6, -.2), 0), r.lime ? LIME : GOLD, .55);
        if (r.t >= 1) { burst(r.to, r.lime); live.splice(i, 1); }
      }

      trail.update(dt, .05, .99); sparks.update(dt, 1.1, .965); rockets.update(dt, .2, .96);
      if (!unlocked && t > 6) { unlocked = true; kit.unlock(); }
    },
  };
};

export default wishStar;
