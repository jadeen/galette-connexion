/**
 * Petits outils de la ville : géométrie vue du ciel, taille des cases et couleurs des façades.
 */
import * as THREE from 'three';
import { PETIT } from '../image/qualite.js';
import { TQ } from './quartiers.js';
import type { Point, Couleur, Teinte } from '../commun/types.js';

/** Côté d'un sac de triangles, en mètres. Plus petit sur téléphone, où la mémoire est comptée. */
export const SECTEUR = PETIT ? TQ / 2 : TQ,
  /** Côté d'une case des grilles de collision, en mètres. */
  CASE = 12;
export const BLANC = [1, 1, 1],
  vec2 = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y);

/** Transforme une suite x, z, x, z… en liste de points [x, z]. */
export const pair = (plat: number[]): Point[] => {
  const points: Point[] = [];
  for (let i = 0; i < plat.length; i += 2) points.push([plat[i], plat[i + 1]]);
  return points;
};

/**
 * Le point (x, z) est-il à l'intérieur du contour ?
 * On tire un trait vers l'infini : s'il traverse le contour un nombre impair de fois, le point est dedans.
 */
export const inside = (x: number, z: number, contour: Point[]): boolean => {
  let dedans = false;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const a = contour[i],
      b = contour[j];
    if (a[1] > z != b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) dedans = !dedans;
  }
  return dedans;
};

/** Couleur CSS → teinte, éclaircie ou assombrie par k. */
export const lin = (couleur: Couleur, force: number = 1): Teinte => {
  const c = new THREE.Color(couleur);
  return [c.r * force, c.g * force, c.b * force];
};

/** Une teinte, donnée en couleur CSS ou déjà en nombres. */
export const teinteDe = (t: Couleur | Teinte, fond: Teinte = [1, 1, 1]): Teinte =>
  Array.isArray(t) ? t : (lin(t).map((v, i) => v * fond[i]) as Teinte);

/** Teintes possibles des façades, par famille de bâtiment. */
export const PALETTES: Record<string, Couleur[]> = {
  timber: ['#ffffff', '#fff2e0', '#ffe9cf'],
  stone: ['#ffffff', '#fff0d0', '#ffe3c4', '#f2ecff'],
  plaster: ['#ffffff', '#ffd08a', '#ffb8a0', '#c8ecd2', '#ffe98f', '#bfe0ff', '#ffc4d4', '#e2d0ff'],
  brick: ['#ffffff', '#ffd9c4', '#ffc0b0'],
  modern: ['#ffffff', '#ffe9c4', '#cfeef4', '#ffd9d0'],
  grand: ['#ffffff'],
  church: ['#ffffff', '#fff0dc'],
};
