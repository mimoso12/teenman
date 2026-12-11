import * as THREE from 'three';
import {GOLD,LIME,canvasTexture,chime,damp,glowSprite,particles,rand,tick,type SceneFactory} from './kit';
import {cultPick} from './oracle';

const SUITS = [{s: '♥', c: '#c8102e'}, {s: '♦', c: '#c8102e'}, {s: '♠', c: '#111'}, {s: '♣', c: '#111'}];
const RANKS = ['A', 'K', 'Q', 'J', '10', '7', '3'];
const DEPTH = 150;

function cardFace() {
  const suit = SUITS[Math.floor(Math.random() * 4)], rank = RANKS[Math.floor(Math.random() * RANKS.length)];
  return canvasTexture(128, 180, c => {
    c.fillStyle = '#f7f3ea'; c.beginPath(); c.roundRect(0, 0, 128, 180, 12); c.fill();
    c.fillStyle = suit.c; c.font = 'bold 26px Georgia, serif'; c.fillText(rank, 10, 32); c.font = '22px Georgia, serif'; c.fillText(suit.s, 11, 56);
    c.font = '72px Georgia, serif'; c.textAlign = 'center'; c.fillText(suit.s, 64, 116);
  });
}
const cardBack = () => canvasTexture(64, 90, c => {
  c.fillStyle = '#8e1b2c'; c.fillRect(0, 0, 64, 90); c.strokeStyle = '#f7f3ea'; c.lineWidth = 2;
  for (let i = -90; i < 90; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 90, 90); c.stroke(); }
  c.strokeRect(4, 4, 56, 82);
});
const clockFace = () => canvasTexture(128, 128, c => {
  c.fillStyle = '#fbf6e6'; c.beginPath(); c.arc(64, 64, 62, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#222'; c.font = 'bold 14px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  ['XII', 'III', 'VI', 'IX'].forEach((n, i) => { const a = i * Math.PI / 2 - Math.PI / 2; c.fillText(n, 64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); });
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.fillRect(64 + Math.cos(a) * 56 - 1, 64 + Math.sin(a) * 56 - 1, 3, 3); }
});

const wonderland: SceneFactory = kit => {
  const {scene, camera, pointer} = kit;
  scene.fog = new THREE.Fog('#000000', 8, 46);
  scene.add(new THREE.AmbientLight('#ffffff', .55));
  const lamp = new THREE.PointLight('#ffe9c4', 30, 26, 1.4); scene.add(lamp);

  // A toca: parede curva com xadrez quase apagado.
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, DEPTH + 20, 24, 1, true), new THREE.MeshStandardMaterial({side: THREE.BackSide, roughness: 1, map: (() => { const t = canvasTexture(64, 64, c => { c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#17171b'; c.fillRect(0, 0, 32, 32); c.fillRect(32, 32, 32, 32); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 40); return t; })()}));
  wall.rotation.x = Math.PI / 2; wall.position.z = -DEPTH / 2; scene.add(wall);

  const back = cardBack(), cards: THREE.Mesh[] = [], watches: THREE.Group[] = [];
  const edge = new THREE.MeshStandardMaterial({color: '#e9e2d0'});
  const backMat = new THREE.MeshStandardMaterial({map: back, roughness: .6});
  const cardCount = kit.compact ? 60 : 110;
  for (let i = 0; i < cardCount; i++) {
    const a = i * .62, r = rand(2.6, 6.5), z = -4 - (i / cardCount) * (DEPTH - 20);
    const card = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.55, .02), [edge, edge, edge, edge, new THREE.MeshStandardMaterial({map: cardFace(), roughness: .55}), backMat]);
    card.position.set(Math.cos(a) * r, Math.sin(a) * r, z); card.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
    card.userData.spin = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)); scene.add(card); cards.push(card);
  }
  const brass = new THREE.MeshStandardMaterial({color: GOLD, metalness: .9, roughness: .25}), face = clockFace();
  for (let i = 0; i < (kit.compact ? 12 : 20); i++) {
    const watch = new THREE.Group(), a = i * 2.1 + 1, r = rand(1.8, 4.6);
    const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .16, 28), brass); caseMesh.rotation.x = Math.PI / 2;
    const dial = new THREE.Mesh(new THREE.CircleGeometry(.54, 28), new THREE.MeshStandardMaterial({map: face, roughness: .4})); dial.position.z = .085;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(.14, .04, 6, 14), brass); crown.position.y = .76;
    const hand = (len: number, color: THREE.ColorRepresentation) => { const g = new THREE.BoxGeometry(.035, len, .01); g.translate(0, len / 2, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color})); m.position.z = .095; return m; };
    const hourHand = hand(.28, '#111'), minuteHand = hand(.42, '#111'), secondHand = hand(.46, LIME);
    watch.add(caseMesh, dial, crown, hourHand, minuteHand, secondHand);
    watch.position.set(Math.cos(a) * r, Math.sin(a) * r, -8 - (i / 20) * (DEPTH - 30));
    watch.rotation.set(rand(-.6, .6), rand(-.6, .6), 0);
    watch.userData = {hourHand, minuteHand, secondHand, boost: 0, base: rand(.3, 1.2)};
    scene.add(watch); watches.push(watch);
  }
  const motes = particles(500, .14); scene.add(motes.points);

  // O chá: mesa comprida, xícaras, bule, a cartola e lanternas lime.
  const party = new THREE.Group(); party.position.set(0, -2.2, -DEPTH - 6); party.visible = false;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(9, .12, 2.6), new THREE.MeshStandardMaterial({color: '#f2eee4', roughness: .9})); party.add(cloth);
  [-4, 4].forEach(x => [-1, 1].forEach(z => { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.6, 6), new THREE.MeshStandardMaterial({color: '#2c1a10'})); leg.position.set(x, -.85, z); party.add(leg); }));
  const porcelain = ['#f7f3ea', '#c9e0ff', '#ffd6e0', '#d4ff00', '#f7f3ea'];
  const cupProfile = [new THREE.Vector2(0, 0), new THREE.Vector2(.14, 0), new THREE.Vector2(.2, .1), new THREE.Vector2(.24, .3), new THREE.Vector2(.22, .3)];
  for (let i = 0; i < 9; i++) {
    const cup = new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 16), new THREE.MeshStandardMaterial({color: porcelain[i % porcelain.length], roughness: .3, side: THREE.DoubleSide}));
    cup.position.set(-3.8 + i * .95, .07, rand(-.8, .8)); cup.rotation.z = Math.random() < .25 ? 1.3 : 0; party.add(cup);
  }
  const pot = new THREE.Group(); const potBody = new THREE.Mesh(new THREE.SphereGeometry(.45, 18, 12), new THREE.MeshStandardMaterial({color: '#f7f3ea', roughness: .25})); potBody.scale.y = .8;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(.05, .09, .5, 8), potBody.material); spout.position.set(.5, .1, 0); spout.rotation.z = -1;
  const lid = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({color: LIME})); lid.position.y = .38;
  pot.add(potBody, spout, lid); pot.position.set(0, .42, 0); party.add(pot);
  const hatGroup = new THREE.Group(), felt = new THREE.MeshStandardMaterial({color: '#3d2a1f', roughness: .9, flatShading: true});
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .05, 20), felt), crownMesh = new THREE.Mesh(new THREE.CylinderGeometry(.42, .36, .9, 20), felt);
  crownMesh.position.y = .47; const band = new THREE.Mesh(new THREE.CylinderGeometry(.385, .37, .14, 20), new THREE.MeshStandardMaterial({color: '#c8102e'})); band.position.y = .14;
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(.22, .16), new THREE.MeshBasicMaterial({map: canvasTexture(64, 46, c => { c.fillStyle = '#f7f3ea'; c.fillRect(0, 0, 64, 46); c.fillStyle = '#111'; c.font = 'bold 20px Georgia'; c.fillText('10/6', 8, 31); })}));
  tag.position.set(.15, .3, .38); tag.rotation.y = .3;
  hatGroup.add(brim, crownMesh, band, tag); hatGroup.position.set(3.2, .1, -.4); hatGroup.rotation.z = .15; party.add(hatGroup);
  for (let i = 0; i < 7; i++) { const l = glowSprite(i % 2 ? LIME : GOLD, 1.1, .8); l.position.set(-4.5 + i * 1.5, 2.4 + Math.sin(i) * .3, -1.6); party.add(l); }
  const partyLight = new THREE.PointLight('#fff1d0', 0, 14, 1.4); partyLight.position.set(0, 3, 2); party.add(partyLight);
  scene.add(party);

  let progress = 0, phase: 'fall' | 'tea' = 'fall', teaAt = 0, said = false;
  const fallSeconds = kit.reduced ? 16 : 11;
  function arrive() { if (phase === 'tea') return; phase = 'tea'; progress = 1; party.visible = true; teaAt = performance.now(); kit.setAction(null); kit.hint('Bem-vindo ao chá. Aqui são sempre seis horas.'); chime(kit.audio(), 990, .06); }
  kit.hint('Você está caindo. Toque nos relógios para dar corda no tempo.');
  kit.setAction({label: 'Ir direto pro chá', run: arrive});
  kit.onTap(() => {
    const hit = kit.pick(watches);
    if (!hit) return;
    let o: THREE.Object3D | null = hit.object; while (o && !watches.includes(o as THREE.Group)) o = o.parent;
    if (o) { o.userData.boost = 14; tick(kit.audio(), 2400, .07); tick(kit.audio(), 1700, .05, .12); }
  });

  const look = new THREE.Vector3();
  return {
    update(t, dt) {
      if (phase === 'fall') { progress = Math.min(1, progress + dt / fallSeconds); if (progress >= 1) arrive(); }
      const z = -progress * (DEPTH - 6);
      if (phase === 'fall') {
        camera.position.set(damp(camera.position.x, pointer.x * 1.4, 2, dt), damp(camera.position.y, pointer.y * 1.4, 2, dt), z + 4);
        look.set(camera.position.x * .3, camera.position.y * .3, z - 10); camera.lookAt(look);
        camera.rotateZ(t * .5);
        lamp.position.set(0, 0, z - 2);
      } else {
        const k = Math.min(1, (performance.now() - teaAt) / 1800), ease = 1 - Math.pow(1 - k, 3);
        camera.position.set(pointer.x * .8, THREE.MathUtils.lerp(0, .6, ease) + pointer.y * .3, THREE.MathUtils.lerp(-DEPTH + 2, -DEPTH + 1.5, ease));
        camera.up.set(0, 1, 0); camera.lookAt(0, -2, -DEPTH - 6);
        partyLight.intensity = ease * 26; lamp.intensity = 30 * (1 - ease);
        pot.rotation.z = Math.sin(t * 2) * .05; hatGroup.rotation.y = t * .4;
        if (!said && k > .6) { said = true; kit.say(cultPick(), 'ai'); kit.unlock(); }
      }
      cards.forEach(card => { card.rotation.x += card.userData.spin.x * dt; card.rotation.y += card.userData.spin.y * dt; card.rotation.z += card.userData.spin.z * dt * .5; });
      watches.forEach(w => {
        const d = w.userData; d.boost = Math.max(0, d.boost - dt * 6); const speed = d.base + d.boost;
        d.secondHand.rotation.z -= dt * speed * 3; d.minuteHand.rotation.z -= dt * speed * .3; d.hourHand.rotation.z -= dt * speed * .03;
        w.rotation.y += dt * (.3 + d.boost * .2);
      });
      if (phase === 'fall' && Math.random() < .7) motes.emit(new THREE.Vector3(rand(-6, 6), rand(-6, 6), z - rand(4, 14)), new THREE.Vector3(0, 0, rand(2, 5)), Math.random() < .4 ? LIME : GOLD, 2);
      motes.update(dt, 0, 1);
    },
  };
};

export default wonderland;
