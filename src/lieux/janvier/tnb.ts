/**
 * Le Théâtre national de Bretagne, rue Saint-Hélier, et l'Ubu, la salle de concert posée devant.
 *
 * Le TNB est une longue façade noire qui ondule : en haut un bandeau aveugle, en dessous deux rangs de vitres.
 * L'arrière est un bloc de béton clair. L'Ubu est une boîte ronde et basse, carrelée de bleu nuit.
 */
import * as THREE from 'three';
import { Kit } from '../kit.js';
import { decale, Path, paths, rvb } from '../contours.js';
import { ecrit, oriente, panneaux, poteaux, repereProche, ruban } from './volumes.js';
import type { Point } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

const NOIR = rvb('#4a4d5c'),
  JOINT = rvb('#2f313c'),
  BETON = rvb('#c9c6c2'),
  SOCLE = [0.95, 0.96, 1],
  NUIT = rvb('#2c4180'),
  CLAIR = rvb('#ece8e4');
/** Hauteur de la façade noire. */
export const H_TNB = 14.4;

export function tnb(city: City) {
  const b = city.D.b.find((q) => /^Théâtre national de Bretagne/.test(q.n || ''));
  if (!b) return;
  const contour = oriente(b.r),
    K = new Kit(city, (b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2, true);
  for (const mur of paths(contour)) {
    const [x, z] = mur.at(mur.L / 2);
    K.wall(mur, 0, mur.L, 0, { h: 0.6, m: 'granit', c: SOCLE });
    if (z > 387.5 || (x > 592 && z > 374)) vitres(K, mur);
    else if (z < 358 && x > 537) panneaux(K, mur, 0, mur.L, 0.6, H_TNB - 0.6, 4.4, 3.4, BETON, 'uni', 0.12);
    else panneaux(K, mur, 0, mur.L, 0.6, H_TNB - 0.6, 1.9, 1.7, NOIR);
  }
  K.band(contour, 0.6, 0.14, 0.12, 'uni', JOINT);
  K.band(contour, H_TNB, 0.35, 0.16, 'uni', JOINT);
  K.cap(contour, H_TNB + 0.3, 'uni', [], rvb('#6d7080'));

  // La cage de scène, en béton clair, dépasse à l'arrière.
  const scene = oriente([
    [563.8, 341.4],
    [602.2, 348.9],
    [597.4, 374.6],
    [558.9, 367.4],
  ]);
  for (const mur of paths(scene)) panneaux(K, mur, 0, mur.L, H_TNB, 4.6, 4.4, 2.3, BETON, 'uni', 0.12);
  K.band(scene, H_TNB + 4.6, 0.3, 0.15, 'uni', rvb('#a5a3a6'));
  K.cap(scene, H_TNB + 4.8, 'uni', [], rvb('#9a99a2'));

  // Les grandes lettres, sur la courbe de l'angle ouest.
  const { mur, s } = repereProche(contour, 520, 384);
  const l = 21;
  ruban(
    city,
    ecrit('THÉÂTRE NATIONAL BRETAGNE', l, 1.5, '#ffffff', null, 0.92),
    mur,
    Math.max(0.5, s - l / 2),
    Math.min(mur.L - 0.3, s + l / 2),
    10.6,
    1.5,
    0.14,
  );
  entree(city, K, contour);
}

/** Deux rangs de vitres entre des montants noirs, puis le bandeau aveugle. */
function vitres(K: Kit, mur: Path) {
  K.wall(mur, 0, mur.L, 0.6, { h: 6, m: 'baie' });
  K.wall(mur, 0, mur.L, 6.6, { h: 0.5, m: 'uni', c: JOINT });
  K.wall(mur, 0, mur.L, 7.1, { h: 2.1, m: 'baie' });
  panneaux(K, mur, 0, mur.L, 9.2, H_TNB - 9.2, 1.9, 1.7, NOIR);
  if (mur.L > 1.5) poteaux(K, mur, 0, mur.L, 1.9, 0.6, 8.7, 0.16, 0.34, JOINT);
}

/** L'auvent noir de l'entrée, au creux de la courbe. */
function entree(city: City, K: Kit, contour: Point[]) {
  const { f } = repereProche(contour, 546, 396.5);
  K.box(f, 8.4, 0.9, 3.4, 0, 3.3, 1.7, 'uni', JOINT);
  for (const u of [-4.05, 4.05]) K.box(f, 0.3, 3.4, 3.2, u, 0, 1.6, 'uni', JOINT);
  const p = (u: number): Point => [f.o[0] + f.t[0] * u + f.n[0] * 3.4, f.o[1] + f.t[1] * u + f.n[1] * 3.4];
  ruban(city, ecrit('TNB', 4, 0.8, '#ffffff', null, 0.95), new Path([p(-2), p(2)]), 0, 4, 3.35, 0.8, 0.06);
}

export function ubu(city: City) {
  const b = city.D.b.find((q) => /^L'Ubu/.test(q.n || ''));
  if (!b) return;
  const contour = oriente(b.r),
    K = new Kit(city, 505, 361, true),
    H = 5.8;
  for (const mur of paths(contour)) {
    K.wall(mur, 0, mur.L, 0, { h: 0.7, m: 'uni', c: CLAIR });
    panneaux(K, mur, 0, mur.L, 0.7, H - 0.7, 1.1, 0.75, NUIT, 'uni', 0.3);
  }
  K.band(contour, 0.7, 0.12, 0.1, 'uni', CLAIR);
  K.band(contour, H, 0.3, 0.15, 'uni', rvb('#22315f'));
  K.cap(contour, H + 0.2, 'uni', [], rvb('#5a6484'));
  const { mur, s } = repereProche(contour, 496, 368.4);
  ruban(city, ecrit('UBU', 4.4, 2.2, '#fff6ea', '#dc2f36', 0.95), mur, s - 2.2, s + 2.2, 2.6, 2.2, 0.12);

  // La petite pyramide de verre qui abrite l'entrée.
  const [x, z] = [512, 346.6];
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    K.cyl(x + i * 2.5, z + j * 2.5, 0.09, 0.09, 0, 3, 'uni', CLAIR, 8);
    K.beam([x + i * 2.7, 3, z + j * 2.7], [x, 5.6, z], 0.12, 0.12, CLAIR);
    city.addCirc(x + i * 2.5, z + j * 2.5, 0.15);
  }
  K.band(decale(oriente([[x - 2.6, z - 2.6], [x + 2.6, z - 2.6], [x + 2.6, z + 2.6], [x - 2.6, z + 2.6]]), 0), 2.9, 0.2, 0.12, 'uni', CLAIR); // prettier-ignore
  K.put('verriere', new THREE.ConeGeometry(3.75, 2.6, 4, 1, true).rotateY(Math.PI / 4).translate(x, 4.35, z));
}
