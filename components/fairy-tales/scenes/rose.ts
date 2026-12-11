import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {GOLD,LIME,chime,damp,glowSprite,particles,rand,starLayers,type SceneFactory} from './kit';

const ROSE = new THREE.Color('#c8102e');

function petalGeometry(size: number) {
  const g = new THREE.SphereGeometry(size, 14, 10, 0, Math.PI * .7, 0, Math.PI * .55);
  g.translate(0, -size * .2, 0);
  return g;
}

/** Pétala da flor: fatia vertical de esfera, para as voltas formarem um cálice. */
function cupPetal(radius: number, height: number) {
  const g = new THREE.SphereGeometry(radius, 16, 10, 0, Math.PI * .8, Math.PI * .22, Math.PI * .5);
  g.scale(1, height, 1);
  return g;
}

const roseScene: SceneFactory = kit => {
  const {scene, camera, pointer, renderer} = kit;
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environment = env;
  scene.add(starLayers(400, 2, 40), new THREE.AmbientLight('#ffffff', .15));
  const rim = new THREE.DirectionalLight('#ffffff', 1.4); rim.position.set(-3, 5, 4); scene.add(rim);

  const piece = new THREE.Group(); piece.position.y = -.4; scene.add(piece);

  // Base de madeira escura com aro dourado.
  const wood = new THREE.MeshStandardMaterial({color: '#2a160c', roughness: .5, metalness: .1});
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, .45, 64), wood); base.position.y = -1.9; piece.add(base);
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(1.56, .05, 10, 80), new THREE.MeshStandardMaterial({color: GOLD, metalness: 1, roughness: .2})); goldRing.rotation.x = Math.PI / 2; goldRing.position.y = -1.68; piece.add(goldRing);

  // A rosa: três voltas de pétalas, caule curvo e folhas.
  const rose = new THREE.Group(); rose.position.y = .55; piece.add(rose);
  const petalMat = new THREE.MeshStandardMaterial({color: ROSE, emissive: ROSE, emissiveIntensity: .55, roughness: .45, side: THREE.DoubleSide});
  const bud = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), petalMat); bud.scale.y = 1.35; bud.position.y = .04; rose.add(bud);
  [[3, .15, 1.5, .05], [4, .21, 1.3, .2], [5, .28, 1.1, .38], [6, .36, .9, .6], [7, .44, .7, .85]].forEach(([n, radius, height, open], layer) => {
    for (let i = 0; i < n; i++) {
      const petal = new THREE.Mesh(cupPetal(radius, height), petalMat);
      petal.rotation.order = 'YXZ'; petal.rotation.set(open * .55, (i / n) * Math.PI * 2 + layer * 1.1, 0);
      petal.position.y = -layer * .035; rose.add(petal);
    }
  });
  const stemCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -.15, 0), new THREE.Vector3(.12, -.9, .05), new THREE.Vector3(-.08, -1.5, 0), new THREE.Vector3(0, -2.25, 0)]);
  const green = new THREE.MeshStandardMaterial({color: '#1f5a2a', roughness: .6});
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 30, .035, 8), green); rose.add(stem);
  [[-.25, -1.1, .7], [.25, -1.55, -.7]].forEach(([x, y, r]) => { const leaf = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), green); leaf.scale.set(1, .18, .5); leaf.position.set(x, y, 0); leaf.rotation.z = r; rose.add(leaf); });
  const roseGlow = glowSprite('#ff3355', 2.4, .55), limeGlow = glowSprite(LIME, 3.6, .12); rose.add(roseGlow, limeGlow);
  const roseLight = new THREE.PointLight('#ff2a4a', 8, 6, 1.5); rose.add(roseLight);

  // Redoma: vidro físico com cúpula e corpo.
  const glassMat = new THREE.MeshPhysicalMaterial({color: '#ffffff', metalness: 0, roughness: .02, transmission: 1, thickness: .08, ior: 1.45, clearcoat: 1, envMapIntensity: 1.2, transparent: true, opacity: .9, side: THREE.DoubleSide});
  const dome = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.32, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), glassMat); cap.position.y = 1.4; dome.add(cap);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 3.1, 48, 1, true), glassMat); body.position.y = -.15; dome.add(body);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), glassMat); knob.position.y = 2.78; dome.add(knob);
  piece.add(dome);

  // Pétalas caindo em câmera lenta: dentro da redoma e soltas pela noite.
  const fallGeo = petalGeometry(.16), fallMat = new THREE.MeshStandardMaterial({color: ROSE, emissive: '#ff2a4a', emissiveIntensity: .9, side: THREE.DoubleSide, roughness: .4});
  const count = kit.compact ? 26 : 44, petals = new THREE.InstancedMesh(fallGeo, fallMat, count);
  type Fall = {p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; spin: THREE.Vector3; inside: boolean; touched: boolean};
  const span = kit.compact ? 3 : 6;
  const spawn = (f: Fall, top: boolean) => {
    if (f.inside) f.p.set(rand(-.6, .6), top ? 1.1 : rand(-1.4, 1.1), rand(-.6, .6));
    else f.p.set(rand(-span, span), top ? 5 : rand(-4, 5), rand(-2.5, 1.5));
    f.v.set(0, -rand(.12, .3), 0); f.touched = false;
  };
  const falls: Fall[] = Array.from({length: count}, (_, i) => { const f: Fall = {p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)), spin: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), inside: i < 5, touched: false}; spawn(f, false); return f; });
  scene.add(petals);
  const glints = particles(300, .1); scene.add(glints.points);

  const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ray = new THREE.Raycaster(), hand = new THREE.Vector3(), ndc = new THREE.Vector2();
  let touched = 0, unlocked = false, said = false;
  kit.hint('Passe o cursor ou o dedo pelas pétalas. Cada toque guarda um pouco do encanto.');

  return {
    update(t, dt) {
      ndc.set(pointer.x, pointer.y); ray.setFromCamera(ndc, camera); ray.ray.intersectPlane(plane, hand);
      falls.forEach((f, i) => {
        f.v.x = damp(f.v.x, Math.sin(t * .6 + i) * .18, 1, dt); f.v.z = damp(f.v.z, Math.cos(t * .5 + i) * .1, 1, dt); f.v.y = damp(f.v.y, -.22, .6, dt);
        if (!f.inside && pointer.active) {
          const dx = f.p.x - hand.x, dy = f.p.y - hand.y, d = Math.hypot(dx, dy);
          if (d < 1.1) {
            const push = (1.1 - d) * 3; f.v.x += (dx / (d || 1)) * push * dt * 4; f.v.y += (dy / (d || 1)) * push * dt * 4; f.spin.multiplyScalar(1.02);
            if (!f.touched) { f.touched = true; touched++; for (let k = 0; k < 8; k++) glints.emit(f.p, new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), Math.random() < .5 ? LIME : new THREE.Color('#ff5470'), rand(.5, 1.1)); if (touched % 3 === 0) chime(kit.audio(), 880 + touched * 40, .03); }
          }
        }
        f.p.addScaledVector(f.v, dt);
        f.r.x += f.spin.x * dt * .6; f.r.y += f.spin.y * dt * .6; f.r.z += f.spin.z * dt * .4;
        if (f.inside ? f.p.y < -1.55 : f.p.y < -4.5) spawn(f, true);
        const pos = f.inside ? f.p.clone().add(new THREE.Vector3(0, piece.position.y, 0)) : f.p;
        matrix.compose(pos, quat.setFromEuler(f.r), one); petals.setMatrixAt(i, matrix);
      });
      petals.instanceMatrix.needsUpdate = true; glints.update(dt, -.3, .96);

      const pulse = .8 + Math.sin(t * 1.7) * .2;
      roseLight.intensity = 7 * pulse + Math.min(touched, 12) * .3; roseGlow.material.opacity = .45 * pulse; limeGlow.material.opacity = .08 + Math.min(touched, 10) * .015;
      rose.rotation.y = t * .15; piece.rotation.y = damp(piece.rotation.y, pointer.x * .4, 2, dt);
      piece.position.y = -.4 + Math.sin(t * .8) * .08;
      camera.position.set(damp(camera.position.x, pointer.x * 1.2, 1.5, dt), damp(camera.position.y, .6 + pointer.y * .8, 1.5, dt), kit.compact ? 11 : 8.5); camera.lookAt(0, 0, 0);
      if (!said && t > 1.5) { said = true; kit.say('Ela só floresce para quem cuida. Guarde cada pétala que cair.'); }
      if (!unlocked && (touched >= 8 || t > 14)) { unlocked = true; kit.unlock(); kit.hint('O encanto está seguro. Pode continuar brincando com as pétalas.'); }
    },
    dispose() { env.dispose(); pmrem.dispose(); },
  };
};

export default roseScene;
