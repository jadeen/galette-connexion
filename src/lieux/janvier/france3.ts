/**
 * France 3 Bretagne, avenue Janvier : la maison de la Radio de 1967, en pierre brune, et sa tour de diffusion.
 */
import * as THREE from 'three';
import { Kit } from '../kit.js';
import { paths, rvb } from '../contours.js';
import { ecrit, oriente, panneaux, poteaux, ruban } from './volumes.js';
import type { Point } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

const PIERRE = rvb('#cfb8a2'),
  BRUN = rvb('#b98a63'),
  LAME = rvb('#f3eadb'),
  VERT = rvb('#3f9c8c'),
  BETON = rvb('#ddd3c4'),
  TOIT = rvb('#a7a3a8');

/** L'aile basse sur l'avenue : de hautes vitres entre des lames de pierre blanche. */
const AVENUE: Point[] = [
  [478, 292],
  [487.4, 283.6],
  [528.9, 294.9],
  [533.6, 319.9],
  [501.1, 328.2],
  [485, 331],
  [483.5, 320.4],
];
/** Le bloc d'angle, presque aveugle. */
const ANGLE: Point[] = [
  [488.9, 351.1],
  [504.7, 348.1],
  [501.1, 328.2],
  [485, 331],
];
/** La barre des bureaux : des rangs de fenêtres entre des lames verticales. */
const BUREAUX: Point[] = [
  [503.3, 340.8],
  [535.9, 332.7],
  [533.5, 319.9],
  [501.1, 328.2],
];
/** Les studios, côté cour, sous leur bandeau vert. */
const STUDIOS: Point[] = [
  [536.6, 298.1],
  [565, 304.5],
  [569.7, 324.7],
  [541.5, 329.7],
  [535.5, 326.7],
  [533.6, 319.9],
  [540, 319],
];

export function france3(city: City) {
  if (!city.D.b.some((q) => /^France 3 Bretagne/.test(q.n || ''))) return;
  const K = new Kit(city, 520, 320, true);
  avenue(K);
  angle(city, K);
  bureaux(K);
  studios(K);
  tour(K, 551, 335);
}

function avenue(K: Kit) {
  const contour = oriente(AVENUE),
    H = 9.8;
  for (const mur of paths(contour)) {
    const f = mur.frame(mur.L / 2);
    if (f.n[0] < -0.8) {
      // côté avenue
      K.wall(mur, 0, mur.L, 0, { h: 1.1, m: 'granit' });
      K.wall(mur, 0, mur.L, 1.1, { h: 7.6, m: 'baie' });
      K.wall(mur, 0, mur.L, 8.7, { h: H - 8.7, m: 'uni', c: PIERRE });
      poteaux(K, mur, 0.2, mur.L - 0.2, 1.7, 1.1, 7.8, 0.3, 0.7, LAME);
    } else {
      panneaux(K, mur, 0, mur.L, 0, 1.4, 1.6, 0.7, PIERRE, 'uni', 0.1);
      panneaux(K, mur, 0, mur.L, 1.4, H - 1.4, 1.6, 1.05, PIERRE, 'uni', 0.1);
    }
  }
  K.band(contour, H, 0.4, 0.25, 'uni', LAME);
  K.cap(contour, H + 0.35, 'uni', [], TOIT);
}

function angle(city: City, K: Kit) {
  const contour = oriente(ANGLE),
    H = 17.6;
  for (const mur of paths(contour)) {
    const f = mur.frame(mur.L / 2);
    if (f.n[0] < -0.8) {
      // quatre rangs de petites fenêtres sur l'avenue, et un pan aveugle
      const n = 8;
      K.facade(
        mur,
        n,
        Array.from({ length: 5 }, (_, e) => ({
          h: H / 5,
          m: 'uni',
          c: PIERRE,
          op: (i: number) =>
            i > 1 && e < 5 ? { w: 0.95, h: 1.7, y: 0.95, g: 'baie', f: 0.1, fc: LAME, sill: 0 } : null,
        })),
      );
      ruban(city, ecrit('3', 2.6, 2.6, '#ffffff', '#1d4fd8', 0.95), mur, 1, 3.6, 13.4, 2.6, 0.1);
    } else {
      panneaux(K, mur, 0, mur.L, 0, H, 1.7, 1.1, PIERRE, 'uni', 0.1);
      if (f.n[1] > 0.8)
        ruban(
          city,
          ecrit('france•3 bretagne', 11, 2, '#ffffff', '#1d4fd8', 0.68),
          mur,
          mur.L / 2 - 5.5,
          mur.L / 2 + 5.5,
          14,
          2,
          0.1,
        );
    }
  }
  K.band(contour, H, 0.45, 0.2, 'uni', LAME);
  K.cap(contour, H + 0.4, 'uni', [], TOIT);
  K.box({ o: [493, 339], t: [1, 0], n: [0, 1] }, 5, 2.6, 7, 0, H + 0.4, 0, 'uni', BRUN);
}

function bureaux(K: Kit) {
  const contour = oriente(BUREAUX),
    niveaux = 4,
    h = 3.5,
    H = niveaux * h + 0.8;
  for (const mur of paths(contour)) {
    const n = Math.max(1, Math.round(mur.L / 2.4)),
      long = mur.L > 20;
    K.facade(mur, n, [
      { h: 0.8, m: 'granit' },
      ...Array.from({ length: niveaux }, () => ({
        h,
        m: 'uni',
        c: PIERRE,
        op: () => (long ? { w: 1.75, h: 1.9, y: 0.95, g: 'baie', f: 0.08, fc: BRUN, sill: 0 } : null),
      })),
    ]);
    if (long) poteaux(K, mur, 0, mur.L, mur.L / n, 0.8, H - 0.8, 0.24, 0.5, LAME);
  }
  K.band(contour, H, 0.45, 0.45, 'uni', LAME);
  K.cap(contour, H + 0.4, 'uni', [], TOIT);
}

function studios(K: Kit) {
  const contour = oriente(STUDIOS),
    H = 7.2;
  for (const mur of paths(contour)) {
    panneaux(K, mur, 0, mur.L, 0, H, 1.5, 2.4, PIERRE, 'uni', 0.12);
    if (mur.L > 6) poteaux(K, mur, 0.3, mur.L - 0.3, 1.5, 0, H, 0.2, 0.3, PIERRE);
  }
  K.band(contour, H, 0.9, 0.5, 'uni', VERT);
  K.cap(contour, H + 0.7, 'uni', [], TOIT);
}

/** Le grand fût de béton, ses deux plateaux d'antennes et sa flèche : 65 mètres. */
function tour(K: Kit, x: number, z: number) {
  K.lathe('uni', x, z, [[2, 0], [1.85, 34]], BETON, 24); // prettier-ignore
  K.lathe('uni', x, z, [[1.75, 34], [1.75, 50], [1.4, 50.4], [1.3, 55], [0.4, 56]], rvb('#fbf6ec'), 24); // prettier-ignore
  for (const [y, r] of [
    [39.5, 3.7],
    [46.5, 3.2],
  ]) {
    K.lathe('uni', x, z, [[1.75, y - 1.8], [r, y - 0.2], [r, y + 0.4], [1.7, y + 0.45]], BETON, 24); // prettier-ignore
    K.put('uni', new THREE.TorusGeometry(r, 0.05, 5, 24).rotateX(Math.PI / 2).translate(x, y + 1.5, z), LAME);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r;
      K.cyl(X, Z, 0.04, 0.04, y + 0.4, 1.1, 'uni', LAME, 5);
      if (i % 3 == 0) K.box({ o: [X, Z], t: [-Math.sin(a), Math.cos(a)], n: [Math.cos(a), Math.sin(a)] }, 0.4, 2.4, 0.2, 0, y + 0.2, 0.2, 'uni', rvb('#e9e6e2')); // prettier-ignore
    }
  }
  // une parabole, la flèche et son feu rouge
  K.put('uni', new THREE.SphereGeometry(1.5, 14, 6, 0, 7, 0, 0.9).rotateZ(1.3).translate(x - 3.4, 41.6, z + 1), LAME); // prettier-ignore
  K.cyl(x, z, 0.32, 0.22, 56, 5, 'uni', rvb('#e04a3c'), 8);
  K.cyl(x, z, 0.2, 0.05, 61, 4, 'uni', LAME, 8);
  K.put('uni', new THREE.SphereGeometry(0.3, 8, 6).translate(x, 65, z), rvb('#ff4b3a', 1.6));
}
