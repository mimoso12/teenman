import * as THREE from 'three';
import {GOLD,LIME,canvasTexture,chime,damp,glowSprite,particles,rand,type SceneFactory} from './kit';
import {artPoint,cloth,crocodile,hookStanding,hookSwordArm,layered,peterStanding,peterSwordArm,shipBack,shipFront,type Art} from './silhouettes';

const swell = (x: number, t: number) => Math.sin(x * .55 + t * 1.2) * .16 + Math.sin(x * 1.3 - t * 1.7) * .06 + Math.sin(x * 2.9 + t * 2.6) * .025;

// Por cima do feed: o Jolly Roger entra pela esquerda sobre ondas próprias, duela e vai embora.
const jollyRoger: SceneFactory = kit => {
  const {scene} = kit;
  let view = kit.viewport();
  const k = kit.compact ? .72 : 1;

  // Lua cheia com raios de luz volumétrica atravessando a tela.
  const moon = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(.55 * k, 48), new THREE.MeshBasicMaterial({color: '#f3ecd0', transparent: true, opacity: .92}));
  moon.add(glowSprite('#fff4c8', 4.2 * k, .32), disc, glowSprite('#ffffff', 1.4 * k, .5));
  const rayTexture = canvasTexture(64, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,244,200,.9)'); g.addColorStop(1, 'rgba(255,244,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(28, 0); c.lineTo(36, 0); c.lineTo(64, 256); c.lineTo(0, 256); c.fill(); });
  const rays = Array.from({length: 5}, (_, i) => { const geo = new THREE.PlaneGeometry(1.4, 9); geo.translate(0, -4.5, 0); const ray = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: rayTexture, transparent: true, opacity: .05, depthWrite: false, blending: THREE.AdditiveBlending})); ray.rotation.z = .35 + i * .22; moon.add(ray); return ray; });
  moon.position.z = -3; scene.add(moon);

  // Ondas: três camadas com crista lime, presas à base da tela.
  type Wave = {mesh: THREE.Mesh; crest: THREE.Line; offset: number; amp: number; z: number};
  const makeWave = (color: string, opacity: number, z: number, offset: number, amp: number): Wave => {
    const geo = new THREE.PlaneGeometry(1, 1, 140, 1), tint = new THREE.Color(color), rgba = new Float32Array(282 * 4);
    // Crista mais densa, base quase transparente: os posts continuam aparecendo por baixo do mar.
    for (let i = 0; i < 282; i++) rgba.set([tint.r, tint.g, tint.b, i < 141 ? opacity : opacity * .28], i * 4);
    geo.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false}));
    const crestGeo = new THREE.BufferGeometry(); crestGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(141 * 3), 3));
    const crest = new THREE.Line(crestGeo, new THREE.LineBasicMaterial({color: LIME, transparent: true, opacity: .55, blending: THREE.AdditiveBlending}));
    mesh.position.z = z; crest.position.z = z + .001; mesh.frustumCulled = false; crest.frustumCulled = false; scene.add(mesh, crest);
    return {mesh, crest, offset, amp, z};
  };
  const waves = [makeWave('#13306a', .55, -.4, 0, 1.15), makeWave('#0c2250', .7, .35, 2.1, 1), makeWave('#071636', .82, .6, 4.3, .8)];

  // O navio em camadas: velas e mastros atrás, duelistas no convés, casco na frente.
  const ship = new THREE.Group(); scene.add(ship);
  const sw = Math.min(7.6, view.width * (kit.compact ? .98 : .55));
  const back = layered(shipBack, sw, {glowOpacity: .22}), front = layered(shipFront, sw, {glowOpacity: .3});
  front.position.z = .12; ship.add(back, front);
  const flagTexture = canvasTexture(128, 86, c => {
    c.fillStyle = '#050505'; c.fillRect(0, 0, 128, 86); c.fillStyle = '#f3f3f3'; c.strokeStyle = '#f3f3f3'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(38, 66); c.lineTo(90, 26); c.moveTo(38, 26); c.lineTo(90, 66); c.stroke();
    c.beginPath(); c.arc(64, 38, 16, 0, Math.PI * 2); c.fill(); c.fillRect(56, 46, 16, 12);
    c.fillStyle = '#050505'; c.beginPath(); c.arc(58, 37, 4, 0, Math.PI * 2); c.arc(70, 37, 4, 0, Math.PI * 2); c.fill();
  });
  const flagGeo = new THREE.PlaneGeometry(sw * .12, sw * .08, 12, 3); flagGeo.translate(sw * .06, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshBasicMaterial({map: flagTexture, side: THREE.DoubleSide, transparent: true}));
  const flagAt = artPoint(shipBack, sw, 562, 24); flag.position.set(flagAt.x, flagAt.y - sw * .035, -.01); ship.add(flag);
  const flagBase = Float32Array.from(flagGeo.attributes.position.array as Float32Array);
  [[96, 412], [136, 414], [176, 416]].forEach(([x, y]) => { const p = artPoint(shipFront, sw, x, y), l = glowSprite(GOLD, sw * .07, .7); l.position.set(p.x, p.y, .2); front.add(l); });

  // Duelistas: corpo, capa e braço da espada articulado no ombro.
  const man = sw * 260 / 1024, hookW = man * 256 / 512, peterW = hookW * .92;
  const hook = layered(hookStanding, hookW, {pivot: [128, 486], glowOpacity: .5}), peter = layered(peterStanding, peterW, {pivot: [128, 474], glowOpacity: .6});
  const hookArm = layered(hookSwordArm, hookW * 1.25, {pivot: [4, 32]}), peterArm = layered(peterSwordArm, peterW, {pivot: [4, 32]});
  const local = (art: Art, w: number, x: number, y: number, pivot: [number, number]) => new THREE.Vector2((x - pivot[0]) / art.w * w, (pivot[1] - y) / art.w * w);
  const hs = local(hookStanding, hookW, 104, 202, [128, 486]), ps = local(peterStanding, peterW, 154, 204, [128, 474]);
  hookArm.position.set(hs.x, hs.y, .02); hookArm.scale.x = -1; hook.add(hookArm);
  peterArm.position.set(ps.x, ps.y, .02); peter.add(peterArm);
  const coatTail = cloth('#7c1626', 'rgba(74,13,24,.2)', hookW * .62, man * .3, 'top', true);
  const tailAt = local(hookStanding, hookW, 150, 300, [128, 486]); coatTail.position.set(tailAt.x, tailAt.y, -.02); hook.add(coatTail);
  const capeTail = cloth('#3f8f3a', 'rgba(47,107,44,0)', peterW * .4, man * .14, 'top', true);
  const capeAt = local(peterStanding, peterW, 128, 300, [128, 474]); capeTail.position.set(capeAt.x, capeAt.y, -.02); peter.add(capeTail);
  const deckPeter = artPoint(shipFront, sw, 450, 434), deckHook = artPoint(shipFront, sw, 680, 434);
  hook.position.set(deckHook.x, deckHook.y, .06); peter.position.set(deckPeter.x, deckPeter.y, .06);
  ship.add(hook, peter);

  // Tic-Tac, meio submerso, rondando entre as ondas.
  const croc = layered(crocodile, 2.3 * k, {glowOpacity: .28});
  const eyeAt = artPoint(crocodile, 2.3 * k, 334, 76), eye = glowSprite('#f6ff8a', .35 * k, .95); eye.position.set(eyeAt.x, eyeAt.y, .02); croc.add(eye);
  croc.position.z = .45; scene.add(croc);

  const sparks = particles(700, .11), spray = particles(500, .07);
  scene.add(sparks.points, spray.points);
  const tipA = new THREE.Vector3(), tipB = new THREE.Vector3(), mid = new THREE.Vector3();
  const hookTip = new THREE.Vector3((316 - 4) / 320 * hookW * 1.25, 0, 0), peterTip = new THREE.Vector3((256 - 4) / 260 * peterW, 0, 0);

  let phase: 'enter' | 'duel' | 'exit' = 'enter', phaseAt = 0, hits = 0, lunge = 0, nextClash = 4, elapsed = 0;
  const waveTop = () => -view.height / 2 + view.height * (kit.compact ? .26 : .22);
  function clash(byUser: boolean) {
    if (phase === 'exit') return;
    lunge = 1; nextClash = elapsed + rand(1.6, 2.4);
    window.setTimeout(() => {
      mid.addVectors(tipA, tipB).multiplyScalar(.5);
      for (let i = 0; i < (byUser ? 110 : 45); i++) sparks.emit(mid, new THREE.Vector3(rand(-3.5, 3.5), rand(-.5, 4.5), rand(-1, 1)), Math.random() < .75 ? LIME : new THREE.Color('#ffffff'), rand(.35, .9));
      chime(kit.audio(), 1500 + Math.random() * 300, byUser ? .06 : .03);
      (hook.userData.glow as THREE.Mesh).scale.setScalar(1.15); (peter.userData.glow as THREE.Mesh).scale.setScalar(1.15);
      if (!byUser) return;
      hits++;
      if (hits < 5) kit.hint(`Golpe ${hits} de 5. O tique-taque está chegando perto do capitão.`);
      if (hits === 5) { kit.unlock(); kit.say('Ho, ho, ho! O capitão perdeu a espada e o Tic-Tac está chegando. O convés é do Peter.'); phase = 'exit'; phaseAt = elapsed; kit.setAction(null); }
    }, 150);
  }
  kit.hint('O Jolly Roger está passando pelo seu feed. Toque em golpear para cruzar espadas: cinco golpes vencem o duelo.');
  kit.setAction({label: 'Golpear', run: () => clash(true)});

  const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3), easeIn = (x: number) => Math.pow(Math.min(1, Math.max(0, x)), 2.2);

  return {
    update(t, dt) {
      elapsed = t; view = kit.viewport();
      const hw = view.width / 2, hh = view.height / 2, top = waveTop();
      moon.position.set(-hw + 1.4 * k, hh - 1.5 * k, -3);
      rays.forEach((ray, i) => { (ray.material as THREE.MeshBasicMaterial).opacity = .035 + Math.sin(t * .6 + i * 1.7) * .02; ray.rotation.z = .35 + i * .22 + Math.sin(t * .15 + i) * .04; });

      waves.forEach((wave, w) => {
        const pos = (wave.mesh.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute, crest = wave.crest.geometry.attributes.position as THREE.BufferAttribute;
        const y0 = top - w * .22 * k, bottom = -hh - .4;
        for (let i = 0; i <= 140; i++) {
          const x = -hw - 1 + (i / 140) * (view.width + 2), y = y0 + swell(x + wave.offset, t + w) * wave.amp * k;
          pos.setXYZ(i, x, y, 0); pos.setXYZ(i + 141, x, bottom, 0); crest.setXYZ(i, x, y, 0);
          if (w === 2 && Math.random() < .004) spray.emit(new THREE.Vector3(x, y, wave.z + .01), new THREE.Vector3(rand(-.2, .2), rand(.3, .9), 0), Math.random() < .5 ? LIME : new THREE.Color('#ffffff'), rand(.4, .9));
        }
        pos.needsUpdate = true; crest.needsUpdate = true;
      });

      // Travessia: entra, segura no centro durante o duelo e sai pela direita depois da vitória.
      const start = -hw - sw * .6, end = hw + sw * .6, hold = kit.compact ? 0 : -hw * .12;
      if (phase === 'enter') { ship.position.x = THREE.MathUtils.lerp(start, hold, easeOut(t / 5)); if (t > 5) phase = 'duel'; }
      else if (phase === 'duel') ship.position.x = hold + Math.sin(t * .3) * .15;
      else { const p = (t - phaseAt - 1.2) / 6; ship.position.x = THREE.MathUtils.lerp(hold, end, easeIn(p)); if (p > 1.05) kit.close(); }
      const anchor = artPoint(shipFront, sw, 512, 566).y;
      ship.position.y = top - anchor + swell(ship.position.x, t) * .7 * k - .05;
      ship.rotation.z = Math.sin(t * .9) * .035 + (swell(ship.position.x + .8, t) - swell(ship.position.x - .8, t)) * .12;
      const fp = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fp.count; i++) { const x = flagBase[i * 3]; fp.setY(i, flagBase[i * 3 + 1] + Math.sin(x * 14 - t * 6) * x * .06); fp.setZ(i, Math.sin(x * 11 - t * 5) * x * .08); }
      fp.needsUpdate = true;

      // Esgrima: guarda que respira, avanço no golpe e o capitão perdendo o equilíbrio no fim.
      if (phase === 'duel' && t > nextClash) clash(false);
      lunge = Math.max(0, lunge - dt * 2.8);
      const e = Math.sin(lunge * Math.PI), guard = Math.sin(t * 2.3) * .22;
      hookArm.rotation.z = -(.18 + guard - e * .5); peterArm.rotation.z = .22 - guard * .8 + e * .45;
      hook.position.x = deckHook.x - e * .06; peter.position.x = deckPeter.x + e * .08;
      peter.position.y = deckPeter.y + Math.max(0, Math.sin(t * 2.2)) * man * .14 + (phase === 'exit' ? Math.min(1, (t - phaseAt) * .6) * man * .5 : 0);
      if (phase === 'exit') hook.rotation.z = damp(hook.rotation.z, .25, 3, dt);
      coatTail.userData.flutter(t, 1.3, .9); capeTail.userData.flutter(t + 1, 1.4, 1.2);
      [hook, peter].forEach(g => { const glow = g.userData.glow as THREE.Mesh; glow.scale.setScalar(damp(glow.scale.x, 1, 4, dt)); });
      hookArm.updateWorldMatrix(true, false); peterArm.updateWorldMatrix(true, false);
      tipA.copy(hookTip).applyMatrix4(hookArm.matrixWorld); tipB.copy(peterTip).applyMatrix4(peterArm.matrixWorld);
      sparks.update(dt, 5, .97); spray.update(dt, 1.4, .97);

      const cx = Math.sin(t * .16) * hw * .8;
      croc.position.x = cx; croc.position.y = top - .32 * k + swell(cx, t) * .6;
      croc.scale.x = Math.cos(t * .16) > 0 ? 1 : -1; croc.rotation.z = Math.sin(t * 1.3) * .03;
      eye.material.opacity = .7 + Math.sin(t * 4) * .25;
    },
  };
};

export default jollyRoger;
