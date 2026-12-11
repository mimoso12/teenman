import * as THREE from 'three';
import {GOLD,LIME,canvasTexture,chime,damp,figure,glowSprite,particles,rand,starLayers,tick,type SceneFactory} from './kit';

const wave = (x: number, z: number, t: number) => Math.sin(x * .35 + t * 1.1) * .32 + Math.sin(z * .5 - t * .8) * .22 + Math.sin((x + z) * .9 + t * 1.7) * .06;

const jollyRoger: SceneFactory = kit => {
  const {scene, camera, pointer} = kit;
  scene.fog = new THREE.Fog('#000000', 14, 60);
  scene.add(new THREE.HemisphereLight('#8ea2da', '#05070d', .9));
  const fill = new THREE.DirectionalLight('#9fb0e0', .9); fill.position.set(2, 4, 12); scene.add(fill);
  const moonLight = new THREE.DirectionalLight('#f3f0dc', .45); moonLight.position.set(-8, 9, -14); scene.add(moonLight);
  scene.add(starLayers(900, 2, 80));

  // Lua cheia com halo e reflexo na água.
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 32, 16), new THREE.MeshBasicMaterial({color: '#fbf6df'}));
  moon.position.set(-9, 9, -40); scene.add(moon);
  const moonHalo = glowSprite('#fff4c8', 16, .35); moonHalo.position.copy(moon.position); scene.add(moonHalo);
  const glint = glowSprite('#fff4c8', 1, .5); glint.scale.set(2.2, 14, 1); glint.position.set(-4.5, .1, -18); scene.add(glint);

  // Oceano vivo: ondas somadas, recalculadas a cada quadro.
  const seaGeo = new THREE.PlaneGeometry(90, 70, kit.compact ? 60 : 96, kit.compact ? 46 : 72); seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshStandardMaterial({color: '#050d20', roughness: .9, metalness: 0, flatShading: true}));
  sea.position.z = -18; scene.add(sea);
  const seaPos = seaGeo.attributes.position as THREE.BufferAttribute, seaBase = Float32Array.from(seaPos.array as Float32Array);

  // Jolly Roger: casco curvo, três mastros, velas infladas e bandeira.
  const ship = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({color: '#6a4026', roughness: .8, flatShading: true});
  const trim = new THREE.MeshStandardMaterial({color: '#b08a3e', roughness: .4, metalness: .6, flatShading: true});
  const profile = new THREE.Shape();
  profile.moveTo(-4.6, 1.4); profile.quadraticCurveTo(-4.2, -.4, -2.6, -1.2); profile.lineTo(3, -1.2); profile.quadraticCurveTo(4.8, -.6, 5.4, 1.1); profile.lineTo(4.4, .9); profile.lineTo(-3.4, .9); profile.lineTo(-3.6, 1.9); profile.lineTo(-4.6, 1.9);
  const hullGeo = new THREE.ExtrudeGeometry(profile, {depth: 2.3, bevelEnabled: true, bevelSize: .18, bevelThickness: .3, bevelSegments: 2}); hullGeo.translate(0, 0, -1.15);
  const hull = new THREE.Mesh(hullGeo, wood); ship.add(hull);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.6, .12, 2.9), trim); stripe.position.set(.4, .3, 0); ship.add(stripe);
  for (let i = 0; i < 6; i++) { const port = new THREE.Mesh(new THREE.CircleGeometry(.13, 10), new THREE.MeshBasicMaterial({color: i % 2 ? GOLD : '#2a1a0c'})); port.position.set(-2.4 + i * 1.1, -.1, 1.47); ship.add(port); }
  const sailMat = new THREE.MeshStandardMaterial({color: '#e8e0c8', roughness: .9, side: THREE.DoubleSide, flatShading: true});
  const sails: THREE.Mesh[] = [];
  [[-2.4, 5.2], [.6, 6.4], [3.4, 4.6]].forEach(([x, h]) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, h, 6), wood); mast.position.set(x, .9 + h / 2, 0); ship.add(mast);
    [.42, .78].forEach((level, i) => {
      const sg = new THREE.PlaneGeometry(2.4 - i * .6, h * .3, 6, 4), p = sg.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < p.count; v++) { const sx = p.getX(v) / (1.2 - i * .3); p.setZ(v, (1 - sx * sx) * .45); }
      sg.rotateY(Math.PI / 2); sg.computeVertexNormals();
      const sail = new THREE.Mesh(sg, sailMat); sail.position.set(x, .9 + h * level, 0); ship.add(sail); sails.push(sail);
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.6 - i * .6, 5), wood); yard.rotation.x = Math.PI / 2; yard.position.set(x, .9 + h * level + h * .15, 0); ship.add(yard);
    });
  });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .8, 8, 2), new THREE.MeshBasicMaterial({side: THREE.DoubleSide, map: canvasTexture(128, 86, c => {
    c.fillStyle = '#050505'; c.fillRect(0, 0, 128, 86); c.fillStyle = '#f3f3f3'; c.strokeStyle = '#f3f3f3'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(38, 66); c.lineTo(90, 26); c.moveTo(38, 26); c.lineTo(90, 66); c.stroke();
    c.beginPath(); c.arc(64, 38, 16, 0, Math.PI * 2); c.fill(); c.fillRect(56, 46, 16, 12);
    c.fillStyle = '#050505'; c.beginPath(); c.arc(58, 37, 4, 0, Math.PI * 2); c.arc(70, 37, 4, 0, Math.PI * 2); c.fill();
  })}));
  flag.position.set(1.2, 7.6, 0); ship.add(flag);
  const flagPos = (flag.geometry.attributes.position as THREE.BufferAttribute), flagBase = Float32Array.from(flagPos.array as Float32Array);
  const lantern = glowSprite(GOLD, 1.4, .8); lantern.position.set(-4.3, 2.4, 0); ship.add(lantern);
  const lanternLight = new THREE.PointLight(GOLD, 4, 8, 1.6); lanternLight.position.copy(lantern.position); ship.add(lanternLight);
  ship.position.set(0, 0, -2); ship.rotation.y = -.18; scene.add(ship);

  // Duelistas no convés: o capitão de casaca carmim e o menino que não cresce.
  const hook = figure({body: '#8e1b2c', hat: 'tricorn', hair: '#140c0a', scale: 1.05, cape: '#4a0d18'});
  const peter = figure({body: '#3f8f3a', hat: 'feather', hair: '#b5532a', scale: .9});
  const steel = new THREE.MeshStandardMaterial({color: '#e6eef5', metalness: 1, roughness: .15});
  const sword = (len: number) => { const g = new THREE.Group(); const blade = new THREE.Mesh(new THREE.BoxGeometry(.035, len, .015), steel); blade.position.y = -len / 2 - .1; const guard = new THREE.Mesh(new THREE.BoxGeometry(.22, .03, .05), new THREE.MeshStandardMaterial({color: GOLD, metalness: .8, roughness: .3})); guard.position.y = -.1; g.add(blade, guard); g.userData.len = len; return g; };
  const hookSword = sword(1.1), peterSword = sword(.75);
  hook.userData.limbs.armR.add(hookSword); hookSword.position.y = -.55;
  peter.userData.limbs.armR.add(peterSword); peterSword.position.y = -.55;
  const hookTip = new THREE.Mesh(new THREE.TorusGeometry(.11, .025, 6, 14, Math.PI * 1.3), steel); hookTip.position.y = -.68; hook.userData.limbs.armL.add(hookTip);
  hook.position.set(1.15, 1.85, -2); hook.rotation.y = -Math.PI / 2 + .3;
  peter.position.set(-1.1, 1.95, -2); peter.rotation.y = Math.PI / 2 - .3;
  scene.add(hook, peter);

  const sparks = particles(600, .16); scene.add(sparks.points);
  const tipA = new THREE.Vector3(), tipB = new THREE.Vector3(), mid = new THREE.Vector3();

  // Tic-Tac: silhueta com olhos acesos, rondando o navio no ritmo do relógio engolido.
  const croc = new THREE.Group(), crocMat = new THREE.MeshStandardMaterial({color: '#0f2416', roughness: .9, flatShading: true});
  const snout = new THREE.Mesh(new THREE.BoxGeometry(2.4, .22, .5), crocMat); snout.position.x = 1.2; croc.add(snout);
  const back = new THREE.Mesh(new THREE.CapsuleGeometry(.4, 2.4, 3, 6), crocMat); back.rotation.z = Math.PI / 2; back.position.set(-1.4, -.05, 0); back.scale.set(1, 1, .5); croc.add(back);
  for (let i = 0; i < 7; i++) { const ridge = new THREE.Mesh(new THREE.ConeGeometry(.1, .25, 4), crocMat); ridge.position.set(-2.8 + i * .45, .3, 0); croc.add(ridge); }
  [-.16, .16].forEach(z => { const eye = glowSprite('#f6ff8a', .45); eye.position.set(.3, .28, z); croc.add(eye); });
  scene.add(croc);

  let elapsed = 0, hits = 0, nextClash = 1.4, lunge = 0, tickAt = 0, tickHigh = true, said = false;
  function clash(byUser: boolean) {
    lunge = 1; nextClash = Infinity;
    window.setTimeout(() => {
      mid.addVectors(tipA, tipB).multiplyScalar(.5);
      const burst = byUser ? 90 : 40;
      for (let i = 0; i < burst; i++) sparks.emit(mid, new THREE.Vector3(rand(-4, 4), rand(-1, 5), rand(-3, 3)), Math.random() < .75 ? LIME : new THREE.Color('#ffffff'), rand(.4, 1));
      chime(kit.audio(), 1400 + Math.random() * 300, byUser ? .07 : .035);
      if (byUser) {
        hits++;
        if (hits === 5) { kit.unlock(); kit.say('Ho, ho, ho! O capitão perdeu a espada e o Tic-Tac está chegando. O convés é do Peter.'); }
        else if (hits < 5) kit.hint(`Golpe ${hits} de 5. Mais rápido, antes que o relógio alcance o capitão.`);
      }
      nextClash = elapsed + rand(1.4, 2.2);
    }, 160);
  }
  kit.hint('Toque em golpear para cruzar espadas. Cinco golpes ganham o duelo.');
  kit.setAction({label: 'Golpear', run: () => clash(true)});
  kit.onTap(() => clash(true));

  return {
    update(t, dt) {
      for (let i = 0; i < seaPos.count; i++) { const x = seaBase[i * 3], z = seaBase[i * 3 + 2]; seaPos.setY(i, wave(x, z - 18, t)); }
      seaPos.needsUpdate = true; seaGeo.computeVertexNormals();

      ship.position.y = wave(0, -2, t) * .8 + .1; ship.rotation.z = Math.sin(t * .9) * .05; ship.rotation.x = Math.sin(t * .7) * .03;
      for (let i = 0; i < flagPos.count; i++) { const x = flagBase[i * 3]; flagPos.setZ(i, Math.sin(x * 5 - t * 6) * .08 * (x + .6)); }
      flagPos.needsUpdate = true;
      sails.forEach((s, i) => { s.scale.z = 1 + Math.sin(t * 1.4 + i) * .12; });
      lanternLight.intensity = 3.5 + Math.sin(t * 13) * .4 + Math.sin(t * 7) * .3;

      // Esgrima: guarda, avanço e choque. O balanço do navio entra no corpo de quem duela.
      elapsed = t;
      if (t > nextClash) clash(false);
      lunge = Math.max(0, lunge - dt * 2.6);
      const e = Math.sin(lunge * Math.PI), guard = Math.sin(t * 2.4) * .25;
      hook.position.y = ship.position.y + 1.85; peter.position.y = ship.position.y + 2.05 + Math.sin(t * 3) * .12;
      hook.position.x = 1.15 - e * .3; peter.position.x = -1.1 + e * .35;
      hook.userData.limbs.armR.rotation.set(-1.4 - e * .5 + guard, 0, e * .5); peter.userData.limbs.armR.rotation.set(-1.4 - e * .6 - guard, 0, -e * .4);
      hook.userData.limbs.armL.rotation.x = -.6 + Math.sin(t * 1.3) * .2;
      if (hook.userData.cape) (hook.userData.cape as THREE.Mesh).rotation.x = .2 + Math.sin(t * 2) * .1;
      peter.userData.limbs.legL.rotation.x = Math.sin(t * 3) * .3; peter.userData.limbs.legR.rotation.x = -Math.sin(t * 3) * .3;
      hookSword.updateWorldMatrix(true, false); peterSword.updateWorldMatrix(true, false);
      tipA.set(0, -hookSword.userData.len - .1, 0).applyMatrix4(hookSword.matrixWorld); tipB.set(0, -peterSword.userData.len - .1, 0).applyMatrix4(peterSword.matrixWorld);
      sparks.update(dt, 5, .97);

      // Crocodilo ronda; o tique-taque fica mais alto quando ele se aproxima.
      const a = t * .22;
      croc.position.set(Math.cos(a) * 7, wave(Math.cos(a) * 7, Math.sin(a) * 3 + 2, t) - .08, Math.sin(a) * 3 + 2.2);
      croc.rotation.y = -a - Math.PI / 2; croc.rotation.z = Math.sin(t * 1.4) * .04;
      if (t > tickAt) {
        tickAt = t + .5; const near = THREE.MathUtils.clamp(1 - croc.position.distanceTo(camera.position) / 16, .15, 1);
        tick(kit.audio(), tickHigh ? 2100 : 1500, .05 * near); tickHigh = !tickHigh;
      }

      camera.position.x = damp(camera.position.x, pointer.x * 3, 1.4, dt);
      camera.position.y = damp(camera.position.y, 3.4 + pointer.y * 1.4, 1.4, dt);
      camera.position.z = kit.compact ? 16 : 12.5;
      camera.lookAt(0, 1.6, -2);
      if (!said && t > 1) { said = true; kit.say('Ho, ho, ho, você vai me pagar, Peter Pan!'); }
    },
  };
};

export default jollyRoger;
