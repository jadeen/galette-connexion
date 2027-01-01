/**
 * Appelle la construction de tous les monuments faits main, et contient l'hôtel du Molant.
 *
 * Le reste de la ville est déduit du plan. Dans lieux/, chaque façade est au contraire décrite travée par travée,
 * d'après photos : on dit « à 5 m du sol, douze fenêtres en arc de 1,4 m sur 3, avec fronton ».
 *
 * contours.ts découpe le contour d'un bâtiment en façades (Path), et kit.ts les bâtit (Kit).
 * Les façades se lisent de gauche à droite, vues de la rue ; x va vers l'est, z vers le sud.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit } from './kit.js';
import { rvb, paths, TUF, decale } from './contours.js';
import { mairie, QUART } from './mairie.js';
import { opera } from './opera.js';
import { parlement } from './parlement.js';
import { halles, hallAt } from './halles.js';
import { tnb, ubu } from './janvier/tnb.js';
import { france3 } from './janvier/france3.js';
import { zola } from './janvier/zola.js';
import { cpam, impots, ricoeur } from './janvier/gambetta.js';
import { champsLibres, le360 } from './janvier/champs-libres.js';
import { gensDuHall } from './janvier/hall.js';
import { placeDeGaulle } from './janvier/place-de-gaulle.js';
import { liberte, pathe } from './janvier/esplanade.js';
import { rng, toon, mk, tex } from '../image/textures.js';
import { boiteArrondie } from '../commun/geo.js';
import { marcheCouvert } from './marche.js';
import type { City } from '../ville/ville.js';
import type { Hasard } from '../commun/types.js';

function molant(city: City) {
  const b = city.D.b.find((q) => /Hôtel du Molant/.test(q.n || ''));
  if (!b) return;
  const cx = (b.bb[0] + b.bb[2]) / 2,
    cz = (b.bb[1] + b.bb[3]) / 2,
    K = new Kit(city, cx, cz),
    cr = rvb('#efe3c8'),
    ring = b.r.slice().reverse(),
    g = rvb('#e9dcc6');
  const rs = [ring, ...b.hr.map((h) => h.slice().reverse())];
  for (const r of rs)
    for (const P of paths(r)) {
      const n = P.L < 3 ? 0 : Math.max(1, Math.round(P.L / 4.6));
      K.facade(P, n, [
        { h: 0.9, m: 'granit' },
        {
          h: 4.3,
          m: 'uni',
          c: cr,
          op: (i) =>
            r == ring && P.L > 25 && i == n >> 1
              ? { w: 1.7, h: 3, y: 0, g: 'porte', fm: 'granit', fc: g, f: 0.4, sill: 0 }
              : { w: 1.5, h: 2.5, y: 0.7, fm: 'granit', fc: g, f: 0.36 },
        },
        { h: 4, m: 'uni', c: cr, op: () => ({ w: 1.5, h: 2.5, y: 0.75, f: 0.3, fc: TUF }) },
      ]);
    }
  K.band(ring, 5.15, 0.22, 0.14);
  K.band(ring, 8.85, 0.4, 0.45);
  for (const P of paths(ring))
    if (P.L > 25)
      for (const s of [0.2, 0.8]) {
        const f = P.frame(P.L * s);
        K.box(f, 1.1, 7, 1.6, 0, 9.4, -3.2, 'uni', rvb('#c9b48f'));
        K.box(f, 1.3, 0.3, 1.8, 0, 16.4, -3.2, 'uni', rvb('#b98a66'));
      }
}
export function monuments(city: City) {
  mairie(city);
  opera(city);
  parlement(city);
  halles(city);
  molant(city);
  tnb(city);
  ubu(city);
  france3(city);
  zola(city);
  liberte(city);
  pathe(city);
  cpam(city);
  impots(city);
  ricoeur(city);
  champsLibres(city);
  le360(city);
  placeDeGaulle(city);
}

// marché du samedi autour des halles et lampadaires à deux lanternes sur les places
export function placesLife(city: City) {
  const R = rng(1622),
    peinture = (c: THREE.ColorRepresentation, o: any = {}) => toon({ color: c, roughness: 0.8, ...o }),
    boite = (w: number, h: number, d: number, x: number, y: number, z: number) =>
      boiteArrondie(w, h, d).translate(x, y, z);
  const libre = (x: number, z: number, r: number, marge: number) => {
    const o = { x, z };
    return !city.inBuilding(x, z) && !city.onRoad(x, z, marge) && !city.push(o, r);
  };
  etalsAutourDesHalles(city, libre, R, peinture, boite);
  lampadairesAnciens(city, libre, R, peinture);
  city.lamps.push(...marcheCouvert(city, peinture, boite));
  city.folk.push(...gensDuHall(city));
}

/** Les étals en plein air autour des halles. */
function etalsAutourDesHalles(
  city: City,
  libre: (x: number, z: number, r: number, marge: number) => boolean,
  R: Hasard,
  peinture: (c: THREE.ColorRepresentation, o?: any) => THREE.MeshStandardMaterial,
  boite: (w: number, h: number, d: number, x: number, y: number, z: number) => THREE.BufferGeometry,
) {
  const st: any[] = [],
    cs = ['#b5352e', '#2f6b4a', '#2b5b8c', '#d99a2b'],
    by = cs.map((): any[] => []);
  for (const b of city.D.b)
    if (/^Halles Martenot/.test(b.n || ''))
      for (const d of [5.2, 10.6, 16])
        for (const P of paths(decale(b.r.slice().reverse(), d)))
          for (let s = 3; s < P.L - 3; s += 4.2) {
            const f = P.frame(s),
              [x, z] = f.o;
            if (
              Math.abs(s - P.L / 2) < 4.2 ||
              hallAt(city, x, z) ||
              Math.hypot(x + 316, z + 158) < 17 ||
              st.length > 44 ||
              st.some((q) => Math.hypot(q[0] - x, q[2] - z) < 3.9) ||
              !libre(x, z, 1.7, 2.3)
            )
              continue;
            const l = [x, 0, z, Math.atan2(f.n[0], f.n[1]), 1];
            st.push(l);
            by[(R() * 4) | 0].push(l);
          }
  for (const l of st)
    for (const u of [-0.9, 0.9]) city.addCirc(l[0] + Math.cos(l[3]) * u, l[2] - Math.sin(l[3]) * u, 0.75);
  if (st.length) {
    const poles = [
      [-1.5, -1],
      [1.5, -1],
      [-1.5, 1],
      [1.5, 1],
    ].map(([x, z]) => new THREE.CylinderGeometry(0.03, 0.03, 2.3, 5).translate(x, 1.15, z));
    city.inst(mergeGeometries(poles), peinture(0xc9ccce, { metalness: 0.5, roughness: 0.4 }), st);
    city.inst(
      mergeGeometries([boite(2.9, 0.06, 1.1, 0, 0.82, 0.25), boite(2.9, 0.75, 0.03, 0, 0.42, 0.78)]),
      peinture(0xd9cdb2),
      st,
    );
    by.forEach((l, i) => {
      if (!l.length) return;
      const c = mk(256, 32),
        g = c.getContext('2d');
      for (let k = 0; k < 8; k++) {
        g.fillStyle = k % 2 ? '#f4eedd' : cs[i];
        g.fillRect(k * 32, 0, 32, 32);
      }
      const roof = mergeGeometries([
        new THREE.PlaneGeometry(3.4, 1.5).rotateX(-QUART + 0.3).translate(0, 2.45, 0.68),
        new THREE.PlaneGeometry(3.4, 1.5).rotateX(-QUART - 0.3).translate(0, 2.45, -0.68),
        new THREE.PlaneGeometry(3.4, 0.3).translate(0, 2.1, 1.4),
        new THREE.PlaneGeometry(3.4, 0.3).rotateY(Math.PI).translate(0, 2.1, -1.4),
      ]);
      city.inst(roof, toon({ map: tex(c), side: 2, roughness: 0.9 }), l);
    });
    const goods = [0xc8402f, 0xe08a2c, 0x5f8f3a, 0xe3c65a, 0x7a4a7a].map((c, i): [any, number] => [
      peinture(c),
      i,
    ]);
    for (const [m, i] of goods) {
      const g = [];
      for (let a = 0; a < 5; a++)
        for (let q = 0; q < 2; q++)
          g.push(
            new THREE.IcosahedronGeometry(0.1, 0).translate(
              -1.16 + i * 0.56 + (a % 3) * 0.16,
              1.02 + (a > 2 ? 0.1 : 0),
              0.02 + q * 0.34 + (a > 2 ? 0.08 : 0),
            ),
          );
      city.inst(mergeGeometries(g), m, st);
    }
    city.inst(
      mergeGeometries([0, 1, 2, 3, 4].map((i) => boite(0.52, 0.12, 0.75, -1.12 + i * 0.56, 0.91, 0.2))),
      peinture(0xa9834f),
      st,
    );
  }
}

/** Les lampadaires à deux bras du centre ancien. */
function lampadairesAnciens(
  city: City,
  libre: (x: number, z: number, r: number, marge: number) => boolean,
  R: Hasard,
  peinture: (c: THREE.ColorRepresentation, o?: any) => THREE.MeshStandardMaterial,
) {
  const L = [];
  for (const [x, z] of [
    [24, 28],
    [24, -42],
    [44, 28],
    [44, -42],
    [70, 24],
    [70, -40],
    [136, -118],
    [188, -118],
    [149, -132],
    [176, -132],
    [-345, -152],
    [-325, -165],
    [-270, -196],
    [-300, -90],
    [-262, -122],
  ]) {
    const o = city.free(x, z, 0.7);
    if (!libre(o.x, o.z, 0.6, 1) || city.lamps.some((q) => Math.hypot(q[0] - o.x, q[2] - o.z) < 6)) continue;
    L.push([o.x, 0, o.z, R() * 3, 1]);
    city.addCirc(o.x, o.z, 0.2);
  }
  const arm = (s: number) => [
    new THREE.TorusGeometry(0.42, 0.035, 5, 10, Math.PI).translate(s * 0.42, 4.7, 0),
    new THREE.CylinderGeometry(0.3, 0.05, 0.1, 6).translate(s * 0.84, 4.72, 0),
    new THREE.ConeGeometry(0.3, 0.28, 6).translate(s * 0.84, 4.68, 0),
  ];
  city.inst(
    mergeGeometries([
      new THREE.CylinderGeometry(0.06, 0.1, 4.9, 8).translate(0, 2.45, 0),
      new THREE.CylinderGeometry(0.16, 0.24, 1, 8).translate(0, 0.5, 0),
      new THREE.SphereGeometry(0.1, 8, 6).translate(0, 4.95, 0),
      ...arm(1),
      ...arm(-1),
    ]),
    peinture(0x1f3a34, { metalness: 0.5, roughness: 0.5 }),
    L,
  );
  city.inst(
    mergeGeometries(
      [-1, 1].map((s) => new THREE.CylinderGeometry(0.22, 0.12, 0.56, 6).translate(s * 0.84, 4.3, 0)),
    ),
    city.M.lamp,
    L,
    false,
  );
}
