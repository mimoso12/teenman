import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {GOLD,LIME,chime,damp,glowSprite,particles,rand,starLayers,type SceneFactory} from './kit';
import {mirrorPick} from './oracle';

const mirrorShader = {
  uniforms: {uTime: {value: 0}, uLight: {value: new THREE.Vector2(.5, .5)}, uLime: {value: LIME.clone()}, uWake: {value: 0}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying vec2 vUv; uniform float uTime; uniform vec2 uLight; uniform vec3 uLime; uniform float uWake;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 p = vUv - .5; float r = length(p);
      float swirl = noise(vec2(atan(p.y, p.x) * 2.0 + uTime * .15, r * 6.0 - uTime * .4));
      vec3 base = mix(vec3(.01, .015, .03), vec3(.05, .06, .09), swirl * (1.0 - r));
      float d = distance(vUv, uLight);
      float spot = exp(-d * d * 18.0) * (.55 + .45 * uWake);
      float streak = exp(-pow((vUv.x - uLight.x) * 1.2 + (vUv.y - uLight.y) * .6, 2.0) * 220.0) * .35;
      vec3 color = base + uLime * (spot + streak) + vec3(1.0) * pow(spot, 6.0) * .6;
      float vignette = smoothstep(.52, .2, r);
      gl_FragColor = vec4(color * (.5 + .5 * vignette), 1.0);
    }`,
};

const mirrorScene: SceneFactory = kit => {
  const {scene, camera, pointer, renderer} = kit;
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environment = env;
  scene.add(starLayers(500, 2, 50), new THREE.AmbientLight('#ffffff', .25));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(3, 4, 6); scene.add(key);

  // Espelho oval com moldura dourada, contas e coroa.
  const mirror = new THREE.Group(); mirror.position.set(kit.compact ? 0 : -1.6, kit.compact ? 1.5 : .2, 0); if (kit.compact) mirror.scale.setScalar(.7);
  const gold = new THREE.MeshStandardMaterial({color: GOLD, metalness: 1, roughness: .22});
  const frame = new THREE.Mesh(new THREE.TorusGeometry(1.9, .16, 18, 80), gold); frame.scale.y = 1.32; mirror.add(frame);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(1.72, .05, 10, 80), gold); inner.scale.y = 1.32; mirror.add(inner);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, bead = new THREE.Mesh(new THREE.IcosahedronGeometry(i % 7 === 0 ? .15 : .08, 1), gold); bead.position.set(Math.cos(a) * 2.12, Math.sin(a) * 2.12 * 1.32, .05); mirror.add(bead); }
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(.32, 0), new THREE.MeshPhysicalMaterial({color: LIME, metalness: .1, roughness: 0, transmission: .6, thickness: .5})); crest.position.set(0, 2.95, .1); mirror.add(crest);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(1.74, 64), new THREE.ShaderMaterial(mirrorShader)); glass.scale.y = 1.32; mirror.add(glass);
  const uniforms = (glass.material as THREE.ShaderMaterial).uniforms;
  scene.add(mirror);
  const glow = glowSprite(LIME, 6, .18); glow.position.set(mirror.position.x, mirror.position.y, -.5); scene.add(glow);

  // Sapatinho de cristal: sola, biqueira, contraforte e salto, tudo em vidro físico.
  const slipper = new THREE.Group();
  const crystal = new THREE.MeshPhysicalMaterial({color: '#f2fff8', emissive: '#1c2a10', metalness: 0, roughness: .08, transmission: .72, thickness: .6, ior: 1.52, iridescence: .7, iridescenceIOR: 1.3, clearcoat: 1, envMapIntensity: 1.6, attenuationColor: new THREE.Color('#d4ff00'), attenuationDistance: 3});
  const sole = new THREE.Shape(); sole.moveTo(-.9, -.12); sole.bezierCurveTo(-1.1, .25, -.4, .36, .3, .3); sole.bezierCurveTo(.95, .26, 1.15, .05, 1.05, -.12); sole.bezierCurveTo(.9, -.32, .2, -.3, -.2, -.26); sole.bezierCurveTo(-.6, -.24, -.82, -.24, -.9, -.12);
  const soleGeo = new THREE.ExtrudeGeometry(sole, {depth: .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 3}); soleGeo.rotateX(-Math.PI / 2);
  // O pé fica inclinado: calcanhar no alto, biqueira no chão.
  const foot = new THREE.Group(); foot.position.y = .36; foot.rotation.z = -.2; slipper.add(foot);
  foot.add(new THREE.Mesh(soleGeo, crystal));
  const toe = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), crystal); toe.scale.set(.66, .4, .34); toe.position.set(.48, .04, .02); foot.add(toe);
  const counter = new THREE.Mesh(new THREE.CylinderGeometry(.3, .28, .3, 32, 1, true, Math.PI, Math.PI), crystal); counter.scale.z = 1.05; counter.position.set(-.58, .17, .02); foot.add(counter);
  const heelX = -.7 * Math.cos(-.2), heelY = .36 - .7 * Math.sin(-.2);
  const heel = new THREE.Mesh(new THREE.CylinderGeometry(.1, .045, heelY, 16), crystal); heel.position.set(heelX + .04, heelY / 2, .02); heel.rotation.z = -.08; slipper.add(heel);
  const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(.07, .025, 48, 8, 2, 3), new THREE.MeshStandardMaterial({color: LIME, emissive: LIME, emissiveIntensity: .6})); bow.position.set(.2, .3, .02); foot.add(bow);
  slipper.position.set(kit.compact ? 0 : 2.6, kit.compact ? -2.1 : -1.2, .8); slipper.scale.setScalar(kit.compact ? .8 : 1.15); scene.add(slipper);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.05, .2, 48), new THREE.MeshStandardMaterial({color: '#141417', metalness: .6, roughness: .3})); pedestal.position.set(slipper.position.x, slipper.position.y - .15, .8); scene.add(pedestal);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.95, .015, 8, 80), new THREE.MeshBasicMaterial({color: LIME})); ring.rotation.x = Math.PI / 2; ring.position.set(pedestal.position.x, pedestal.position.y + .11, .8); scene.add(ring);
  const sparkle = particles(400, .12); scene.add(sparkle.points);

  let said = false, wake = 0, collected = false;
  kit.hint('Incline o celular ou mova o cursor para acender o espelho. Toque no sapatinho para guardá-lo.');
  // Doze badaladas discretas: é meia-noite em algum lugar.
  for (let i = 0; i < 3; i++) window.setTimeout(() => chime(kit.audio(), 392, .05), 600 + i * 900);
  function collect() {
    if (collected) return; collected = true; kit.unlock();
    for (let i = 0; i < 120; i++) sparkle.emit(slipper.position.clone().add(new THREE.Vector3(0, .6, 0)), new THREE.Vector3(rand(-2.5, 2.5), rand(0, 4), rand(-2, 2)), Math.random() < .6 ? LIME : new THREE.Color('#ffffff'), rand(.8, 1.8));
    chime(kit.audio(), 1568, .07);
    kit.hint('Moldura de cristal ativada no seu avatar.');
  }
  kit.onTap(() => { if (kit.pick([slipper])) collect(); });
  kit.setAction({label: 'Guardar o sapatinho', run: collect});

  return {
    update(t, dt) {
      const lx = pointer.active ? pointer.x : pointer.tiltX, ly = pointer.active ? pointer.y : -pointer.tiltY;
      wake = damp(wake, pointer.active || pointer.tiltX ? 1 : .35 + Math.sin(t) * .1, 2, dt);
      uniforms.uTime.value = t; uniforms.uWake.value = wake;
      uniforms.uLight.value.set(damp(uniforms.uLight.value.x, .5 + lx * .4, 4, dt), damp(uniforms.uLight.value.y, .5 + ly * .4, 4, dt));
      mirror.rotation.y = damp(mirror.rotation.y, lx * .35, 3, dt); mirror.rotation.x = damp(mirror.rotation.x, -ly * .2, 3, dt);
      key.position.set(lx * 6, 4 + ly * 3, 6);
      crest.rotation.y = t * 1.2; glow.material.opacity = .12 + wake * .14;
      slipper.rotation.y = t * (collected ? 1.4 : .6); slipper.position.y += Math.sin(t * 1.5) * .0015;
      bow.rotation.x = t * 2;
      if (Math.random() < .35) sparkle.emit(slipper.position.clone().add(new THREE.Vector3(rand(-1, 1), rand(0, 1.4), rand(-.5, .5))), new THREE.Vector3(0, rand(.2, .6), 0), Math.random() < .5 ? LIME : new THREE.Color('#ffffff'), rand(.6, 1.4));
      sparkle.update(dt, collected ? 2 : 0, .98);
      camera.position.set(damp(camera.position.x, lx * .6, 2, dt), damp(camera.position.y, ly * .4, 2, dt), kit.compact ? 12 : 9.5); camera.lookAt(0, 0, 0);
      if (!said && t > 1.6) { said = true; kit.say(mirrorPick(), 'ai'); }
    },
    dispose() { env.dispose(); pmrem.dispose(); },
  };
};

export default mirrorScene;
