import * as THREE from 'three';
import {LIME,canvasTexture,damp,glowSprite,glowTexture,rand,type SceneFactory} from './kit';

// Pôr do Sol Voxel — fim de tarde calmo por cima do feed: um sol de blocos baixando devagar,
// nuvens retangulares macias, morrinhos de grama nos cantos e vaga-lumes lime flutuando.
// O centro fica livre: o céu é só uma faixa morna translúcida na base da tela.

const atDepth = (view: {width: number; height: number}, z: number) => (10 - z) / 10;

const voxelSunset: SceneFactory = kit => {
  const {scene, pointer} = kit;
  const k = kit.compact ? .7 : 1;
  let view = kit.viewport();

  // Faixa de céu morno: laranja translúcido na base, sumindo antes do meio da tela.
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, map: canvasTexture(8, 256, c => {
    const g = c.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, 'rgba(255,128,64,.42)'); g.addColorStop(.35, 'rgba(255,170,96,.2)'); g.addColorStop(.7, 'rgba(255,196,140,.05)'); g.addColorStop(1, 'rgba(255,196,140,0)');
    c.fillStyle = g; c.fillRect(0, 0, 8, 256);
  })}));
  band.position.z = -6; band.renderOrder = -2; scene.add(band);

  // Sol de pixels: disco de blocos do amarelo ao laranja, com halo.
  const sun = new THREE.Group(), cube = new THREE.BoxGeometry(1, 1, 1);
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
    if (x * x + y * y > 28) continue;
    const t = (y + 5) / 10, color = new THREE.Color('#FF7A2E').lerp(new THREE.Color('#FFE27A'), t);
    const b = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({color, toneMapped: false})); b.position.set(x, y, 0); sun.add(b);
  }
  sun.add(glowSprite('#FF9A4A', 26, .35), glowSprite('#FFD08A', 15, .35));
  sun.position.z = -5; scene.add(sun);

  // Nuvens retangulares: camadas de blocos achatados, rosadas por baixo, claras por cima.
  const cloudTop = new THREE.MeshBasicMaterial({color: '#FFE3CC', transparent: true, opacity: .82, toneMapped: false});
  const cloudBelly = new THREE.MeshBasicMaterial({color: '#F2A487', transparent: true, opacity: .78, toneMapped: false});
  type Cloud = {group: THREE.Group; speed: number; y: number; z: number; x: number};
  const clouds: Cloud[] = Array.from({length: kit.compact ? 5 : 8}, (_, i) => {
    const group = new THREE.Group(), w = 4 + Math.floor(rand(0, 5)), d = 2;
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) { const b = new THREE.Mesh(cube, cloudBelly); b.position.set(x - w / 2, 0, z); b.scale.y = .5; group.add(b); }
    for (let x = 1; x < w - 1; x++) if (Math.random() < .8) { const b = new THREE.Mesh(cube, cloudTop); b.position.set(x - w / 2, .5, .5); b.scale.y = .5; group.add(b); }
    group.scale.setScalar(rand(.32, .5) * k); scene.add(group);
    return {group, speed: rand(.08, .2), x: rand(-1, 1), y: rand(.35, .9), z: rand(-4, -1.5) - i * .05};
  });

  // Morrinhos voxel nos cantos (o centro do feed fica limpo) com duas arvorezinhas.
  const grass = new THREE.MeshLambertMaterial({color: '#6DB33F'}), dirt = new THREE.MeshLambertMaterial({color: '#8A5A34'});
  const wood = new THREE.MeshLambertMaterial({color: '#6B4426'}), leaves = new THREE.MeshLambertMaterial({color: '#3F8F3A'});
  const land = new THREE.Group(); scene.add(land);
  const sunLight = new THREE.DirectionalLight('#FFB070', 1.8), fill = new THREE.HemisphereLight('#FFC9A0', '#2A1A10', .9);
  scene.add(sunLight, fill);
  let landWidth = 0;
  function buildLand() {
    landWidth = view.width; land.clear();
    const size = .42 * k, cols = Math.ceil(view.width / size);
    for (let i = 0; i < cols; i++) {
      const f = i / (cols - 1), edge = Math.min(f, 1 - f);
      if (edge > .3) continue;
      const height = Math.max(1, Math.round((.3 - edge) * 10 + Math.sin(i * 1.7) * .8));
      for (let h = 0; h < height; h++) {
        const b = new THREE.Mesh(cube, h === height - 1 ? grass : dirt); b.scale.setScalar(size);
        b.position.set(-view.width / 2 + (i + .5) * size, -view.height / 2 + (h + .5) * size, -.5); land.add(b);
      }
      if (i === Math.round(cols * .1) || i === Math.round(cols * .86)) {
        const baseY = -view.height / 2 + height * size, x = -view.width / 2 + (i + .5) * size;
        for (let h = 0; h < 3; h++) { const tr = new THREE.Mesh(cube, wood); tr.scale.setScalar(size); tr.position.set(x, baseY + (h + .5) * size, -.5); land.add(tr); }
        for (let lx = -1; lx <= 1; lx++) for (let ly = 0; ly < 2; ly++) for (let lz = -1; lz <= 1; lz++) {
          if (ly === 1 && Math.abs(lx) + Math.abs(lz) === 2) continue;
          const lf = new THREE.Mesh(cube, leaves); lf.scale.setScalar(size); lf.position.set(x + lx * size, baseY + (3.5 + ly) * size, -.5 + lz * size); land.add(lf);
        }
      }
    }
  }
  buildLand();

  // Vaga-lumes: pontos lime que vagam, piscam devagar e se achegam ao cursor.
  const FLIES = kit.compact ? 36 : 64;
  const flyPos = new Float32Array(FLIES * 3), flyCol = new Float32Array(FLIES * 3);
  const flies = Array.from({length: FLIES}, () => ({x: rand(-1, 1), y: rand(-1, .6), z: rand(-2, 1), phase: rand(0, 6.28), speed: rand(.25, .6), blink: rand(.6, 1.6)}));
  const flyGeo = new THREE.BufferGeometry(); flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3)); flyGeo.setAttribute('color', new THREE.BufferAttribute(flyCol, 3));
  const flyPoints = new THREE.Points(flyGeo, new THREE.PointsMaterial({size: .38 * k, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  flyPoints.frustumCulled = false; scene.add(flyPoints);

  let said = false, unlocked = false;
  kit.hint('Sem pressa. Passe o cursor devagar e os vaga-lumes vêm junto.');

  return {
    update(t, dt) {
      view = kit.viewport();
      if (Math.abs(view.width - landWidth) > .2) buildLand();
      const hw = view.width / 2, hh = view.height / 2;

      const bs = atDepth(view, band.position.z); band.scale.set(view.width * bs * 1.1, view.height * bs, 1); band.position.y = 0;
      // O sol baixa bem devagar atrás dos morrinhos ao longo de dois minutos.
      const ss = atDepth(view, sun.position.z), sink = Math.min(1, t / 120);
      sun.scale.setScalar(.28 * k * ss); sun.position.set(-hw * .42 * ss, (-hh * .5 - sink * hh * .35) * ss, -5);
      sunLight.position.set(-6, -1 - sink * 2, 4); sunLight.intensity = 1.8 - sink * .7;

      clouds.forEach(cloud => {
        const cs = atDepth(view, cloud.z);
        cloud.x += cloud.speed * dt / (hw * cs); if (cloud.x > 1.3) cloud.x = -1.3;
        cloud.group.position.set(cloud.x * hw * cs, cloud.y * hh * cs, cloud.z);
      });

      const px = pointer.x * hw, py = pointer.y * hh;
      flies.forEach((f, i) => {
        f.phase += dt * f.speed;
        let x = f.x * hw + Math.sin(f.phase * 1.3 + i) * .8, y = f.y * hh + Math.cos(f.phase * .9 + i * 2) * .5;
        if (pointer.active) { const dx = px - x, dy = py - y, dist = Math.hypot(dx, dy); if (dist < 3) { f.x = damp(f.x, px / hw, .25, dt); f.y = damp(f.y, py / hh, .25, dt); } }
        x = THREE.MathUtils.clamp(x, -hw, hw); y = THREE.MathUtils.clamp(y, -hh, hh * .7);
        const glow = .25 + .75 * Math.pow(Math.max(0, Math.sin(t * f.blink + f.phase * 3)), 2);
        flyPos.set([x, y, f.z], i * 3); flyCol.set([LIME.r * glow, LIME.g * glow, LIME.b * glow], i * 3);
      });
      flyGeo.attributes.position.needsUpdate = true; flyGeo.attributes.color.needsUpdate = true;

      if (!said && t > 2) { said = true; kit.say('Fim de tarde no mundo de blocos. Ninguém precisa construir nada agora.'); }
      if (!unlocked && t > 4) { unlocked = true; kit.unlock(); }
    },
  };
};

export default voxelSunset;
