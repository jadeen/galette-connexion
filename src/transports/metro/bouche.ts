/**
 * Les modèles des bouches de métro vues de la rue : muret, verrière, bloc ou abri de pierre.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Lot, colorie } from './formes.js';
import { boiteArrondie } from '../../commun/geo.js';
import { face, SOR, RAYON, LE, SALLE, HP, yEsc } from './couloirs.js';

let boucheG: any;

/** Modèles des trémies vues de la rue : muret nu, verrière, bloc ou abri de pierre. */
export const geoBouche = () => {
  if (boucheG) return boucheG;
  const f = (T: string) => {
    const B = new Lot(),
      p = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, c: string, l = B.p) => {
        l.push(
          colorie(
            boiteArrondie(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
            c,
          ),
        );
      };
    const mur = T == 'pierre' ? '#d9c9a4' : T == 'bloc' ? '#8e9490' : '#cfcac0';
    for (const s of [-1, 1])
      p(s > 0 ? 1.15 : -1.4, s > 0 ? 1.4 : -1.15, -2.75, 2.5, 0, T == 'pierre' ? 2.7 : 0.95, mur);
    p(-1.4, 1.4, -2.75, -2.5, 0, T == 'pierre' ? 2.7 : 0.95, mur);
    if (T != 'pierre')
      for (const s of [-1, 1]) p(s * 1.275 - 0.04, s * 1.275 + 0.04, -2.7, 2.6, 1.0, 1.07, '#e4e6e8', B.l);
    {
      // l'escalier, sous le trottoir
      const f = (m: any, Q: any[], d: number[]) => face(B, colorie, m, Q, d),
        M = '#cfc8bc',
        n = 26,
        lb = 2.5 - 9.5,
        lf = -SOR + Math.sqrt(RAYON * RAYON - LE * LE),
        P = [
          [2.5, 0],
          [-4.5, -0.3],
          [-7, SALLE + HP],
          [lf, SALLE + HP],
        ];
      for (let i = 0; i < n; i++) {
        const a = 2.5 - (i * 9.5) / n,
          b = a - 9.5 / n,
          y = (-(i + 1) / n) * -SALLE,
          c = i % 2 ? '#cdc9c0' : '#bfbab0';
        f(
          c,
          [
            [-LE, y, a],
            [LE, y, a],
            [LE, y, b],
            [-LE, y, b],
          ],
          [0, y + 1, a],
        );
        f(
          '#a8a39a',
          [
            [-LE, y, a],
            [LE, y, a],
            [LE, y - SALLE / n, a],
            [-LE, y - SALLE / n, a],
          ],
          [0, y, a - 1],
        );
        f(
          '#e8c33a',
          [
            [-LE, y + 0.004, a - 0.001],
            [LE, y + 0.004, a - 0.001],
            [LE, y + 0.004, a - 0.05],
            [-LE, y + 0.004, a - 0.05],
          ],
          [0, y + 1, a],
        );
      }
      f(
        '#c9c7c2',
        [
          [-LE, SALLE, lb],
          [LE, SALLE, lb],
          [LE, SALLE, lf],
          [-LE, SALLE, lf],
        ],
        [0, 0, lb],
      );
      for (const s of [-1, 1]) {
        const m = (a: number, b: number, ya: number, yb: number, c = M) =>
          f(
            c,
            [
              [s * LE, yEsc(a) - 0.2, a],
              [s * LE, yEsc(b) - 0.2, b],
              [s * LE, yb, b],
              [s * LE, ya, a],
            ],
            [0, (ya + yEsc(a)) / 2, (a + b) / 2],
          );
        m(2.5, -2.5, 0.02, 0.02);
        m(-2.5, -4.5, -0.02, -0.02);
        m(-4.5, -7, -0.02, SALLE + HP + 0.02);
        m(-7, lf, SALLE + HP, SALLE + HP);
        f(
          { lot: B.l, c: '#e2e5e7' },
          [
            [s * (LE - 0.07), 0.95, 2.5],
            [s * (LE - 0.07), SALLE + 0.95, -7],
            [s * (LE - 0.07), SALLE + 1.02, -7],
            [s * (LE - 0.07), 1.02, 2.5],
          ],
          [0, -1, -2],
        );
        for (const l of [-3.2, -5.6])
          f(
            { lot: B.e, c: '#fff1d8' },
            [
              [s * (LE - 0.02), yEsc(l - 0.4) + 2, l - 0.4],
              [s * (LE - 0.02), yEsc(l + 0.4) + 2, l + 0.4],
              [s * (LE - 0.02), yEsc(l + 0.4) + 2.12, l + 0.4],
              [s * (LE - 0.02), yEsc(l - 0.4) + 2.12, l - 0.4],
            ],
            [0, yEsc(l) + 1, l],
          );
      }
      f(
        '#b9b4aa',
        [
          [-LE, -0.3, -2.5],
          [LE, -0.3, -2.5],
          [LE, -0.3, -4.5],
          [-LE, -0.3, -4.5],
        ],
        [0, -2, -3],
      );
      f(
        '#b9b4aa',
        [
          [-LE, -0.3, -4.5],
          [LE, -0.3, -4.5],
          [LE, SALLE + HP, -7],
          [-LE, SALLE + HP, -7],
        ],
        [0, -4, -5],
      );
      f(
        '#b9b4aa',
        [
          [-LE, SALLE + HP, -7],
          [LE, SALLE + HP, -7],
          [LE, SALLE + HP, lf],
          [-LE, SALLE + HP, lf],
        ],
        [0, SALLE, -7],
      );
      f(
        M,
        [
          [-LE, -0.3, -2.5],
          [LE, -0.3, -2.5],
          [LE, 0.02, -2.5],
          [-LE, 0.02, -2.5],
        ],
        [0, -0.2, 0],
      );
      p(-1.4, 1.4, -8, -2.52, -0.29, -0.2, '#8a857c');
      void P;
    }
    if (T == 'verre') {
      for (const s of [-1, 1])
        for (const z of [-2.6, 0, 2.45])
          p(s * 1.28 - 0.05, s * 1.28 + 0.05, z - 0.05, z + 0.05, 0, 2.75, '#7e858c', B.l);
      for (const s of [-1, 1]) p(s * 1.28 - 0.01, s * 1.28 + 0.01, -2.6, 2.45, 1.05, 2.7, '#fff', B.v);
      p(-1.3, 1.3, -2.63, -2.61, 1.05, 2.7, '#fff', B.v);
      p(-1.55, 1.55, -2.9, 3, 2.75, 2.87, '#dfe5e8', B.l);
      p(-1.1, 1.1, -2.2, 2.2, 2.71, 2.74, '#fff1d8', B.e);
    }
    if (T == 'bloc') {
      p(-1.5, 1.5, -3.6, -2.75, 0, 3.6, mur);
      p(-1.7, 1.7, -3.6, 1.2, 3.2, 3.6, '#a5763f');
      for (const s of [-1, 1]) p(s * 1.3 - 0.06, s * 1.3 + 0.06, 0.9, 1.02, 0, 3.2, '#5b6066', B.l);
    }
    if (T == 'pierre') {
      p(-1.6, 1.6, -2.95, 2.7, 2.7, 2.9, '#c9b88f');
      p(-1.1, 1.1, -2.4, 2.2, 2.9, 3.15, '#cfe9f0', B.l);
    }
    if (T == 'petale')
      for (let i = 0; i < 5; i++) {
        const a = -1.1 + i * 0.55;
        const g = new THREE.CylinderGeometry(1.5, 0.7, 3.2, 10, 1, true, a - 0.3, 0.6)
          .scale(1.25, 1, 1.6)
          .translate(0, 1.6, -0.9)
          .rotateY(Math.PI);
        B.p.push(
          colorie(mergeGeometries([g, g.clone().scale(0.97, 1, 0.97)]), i % 2 ? '#c9c4ba' : '#bdb7ac'),
        );
      }
    p(1.55, 1.95, 2.3, 2.45, 0, 3.1, '#2b323c', B.l);
    for (const n of ['p', 'l', 'v', 'e'])
      (B as any)[n] = (B as any)[n].length ? mergeGeometries((B as any)[n].map((g: any) => g)) : null;
    return B;
  };
  return (boucheG = Object.fromEntries(['nu', 'verre', 'bloc', 'pierre', 'petale'].map((t) => [t, f(t)])));
};
