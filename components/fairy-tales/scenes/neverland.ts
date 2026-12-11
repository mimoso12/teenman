import * as THREE from 'three';
import {GOLD,LIME,damp,figure,glowSprite,particles,rand,starLayers,type SceneFactory} from './kit';

const neverland: SceneFactory = kit => {
  const {scene, camera, pointer} = kit;
  scene.fog = new THREE.FogExp2('#000000', .018);
  scene.add(new THREE.HemisphereLight('#9fb6ff', '#000000', .55));
  const moon = new THREE.DirectionalLight('#dfe8ff', 1.1); moon.position.set(-4, 6, 5); scene.add(moon);

  const stars = starLayers(kit.compact ? 900 : 1600, 3, 70); scene.add(stars);

  // A segunda estrela à direita: núcleo branco, halo lime que respira.
  const second = new THREE.Group(); second.position.set(kit.compact ? 3.2 : 7.4, 3.6, -8);
  const core = glowSprite('#ffffff', 1.6), halo = glowSprite(LIME, 5.5, .55), flare = glowSprite(GOLD, 2.8, .5);
  second.add(halo, flare, core); scene.add(second);
  const first = glowSprite('#ffffff', .9, .9); first.position.set(second.position.x - 2.2, 4.4, -9); scene.add(first);

  // Telhados de Londres em silhueta, com janelas acesas.
  const roofs = new THREE.Group(), roofMat = new THREE.MeshBasicMaterial({color: '#000000'});
  const horizon = glowSprite('#22346b', 1, .55); horizon.scale.set(60, 9, 1); horizon.position.set(0, -4.2, -7); scene.add(horizon);
  for (let i = -10; i <= 10; i++) {
    const w = rand(1.2, 2.4), h = rand(1.2, 3.2), house = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), roofMat);
    house.position.set(i * 2.1, -5.4 + h / 2, -3 - Math.random() * 2); roofs.add(house);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * .75, rand(.6, 1.2), 4), roofMat); roof.rotation.y = Math.PI / 4; roof.position.set(house.position.x, -5.4 + h + .35, house.position.z); roofs.add(roof);
    if (Math.random() < .55) { const lit = new THREE.Mesh(new THREE.PlaneGeometry(.22, .3), new THREE.MeshBasicMaterial({color: Math.random() < .3 ? LIME : GOLD})); lit.position.set(house.position.x + rand(-w / 3, w / 3), -5.4 + h * rand(.4, .8), house.position.z + .51); roofs.add(lit); }
  }
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1, 6.5, 1), roofMat); tower.position.set(-6.5, -2.4, -4.5); roofs.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(.75, 1.8, 4), roofMat); spire.rotation.y = Math.PI / 4; spire.position.set(-6.5, 1.75, -4.5); roofs.add(spire);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(.36, 24), new THREE.MeshBasicMaterial({color: '#f6e7b0'})); clock.position.set(-6.5, .2, -3.99); roofs.add(clock);
  scene.add(roofs);

  // A trupe: Peter à frente, depois Wendy, João de cartola e Miguel com o ursinho.
  const peter = figure({body: '#3f8f3a', hat: 'feather', hair: '#b5532a', scale: .9});
  const wendy = figure({body: '#a9c7ee', dress: true, hair: '#5a3a22', scale: .85});
  const john = figure({body: '#e9ecf2', hat: 'top', hair: '#2a1d14', scale: .78});
  const michael = figure({body: '#f2d7e0', hair: '#c8913f', scale: .62});
  const bear = new THREE.Group(), fur = new THREE.MeshStandardMaterial({color: '#8a5a32', flatShading: true, roughness: .9});
  const bBody = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 0), fur), bHead = new THREE.Mesh(new THREE.IcosahedronGeometry(.12, 0), fur);
  bHead.position.y = .2; [-1, 1].forEach(s => { const ear = new THREE.Mesh(new THREE.IcosahedronGeometry(.05, 0), fur); ear.position.set(s * .09, .3, 0); bear.add(ear); });
  bear.add(bBody, bHead); bear.position.set(.32, .2, .18); michael.add(bear);
  const crew = [peter, wendy, john, michael];
  const offsets = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-1.5, -.7, -.8), new THREE.Vector3(-2.8, .5, -1.4), new THREE.Vector3(-3.9, -.9, -.6)];
  crew.forEach(member => { member.rotation.z = -1.25; scene.add(member); });

  // Sininho: luz viva que puxa a fila e solta pó dourado e lime.
  const tink = new THREE.Group();
  tink.add(glowSprite(LIME, 2.2, .5), glowSprite(GOLD, 1), glowSprite('#ffffff', .45));
  const tinkLight = new THREE.PointLight(LIME, 6, 7, 1.6); tink.add(tinkLight);
  const wings = [-1, 1].map(s => { const w = new THREE.Mesh(new THREE.CircleGeometry(.16, 10), new THREE.MeshBasicMaterial({color: '#eaffb0', transparent: true, opacity: .3, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false})); w.scale.set(1, .55, 1); w.position.x = s * .12; tink.add(w); return w; });
  scene.add(tink);
  const dust = particles(kit.compact ? 700 : 1400, .2); scene.add(dust.points);

  const leader = new THREE.Vector3(-3, 0, 0), velocity = new THREE.Vector3(), prev = new THREE.Vector3(), tmp = new THREE.Vector3();
  let said = false, unlockedAt = 2.6, sparkle = 0;
  kit.hint('Mova o cursor ou o dedo. A Sininho segue você, e a trupe segue a Sininho.');

  return {
    update(t, dt) {
      const span = kit.compact ? 2.4 : 5.2;
      const autoX = Math.sin(t * .35) * span * .8 + 1, autoY = Math.sin(t * .7) * 1.3 + .4;
      const tx = pointer.active ? pointer.x * span : autoX, ty = pointer.active ? pointer.y * 2.8 : autoY;
      prev.copy(tink.position);
      tink.position.x = damp(tink.position.x, tx + .9, 3.2, dt);
      tink.position.y = damp(tink.position.y, ty + .5 + Math.sin(t * 7) * .08, 3.2, dt);
      tink.position.z = Math.sin(t * 1.3) * .5 + .6;
      velocity.subVectors(tink.position, prev).divideScalar(Math.max(dt, 1e-3));
      wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (.5 + Math.sin(t * 60) * .5); });
      tinkLight.intensity = 5 + Math.sin(t * 9) * 1.2;

      leader.x = damp(leader.x, tink.position.x - 1.3, 2.2, dt); leader.y = damp(leader.y, tink.position.y - .5, 2.2, dt);
      crew.forEach((member, i) => {
        tmp.copy(leader).add(offsets[i]); tmp.y += Math.sin(t * 1.6 + i) * .18;
        const lag = 2.6 - i * .35;
        const dx = tmp.x - member.position.x, dy = tmp.y - member.position.y;
        member.position.x = damp(member.position.x, tmp.x, lag, dt);
        member.position.y = damp(member.position.y, tmp.y, lag, dt);
        member.position.z = damp(member.position.z, tmp.z, lag, dt);
        member.rotation.z = damp(member.rotation.z, -1.25 + THREE.MathUtils.clamp(dy * .35, -.5, .5), 4, dt);
        member.rotation.x = damp(member.rotation.x, THREE.MathUtils.clamp(-dx * .08, -.3, .3), 4, dt);
        const limbs = member.userData.limbs;
        limbs.armL.rotation.x = Math.PI * .9 + Math.sin(t * 2 + i) * .12; limbs.armR.rotation.x = Math.PI * .85 + Math.cos(t * 2 + i) * .12;
        limbs.legL.rotation.x = Math.sin(t * 3 + i) * .25; limbs.legR.rotation.x = -Math.sin(t * 3 + i) * .25;
      });
      bear.rotation.z = Math.sin(t * 2) * .3;

      // Pó de pirlimpimpim: mais denso quando a Sininho corre.
      sparkle += dt * (14 + Math.min(velocity.length(), 12) * 6);
      while (sparkle > 1) {
        sparkle--;
        dust.emit(tink.position.clone().add(new THREE.Vector3(rand(-.12, .12), rand(-.12, .12), rand(-.12, .12))), new THREE.Vector3(rand(-.3, .3) - velocity.x * .08, rand(-.9, -.2), rand(-.3, .3)), Math.random() < .5 ? LIME : GOLD, rand(1.2, 2.6));
      }
      dust.update(dt, .15, .99);

      // Paralaxe 3D: camadas de estrelas e câmera respondem ao gesto.
      stars.children.forEach(layer => { const depth = layer.userData.depth as number; layer.position.x = damp(layer.position.x, -pointer.x * (1.4 + depth * 1.6) - t * (.08 + depth * .03), 2, dt); layer.position.y = damp(layer.position.y, -pointer.y * (.6 + depth), 2, dt); });
      roofs.position.x = damp(roofs.position.x, -pointer.x * .6, 2, dt);
      camera.position.x = damp(camera.position.x, pointer.x * .8, 1.6, dt); camera.position.y = damp(camera.position.y, pointer.y * .5, 1.6, dt);
      camera.lookAt(0, 0, -2);
      const pulse = 1 + Math.sin(t * 2.2) * .12; halo.scale.setScalar(5.5 * pulse); flare.material.rotation = t * .3;

      if (!said && t > 1.4) { said = true; kit.say('Segunda estrela à direita, e direto até o amanhecer.'); }
      if (t > unlockedAt) { unlockedAt = Infinity; kit.unlock(); }
    },
  };
};

export default neverland;
