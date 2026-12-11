import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {GOLD,LIME,canvasTexture,chime,damp,glowSprite,particles,rand,starLayers,type SceneFactory} from './kit';
import {wishPick} from './oracle';

const carpetTexture = () => canvasTexture(256, 160, c => {
  c.fillStyle = '#5b1222'; c.fillRect(0, 0, 256, 160);
  c.strokeStyle = '#ffc94a'; c.lineWidth = 6; c.strokeRect(8, 8, 240, 144);
  c.strokeStyle = '#d4ff00'; c.lineWidth = 2; c.strokeRect(18, 18, 220, 124);
  c.fillStyle = '#0f3b3a'; c.fillRect(24, 24, 208, 112);
  for (let x = 0; x < 5; x++) for (let y = 0; y < 3; y++) {
    const cx = 48 + x * 40, cy = 44 + y * 36; c.fillStyle = (x + y) % 2 ? '#ffc94a' : '#d4ff00';
    c.beginPath(); c.moveTo(cx, cy - 12); c.lineTo(cx + 12, cy); c.lineTo(cx, cy + 12); c.lineTo(cx - 12, cy); c.closePath(); c.fill();
    c.fillStyle = '#5b1222'; c.beginPath(); c.arc(cx, cy, 4, 0, Math.PI * 2); c.fill();
  }
});

const lampScene: SceneFactory = kit => {
  const {scene, camera, pointer, renderer} = kit;
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environment = env;
  scene.add(starLayers(kit.compact ? 700 : 1300, 3, 70), new THREE.AmbientLight('#ffffff', .2));
  const key = new THREE.DirectionalLight('#ffe2b0', 2); key.position.set(4, 5, 6); scene.add(key);

  // Lua crescente e dunas em silhueta.
  const moon = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshBasicMaterial({color: '#fbf1cf'})); moon.position.set(6.5, 4.6, -20); scene.add(moon);
  const bite = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshBasicMaterial({color: '#000000'})); bite.position.set(7.1, 4.95, -19.9); scene.add(bite);
  const dunes = new THREE.Group();
  [[-8, -5.5, 10, '#070605'], [5, -5.8, 12, '#0b0907'], [-1, -6.3, 14, '#040303']].forEach(([x, y, r, color]) => { const d = new THREE.Mesh(new THREE.CircleGeometry(r as number, 64, 0, Math.PI), new THREE.MeshBasicMaterial({color: color as string})); d.scale.y = .28; d.position.set(x as number, y as number, -6); dunes.add(d); });
  scene.add(dunes);

  // A lâmpada: bojo torneado, bico, alça e tampa com remate.
  const lamp = new THREE.Group(), gold = new THREE.MeshStandardMaterial({color: GOLD, metalness: 1, roughness: .18});
  const profile = [[0, 0], [.55, 0], [.62, .06], [.5, .12], [.95, .3], [1.12, .52], [1.02, .74], [.62, .86], [.4, .9], [.42, .98], [0, .98]].map(([x, y]) => new THREE.Vector2(x, y));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), gold); bowl.scale.set(1, 1, .72); lamp.add(bowl);
  const spoutCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(.9, .6, 0), new THREE.Vector3(1.5, .72, 0), new THREE.Vector3(2.05, 1.05, 0), new THREE.Vector3(2.35, 1.35, 0)]);
  const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 32, .13, 12), gold); lamp.add(spout);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(.16, .12, .1, 16), gold); tip.position.set(2.37, 1.39, 0); tip.rotation.z = -.8; lamp.add(tip);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.45, .07, 10, 32, Math.PI * 1.25), gold); handle.position.set(-1.12, .62, 0); handle.rotation.z = Math.PI * .4; lamp.add(handle);
  const lidMesh = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.42, 0], [.38, .12], [.2, .26], [.08, .3], [0, .32]].map(([x, y]) => new THREE.Vector2(x, y)), 32), gold); lidMesh.position.y = .98; lamp.add(lidMesh);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(.12, 0), new THREE.MeshStandardMaterial({color: LIME, emissive: LIME, emissiveIntensity: .8})); finial.position.y = 1.4; lamp.add(finial);
  lamp.position.set(kit.compact ? -.6 : -1.2, -1.6, 0); lamp.rotation.y = -.35; scene.add(lamp);
  const lampGlow = glowSprite(LIME, 4, 0); lampGlow.position.set(lamp.position.x, lamp.position.y + .5, -.4); scene.add(lampGlow);
  const lampLight = new THREE.PointLight(LIME, 0, 8, 1.4); lampLight.position.set(lamp.position.x, lamp.position.y + 1, 1); scene.add(lampLight);

  // Fumaça cósmica em espiral e o tapete.
  const smoke = particles(kit.compact ? 900 : 1600, .32), stardust = particles(400, .14);
  scene.add(smoke.points, stardust.points);
  const carpetGeo = new THREE.PlaneGeometry(3.2, 2, 24, 10), carpetPos = carpetGeo.attributes.position as THREE.BufferAttribute, carpetBase = Float32Array.from(carpetPos.array as Float32Array);
  const carpet = new THREE.Mesh(carpetGeo, new THREE.MeshStandardMaterial({map: carpetTexture(), side: THREE.DoubleSide, roughness: .8}));
  carpet.rotation.x = -Math.PI / 2.4; carpet.visible = false; scene.add(carpet);
  const tassels = new THREE.Group(); [-1.6, 1.6].forEach(x => [-1, 1].forEach(y => { const t = new THREE.Mesh(new THREE.ConeGeometry(.06, .3, 6), gold); t.position.set(x * 1.05, y, 0); t.rotation.z = x > 0 ? -Math.PI / 2 : Math.PI / 2; tassels.add(t); })); carpet.add(tassels);

  const tipWorld = new THREE.Vector3();
  let rub = 0, genie = 0, flight = -1, wished = false, lastTravel = 0, rubbing = false;
  kit.hint('Esfregue a lâmpada com o cursor ou o dedo.');
  const release = () => { if (genie > 0 || flight >= 0) return; genie = 4.5; flight = -1; wished = false; chime(kit.audio(), 523, .06); window.setTimeout(() => chime(kit.audio(), 784, .05), 220); };
  kit.setAction({label: 'Esfregar a lâmpada', run: () => { rub += .9; if (rub >= 2.4) { rub = 0; release(); } }});

  return {
    update(t, dt) {
      const travel = pointer.travel - lastTravel; lastTravel = pointer.travel;
      rubbing = pointer.active && !!kit.pick([lamp]);
      if (rubbing && travel > 0) { rub += travel; for (let i = 0; i < 2; i++) stardust.emit(lamp.position.clone().add(new THREE.Vector3(rand(-1, 1), rand(0, 1.2), .6)), new THREE.Vector3(rand(-.6, .6), rand(.2, 1.2), rand(0, .6)), Math.random() < .5 ? GOLD : LIME, rand(.4, 1)); }
      rub = Math.max(0, rub - dt * .25);
      if (rub >= 2.4) { rub = 0; release(); }
      const charge = Math.min(1, rub / 2.4 + (genie > 0 ? 1 : 0));
      lampGlow.material.opacity = damp(lampGlow.material.opacity, charge * .6, 4, dt); lampLight.intensity = damp(lampLight.intensity, charge * 14, 4, dt);
      lamp.rotation.z = rubbing ? Math.sin(t * 40) * .02 : damp(lamp.rotation.z, 0, 6, dt);
      lamp.rotation.y = -.35 + Math.sin(t * .4) * .15 + pointer.x * .2; finial.rotation.y = t * 2;

      tip.updateWorldMatrix(true, false); tipWorld.setFromMatrixPosition(tip.matrixWorld);
      if (genie > 0) {
        genie -= dt;
        const k = 4.5 - genie;
        for (let i = 0; i < 9; i++) {
          const a = k * 6 + i * .7, r = .2 + k * .35;
          smoke.emit(tipWorld.clone().add(new THREE.Vector3(Math.cos(a) * r * .3, 0, Math.sin(a) * r * .3)), new THREE.Vector3(Math.cos(a) * r, 1.6 + k * .2, Math.sin(a) * r), i % 3 ? LIME : new THREE.Color('#f4ffd0'), rand(1.8, 3));
        }
        if (genie <= 2.6 && flight < 0) { flight = 0; carpet.visible = true; }
      }
      smoke.update(dt, -.4, .975); stardust.update(dt, .5, .97);

      if (flight >= 0) {
        flight += dt / (kit.reduced ? 7 : 5);
        const x = THREE.MathUtils.lerp(-12, 12, flight), y = 1.6 + Math.sin(flight * Math.PI) * 1.8;
        carpet.position.set(x, y, -1.5 + Math.sin(flight * Math.PI) * 1.5); carpet.rotation.z = Math.cos(flight * Math.PI) * .2;
        for (let i = 0; i < carpetPos.count; i++) { const bx = carpetBase[i * 3], by = carpetBase[i * 3 + 1]; carpetPos.setZ(i, Math.sin(bx * 2.2 - t * 7) * .14 + Math.sin(by * 3 + t * 3) * .04); }
        carpetPos.needsUpdate = true; carpetGeo.computeVertexNormals();
        if (Math.random() < .8) stardust.emit(carpet.position.clone().add(new THREE.Vector3(-1.7, 0, 0)), new THREE.Vector3(-rand(.5, 1.5), rand(-.5, .3), 0), Math.random() < .5 ? LIME : GOLD, rand(.8, 1.6));
        if (!wished && flight > .45) { wished = true; kit.say(wishPick(), 'ai'); kit.unlock(); kit.hint('Esfregue de novo para outro desejo.'); }
        if (flight >= 1) { flight = -1; carpet.visible = false; }
      }
      camera.position.set(damp(camera.position.x, pointer.x * 1.2, 1.5, dt), damp(camera.position.y, .8 + pointer.y * .8, 1.5, dt), kit.compact ? 13 : 10); camera.lookAt(0, 0, 0);
      dunes.position.x = -pointer.x * .5;
    },
    dispose() { env.dispose(); pmrem.dispose(); },
  };
};

export default lampScene;
