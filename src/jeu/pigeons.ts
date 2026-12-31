/**
 * Les pigeons, qui picorent et s'envolent quand on approche, et les pétales portés par le vent.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from '../image/textures.js';
import { scene } from './scene.js';
import { monde } from './etat.js';
import { fosse } from '../transports/metro/tranchee.js';
import { moi, dist } from './outils.js';
import { sfx } from '../commun/audio.js';

/** Pétales qui tombent autour de la caméra. Une seule forme, recopiée 150 fois. */
export const petals = (() => {
  const n = 150,
    g = new THREE.CircleGeometry(0.055, 6).scale(1, 0.65, 1),
    m = new THREE.InstancedMesh(g, toon({ color: 0xffb7cc, side: 2 }), n),
    o = new THREE.Object3D(),
    q = Array.from({ length: n }, () => [
      Math.random() * 40,
      Math.random() * 8,
      Math.random() * 40,
      Math.random() * 6,
    ]);
  m.frustumCulled = false;
  scene.add(m);
  return (t: number, c: any, hide: any) => {
    m.visible = !hide;
    if (hide) return;
    q.forEach(([x, y, z, p], i) => {
      const w = (v: number, k: number) => k + ((((v - k) % 40) + 60) % 40) - 20;
      o.position.set(
        w(x + t * 0.7 + Math.sin(t + p) * 0.4, c.x),
        8 - ((y + t * 0.45 + 8) % 8),
        w(z + t * 0.3 + Math.cos(t * 0.8 + p) * 0.4, c.z),
      );
      o.rotation.set(t * 1.3 + p, p, t + p);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
})();
let pigeon: THREE.InstancedMesh, aile: THREE.InstancedMesh;
const birds: any[] = [],
  /** Objet vide servant à calculer la place de chaque copie. */
  brouillon = new THREE.Object3D();
export function mkBirds() {
  const g = mergeGeometries([
    new THREE.SphereGeometry(0.09, 10, 8).scale(0.8, 0.85, 1.6),
    new THREE.SphereGeometry(0.045, 8, 6).translate(0, 0.1, 0.13),
    new THREE.ConeGeometry(0.05, 0.16, 5).rotateX(-1.57).translate(0, 0.01, -0.18),
    new THREE.ConeGeometry(0.012, 0.04, 5).rotateX(1.57).translate(0, 0.1, 0.19),
  ]);
  const mt = toon({ color: 0x707885, roughness: 0.7, side: 2 }),
    hw = new THREE.PlaneGeometry(0.26, 0.15).rotateX(-1.57).translate(0.15, 0, 0);
  for (const [x, z] of [
    [55, -8],
    [-30, -322],
    [-300, -160],
    [30, 172],
    [160, -80],
  ])
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 7,
        d = 2 + Math.random() * 6,
        q: any = {
          hx: x + Math.cos(a) * d,
          hz: z + Math.sin(a) * d,
          y: 0.1,
          vy: 0,
          t: 0,
          a: Math.random() * 6,
          ph: Math.random() * 9,
        };
      q.x = q.hx;
      q.z = q.hz;
      if (!monde.city.inBuilding(q.x, q.z) && !fosse(q.x, q.z, 0.4)) birds.push(q);
    }
  pigeon = new THREE.InstancedMesh(g, mt, birds.length);
  aile = new THREE.InstancedMesh(hw, mt, birds.length * 2);
  pigeon.frustumCulled = aile.frustumCulled = false;
  pigeon.castShadow = true;
  scene.add(pigeon, aile);
}
export function runBirds(dt: number) {
  const c = moi();
  let snd1 = false;
  birds.forEach((b, i) => {
    const D = dist(b, c);
    b.ph += dt;
    if (!b.t && D < (monde.voiture ? 9 : 4)) {
      b.t = 9;
      b.a = Math.atan2(b.x - c.x, b.z - c.z) + (Math.random() - 0.5);
      snd1 = true;
    }
    if (b.t) {
      b.t = Math.max(0, b.t - dt);
      if (b.t > 4) {
        b.y += (b.t > 7 ? 4 : 0.6) * dt;
        b.x += Math.sin(b.a) * 6 * dt;
        b.z += Math.cos(b.a) * 6 * dt;
        b.a += dt * 0.7;
      } else {
        const k = dt / Math.max(b.t, dt);
        b.a = Math.atan2(b.hx - b.x, b.hz - b.z);
        b.x += (b.hx - b.x) * k;
        b.z += (b.hz - b.z) * k;
        b.y += (0.1 - b.y) * k;
        if (b.t == 0) b.y = 0.1;
      }
    } else if (Math.sin(b.ph * 0.8 + i) > 0.93) {
      b.a += dt * 3;
    }
    brouillon.position.set(b.x, b.y, b.z);
    brouillon.scale.setScalar(1.25);
    brouillon.rotation.set(b.t ? 0 : Math.max(0, Math.sin(b.ph * 2.3 + i)) * 0.7, b.a, 0);
    brouillon.updateMatrix();
    pigeon.setMatrixAt(i, brouillon.matrix);
    for (const s of [0, 1]) {
      brouillon.rotation.set(0, b.a + s * Math.PI, b.t ? Math.sin(b.ph * 26) * 0.9 * (s ? 1 : 1) : -1.35);
      if (!b.t) brouillon.scale.setScalar(0.6);
      brouillon.updateMatrix();
      aile.setMatrixAt(i * 2 + s, brouillon.matrix);
    }
  });
  pigeon.instanceMatrix.needsUpdate = aile.instanceMatrix.needsUpdate = true;
  if (snd1) sfx.wings();
}
