import * as THREE from 'three';
import {GOLD,canvasTexture,glowSprite,particles,rand,type SceneFactory} from './kit';
import {logWalk} from './log-walk';

// Nascer do Sol na Savana — por cima do feed: o sol sobe na base da tela, leques de raios dourados
// se abrem, a pedra do reino (um promontório de rocha com a laje apontando para o horizonte)
// acende em dourado e partículas de poeira de ouro sobem devagar. Duas acácias no canto direito.

const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

/** Rocha low-poly: icosaedro deformado com ruído preso à posição (sem rachaduras entre faces). */
function rock(sx: number, sy: number, sz: number, seed: number) {
  const geo = new THREE.IcosahedronGeometry(1, 2), pos = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = hash(Math.round(v.x * 50), Math.round(v.y * 50), Math.round(v.z * 50) + seed);
    v.multiplyScalar(1 + (n - .5) * .28); if (v.y < -.2) v.y = -.2 - (v.y + .2) * .3;
    pos.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
  }
  geo.computeVertexNormals();
  return geo;
}

const savanna: SceneFactory = kit => {
  const {scene} = kit;
  const k = kit.compact ? .7 : 1;
  let view = kit.viewport();

  // Céu morno: faixa dourada translúcida na base, crescendo com o amanhecer.
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, opacity: 0, map: canvasTexture(8, 256, c => {
    const g = c.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, 'rgba(255,150,40,.5)'); g.addColorStop(.3, 'rgba(255,190,80,.22)'); g.addColorStop(.65, 'rgba(255,214,130,.04)'); g.addColorStop(1, 'rgba(255,214,130,0)');
    c.fillStyle = g; c.fillRect(0, 0, 8, 256);
  })}));
  band.position.z = -6; scene.add(band);

  // Sol nascente e o leque de raios.
  const sun = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({toneMapped: false, map: canvasTexture(256, 256, c => {
    const g = c.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, '#FFFBE0'); g.addColorStop(.55, '#FFD45C'); g.addColorStop(1, '#FF9A1F');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  })}));
  sun.add(glowSprite('#FFB040', 9, .45), glowSprite('#FFE7A0', 4.2, .6), disc);
  const rayTex = canvasTexture(64, 512, c => {
    const g = c.createLinearGradient(0, 512, 0, 0); g.addColorStop(0, 'rgba(255,214,110,.9)'); g.addColorStop(1, 'rgba(255,214,110,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(29, 512); c.lineTo(35, 512); c.lineTo(64, 0); c.lineTo(0, 0); c.closePath(); c.fill();
  });
  const RAYS = kit.compact ? 11 : 15;
  const rays = Array.from({length: RAYS}, (_, i) => {
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, .5, 0);
    const ray = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: rayTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}));
    ray.userData = {angle: (i / (RAYS - 1) - .5) * 2.5, width: rand(.6, 1.3), flicker: rand(0, 6)};
    sun.add(ray); return ray;
  });
  sun.position.z = -4; scene.add(sun);

  // Pedra do reino: rocha de base, bloco do meio e a laje que se projeta sobre a savana.
  const stoneMat = new THREE.MeshStandardMaterial({color: '#9C7652', roughness: 1, flatShading: true});
  const ledgeMat = new THREE.MeshStandardMaterial({color: '#B08660', roughness: .95, flatShading: true});
  const pride = new THREE.Group();
  const base = new THREE.Mesh(rock(2.3, 1.15, 1.2, 1), stoneMat); base.position.set(0, .3, 0);
  const mid = new THREE.Mesh(rock(1.3, 1.1, .9, 2), stoneMat); mid.position.set(-.55, 1.35, -.1);
  const ledge = new THREE.Mesh(rock(1.9, .22, .55, 3), ledgeMat); ledge.position.set(.75, 2.2, 0); ledge.rotation.z = .16;
  const tip = new THREE.Mesh(rock(.5, .16, .4, 4), ledgeMat); tip.position.set(2.35, 2.48, 0); tip.rotation.z = .22;
  pride.add(base, mid, ledge, tip); scene.add(pride);

  // Acácias: tronco inclinado e copa achatada.
  const bark = new THREE.MeshStandardMaterial({color: '#4A3420', roughness: 1}), crown = new THREE.MeshStandardMaterial({color: '#4F6128', roughness: .9, flatShading: true});
  const acacia = (scale: number) => {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .09, 1.6, 8), bark); trunk.position.y = .8; trunk.rotation.z = -.12; g.add(trunk);
    [[-.35, 1.45, .5], [.4, 1.55, -.45]].forEach(([x, y, r]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.03, .05, .8, 6), bark); b.position.set(x * .6, y, 0); b.rotation.z = r; g.add(b); });
    const top = new THREE.Mesh(rock(1.25, .22, .7, 9), crown); top.position.set(0, 1.85, 0); g.add(top);
    g.scale.setScalar(scale); scene.add(g); return g;
  };
  const trees = [acacia(1), acacia(.7)];

  const dawn = new THREE.DirectionalLight('#FFB347', 0), sky = new THREE.HemisphereLight('#FFD9A0', '#3A2410', .25);
  scene.add(dawn, dawn.target, sky);
  // Travessia no tronco sob a lua cheia, no meio da tela.
  const walk = logWalk(); scene.add(walk.group);

  const dust = particles(kit.compact ? 500 : 900, .1 * k);
  scene.add(dust.points);

  let said = false, unlocked = false, spawn = 0;
  kit.hint('O dia está nascendo. Fique e veja a luz chegar até a pedra.');

  return {
    update(t, dt) {
      view = kit.viewport();
      const hw = view.width / 2, hh = view.height / 2;
      const rise = Math.min(1, t / 7), ease = 1 - Math.pow(1 - rise, 3);

      const bs = (10 - band.position.z) / 10; band.scale.set(view.width * bs * 1.1, view.height * bs, 1);
      (band.material as THREE.MeshBasicMaterial).opacity = ease;

      // Sol sobe da base, um pouco à direita do centro (sem cobrir os posts por muito tempo).
      const ss = (10 - sun.position.z) / 10, r = Math.min(hw, hh) * .28 * ss;
      disc.scale.setScalar(r);
      sun.position.x = hw * .32 * ss; sun.position.y = (-hh - r * 1.2 + ease * (r * 1.35)) * ss;
      rays.forEach(ray => {
        const d = ray.userData as {angle: number; width: number; flicker: number};
        ray.rotation.z = d.angle + Math.sin(t * .12 + d.flicker) * .04;
        ray.scale.set(r * d.width, view.height * 1.25 * ss * (.6 + ease * .4), 1);
        (ray.material as THREE.MeshBasicMaterial).opacity = ease * (.12 + Math.sin(t * .8 + d.flicker) * .04);
      });

      // A pedra fica na base esquerda, a acácia grande na base direita.
      const ps = view.height * (kit.compact ? .1 : .13);
      pride.scale.setScalar(ps); pride.position.set(-hw + 1.9 * ps, -hh - .05 * ps, -.5);
      trees[0].scale.setScalar(ps * 1.15); trees[0].position.set(hw - 1.1 * ps, -hh, -1);
      trees[1].scale.setScalar(ps * .8); trees[1].position.set(hw - 2.9 * ps, -hh, -1.8);
      dawn.position.set(sun.position.x / ss, sun.position.y / ss + 1, 3); dawn.target.position.copy(pride.position); dawn.intensity = ease * 3.2;

      walk.update(t, view, kit.compact);

      // Poeira dourada subindo na luz.
      spawn += dt * 40 * ease;
      while (spawn > 1) {
        spawn--;
        dust.emit(new THREE.Vector3(rand(-hw, hw), -hh + rand(0, hh * .5), rand(-2, .5)), new THREE.Vector3(rand(-.08, .08), rand(.12, .45), 0), Math.random() < .7 ? GOLD : new THREE.Color('#FFF1C4'), rand(3, 6));
      }
      dust.update(dt, -.02, .995);

      if (!said && t > 3) { said = true; kit.say('O sol chegou na pedra. Sem preocupações por hoje.'); }
      if (!unlocked && t > 5) { unlocked = true; kit.unlock(); }
    },
  };
};

export default savanna;
