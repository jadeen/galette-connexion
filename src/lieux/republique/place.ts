/**
 * La place de la République : arbres en boule, parterres, et le style de chaque immeuble.
 *
 * D'après des photos de Wikimedia Commons (2007 à 2022). Les bâtiments n'ont pas de nom dans les données :
 * la liste SPECS les reconnaît à la position de leur centre et leur donne un style et des réglages.
 * Chaque style est une fonction de palais.ts ou d'immeubles.ts.
 *
 * K est toujours la boîte à outils de lieux/kit.ts, et P une façade vue du ciel (Path).
 * x va vers l'est, z vers le sud.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { reconstruction, FB, pierre, magasin } from './immeubles.js';
import { BLEU, BEIGE, VERT, PALE, BLANC, NEUTRE, CREME, SOMBRE, PIERRE, rect } from './outils.js';
import { rvb, paths } from '../contours.js';
import { veranda, ascenseur, kiosqueB, kiosque } from './metro.js';
import { palais } from './palais.js';
import { Kit } from '../kit.js';
import { rng, toon } from '../../image/textures.js';
import { boiteArrondie } from '../../commun/geo.js';
import type { City } from '../../ville/ville.js';
import type { Point, Repere } from '../../commun/types.js';
import type { Hasard } from '../../commun/types.js';

/**
 * Réglages communs aux immeubles de la reconstruction. gen : style ; n : étages ; H : hauteur ; rise : toit.
 */
const REC = { gen: reconstruction, n: 5, H: 6.3 + 5 * FB + 0.35, rise: 4.4, lame: 0.55 },
  XIX = {
    gen: pierre,
    pas: 2.6,
    ga: 3.9,
    fl: [3.2, 3.2, 3, 2.8],
    c: [1, 0.98, 0.92],
    boutique: BLEU,
    filants: [1],
    rise: 4.6,
  };

/** Complète un style avec sa hauteur totale. */
const haut = (style: any) => ({
  ...style,
  H: style.ga + style.fl.reduce((a: any, b: any) => a + b, 0) + 0.4,
});

/** Les bâtiments de la place et leur style. */
const SPECS = [
  // [x, z] : centre du bâtiment
  [72, 104, { ...REC, c: BEIGE, clair: rvb('#e3c9a4'), dalle: rvb('#b59a7a'), fer: VERT }],
  [93, 112, { ...REC, c: PALE, clair: BLANC, dalle: rvb('#c9c1b2'), fer: VERT }],
  [115, 110, { ...REC, c: PALE, clair: BLANC, dalle: rvb('#c9c1b2'), fer: VERT }],
  [136, 111, { ...REC, c: PALE, clair: BLANC, dalle: rvb('#c9c1b2'), fer: NEUTRE }],
  [
    149,
    105,
    haut({
      ...XIX,
      c: BLANC,
      m: 'uni',
      boutique: BLANC,
      filants: [0, 1, 2, 3],
      fl: [3.1, 3, 3, 2.9, 2.7],
      cotes: 'e',
    }),
  ],
  [
    46,
    106,
    haut({
      ...XIX,
      m: 'granit',
      c: [1.18, 1.22, 1.28],
      chaines: 1,
      cintre: 1,
      ped: 1,
      cadre: rvb('#dcc79d'),
      cotes: 'e',
      enseigne: BLEU,
    }),
  ],
  [
    31,
    106,
    haut({
      ...XIX,
      gen: pierre,
      m: 'uni',
      c: BLANC,
      cadre: BLANC,
      boutique: PALE,
      enseigne: PALE,
      ga: 4.4,
      pas: 3,
      filants: [1, 2],
      rise: 1.4,
    }),
  ],
  [
    15,
    106,
    haut({ ...XIX, c: CREME, cintre: 1, filants: [0, 2], fl: [3.1, 3.1, 2.9, 2.6], boutique: SOMBRE }),
  ],
  [1, 107, haut({ ...XIX, c: PIERRE, filants: [1], fl: [3.1, 3, 2.7], cotes: 'o', boutique: PALE })],
  [-53, 96, { gen: magasin, H: 13.4, rise: null }],
  [
    173,
    183,
    haut({
      ...XIX,
      m: 'uni',
      c: BLANC,
      cadre: BLANC,
      arcs: 1,
      ga: 5.4,
      pas: 3,
      filants: [0, 3],
      cotes: 'no',
      brique: 1,
    }),
  ],
  [
    195,
    181,
    haut({
      ...XIX,
      m: 'uni',
      c: BLANC,
      cadre: BLANC,
      arcs: 1,
      ga: 5.4,
      pas: 3,
      filants: [0, 3],
      cotes: 'ne',
      brique: 1,
    }),
  ],
  [-31, 175, haut({ ...XIX, c: CREME, cintre: 1, filants: [1], fl: [3.1, 3, 2.7], cotes: 'ne', brique: 1 })],
  [-26, 190, haut({ ...XIX, c: PIERRE, filants: [], fl: [3, 2.9, 2.6], cotes: 'e' })],
  [-56, 180, haut({ ...XIX, c: BLANC, m: 'uni', filants: [1, 2], cotes: 'n', brique: 1 })],
  [1, 175, { gen: veranda, H: 3.3, rise: null }],
  [48, 176, { gen: ascenseur, H: 5.2, rise: null }],
  [74, 176, { gen: ascenseur, H: 5.2, rise: null }],
  [1, 143, { gen: kiosqueB, H: 3, rise: null }],
];

// avant la construction : gabarits et arbres taillés en boule de la place
export function prepareRepublique(city: City) {
  for (const b of city.D.b) {
    const X = b.r.map((p) => p[0]),
      Z = b.r.map((p) => p[1]),
      x = (Math.min(...X) + Math.max(...X)) / 2,
      z = (Math.min(...Z) + Math.max(...Z)) / 2,
      s = SPECS.find((s) => Math.abs(s[0] - x) < 1.6 && Math.abs(s[1] - z) < 1.6);
    if (s) {
      b.cu = { dorm: 1, ...s[2] };
      b.l = Math.min(b.l, 2);
    }
  }
  city.D.roads = city.D.roads.filter(
    (r) => r.k != 'steps' || !r.pts.some((p) => p[0] > 24 && p[0] < 98 && p[1] > 178 && p[1] < 188),
  ); // les marches du métro sont construites en vrai
  city.boules = [];
}

/** Zone où les arbres sont taillés en boule. */
export const enBoule = (x: number, z: number): boolean => x > -6 && x < 155 && z > 119 && z < 156;

// parterres, treillages fleuris et sol sablé
const PARTERRES = [
    [23.5, 137.4, 40.5, 147.6],
    [72, 134.5, 92, 148],
  ],
  TREILLES = [97, 102.5, 108].flatMap((x) => [
    [x, 136],
    [x, 146],
  ]),
  KIOSQUE = [118, 139.4, 122.6, 144];
export function republique(city: City) {
  palais(city);
  city.layer('_sable', 'sand', 2, 0.028);
  city.layer('_bordure', 'kerb', 2.5, 0.031);
  city.layer('_plante', 'grass', 3.5, 0.043);
  city.M._sable.color.set('#fff1dc');
  city.M._bordure.color.set('#cfc8bb');
  for (const [x0, x1] of [
    [-7, 57],
    [63, 152],
  ]) {
    city.poly('_sable', rect(x0, 128.6, x1, 155.6).reverse(), [], 5);
    for (const l of [
      [
        [x0, 128.6],
        [x1, 128.6],
      ],
      [
        [x0, 155.6],
        [x1, 155.6],
      ],
      [
        [x0, 128.6],
        [x0, 155.6],
      ],
      [
        [x1, 128.6],
        [x1, 155.6],
      ],
    ] as [Point, Point][])
      city.ribbon('_bordure', l, 0.45, 2, false);
  }
  const [a, b, c, d] = PARTERRES[1];
  city.poly('_plante', rect(a, b, c, d).reverse(), [], 5);
  for (const [x0, z0, x1, z1] of PARTERRES) {
    const K = new Kit(city, x0, z0),
      r = rect(x0, z0, x1, z1);
    for (const P of paths(r)) K.box(P.frame(P.L / 2), P.L + 0.2, 0.22, 0.22, 0, 0, 0, 'uni', PALE);
  }
  {
    const [x0, z0, x1, z1] = KIOSQUE,
      K = new Kit(city, x0, z0),
      r = rect(x0, z0, x1, z1);
    kiosque(K, r, rvb('#a83a3c'));
    K.solid(r, 3);
  }
  for (const [x, z] of TREILLES) {
    const K = new Kit(city, x, z),
      f: Repere = { o: [x, z], t: [0, 1], n: [1, 0] };
    for (const u of [-1.9, 0, 1.9])
      for (const o of [-0.35, 0.35]) K.box(f, 0.09, 1.75, 0.09, u, 0, o, 'uni', BLANC);
    for (const y of [0.3, 0.85, 1.4]) K.box(f, 4, 0.1, 0.8, 0, y, 0, 'uni', BLANC);
    for (const o of [-0.4, 0.4]) city.addSeg(x + o, z - 2, x + o, z + 2, 1.7, 1);
  }
}

// mobilier et végétation, en exemplaires répétés
export function republiqueLife(city: City) {
  const R = rng(1886),
    peinture = (c: THREE.ColorRepresentation, o: any = {}) => toon({ color: c, roughness: 0.8, ...o }),
    B: any[] = [];
  for (const [x, z] of city.boules) B.push([x, z < 124 ? 121.75 : z < 131 ? 130.9 : z < 134 ? 133.3 : z]);
  /** La place est-elle déjà occupée ? */
  const pris = (x: number, z: number, r: number) => B.some((b) => Math.hypot(b[0] - x, b[1] - z) < r),
    pose = (x: number, z: number) => {
      if (pris(x, z, 2.4) || city.onRoad(x, z, 0.8) || city.push({ x, z }, 1)) return;
      B.push([x, z]);
    };
  for (let x = 22; x < 46; x += 4.3) pose(x, 131.6);
  for (let x = 66; x < 142; x += 4.6) {
    pose(x, 131.2);
    pose(x, 151.4);
  }
  for (let x = 64.5; x < 142; x += 9.2) pose(x, 121.75);
  arbresEnBoule(B, R, city, peinture);
  plantations(R, city, peinture);
  bancsBlancs(city, peinture);
}

/** Les arbres taillés en boule, dans leurs bacs blancs. */
function arbresEnBoule(
  B: any[],
  R: Hasard,
  city: City,
  peinture: (c: THREE.ColorRepresentation, o?: any) => THREE.MeshStandardMaterial,
) {
  const L = B.map(([x, z]) => {
    const s = 0.92 + R() * 0.16;
    city.addCirc(x, z, 0.72);
    return [x, 0, z, (((R() * 3) | 0) * Math.PI) / 2, s];
  });
  city.inst(
    mergeGeometries([
      boiteArrondie(1.3, 1, 1.3).translate(0, 0.56, 0),
      boiteArrondie(1.42, 0.14, 1.42).translate(0, 1.06, 0),
      boiteArrondie(1.1, 0.12, 1.1).translate(0, 0.06, 0),
    ]),
    peinture(0xf6f2e6),
    L,
    true,
    80,
  );
  city.inst(new THREE.CylinderGeometry(0.06, 0.08, 1.7, 7).translate(0, 1.9, 0), city.M.bark, L, true, 80);
  /** Arbre taillé en boule. */
  const boule = (d: number) => {
    const g = new THREE.SphereGeometry(1.08, d, (d * 0.7) | 0),
      p = g.attributes.position,
      c = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 1 + 0.045 * Math.sin(x * 9 + z * 5) * Math.cos(y * 8 + x * 3);
      p.setXYZ(i, x * k, y * k * 0.95 + 3.3, z * k);
      const v = 0.62 + (0.3 * (y + 1)) / 2 + 0.06 * Math.sin(x * 14 + y * 11 + z * 9);
      c.push(v * 0.8, v, v * 0.75);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  };
  city.inst(boule(20), city.M.leaf0, L, true, 80, [boule(9)]);
}

/** Graminées, lavandes, haies basses et fleurs. */
function plantations(
  R: Hasard,
  city: City,
  peinture: (c: THREE.ColorRepresentation, o?: any) => THREE.MeshStandardMaterial,
) {
  // graminées, lavandes, haies basses et fleurs
  const T: any[] = [[], [], []],
    H = [],
    F: any[] = [[], [], []];
  for (const [x0, z0, x1, z1] of PARTERRES) {
    const nz = 5,
      pas = (z1 - z0) / nz;
    for (let k = 0; k <= nz; k++)
      if (k && k < nz) for (let x = x0 + 1; x < x1 - 0.8; x += 1.5) H.push([x, 0, z0 + k * pas, 0, 1]);
    for (let i = 0; i < 260; i++) {
      const x = x0 + 0.7 + R() * (x1 - x0 - 1.4),
        z = z0 + 0.6 + R() * (z1 - z0 - 1.2),
        q = ((z - z0) / pas) % 1;
      if (q < 0.16 || q > 0.84) continue;
      const e = R();
      (e < 0.5 ? T[(R() * 3) | 0] : F[(R() * 3) | 0]).push([x, 0, z, R() * 6, 0.7 + R() * 0.6]);
    }
  }
  const touffe = (n: number, h: number, r: number) =>
    mergeGeometries(
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.28;
        return new THREE.ConeGeometry(0.07, h, 4)
          .translate(0, h / 2, 0)
          .rotateX(r)
          .rotateY(a);
      }),
    );
  (
    [
      ['#e8cf8a', 0.95, 0.42],
      ['#9a86d0', 0.7, 0.35],
      ['#a9b98a', 0.8, 0.5],
    ] as [string, number, number][]
  ).forEach(([c, h, r], i) => city.inst(touffe(9, h, r), peinture(c), T[i], false, 80));
  city.inst(boiteArrondie(1.52, 0.5, 0.55, 0.12).translate(0, 0.25, 0), peinture(0x5fa23f), H, false, 80);
  const fleurs = mergeGeometries(
    [0, 1, 2, 3, 4].map((i) =>
      new THREE.IcosahedronGeometry(0.13, 0).translate(
        Math.cos(i * 2.4) * 0.26,
        0.3 + (i % 2) * 0.12,
        Math.sin(i * 2.4) * 0.26,
      ),
    ),
  );
  for (const [x, z] of TREILLES)
    for (const y of [0.12, 0.67, 1.2])
      for (let k = -1.7; k < 1.8; k += 0.5)
        F[(R() * 3) | 0].push([x + (R() - 0.5) * 0.3, y, z + k, R() * 6, 1]);
  ['#e8434f', '#ffd23f', '#ff8fb4'].forEach((c, i) => city.inst(fleurs, peinture(c), F[i], false, 80));
}

/** Les longs bancs blancs à lattes. */
function bancsBlancs(
  city: City,
  peinture: (c: THREE.ColorRepresentation, o?: any) => THREE.MeshStandardMaterial,
) {
  // longs bancs blancs à lattes
  const N: any[] = [],
    banc = (x: number, z: number, y: number) => {
      const c = Math.cos(y) * 1.7,
        s = Math.sin(y) * 1.7;
      N.push([x, 0, z, y, 1]);
      city.addSeg(x - c, z + s, x + c, z - s, 0.5, 1);
    };
  for (const x of [27, 32, 37]) for (const z of [135.6, 149.6]) banc(x, z, 0);
  for (const x of [75, 79.5, 84, 88.5]) banc(x, 133, 0);
  for (const z of [137, 141.2, 145.4]) banc(94, z, Math.PI / 2);
  city.inst(
    mergeGeometries([
      ...[-0.2, 0, 0.2].map((z) => boiteArrondie(3.4, 0.07, 0.16).translate(0, 0.46, z)),
      ...[-1.4, 0, 1.4].map((x) => boiteArrondie(0.1, 0.44, 0.5).translate(x, 0.22, 0)),
    ]),
    peinture(0xf3efe4),
    N,
    true,
    80,
  );
}
