import * as THREE from 'three';
import {GOLD,LIME,canvasTexture,damp,glowSprite,glowTexture,particles,rand,type SceneFactory} from './kit';
import {bigBen} from './big-ben';
import {artPoint,cloth,johnFlying,layered,michaelFlying,peterFlying,tinkFlying,wendyFlying,type Art} from './silhouettes';

// Por cima do feed: a trupe cruza a tela sobre os posts reais, sem fundo.
const neverland: SceneFactory = kit => {
  const {scene, pointer} = kit;
  const k = kit.compact ? .62 : 1;
  let view = kit.viewport();

  // Céu leve: poucas estrelas cintilando e a segunda estrela à direita.
  const starGeo = new THREE.BufferGeometry(), starCount = kit.compact ? 70 : 140, starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) starPos.set([rand(-.5, .5), rand(-.5, .5), rand(-3, -1)], i * 3);
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({size: .09, map: glowTexture(), color: '#fff8dc', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  scene.add(stars);
  const second = new THREE.Group();
  const halo = glowSprite(LIME, 3.4, .35), core = glowSprite('#ffffff', 1.1), flare = glowSprite(GOLD, 1.8, .4);
  second.add(halo, flare, core); scene.add(second);

  // Big Ben no canto inferior direito, lavado por holofotes quentes; a trupe dá voltas nele.
  const tower = bigBen();
  scene.add(tower.group);
  const flood = new THREE.PointLight('#FFB35C', 0, 0, 2), flood2 = new THREE.PointLight('#FFC27A', 0, 0, 2);
  const moon = new THREE.DirectionalLight('#A9C1FF', .7); moon.position.set(-6, 8, 6);
  const nightSky = new THREE.HemisphereLight('#8EA4FF', '#2A1A08', .45);
  scene.add(flood, flood2, moon, moon.target, nightSky);
  const towerHeight = () => view.height * (kit.compact ? .5 : .66);
  const towerBase = new THREE.Vector3();
  const placeTower = () => {
    const H = towerHeight(); tower.group.scale.setScalar(H);
    tower.group.position.set(view.width / 2 - tower.halfWidth * H - (kit.compact ? .35 : .95), -view.height / 2 - .02 * H, 0);
    tower.group.rotation.y = -.32;
    towerBase.copy(tower.group.position);
    flood.position.set(towerBase.x - .25 * H, towerBase.y + .12 * H, .5 * H); flood.intensity = 9 * H;
    flood2.position.set(towerBase.x + .1 * H, towerBase.y + .5 * H, .45 * H); flood2.intensity = 4 * H;
    moon.target.position.copy(towerBase);
  };
  placeTower();

  // A trupe em camadas: halo volumétrico, arte sombreada e tecido que esvoaça.
  type Flyer = {group: THREE.Group; art: Art; width: number; flip: number; cloths: THREE.Mesh[]; feet: THREE.Vector2; lag: number; gap: number; rise: number};
  const flyer = (art: Art, width: number, lag: number, gap: number, rise: number, feet: [number, number], extra?: (g: THREE.Group, w: number) => THREE.Mesh[]) => {
    const group = layered(art, width), cloths = extra?.(group, width) ?? [];
    scene.add(group);
    return {group, art, width, flip: 1, cloths, feet: artPoint(art, width, ...feet), lag, gap, rise} satisfies Flyer;
  };
  const tunicTail = (g: THREE.Group, w: number) => { const c = cloth('#3f8f3a', 'rgba(47,107,44,0)', w * .3, w * .14, 'right', true); const p = artPoint(peterFlying, w, 282, 146); c.position.set(p.x, p.y, -.02); g.add(c); return [c]; };
  const gownTail = (g: THREE.Group, w: number) => { const c = cloth('#a9c7ee', 'rgba(169,199,238,0)', w * .42, w * .18, 'right'); const p = artPoint(wendyFlying, w, 214, 146); c.position.set(p.x, p.y, -.02); g.add(c); const ribbon = cloth('#3f6fb5', 'rgba(63,111,181,0)', w * .22, w * .05, 'right'); const r = artPoint(wendyFlying, w, 410, 84); ribbon.position.set(r.x, r.y, .01); g.add(ribbon); return [c, ribbon]; };
  const shirtTail = (g: THREE.Group, w: number) => { const c = cloth('#e9ecf2', 'rgba(233,236,242,0)', w * .22, w * .1, 'right'); const p = artPoint(johnFlying, w, 300, 140); c.position.set(p.x, p.y, -.02); g.add(c); return [c]; };

  const peter = flyer(peterFlying, 2.5 * k, 3, 1.5, .2, [130, 180], tunicTail);
  const wendy = flyer(wendyFlying, 2.3 * k, 2.6, 1.7, -.55, [180, 156], gownTail);
  const john = flyer(johnFlying, 2.1 * k, 2.3, 1.6, .45, [176, 166], shirtTail);
  const michael = flyer(michaelFlying, 1.75 * k, 2.1, 1.4, -.35, [236, 156]);
  const crew = [peter, wendy, john, michael];

  // Sininho: a luz que guia, com asas translúcidas batendo rápido.
  const tink = layered(tinkFlying, .95 * k, {glowOpacity: .95});
  const tinkAura = glowSprite(LIME, 1.6 * k, .55), tinkCore = glowSprite('#fffbe0', .5 * k, .9);
  const tinkAt = artPoint(tinkFlying, .95 * k, 360, 124); tinkAura.position.set(tinkAt.x, tinkAt.y, -.05); tinkCore.position.set(tinkAt.x, tinkAt.y, .02);
  tink.add(tinkAura, tinkCore);
  const wingTexture = canvasTexture(128, 64, c => {
    const g = c.createRadialGradient(20, 32, 2, 50, 32, 64); g.addColorStop(0, 'rgba(255,255,240,.95)'); g.addColorStop(.5, 'rgba(212,255,0,.35)'); g.addColorStop(1, 'rgba(212,255,0,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(64, 32, 62, 26, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.2; [[20, 32, 110, 14], [20, 32, 118, 34], [20, 32, 104, 52]].forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + x) / 2, (b + y) / 2 - 6, x, y); c.stroke(); });
  });
  const wings = [0, 1].map(i => { const geo = new THREE.PlaneGeometry(.5 * k, .25 * k); geo.translate(-.22 * k, 0, 0); const w = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: wingTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide})); const at = artPoint(tinkFlying, .95 * k, 350, 116); w.position.set(at.x, at.y, i ? -.03 : .03); w.rotation.z = i ? .5 : .15; tink.add(w); return w; });
  scene.add(tink);

  const dust = particles(kit.compact ? 900 : 1800, .13 * (kit.compact ? .8 : 1)), trail = particles(kit.compact ? 500 : 900, .08);
  scene.add(dust.points, trail.points);

  const lead = new THREE.Vector3(-view.width / 2 - 2, 0, 0), velocity = new THREE.Vector3(), prev = new THREE.Vector3(), foot = new THREE.Vector3();
  const lastPointer = {x: 0, y: 0, at: -10};
  let sparkle = 0, said = false, unlocked = false, flip = 1;
  kit.hint('Mova o cursor ou o dedo: a Sininho segue você. Parado, a trupe voa ao redor do Big Ben.');
  let leadZ = 0;

  return {
    update(t, dt) {
      view = kit.viewport();
      const hw = view.width / 2, hh = view.height / 2;
      placeTower(); tower.update(t);
      stars.scale.set(view.width * 1.2, view.height * 1.2, 1); (stars.material as THREE.PointsMaterial).opacity = .5 + Math.sin(t * 1.7) * .2;
      second.position.set(hw - 1.3 * k, hh - 1.4 * k, -1.5);
      halo.scale.setScalar(3.4 * k * (1 + Math.sin(t * 2.2) * .12)); flare.material.rotation = t * .25;

      // Se o gesto parou, a Sininho atravessa a tela sozinha rumo à segunda estrela.
      if (pointer.active && (Math.abs(pointer.x - lastPointer.x) > .001 || Math.abs(pointer.y - lastPointer.y) > .001)) { lastPointer.x = pointer.x; lastPointer.y = pointer.y; lastPointer.at = t; }
      const following = t - lastPointer.at < 2.5;
      // Piloto automático: atravessa o céu do feed rumo à torre e dá voltas no relógio,
      // passando por trás dela (z negativo) e de novo pela frente.
      const H = towerHeight(), clockY = towerBase.y + tower.clockY * H, cycle = t % 24;
      const rx = tower.halfWidth * H + 1.1 * k, rz = tower.halfWidth * H * 1.6 + .8 * k;
      let tx: number, ty: number, tz = 0;
      if (following) { tx = pointer.x * hw; ty = pointer.y * hh; }
      else if (cycle < 7) {
        const p = cycle / 7, ease = p * p * (3 - 2 * p);
        tx = THREE.MathUtils.lerp(-hw - 2.5, towerBase.x - rx, ease); ty = THREE.MathUtils.lerp(hh * .3, clockY + .2, ease) + Math.sin(t * .9) * hh * .12;
      } else {
        const a = Math.PI + (cycle - 7) * .62;
        tx = towerBase.x + Math.cos(a) * rx; tz = -Math.sin(a) * rz; ty = clockY + Math.sin(a * .5) * .55 * k + .2;
      }
      prev.copy(lead);
      if (!following && cycle < .05) lead.set(-hw - 2.5, ty, 0);
      leadZ = damp(leadZ, tz, 3, dt);
      lead.x = damp(lead.x, tx, following ? 3.2 : 6, dt); lead.y = damp(lead.y, ty + Math.sin(t * 6) * .05, following ? 3.2 : 6, dt);
      velocity.subVectors(lead, prev).divideScalar(Math.max(dt, 1e-3));
      if (Math.abs(velocity.x) > .4) flip = Math.sign(velocity.x);

      tink.position.copy(lead); tink.position.z = .6 + leadZ;
      tink.scale.x = damp(tink.scale.x, flip, 8, dt); tink.rotation.z = damp(tink.rotation.z, THREE.MathUtils.clamp(velocity.y * .08, -.5, .5) * flip, 6, dt);
      wings.forEach((w, i) => { w.scale.y = .35 + Math.abs(Math.sin(t * 38 + i)) * .65; });
      tinkAura.material.opacity = .45 + Math.sin(t * 9) * .12;

      // Cada um segue quem vai à frente, como uma fila de pipas.
      let ahead = tink.position, aheadZ = leadZ;
      crew.forEach((member, i) => {
        const g = member.group;
        member.flip = damp(member.flip, flip, 5 - i * .6, dt);
        const tx2 = ahead.x - member.gap * k * Math.sign(member.flip || 1), ty2 = ahead.y + member.rise * k + Math.sin(t * 1.4 + i * 1.3) * .14;
        const before = g.position.y;
        g.position.x = damp(g.position.x, tx2, member.lag, dt); g.position.y = damp(g.position.y, ty2, member.lag, dt); const z = damp(g.userData.z ?? 0, aheadZ, member.lag, dt); g.userData.z = z; g.position.z = z - i * .12;
        const vy = (g.position.y - before) / Math.max(dt, 1e-3);
        g.scale.x = member.flip; g.rotation.z = damp(g.rotation.z, THREE.MathUtils.clamp(vy * .07, -.35, .35) * Math.sign(member.flip || 1) + Math.sin(t * 1.1 + i) * .03, 4, dt);
        ((g.userData.glow as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = .4 + Math.sin(t * 2 + i) * .12;
        member.cloths.forEach((c, j) => c.userData.flutter(t + i * .4 + j, 1.2, 1.1));
        if (Math.random() < .55) { foot.set(member.feet.x * member.flip, member.feet.y, 0).applyEuler(g.rotation).add(g.position); trail.emit(foot, new THREE.Vector3(-flip * rand(.2, .7), rand(-.4, -.05), 0), Math.random() < .5 ? GOLD : LIME, rand(.6, 1.3)); }
        ahead = g.position; aheadZ = g.userData.z;
      });

      // Pó de pirlimpimpim dourado e lime, mais denso quando a Sininho acelera.
      sparkle += dt * (22 + Math.min(velocity.length(), 14) * 7);
      while (sparkle > 1) {
        sparkle--;
        dust.emit(tink.position.clone().add(new THREE.Vector3(rand(-.1, .1) + tinkAt.x * flip, rand(-.1, .1) + tinkAt.y, 0)), new THREE.Vector3(rand(-.35, .35) - velocity.x * .06, rand(-.8, -.15), rand(-.2, .2)), Math.random() < .55 ? LIME : GOLD, rand(1.2, 2.6));
      }
      dust.update(dt, .18, .985); trail.update(dt, .1, .98);

      if (!said && t > 1.2) { said = true; kit.say('Segunda estrela à direita, e direto até o amanhecer.'); }
      if (!unlocked && t > 2.6) { unlocked = true; kit.unlock(); }
    },
  };
};

export default neverland;
