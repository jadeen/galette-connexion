/**
 * Le Parlement de Bretagne.
 */
import * as THREE from 'three';
import { Kit } from './kit.js';
import { TUF, paths, rvb, PIERRE, GRANIT, decale, rect, BLANC } from './contours.js';
import { statue } from './mairie.js';
import type { City } from '../ville/ville.js';
import type { Point } from '../commun/types.js';

/** Parlement de Bretagne : granit en bas, tuffeau en haut, grand toit d'ardoise. */
export function parlement(city: City) {
  const K = new Kit(city, 162, -165),
    zP = -137.3,
    zC = -146.4,
    x0 = 130.8,
    x1 = 144.2,
    x2 = 180.2,
    x3 = 193.8,
    zN = -201.2,
    ring: Point[] = [
      [x0, zP],
      [x1, zP],
      [x1, zC],
      [x2, zC],
      [x2, zP],
      [x3, zP],
      [x3, zN],
      [x0, zN],
    ],
    court: Point[] = [
      [149.5, -185.9],
      [175.3, -185.9],
      [175.3, -166.4],
      [149.5, -166.4],
    ];
  const L0 = 6.2,
    L1 = 8.2,
    pilastre = (P: any, s: number, w: number = 0.62) => {
      const f = P.frame(s);
      K.box(f, w, 6.7, 0.2, 0, 7.15, 0.08, 'uni', TUF);
      K.box(f, w + 0.2, 0.45, 0.3, 0, 13.4, 0.1, 'uni', TUF);
      K.box(f, w + 0.24, 0.85, 0.34, 0, 6.5, 0.1, 'uni', TUF);
    };
  facadesDuParlement({ ring, K, L0, L1, pilastre, court });
  toitsDuParlement({ ring, K, court, x0, zN, x3, zC, x1, x2, zP });
  terrasse(K, city);
}

/** Ce que les étapes de parlement se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageParlement {
  ring?: Point[];
  K?: Kit;
  L0?: 6.2;
  L1?: 8.2;
  pilastre?: (P: any, s: number, w?: number) => void;
  court?: Point[];
  x0?: 130.8;
  zN?: -201.2;
  x3?: 193.8;
  zC?: -146.4;
  x1?: 144.2;
  x2?: 180.2;
  zP?: -137.3;
}

/** Les façades sur rue et sur cour, avec leurs corniches. */
function facadesDuParlement({ ring, K, L0, L1, pilastre, court }: PartageParlement) {
  for (const P of paths(ring)) {
    const f = P.frame(P.L / 2),
      south = f.n[1] > 0.9,
      mid = south && P.L > 30,
      n = mid ? 7 : P.L < 10 ? 1 : P.L < 16 ? 2 : Math.round(P.L / 5.2),
      door = (i: number) => mid && i == 3;
    K.facade(P, n, [
      {
        h: L0,
        m: 'granit',
        op: (i) =>
          door(i)
            ? { w: 2.1, h: 4, y: 0.1, r: 1, g: 'porte', fc: TUF, sill: 0, f: 0.3 }
            : mid
              ? { w: 1.8, h: 3.2, y: 1.2, r: 0.2, fc: rvb('#d9cbb0') }
              : { w: 1.8, h: 1.9, y: 2, r: 0.55, fc: rvb('#d9cbb0') },
      },
      {
        h: L1,
        m: 'tuf',
        c: TUF,
        op: (i) =>
          mid
            ? { w: 2.3, h: 5.2, y: 0.95, r: 1.14, f: 0.28, key: 1, fc: TUF, rail: door(i) ? 1 : 0 }
            : { w: 1.9, h: 4.1, y: 1.3, ped: 'tri', fc: TUF },
      },
    ]);
    if (mid) {
      for (let i = 1; i < 7; i++) for (const d of [-0.5, 0.5]) pilastre(P, (P.L * i) / 7 + d);
      for (const u of [-1.95, 1.95]) {
        K.box(f, 1.7, 5.9, 0.5, u, 0, 0.2, 'tuf', TUF);
        K.box(f, 1, 2.6, 0.1, u, 1.8, 0.47, 'uni', PIERRE);
        for (const d of [-0.38, 0.38]) K.column(f.o[0] + u + d, f.o[1] + 0.5, 0.27, 6.5, 7.3);
      }
      K.box(f, 5.8, 0.9, 1, 0, 13.8, 0.3, 'uni', TUF);
      K.box(f, 5.2, 3.4, 1.1, 0, 14.7, 0.1, 'tuf', TUF);
      K.box(f, 2.7, 2.1, 0.14, 0, 15.3, 0.7, 'uni', PIERRE);
      for (const u of [-2.3, 2.3]) K.box(f, 0.5, 3.2, 0.25, u, 14.8, 0.7, 'uni', TUF);
      K.box(f, 5.9, 0.35, 1.7, 0, 18.1, 0.1, 'uni', PIERRE);
      K.fronton(f, 5.9, 1.35, 1.5, 0, 18.45, -0.65, 'uni', PIERRE, 1);
    } else {
      pilastre(P, 0.5, 0.9);
      pilastre(P, P.L - 0.5, 0.9);
      if (n > 1) for (let i = 1; i < n; i++) pilastre(P, (P.L * i) / n);
    }
  }
  K.band(ring, 0, 0.6, 0.15, 'granit', GRANIT);
  K.band(ring, L0 - 0.1, 0.45, 0.3, 'uni', TUF);
  K.band(ring, 13.85, 0.3, 0.3, 'uni', TUF);
  K.band(ring, 14.2, 0.6, 0.22, 'uni', TUF);
  K.band(ring, 14.8, 0.4, 0.85, 'uni', TUF);
  const dn = paths(ring);
  for (const P of dn)
    if (P.frame(P.L / 2).n[1] > -0.9)
      for (let s = 0.4; s < P.L - 0.2; s += 0.8)
        K.box(P.frame(s), 0.28, 0.26, 0.34, 0, 14.56, 0.4, 'uni', TUF); // modillons
  for (const P of paths(court))
    K.facade(P, Math.round(P.L / 4), [
      {
        h: L0,
        m: 'granit',
        op: () => ({ w: 2.5, h: 4.6, y: 0, r: 1.24, fm: 'granit', fc: GRANIT, sill: 0 }),
      },
      { h: 9, m: 'tuf', c: TUF, op: () => ({ w: 1.7, h: 4, y: 1.4, fc: TUF }) },
    ]);
}

/** Balustrades, grands combles d’ardoise et crêtes dorées. */
function toitsDuParlement({ ring, K, court, x0, zN, x3, zC, x1, x2, zP }: PartageParlement) {
  const b = decale(ring, 0.35);
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
  ]) {
    if (i == 2) {
      const m = (b[2][0] + b[3][0]) / 2;
      K.balustrade(b[2], [m - 2.7, b[2][1]], 15.2, TUF);
      K.balustrade([m + 2.7, b[2][1]], b[3], 15.2, TUF);
    } else K.balustrade(b[i], b[j], 15.2, TUF);
  }
  K.cap(ring, 15.22, 'zinc', [court]); // grands combles d'ardoise et crêtes dorées
  const A = rect(x0 + 0.5, zN + 0.5, x3 - 0.5, zC - 0.6),
    T = rect(x0 + 6.3, zN + 6.3, x3 - 6.3, zC - 6.4),
    a = decale(court, 0),
    t: Point[] = decale(court, -4);
  K.slope(A, 15.2, T, 23.6, 'slate', rvb('#c6c4c2'));
  K.slope(a, 15.2, t, 23.6, 'slate', rvb('#c6c4c2'));
  K.cap(T, 23.6, 'zinc', [t]);
  K.band(T, 23.45, 0.3, 0.15, 'uni', rvb('#aeb6ba'));
  T.forEach((p, i) => K.strip('crete', p, T[(i + 1) % 4], 23.75, 0.75, 0.75));
  for (const [u, v] of [
    [x0, x1],
    [x2, x3],
  ]) {
    const E = rect(u + 0.5, -154, v - 0.5, zP - 0.5),
      F = rect(u + 4.1, -149.4, v - 4.1, zP - 4.6);
    K.slope(E, 15.2, F, 26.2, 'slate', rvb('#c6c4c2'));
    K.cap(F, 26.2, 'zinc');
    K.band(F, 26.05, 0.3, 0.18, 'uni', rvb('#aeb6ba'));
    F.forEach((p, i) => K.strip('crete', p, F[(i + 1) % 4], 26.35, 0.75, 0.75));
    for (const [x, s] of [
      [u + 4.3, 1],
      [v - 4.3, -1],
    ]) {
      K.cyl(x, zP - 4.9, 0.5, 0.4, 26.2, 0.7, 'or', BLANC);
      K.put(
        'or',
        statue(true)
          .scale(s * 1.35, 1.35, 1.35)
          .translate(x, 26.9, zP - 4.9),
      );
    }
  }
}

/** La terrasse et ses balustrades basses. */
function terrasse(K: Kit, city: City) {
  // terrasse : balustrades basses de part et d'autre de l'entrée, parterres
  for (const [u, v] of [
    [131, 145.5],
    [179, 193.5],
  ]) {
    K.balustrade([u, -114.2], [v, -114.2], 0, PIERRE, 0.5);
    city.addSeg(u, -114.2, v, -114.2, 1.4, 1);
  }
  for (const x of [145.8, 157, 167.6, 178.7]) {
    K.cyl(x, -114.2, 0.55, 0.5, 0, 1.7, 'granit', GRANIT, 4);
    K.cyl(x, -114.2, 0.3, 0.62, 1.7, 0.55, 'uni', PIERRE, 12);
    K.put('leaf0', new THREE.SphereGeometry(0.55, 8, 6).translate(x, 2.45, -114.2), rvb('#cfe0a8'));
    city.addCirc(x, -114.2, 0.6);
  }
  city.parl = { x: 162.3, z: -128 };
}
