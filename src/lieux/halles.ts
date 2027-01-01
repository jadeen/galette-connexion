/**
 * Les halles Martenot, place des Lices : on peut y entrer.
 */
import { Kit } from './kit.js';
import { FER, rvb, paths, Path, GRANIT, BLANC, NOIR, decale } from './contours.js';
import { inside } from '../ville/outils.js';
import type { City } from '../ville/ville.js';
import type { Point } from '../commun/types.js';
import type { Teinte } from '../commun/types.js';
import type { Batiment } from '../commun/types.js';
import type { Repere } from '../commun/types.js';

const PORTE = 1.95; // demi-largeur des grandes portes
/** Halles Martenot : brique, fonte et verre. On y entre, donc murs, portes et charpente sont complets. */
export function halles(city: City) {
  city.halls = [];
  city.layer('_halle', 'kerb', 3, 0.045);
  city.M._halle.color.set('#b8ae9c');
  for (const b of city.D.b) {
    if (!/^Halles Martenot/.test(b.n || '')) continue;
    const ring = b.r.slice().reverse(),
      cx = (b.bb[0] + b.bb[2]) / 2,
      cz = (b.bb[1] + b.bb[3]) / 2,
      K = new Kit(city, cx, cz),
      fer2 = FER.map((v) => v * 0.7),
      bois = rvb('#dccfb2');
    const sides = paths(ring),
      lg = sides.reduce((a, p) => (p.L > a.L ? p : a)),
      F = lg.frame(lg.L / 2),
      hall: any = {
        r: b.r,
        x: cx,
        z: cz,
        t: F.t,
        n: F.n,
        L: lg.L / 2,
        W: sides.find((p) => Math.abs(p.L - lg.L) > 3).L / 2,
      };
    city.halls.push(hall);
    const place = (u: number, v: number): Point => [
      cx + F.t[0] * u + F.n[0] * v,
      cz + F.t[1] * u + F.n[1] * v,
    ];
    facadesDesHalles(sides, K, city, fer2);
    toitsDesHalles(ring, K, bois, b);
    charpente(hall, place, K, F, city);
    city.poly('_halle', decale(b.r, -0.02), [], 3);
  }
}

/** Les façades de fonte, de brique et de verre, avec leurs portes. */
function facadesDesHalles(sides: Path[], K: Kit, city: City, fer2: number[]) {
  for (const P of sides) {
    const n = Math.round(P.L / 4.9) | 1,
      bw = P.L / n,
      c = P.L / 2,
      f0 = P.frame(c),
      interieur = (s: number, d: number = 0.3): Point => {
        const q = P.at(s);
        return [q[0] - f0.n[0] * d, q[1] - f0.n[1] * d];
      },
      Q = new Path([interieur(P.L), interieur(0)]);
    for (const [a, e] of [
      [0, c - PORTE],
      [c + PORTE, P.L],
    ]) {
      for (const [y, h, m] of [
        [0, 0.55, 'granit'],
        [0.55, 2.3, 'briques'],
      ] as [number, number, string][]) {
        K.wall(P, a, e, y, { h, m });
        K.wall(Q, P.L - e, P.L - a, y, { h, m });
      }
      for (const d of [0, 0.3]) {
        const p = interieur(a, d),
          q = interieur(e, d);
        city.addSeg(p[0], p[1], q[0], q[1], 14);
      }
    }
    K.wall(P, 0, P.L, 2.85, { h: 2.25, m: 'verriere' });
    K.wall(P, 0, P.L, 5.1, { h: 1, m: 'uni', c: fer2 });
    K.wall(Q, 0, P.L, 5.1, { h: 1, m: 'uni', c: fer2 });
    K.box(f0, P.L, 0.14, 0.42, 0, 2.8, -0.13, 'uni', FER);
    for (let i = 0; i <= n; i++) {
      const f = P.frame(i * bw);
      K.column(f.o[0] + f.n[0] * 0.16, f.o[1] + f.n[1] * 0.16, 0.17, 0.55, 4.75, FER);
      K.box(f, 0.5, 0.55, 0.5, 0, 0, 0.16, 'granit', GRANIT);
      K.box(f, 0.12, 0.5, 1.3, 0, 5.3, 0.75, 'uni', FER);
      if (i == n) break;
      const m = P.frame((i + 0.5) * bw),
        big = i == n >> 1,
        g = (o: number, t: number[], N: number[], w: number, h: number, x0: number) =>
          K.quad(
            'grille',
            [
              [0, 0],
              [w, 0],
              [w, h],
              [0, h],
            ].map((q) => [
              m.o[0] + m.t[0] * (x0 + t[0] * q[0]) + m.n[0] * (o + t[1] * q[0]),
              q[1] + 0.03,
              m.o[1] + m.t[1] * (x0 + t[0] * q[0]) + m.n[1] * (o + t[1] * q[0]),
            ]),
            N,
            [
              [0, 0],
              [w / 1.5, 0],
              [w / 1.5, 1],
              [0, 1],
            ],
            BLANC,
          );
      if (big) {
        for (const s of [-1, 1]) {
          K.box(m, 0.16, 2.85, 0.46, s * PORTE, 0, -0.13, 'uni', FER);
          for (const k of [-1, 1])
            g(-0.35, [0, -1], [m.t[0] * k, 0, m.t[1] * k], 1.85, 2.7, s * (PORTE - 0.02));
          const p = [m.o[0] + m.t[0] * s * PORTE - m.n[0] * 0.3, m.o[1] + m.t[1] * s * PORTE - m.n[1] * 0.3];
          city.addSeg(p[0], p[1], p[0] - m.n[0] * 1.9, p[1] - m.n[1] * 1.9, 2.8, 1);
        }
        for (const s of [-0.65, 0.65]) {
          const x = m.o[0] + m.n[0] * 0.3 + m.t[0] * s,
            z = m.o[1] + m.n[1] * 0.3 + m.t[1] * s;
          K.cyl(x, z, 0.1, 0.08, 0, 0.95, 'uni', NOIR);
          city.addCirc(x, z, 0.12);
        }
      } // portes ouvertes et potelets
      else if (i % 2 == 1) {
        K.box(m, 1.74, 2.85, 0.12, 0, 0, 0.02, 'uni', FER);
        K.box(m, 1.74, 2.85, 0.1, 0, 0, -0.32, 'uni', FER);
        g(0.1, [1, 0], [m.n[0], 0, m.n[1]], 1.5, 2.75, -0.75);
        g(-0.39, [1, 0], [-m.n[0], 0, -m.n[1]], 1.5, 2.75, -0.75);
      }
      for (const k of [-1, 0, 1]) K.box(m, 0.09, 0.34, 1.1, (k * bw) / 4, 5.55, 0.6, 'uni', FER);
      K.box(m, bw, 0.16, 0.16, 0, 4.98, 0.1, 'uni', FER);
    }
  }
}

/** Les deux toits superposés et leurs épis. */
function toitsDesHalles(ring: Point[], K: Kit, bois: Teinte, b: Batiment) {
  const e = decale(ring, 1.6),
    i1 = decale(ring, -8),
    i2 = decale(ring, -7),
    i3 = decale(ring, -15.2),
    gris = rvb('#a9b4b5');
  K.band(decale(ring, 0.02), 5.9, 0.32, 1.58, 'uni', gris);
  K.slope(e, 6.22, i1, 8.9, 'zinc');
  K.slope(decale(ring, -0.05), 6.1, i1, 8.78, 'uni', bois, 4, true);
  for (const P of paths(i1)) {
    K.facade(P, 0, [{ h: 1.9, m: 'verriere' }], 8.9);
    const n = Math.round(P.L / 3),
      f = P.frame(P.L / 2);
    for (let i = 0; i <= n; i++) K.box(P.frame((P.L * i) / n), 0.16, 1.9, 0.16, 0, 8.9, 0.02, 'uni', FER);
    K.box(f, P.L, 0.4, 0.24, 0, 8.45, 0, 'uni', FER);
  }
  K.band(i1, 10.75, 0.3, 1, 'uni', gris);
  K.slope(i2, 11.05, i3, 13.2, 'zinc');
  K.slope(decale(i1, 0.05), 10.9, i3, 13.08, 'uni', bois, 4, true);
  K.cap(i3, 13.2, 'zinc');
  K.cap(i3, 13.08, 'uni', [], bois, -1);
  for (const p of i3)
    K.lathe(
      'uni',
      p[0],
      p[1],
      [
        [0.12, 13],
        [0.18, 13.4],
        [0.05, 13.7],
        [0, 14.4],
      ],
      FER,
      6,
    );
  b.top = 13.2;
}

/** La charpente de fonte : poteaux, entraits et arbalétriers. */
function charpente(hall: any, place: (u: number, v: number) => Point, K: Kit, F: Repere, city: City) {
  // charpente de fonte : poteaux, entraits et arbalétriers
  const U = hall.L - 8,
    V = hall.W - 8,
    n = Math.round((2 * U) / 6);
  hall.U = U;
  hall.V = V;
  for (let i = 0; i <= n; i++) {
    const u = -U + (2 * U * i) / n,
      p = (v: number, y: number) => {
        const q = place(u, v);
        return [q[0], y, q[1]];
      };
    for (const s of [-1, 1]) {
      const q = place(u, s * V);
      K.column(q[0], q[1], 0.16, 0, 8.6, FER);
      K.box({ o: q, t: F.t, n: F.n }, 0.5, 0.3, 0.5, 0, 0, 0, 'granit', GRANIT);
      city.addCirc(q[0], q[1], 0.26);
      K.beam(p(s * (hall.W - 0.2), 5.9), p(s * V, 8.5), 0.12, 0.26, FER);
      K.beam(p(s * (hall.W - 0.2), 5.5), p(s * V, 6.9), 0.07, 0.12, FER);
      if (i && i < n) K.beam(p(s * V, 10.75), p(s * 0.8, 12.95), 0.12, 0.24, FER);
      K.beam(p(s * V, 7.3), p(s * (V - 1.6), 8.6), 0.09, 0.12, FER);
    }
    K.beam(p(-V, 8.65), p(V, 8.65), 0.12, 0.3, FER);
    if (i && i < n) K.beam(p(0, 8.7), p(0, 13), 0.09, 0.09, FER);
  }
}

// repère local d'une halle : u en long, v en large
const local = (halle: any, x: number, z: number): Point => [
  (x - halle.x) * halle.t[0] + (z - halle.z) * halle.t[1],
  (x - halle.x) * halle.n[0] + (z - halle.z) * halle.n[1],
];

/** Halle, ou autre grande salle ouverte au public, dans laquelle se trouve le point ; sinon undefined. */
export const hallAt = (city: City, x: number, z: number): any =>
  city.halls?.find((h) => {
    const [u, v] = local(h, x, z);
    return Math.abs(u) < h.L && Math.abs(v) < h.W;
  }) || city.salles?.find((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && inside(x, z, s.contour));

/** Hauteur sous le toit d'une halle ou d'une salle, pour y garder la caméra. */
export const plafond = (halle: any, x: number, z: number): number => {
  if (halle.plafond) return halle.plafond(x, z);
  const [u, v] = local(halle, x, z),
    d = Math.min(halle.L - Math.abs(u), halle.W - Math.abs(v));
  return d > 8.3 ? 10.6 : 5.6 + Math.max(0, d) * 0.3;
};
