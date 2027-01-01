/**
 * La cité scolaire Émile-Zola, avenue Janvier : le lycée de brique et de pierre blanche de Jean-Baptiste Martenot,
 * où fut rejugé Alfred Dreyfus en 1899.
 *
 * Le plan ne donne qu'un seul contour, troué de trois cours. On le recompose ici aile par aile : chacune a ses
 * travées et son toit, et les cours apparaissent toutes seules entre elles.
 */
import * as THREE from 'three';
import { Kit } from '../kit.js';
import { decale, Path, paths, rvb } from '../contours.js';
import { lucarne } from '../republique/outils.js';
import { brisis, ecrit, oriente, ruban, trouve } from './volumes.js';
import { mk } from '../../image/textures.js';
import type { Etage, Point } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

const BLANCHE = rvb('#f6ecd8'),
  GRISE = [0.98, 1.02, 1.12],
  ROSE = rvb('#d98f7c');

/** Une aile : son contour, son nombre d'étages, et ce qui la distingue. */
interface Aile {
  c: Point[];
  /** Étages au-dessus du rez-de-chaussée. */
  e: number;
  /** Donne sur la rue : travées serrées, lucarnes et décor. */
  rue?: boolean;
  /** Pavillon d'angle, plus haut, coiffé d'un fronton. */
  pavillon?: boolean;
}
const AILES: Aile[] = [
  // avenue Janvier : le grand corps, entre ses deux pavillons
  { c: [[427, 226], [437.2, 284.5], [425.6, 286.5], [415.4, 228]], e: 2, rue: true }, // prettier-ignore
  { c: [[414, 220.4], [431.4, 220.3], [433, 230], [416, 232.6]], e: 3, rue: true, pavillon: true }, // prettier-ignore
  { c: [[442.1, 280.8], [443.9, 290.5], [427.4, 293.5], [425.5, 284]], e: 3, rue: true, pavillon: true }, // prettier-ignore
  // les ailes autour des cours
  { c: [[366.4, 220.6], [414.5, 220.4], [417, 236.8], [372, 236.9]], e: 2, rue: true }, // prettier-ignore
  { c: [[369.2, 221.2], [379.9, 225.5], [338.8, 327], [328.2, 323]], e: 2 }, // prettier-ignore
  { c: [[287.1, 306.3], [390.9, 347.5], [394.9, 337.4], [291, 296]], e: 1, rue: true }, // prettier-ignore
  { c: [[387.1, 346], [391, 335.9], [425, 348.9], [420.4, 360]], e: 0, rue: true }, // prettier-ignore
  { c: [[361, 265.9], [428, 292.6], [424, 302.8], [357, 276.1]], e: 1 }, // prettier-ignore
  { c: [[396.6, 290], [407, 294.5], [388.5, 341], [378, 336.8]], e: 1 }, // prettier-ignore
  // rue Toullier et place Toussaints
  { c: [[299, 258.3], [349, 278], [344.6, 288.3], [294.6, 268.9]], e: 1, rue: true }, // prettier-ignore
  { c: [[285.6, 286], [291.2, 264.5], [301.8, 268.5], [296.5, 286]], e: 1, rue: true }, // prettier-ignore
  { c: [[287.1, 306.3], [285.6, 284], [296.5, 284], [298, 303]], e: 1, rue: true }, // prettier-ignore
  { c: [[295.8, 249.4], [316.1, 258.2], [311.4, 270.6], [290.6, 266.9]], e: 2, rue: true }, // prettier-ignore
  { c: [[329.3, 267], [339.8, 271.3], [336.6, 279.5], [326, 275.2]], e: 2, rue: true }, // prettier-ignore
];

/** L'avant-corps de l'horloge, en saillie au milieu de l'avenue. */
const HORLOGE: Point[] = [
  [432.8, 251.1],
  [434.6, 260.9],
  [425.4, 262.5],
  [423.6, 252.7],
];

export function zola(city: City) {
  if (!trouve(city, 285.4, 220.3)) return;
  const K = new Kit(city, 368, 288, true),
    ailes = AILES.map((a) => ({ ...a, c: oriente(a.c) }));
  for (const a of ailes) aile(city, K, a, ailes);
  corpsCentral(city, K);
  chapelle(K);
  grille(city, K);
}

/** Monte une aile. Les travées cachées par une aile voisine restent aveugles. */
function aile(city: City, K: Kit, { c, e, rue, pavillon }: Aile, ailes: Aile[]) {
  const etages = [4.6, 3.9, 3.5].slice(0, e),
    H = 5.2 + etages.reduce((a, b) => a + b, 0);
  for (const mur of paths(c)) {
    const n = Math.max(1, Math.round(mur.L / (rue ? 4.3 : 5.2))),
      cache = (i: number) => {
        const f = mur.frame(((i + 0.5) * mur.L) / n),
          x = f.o[0] + f.n[0] * 0.8,
          z = f.o[1] + f.n[1] * 0.8;
        return (
          ailes.some((a) => a.c != c && city.dans(x, z, a.c)) ||
          city.dans(x, z, HORLOGE) ||
          (x > 432.5 && z > 293 && x < 448)
        );
      };
    const niveaux: Etage[] = [
      { h: 0.9, m: 'granit', c: GRISE },
      {
        h: 4.3,
        m: 'granit',
        c: GRISE,
        op: (i) => (cache(i) ? null : { w: 1.6, h: 2.7, y: 0.6, r: 0.3, f: 0.34, fc: BLANCHE, key: rue }),
      },
      ...etages.map((h, k) => ({
        h,
        m: 'brique',
        op: (i: number) =>
          cache(i)
            ? null
            : { w: 1.45, h: h - 1.75, y: 0.75, f: 0.72, fc: BLANCHE, ped: rue && !k && n < 5 ? 1 : 0 },
      })),
    ];
    K.facade(mur, n, niveaux);
    // chaînes de pierre blanche aux deux bouts du mur
    for (const s of [0.55, mur.L - 0.55]) {
      const f = mur.frame(s);
      if (
        ailes.some(
          (a) => a.c != c && a.e >= e && city.dans(f.o[0] + f.n[0] * 0.3, f.o[1] + f.n[1] * 0.3, a.c),
        )
      )
        continue;
      for (let y = 5.3, k = 0; y < H - 0.5; y += 0.62, k++)
        K.plaque(mur.frame(s), k % 2 ? 1.2 : 0.8, 0.56, 0.1, 0, y, 'uni', BLANCHE);
    }
    if (rue)
      for (let i = 0; i < n; i++) {
        const f = mur.frame(((i + 0.5) * mur.L) / n);
        if (pavillon ? mur.L > 12 || f.n[0] < 0.8 : false) continue;
        if (!cache(i) && !pavillon) lucarne(K, f, 0, H + 0.35, 1.7, 2.1, false, BLANCHE, -0.1, 1.9);
      }
    // le fronton des pavillons, tourné vers l'avenue
    if (pavillon) {
      const f = mur.frame(mur.L / 2);
      if (f.n[0] > 0.8) K.fronton(f, mur.L + 0.4, 2.9, 0.7, 0, H + 0.5, -0.2, 'uni', BLANCHE);
    }
  }
  K.band(c, 0.9, 0.16, 0.14, 'uni', BLANCHE);
  K.band(c, 5.1, 0.32, 0.22, 'uni', BLANCHE);
  let y = 5.2;
  for (const h of etages.slice(0, -1)) K.band(c, (y += h) - 0.1, 0.24, 0.14, 'uni', BLANCHE);
  K.band(c, H - 0.35, 0.35, 0.25, 'uni', BLANCHE);
  K.band(c, H, 0.4, 0.55, 'uni', BLANCHE);
  // le demi-écart entre les deux longs murs donne le faîtage
  const court = Math.min(...paths(c).map((p) => p.L)) / 2 - 0.5;
  if (pavillon) brisis(K, c, H + 0.4, [2.2, 5.4], [court - 0.6, 6], [0.95, 0.97, 1]);
  else brisis(K, c, H + 0.4, [1.2, 3], [court, 4.4]);
}

/** L'avant-corps de l'horloge, au milieu de l'avenue, avec son toit en pavillon et son campanile. */
function corpsCentral(city: City, K: Kit) {
  const c = oriente(HORLOGE),
    H = 17.6;
  for (const mur of paths(c)) {
    const f = mur.frame(mur.L / 2),
      avenue = f.n[0] > 0.8;
    K.facade(mur, avenue ? 1 : 0, [
      {
        h: 5.2,
        m: 'granit',
        c: GRISE,
        op: () => ({
          w: 2.2,
          h: 4,
          y: 0.1,
          r: 0.5,
          g: 'porte',
          gc: rvb('#6f9ac4'),
          f: 0.5,
          fc: BLANCHE,
          sill: 0,
        }),
      },
      { h: 4.6, m: 'uni', c: BLANCHE, op: () => ({ w: 1.6, h: 3, y: 0.4, f: 0.45, fc: BLANCHE, ped: 1 }) },
      { h: 3.9, m: 'uni', c: BLANCHE, op: () => ({ w: 1.6, h: 2.3, y: 0.8, f: 0.4, fc: BLANCHE }) },
      { h: H - 13.7, m: 'uni', c: BLANCHE },
    ]);
    if (!avenue) continue;
    for (const u of [-2.4, 2.4]) {
      K.box(f, 1.2, 7, 0.16, u, 6, 0.02, 'brique', [1, 1, 1]);
      K.box(f, 1.1, H, 0.5, u * 1.75, 0, 0.1, 'uni', BLANCHE);
    }
    // le perron et le balcon
    for (let i = 0; i < 4; i++)
      K.box(f, 6.4 - i * 0.7, 0.18, 2.6 - i * 0.6, 0, i * 0.02, 0.9, 'granit', GRISE);
    K.box(f, 4.6, 0.3, 1.2, 0, 5, 0.6, 'uni', BLANCHE);
    const p = (u: number): Point => [
      f.o[0] + f.t[0] * u + f.n[0] * 1.15,
      f.o[1] + f.t[1] * u + f.n[1] * 1.15,
    ];
    K.strip('rail', p(-2.3), p(2.3), 5.3, 1, 1.7);
    ['#2b55c8', '#f7f4ee', '#e0433e'].forEach((t, i) =>
      K.box(f, 0.34, 1.5, 0.06, -0.36 + i * 0.36, 6.5, 1.5, 'uni', rvb(t)),
    );
    // l'attique : le mot LYCÉE sur marbre rose, puis le fronton de l'horloge
    ruban(
      city,
      ecrit('LYCÉE', 4, 0.95, '#8c3c34', '#e7b3a4', 0.8),
      mur,
      mur.L / 2 - 2,
      mur.L / 2 + 2,
      14.7,
      0.95,
      0.14,
    );
    K.box(f, 4.4, 1.35, 0.12, 0, 14.5, 0.02, 'uni', ROSE);
    K.fronton(f, 4.45, 3.5, 1.1, 0, H + 0.4, -0.9, 'uni', BLANCHE, 1);
    ruban(city, cadran(), mur, mur.L / 2 - 1.1, mur.L / 2 + 1.1, H + 0.75, 2.2, 0.36);
  }
  K.band(c, 5.1, 0.32, 0.24, 'uni', BLANCHE);
  K.band(c, 13.6, 0.35, 0.35, 'uni', BLANCHE);
  K.band(c, H, 0.45, 0.6, 'uni', BLANCHE);
  // le toit pointu, tronqué sous le campanile
  K.slope(decale(c, 0.2), H + 0.4, decale(c, -3.1), H + 7.6, 'slate');
  const [x, z] = [429.1, 256.8],
    y = H + 7.5;
  K.cyl(x, z, 2.2, 2.2, y, 0.5, 'uni', rvb('#a9b7c8'), 8);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    K.cyl(x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5, 0.17, 0.17, y + 0.5, 2.6, 'uni', rvb('#a9b7c8'), 6);
  }
  K.lathe(
    'or',
    x,
    z,
    [
      [0.75, y + 1],
      [0.6, y + 1.6],
      [0.3, y + 2],
      [0, y + 2.1],
    ],
    [1, 1, 1],
    14,
  ); // la cloche // prettier-ignore
  K.lathe('slate', x, z, [[1.95, y + 3.1], [1.9, y + 3.5], [1.2, y + 4.2], [0.6, y + 4.7], [0.35, y + 5.4], [0.05, y + 7.4]], [1, 1, 1], 8); // prettier-ignore
}

/** Le cadran de l'horloge du lycée. */
function cadran() {
  const c = mk(256, 256),
    g = c.getContext('2d');
  for (const [r, t] of [
    [124, '#c8b48c'],
    [106, '#fff8e6'],
    [58, '#6d87b4'],
  ] as [number, string][]) {
    g.fillStyle = t;
    g.beginPath();
    g.arc(128, 128, r, 0, 7);
    g.fill();
  }
  g.fillStyle = '#4a3630';
  g.font = '800 26px Georgia,serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    g.fillText(String(i || 12), 128 + Math.sin(a) * 82, 128 - Math.cos(a) * 82);
  }
  g.strokeStyle = '#c99a2e';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(92, 108);
  g.lineTo(128, 128);
  g.lineTo(170, 74);
  g.stroke();
  return c;
}

/** La chapelle : une nef à contreforts et pinacles, terminée par une abside ronde. */
function chapelle(K: Kit) {
  const A: Point = [428.8, 293],
    B: Point = [439, 293],
    C: Point = [447.7, 343],
    D: Point = [434.6, 345.4],
    H = 9.4,
    F = 17.4,
    nef = oriente([A, B, C, D]),
    nord: Point = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2],
    sud: Point = [(C[0] + D[0]) / 2, (C[1] + D[1]) / 2];
  for (const mur of paths(nef)) {
    if (mur.L < 20) continue;
    const n = 9;
    K.facade(mur, n, [
      { h: 1.6, m: 'granit', c: GRISE },
      { h: H - 1.6, m: 'brique', op: () => ({ w: 1.7, h: 5.6, y: 1, r: 0.84, f: 0.5, fc: BLANCHE, key: 1 }) },
    ]);
    for (let i = 0; i <= n; i++) {
      const f = mur.frame((i * mur.L) / n);
      K.box(f, 0.95, H - 0.6, 1, 0, 0, 0.35, 'uni', BLANCHE);
      K.box(f, 0.75, 1.9, 0.75, 0, H - 0.6, 0.3, 'uni', BLANCHE);
      K.put(
        'uni',
        new THREE.ConeGeometry(0.55, 1.6, 4)
          .rotateY(Math.PI / 4 + Math.atan2(f.n[0], f.n[1]))
          .translate(f.o[0] + f.n[0] * 0.3, H + 2.1, f.o[1] + f.n[1] * 0.3),
        BLANCHE,
      );
    }
    // le pan du toit
    const [p, q] = [mur.at(0), mur.at(mur.L)],
      f = mur.frame(mur.L / 2),
      versSud = q[1] > p[1],
      [hautP, hautQ] = versSud ? [nord, sud] : [sud, nord],
      l = Math.hypot(6, F - H);
    K.quad(
      'slate',
      [
        [p[0], H, p[1]],
        [q[0], H, q[1]],
        [hautQ[0], F, hautQ[1]],
        [hautP[0], F, hautP[1]],
      ],
      [f.n[0] * 0.8, 0.6, f.n[1] * 0.8],
      [
        [0, 0],
        [mur.L / 4, 0],
        [mur.L / 4, l / 4],
        [0, l / 4],
      ],
      [1, 1, 1],
    );
  }
  K.band(nef, H - 0.1, 0.3, 0.3, 'uni', BLANCHE);
  // l'abside
  const r = 6.5;
  K.lathe('brique', sud[0], sud[1], [[r, 0], [r, H]], [1, 1, 1], 20); // prettier-ignore
  K.lathe('uni', sud[0], sud[1], [[r, 0], [r + 0.15, 0.05], [r + 0.15, 1.6], [r, 1.7]], BLANCHE, 20); // prettier-ignore
  K.lathe('uni', sud[0], sud[1], [[r, H - 0.3], [r + 0.4, H - 0.1], [r + 0.4, H + 0.2]], BLANCHE, 20); // prettier-ignore
  K.lathe('slate', sud[0], sud[1], [[r + 0.4, H + 0.1], [0.1, F]], [1, 1, 1], 20); // prettier-ignore
  for (let i = 0; i < 5; i++) {
    const a = -1.1 + i * 0.55 - 0.17,
      f = { n: [Math.sin(a), Math.cos(a)] as Point, t: [Math.cos(a), -Math.sin(a)] as Point },
      P = (u: number, y: number, o: number) => [
        sud[0] + f.n[0] * (r + o) + f.t[0] * u,
        y,
        sud[1] + f.n[1] * (r + o) + f.t[1] * u,
      ];
    for (const [m, w, y0, y1, o, t] of [
      ['uni', 1.3, 2.4, 8.7, 0.1, BLANCHE],
      ['vitre0', 0.8, 2.9, 8.2, 0.14, [1, 1, 1]],
    ] as any[])
      K.quad(m, [P(-w, y0, o), P(w, y0, o), P(w, y1, o), P(-w, y1, o)], [f.n[0], 0, f.n[1]], [[0, 0], [1, 0], [1, 1], [0, 1]], t); // prettier-ignore
  }
  K.cyl(sud[0], sud[1], 0.12, 0.05, F, 2.4, 'or', [1, 1, 1], 6);
}

/** La grille qui ferme la cour d'honneur, entre les deux pavillons, ouverte en son milieu. */
function grille(city: City, K: Kit) {
  const mur = new Path([
    [442.3, 281],
    [433, 229.6],
  ]);
  const milieu = mur.L / 2;
  for (const [a, b] of [
    [0, milieu - 2.6],
    [milieu + 2.6, mur.L],
  ]) {
    const p = mur.at(a),
      q = mur.at(b),
      f = mur.frame((a + b) / 2);
    K.box(f, b - a, 0.7, 0.4, 0, 0, 0, 'granit', GRISE);
    K.strip('rail', p, q, 0.7, 1.9, 1.7);
    K.box(f, b - a, 0.07, 0.07, 0, 2.55, 0, 'uni', rvb('#3a4a48'));
    city.addSeg(p[0], p[1], q[0], q[1], 2.6);
    for (const s of a ? [a] : [b]) {
      const g = mur.frame(s);
      K.box(g, 0.9, 3.2, 0.9, 0, 0, 0, 'uni', BLANCHE);
      K.box(g, 1.15, 0.3, 1.15, 0, 3.2, 0, 'uni', BLANCHE);
      K.put('uni', new THREE.SphereGeometry(0.36, 12, 8).translate(g.o[0], 3.8, g.o[1]), BLANCHE);
    }
  }
}
