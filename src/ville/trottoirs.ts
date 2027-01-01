/**
 * Les trottoirs : un dallage clair de chaque côté des rues, et une bordure de granit en relief.
 *
 * On suit le contour de chaque rue, morceau par morceau. La bordure s'interrompt là où débouche une autre
 * rue, et s'abaisse devant les passages piétons. Vue en coupe, de la rue vers le trottoir :
 *
 *            ______
 *           |      \___
 *   ________|          \______________
 *   chaussée  granit      trottoir
 *
 * Tout le reste de la ville est posé à la hauteur zéro : le trottoir redescend donc derrière sa bordure.
 */
import { cle } from './quartiers.js';
import type { Point, Rue, Segment } from '../commun/types.js';
import type { Ville } from './ville.js';

/** Hauteur de la bordure, normale et abaissée ; hauteur du trottoir. */
const HAUT = 0.2,
  BAS = 0.075,
  DALLES = 0.022,
  /** Largeur de la pierre, puis du raccord avec le trottoir. */
  PIERRE = 0.28,
  RACCORD = 0.45,
  /** Largeur du dallage, de chaque côté. */
  LARGEUR = 2.5,
  /** Longueur des morceaux, en mètres. */
  PAS = 0.8;

/** Rues bordées d'un trottoir, et rues qui l'interrompent quand elles débouchent. */
const BORDEE = /ary|resid/,
  COUPE = /ary|resid|living|service|busway|pedestrian/;

/** Bordure plus ou moins haute (0 à 1) : elle s'abaisse devant les passages piétons. */
function relevee(ville: Ville, x: number, z: number): number {
  let k = 1;
  for (const [cx, cz, a, w] of ville.tuiles.get(cle(x, z))?.cross || []) {
    const dx = x - cx,
      dz = z - cz;
    if (Math.abs(dx) + Math.abs(dz) > 14) continue;
    const travers = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)),
      long = Math.abs(dx * Math.sin(a) + dz * Math.cos(a));
    if (travers < w / 2 + 1.5) k = Math.min(k, Math.max(0, (long - 1.5) / 0.9));
  }
  return k;
}

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const trottoirs = {
  /** Hauteur du sol sous les pieds de quelqu'un : celle de la bordure, ou zéro. */
  marche(this: Ville, x: number, z: number): number {
    let e = 9,
      bordee = false;
    this.near(this.rgrid, x, z, 1, (s) => {
      if (!COUPE.test(s.k)) return;
      const r = s.w / 2 + 1;
      if (x < Math.min(s.ax, s.bx) - r || x > Math.max(s.ax, s.bx) + r) return;
      if (z < Math.min(s.az, s.bz) - r || z > Math.max(s.az, s.bz) + r) return;
      const d = this.sd(x, z, s) - s.w / 2;
      if (d < e) {
        e = d;
        bordee = BORDEE.test(s.k);
      }
    });
    if (!bordee || e <= 0 || e >= PIERRE + RACCORD) return 0;
    const h = BAS + (HAUT - BAS) * relevee(this, x, z);
    return e < PIERRE ? h : h * (1 - (e - PIERRE) / RACCORD);
  },

  /** Dalles et bordures d'une rue, pour le carré en construction. */
  trottoir(this: Ville, rue: Rue) {
    if (!BORDEE.test(rue.k)) return;
    if (!rue.b && !/link/.test(rue.k)) dalles(this, rue);
    const P = rue.pts.filter(
        (p, i) => !i || Math.hypot(p[0] - rue.pts[i - 1][0], p[1] - rue.pts[i - 1][1]) > 0.05,
      ),
      n = P.length;
    if (n < 2) return;
    const ferme = Math.hypot(P[0][0] - P[n - 1][0], P[0][1] - P[n - 1][1]) < 0.1,
      // direction perpendiculaire à chaque tronçon
      N = P.slice(1).map((b, i): Point => {
        const a = P[i],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      }),
      /** Au coude entre deux tronçons : la direction qui les raccorde sans trou. */
      coude = (i: number, j: number): Point => {
        const u = N[i],
          v = N[j] || u,
          c = u[0] * v[0] + u[1] * v[1];
        return c < 0.3 ? u : [(u[0] + v[0]) / (1 + c), (u[1] + v[1]) / (1 + c)];
      },
      fin = N.length - 1;
    for (let i = 0; i <= fin; i++) {
      const avant = coude(i, i ? i - 1 : ferme ? fin : i),
        apres = coude(i, i < fin ? i + 1 : ferme ? 0 : i);
      for (const s of [1, -1])
        borde(this, rue, P[i], P[i + 1], [avant[0] * s, avant[1] * s], [apres[0] * s, apres[1] * s], s);
    }
    // les deux bouts arrondis ; ils disparaissent si une autre rue prend la suite
    if (!ferme)
      for (const [p, v, s] of [
        [P[0], N[0], 1],
        [P[n - 1], N[fin], -1],
      ] as [Point, Point, number][])
        for (let k = 0; k < 8; k++) {
          const tourne = (q: number): Point => {
            const a = (q / 8) * Math.PI * s;
            return [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
          };
          borde(this, rue, p, p, tourne(k), tourne(k + 1), -s);
        }
  },
};

/** Le dallage : un ruban plus large que la rue, sauf au bord de l'eau. */
function dalles(ville: Ville, rue: Rue) {
  for (let i = 1; i < rue.pts.length; i++) {
    const a = rue.pts[i - 1],
      b = rue.pts[i],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      d = rue.w / 2 + LARGEUR,
      nx = (-(b[1] - a[1]) / l) * d,
      nz = ((b[0] - a[0]) / l) * d,
      n = Math.ceil(l / 5);
    if (!ville.ici(a[0], a[1])) continue;
    let mouille = false;
    for (let k = 0; k <= n && !mouille; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n,
        z = a[1] + ((b[1] - a[1]) * k) / n;
      mouille = ville.inWater(x + nx, z + nz) || ville.inWater(x - nx, z - nz);
    }
    if (!mouille) ville.ribbon('_trottoir', [a, b], rue.w + LARGEUR * 2, 4.6);
  }
}

/**
 * Une bordure le long de l'axe a → b. u et v : directions vers le trottoir, au début et à la fin ;
 * sens : 1 ou -1, pour que les pierres soient tournées vers la rue.
 */
function borde(ville: Ville, rue: Rue, a: Point, b: Point, u: Point, v: Point, sens: number) {
  const D = rue.w / 2,
    /** Point de la bordure : t avance le long de l'axe (0 à 1), e est la distance à la chaussée. */
    point = (t: number, e: number): Point => {
      const d = D + e;
      return [
        (a[0] + u[0] * d) * (1 - t) + (b[0] + v[0] * d) * t,
        (a[1] + u[1] * d) * (1 - t) + (b[1] + v[1] * d) * t,
      ];
    },
    [A, B] = [point(0, 0), point(1, 0)],
    long = Math.hypot(B[0] - A[0], B[1] - A[1]);
  if (long < 0.03) return;
  // les rues voisines, cherchées une seule fois
  const voisines = new Set<Segment>();
  ville.near(ville.rgrid, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, long / 2 + 6, (s) => {
    if (COUPE.test(s.k)) voisines.add(s);
  });
  const n = Math.ceil(long / PAS),
    libre: boolean[] = [],
    haut: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x, z] = point((i + 0.5) / n, 0.12);
    libre.push(ville.ici(x, z) && !ville.inWater(x, z));
    if (libre[i])
      for (const s of voisines)
        if (ville.sd(x, z, s) < s.w / 2 + (/ped|living/.test(s.k) ? 0.5 : 0.04)) {
          libre[i] = false;
          break;
        }
  }
  for (let i = 0; i <= n; i++) {
    const coupee = (i > 0 && !libre[i - 1]) || (i < n && !libre[i]);
    haut.push(coupee ? 0.2 : relevee(ville, ...point(i / n, 0.12)));
  }
  // les morceaux de même hauteur sont réunis en une seule longue pierre
  for (let i = 0; i < n; i++) {
    if (!libre[i]) continue;
    let j = i + 1;
    if (haut[i] == haut[j]) while (j < n && libre[j] && haut[j + 1] == haut[i]) j++;
    pierre(ville, point, i / n, j / n, haut[i], haut[j], sens);
    i = j - 1;
  }
}

/** Une pierre de bordure et son raccord avec le trottoir. h0, h1 : hauteurs aux deux bouts, de 0 à 1. */
function pierre(
  ville: Ville,
  point: (t: number, e: number) => Point,
  t0: number,
  t1: number,
  h0: number,
  h1: number,
  sens: number,
) {
  const [x, z] = point(t0, 0),
    [x1, z1] = point(t1, 0),
    [xe, ze] = point(t0, 1),
    // direction de la rue vers le trottoir
    l = Math.hypot(xe - x, ze - z) || 1,
    nx = (xe - x) / l,
    nz = (ze - z) / l,
    y0 = BAS + (HAUT - BAS) * h0,
    y1 = BAS + (HAUT - BAS) * h1,
    long = Math.hypot(x1 - x, z1 - z);
  /** Une bande, d'un pli e à un autre f, chacun avec sa hauteur au début et à la fin. */
  const bande = (nom: string, e: number, ye: number[], f: number, yf: number[], normale: number[]) => {
    const B = ville.buf(x, z, nom),
      q = (t: number, d: number, y: number) => {
        const p = point(t, d);
        return B.v(p[0], y, p[1], normale[0], normale[1], normale[2], p[0] / 4.6, p[1] / 4.6, [1, 1, 1]);
      },
      k = q(t0, e, ye[0]);
    q(t1, e, ye[1]);
    q(t1, f, yf[1]);
    q(t0, f, yf[0]);
    B.i.push(...(sens > 0 ? [k, k + 2, k + 1, k, k + 3, k + 2] : [k, k + 1, k + 2, k, k + 2, k + 3]));
  };
  if (long < 0.01) return;
  bande('_bord', -0.04, [0.03, 0.03], 0, [y0 - 0.02, y1 - 0.02], [-nx * 0.95, 0.3, -nz * 0.95]);
  bande('_bord', 0, [y0 - 0.02, y1 - 0.02], 0.04, [y0, y1], [-nx * 0.5, 0.87, -nz * 0.5]);
  bande('_bord', 0.04, [y0, y1], PIERRE, [y0, y1], [0, 1, 0]);
  bande('_trottoir', PIERRE, [y0, y1], PIERRE + RACCORD, [DALLES, DALLES], [nx * 0.2, 0.98, nz * 0.2]);
}

/** Type de ces méthodes, pour que Ville les connaisse. */
export type TrottoirsVille = typeof trottoirs;
