/**
 * Le décor de l'histoire : repère de mission, galettes dorées, stand de Mado, personnages qui parlent.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon, mk, tex } from '../image/textures.js';
import { scene } from './scene.js';
import { boiteArrondie } from '../commun/geo.js';
import { monde, npcs } from './etat.js';
import { Person } from '../personnages/personne.js';
import type { Point, Look } from '../commun/types.js';

export const marker: any = new THREE.Group();
{
  const m = new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.28,
      side: 2,
      depthWrite: false,
    }),
    a = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 7, 28, 1, true).translate(0, 3.5, 0), m),
    b = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38).scale(0.8, 1.3, 0.8),
      toon({ color: 0xffc21a, emissive: 0xffa000, emissiveIntensity: 0.7 }),
    );
  const cv = mk(8, 128),
    g = cv.getContext('2d'),
    q = g.createLinearGradient(0, 0, 0, 128);
  q.addColorStop(0, '#000');
  q.addColorStop(1, '#fff');
  g.fillStyle = q;
  g.fillRect(0, 0, 8, 128);
  m.alphaMap = tex(cv, false);
  marker.add(a, b);
  marker.b = b;
  scene.add(marker);
  marker.visible = false;
}
export const formeGalette = (() => {
  const p = (g: any, c: THREE.ColorRepresentation) => {
    g = g.index ? g.toNonIndexed() : g;
    const q = new THREE.Color(c),
      a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) a.set([q.r, q.g, q.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  return mergeGeometries([
    p(new THREE.CapsuleGeometry(0.09, 0.62, 6, 14), '#a4502c'),
    p(new THREE.CylinderGeometry(0.16, 0.11, 0.52, 18, 1, true).translate(0, -0.1, 0), '#8a6034'),
    p(new THREE.CylinderGeometry(0.145, 0.1, 0.52, 18, 1, true).translate(0.02, -0.08, 0.01), '#a87c46'),
  ]);
})();
export const galM = toon({ vertexColors: true, side: 2, roughness: 0.5 }),
  goldM = toon({
    color: 0xffc84a,
    metalness: 0.75,
    roughness: 0.25,
    emissive: 0xb06a00,
    emissiveIntensity: 0.5,
    side: 2,
  });
export let golds: any[] = [];

/**
 * Construit le stand de Mado. Renvoie une fonction qui donne la place d'un point du stand dans la ville.
 */
export function stand(x: number, z: number, cap: number) {
  const g = new THREE.Group(),
    st = (c: number, o = {}) => toon({ color: c, roughness: 0.7, ...o }),
    b = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.MeshStandardMaterial) => {
      const q = new THREE.Mesh(boiteArrondie(w, h, d), m);
      q.position.set(x, y, z);
      q.castShadow = q.receiveShadow = true;
      g.add(q);
      return q;
    };
  const wd = st(0x8a5a30);
  b(3, 0.95, 0.8, 0, 0.48, 0, wd);
  b(3.2, 0.06, 1, 0, 0.98, 0, st(0xd8c7a0));
  for (const s of [-1, 1]) for (const d of [0.4, -1.5]) b(0.07, 2.5, 0.07, s * 1.5, 1.25, d, st(0xe8e4da));
  const cv = mk(256, 64),
    c = cv.getContext('2d');
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#f4ecdc' : '#c4242e';
    c.fillRect(i * 32, 0, 32, 64);
  }
  const aw = b(3.5, 0.05, 2.6, 0, 2.62, -0.5, toon({ map: tex(cv), roughness: 0.9 }));
  aw.rotation.x = 0.16;
  const sc = mk(1024, 200),
    q = sc.getContext('2d');
  q.fillStyle = '#1c1a1a';
  q.fillRect(0, 0, 1024, 200);
  q.fillStyle = '#ffd23f';
  q.font = '900 104px Georgia,serif';
  q.textAlign = 'center';
  q.fillText('CHEZ MADO', 512, 92);
  q.fillStyle = '#f6eeda';
  q.font = 'italic 60px Georgia,serif';
  q.fillText('galette-saucisse, et rien d’autre', 512, 168, 980);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.56), toon({ map: tex(sc), roughness: 0.8 }));
  sg.position.set(0, 0.56, 0.41);
  g.add(sg);
  const bi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.29, 0.1, 24),
    st(0x1d1d1f, { metalness: 0.5 }),
  );
  bi.position.set(-0.8, 1.06, 0);
  g.add(bi);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(formeGalette, galM);
    m.scale.setScalar(0.55);
    m.rotation.set(1.57, 0, i * 0.1 - 0.2);
    m.position.set(0.2 + i * 0.22, 1.08, 0);
    g.add(m);
  }
  g.position.set(x, 0, z);
  g.rotation.y = cap;
  scene.add(g);
  const cs = Math.cos(cap),
    sn = Math.sin(cap),
    w = (a: number, d: number): Point => [x + a * cs + d * sn, z - a * sn + d * cs],
    p = [w(-1.6, 0.5), w(1.6, 0.5), w(1.6, -0.5), w(-1.6, -0.5)];
  p.forEach((a, i) => {
    const e = p[(i + 1) % 4];
    monde.city.addSeg(a[0], a[1], e[0], e[1], 1.1, 1);
  });
  return w;
}

/** Ajoute un personnage de l'histoire. id : son nom court dans histoire.ts. */
export function npc(
  id: string,
  look: Look,
  x: number,
  z: number,
  cap: number,
  mode: string = 'walk',
): Person {
  const p = new Person(look, scene);
  Object.assign(p, { x, z, yaw: cap, mode, home: mode });
  npcs[id] = p;
  return p;
}
