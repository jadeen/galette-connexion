/**
 * Les rames : modèle d'une voiture, puis une rame complète avec ses portes.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TYPE } from './lignes.js';
import { Lot, colorie, lisse, mat, lueur, vitre } from './formes.js';
import type { Couleur, Paire, LigneMetro } from '../../commun/types.js';

const rameGeo: Record<string, any> = {};

/** Modèle d'une voiture de métro de la ligne n, et de la couleur donnée : caisse, sièges, barres, portes. */
function geoRame(ligne: string, couleur: Couleur) {
  if (rameGeo[ligne]) return rameGeo[ligne];
  const T = TYPE[ligne],
    B = new Lot(),
    w = T.W / 2,
    L = T.Lc / 2,
    corps = '#eceeee',
    nuit = '#22262c',
    siege = ligne == 'a' ? '#c8424a' : '#2f9a5e',
    PL = 0.66;
  B.b(-L, L, -w, w, -0.14, 0, '#8b8f95')
    .b(-L + 0.3, L - 0.3, -w + 0.12, w - 0.12, -0.62, -0.14, '#30343a')
    .b(-L, L, -w + 0.05, w - 0.05, 2.2, 2.3, '#f4f4f0', B.l)
    .b(-L + 0.1, L - 0.1, -w + 0.3, w - 0.3, 2.3, 2.46, '#c9cdd0', B.l);
  for (const z of [-L + 1.6, L - 1.6])
    for (const s of [-1, 1])
      B.p.push(
        colorie(
          new THREE.CylinderGeometry(0.42, 0.42, 0.24, 18)
            .rotateZ(Math.PI / 2)
            .translate(s * (w - 0.3), -0.6, z),
          '#17181a',
        ),
      );
  const bords = [-L, ...T.P.flatMap((p: number): Paire => [p - PL, p + PL]), L];
  for (const s of [-1, 1]) {
    const v = (a: number, b: number): Paire => (s > 0 ? [w - b, w - a] : [-w + a, -w + b]),
      [v0, v1] = v(0, 0.07);
    for (let i = 0; i < bords.length; i += 2) {
      const a = bords[i],
        b = bords[i + 1];
      B.b(a, b, v0, v1, -0.3, 0.86, corps, B.l)
        .b(a, b, ...v(-0.012, 0), 0.5, 0.72, couleur, B.l)
        .b(a, b, v0, v1, 1.86, 2.22, nuit, B.l)
        .b(a, a + 0.1, v0, v1, 0.86, 1.86, nuit, B.l)
        .b(b - 0.1, b, v0, v1, 0.86, 1.86, nuit, B.l);
      B.b(a + 0.1, b - 0.1, ...v(0.02, 0.04), 0.86, 1.86, '#fff', B.v);
      if (b - a > 1.6 || i == 0 || i == bords.length - 2) {
        const m = (a + b) / 2,
          l = Math.min(0.95, (b - a) / 2 - 0.2);
        B.b(m - l, m + l, ...v(0.08, 0.5), 0.3, 0.45, siege, B.p, 1)
          .b(m - l, m + l, ...v(0.08, 0.17), 0.45, 0.98, siege, B.p, 1)
          .b(m - l, m + l, ...v(0.1, 0.44), 0, 0.3, '#3a3f46');
      }
    }
    for (const p of T.P) B.b(p - PL, p + PL, v0, v1, 1.98, 2.22, nuit, B.l);
  }
  for (const p of T.P)
    for (const s of [-1, 1]) B.cyl(p + s * 0.95, s * (w - 0.55), 0, 2.2, 0.018, '#ffc53a', B.l, 8);
  for (const s of [-1, 1])
    B.b(-L + 0.3, L - 0.3, s * w * 0.5 - 0.07, s * w * 0.5 + 0.07, 2.17, 2.2, '#fff6e6', B.e);
  // bouts : pare-brise d'un côté, cloison ou soufflet de l'autre (la voiture est retournée pour l'autre bout)
  B.b(L - 0.06, L, -w, w, -0.35, 0.8, corps, B.l)
    .b(L, L + 0.1, -w * 0.82, w * 0.82, -0.3, 0.62, nuit, B.l)
    .b(L - 0.06, L, -w, w, 1.9, 2.24, nuit, B.l)
    .b(L - 0.03, L - 0.02, -w + 0.08, w - 0.08, 0.8, 1.9, '#fff', B.v);
  for (const s of [-1, 1])
    B.b(L - 0.06, L, s > 0 ? w - 0.1 : -w, s > 0 ? w : -w + 0.1, 0.8, 1.9, nuit, B.l).b(
      L + 0.1,
      L + 0.13,
      s * w * 0.62 - 0.16,
      s * w * 0.62 + 0.16,
      0.28,
      0.42,
      '#fff4d0',
      B.e,
    );
  B.b(L + 0.02, L + 0.05, -0.55, 0.55, 1.95, 2.15, couleur, B.e);
  if (T.ouvert)
    for (const s of [-1, 1])
      B.b(-L - 0.25, -L, s > 0 ? w - 0.3 : -w + 0.1, s > 0 ? w - 0.1 : -w + 0.3, -0.1, 2.2, '#4a4f57');
  else
    B.b(-L, -L + 0.06, -w, w, -0.3, 0.8, corps, B.l)
      .b(-L, -L + 0.06, -w, w, 1.9, 2.24, nuit, B.l)
      .b(-L + 0.02, -L + 0.03, -w, w, 0.8, 1.9, '#fff', B.v);
  if (T.ouvert)
    B.b(-L - 0.25, -L, -w + 0.2, w - 0.2, -0.1, 0, '#4a4f57').b(
      -L - 0.25,
      -L,
      -w + 0.2,
      w - 0.2,
      2.1,
      2.2,
      '#4a4f57',
    );
  const P = {
    lisse: mergeGeometries(B.l),
    plain: mergeGeometries(B.p),
    v: mergeGeometries(B.v),
    e: mergeGeometries(B.e),
    portes: [] as any[],
  };
  for (const s of [-1, 1])
    for (const k of [-1, 1]) {
      const D = new Lot();
      for (const p of T.P) {
        const a = k < 0 ? p - PL : p,
          b = k < 0 ? p : p + PL,
          v = (x: number, y: number): Paire => (s > 0 ? [w - y, w - x] : [-w + x, -w + y]);
        D.b(a + 0.01, b - 0.01, ...v(-0.03, 0.02), -0.05, 0.8, corps)
          .b(a + 0.01, b - 0.01, ...v(-0.03, 0.02), 1.75, 1.98, corps)
          .b(a + 0.01, a + 0.1, ...v(-0.03, 0.02), 0.8, 1.75, corps)
          .b(b - 0.1, b - 0.01, ...v(-0.03, 0.02), 0.8, 1.75, corps)
          .b(a + 0.1, b - 0.1, ...v(-0.02, 0), 0.8, 1.75, '#51707c');
      }
      P.portes.push([s, k, mergeGeometries(D.p)]);
    }
  return (rameGeo[ligne] = P);
}

/**
 * Une rame affichée : deux voitures dos à dos. Il n'en existe que quelques-unes, prêtées aux trains visibles.
 */
export class Rame {
  /** Ligne. */
  L: LigneMetro;
  g: THREE.Group;
  /** Les deux voitures. */
  v: any[];
  /** Train de l'horaire représenté en ce moment. */
  r: any;

  constructor(ligne: LigneMetro) {
    this.L = ligne;
    this.g = new THREE.Group();
    const G = geoRame(ligne.n, ligne.c);
    this.v = [-1, 1].map((k) => {
      const g: any = new THREE.Group(),
        a = (q: any, m: any, o?: number) => {
          const x = new THREE.Mesh(q, m);
          x.castShadow = !!o;
          x.receiveShadow = !!o;
          g.add(x);
          return x;
        };
      a(G.lisse, lisse, 1);
      a(G.plain, mat, 1);
      a(G.e, lueur);
      const v = a(G.v, vitre);
      v.renderOrder = 2;
      g.portes = G.portes.map(([s, d, q]: any[]) => {
        const x = a(q, lisse, 1);
        return [s, d, x];
      });
      g.k = k;
      this.g.add(g);
      return g;
    });
  }
  /** Place la rame sur sa voie et ouvre ses portes. */
  pose(train: any) {
    const { L } = this;
    for (const g of this.v) {
      const p = L.axe(train.s + (g.k * L.T.Lc) / 2),
        h = L.h(train.s + (g.k * L.T.Lc) / 2);
      g.position.set(p[0] - p[3] * train.v, h, p[1] + p[2] * train.v);
      g.rotation.set(0, Math.atan2(p[2], p[3]) + (g.k < 0 ? Math.PI : 0), 0, 'YXZ');
      g.rotation.x = (-(L.h(train.s + g.k * L.T.Lc) - L.h(train.s)) / L.T.Lc) * g.k;
      for (const [s, d, m] of g.portes) {
        m.position.z = s * g.k == train.cote ? d * train.o * 0.62 : 0;
      }
    }
  }
}
