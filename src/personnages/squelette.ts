/**
 * Le squelette : la liste des os, leur place au repos, et les petits calculs communs aux personnages.
 */
import * as THREE from 'three';
import type { Couleur } from '../commun/types.js';

export const rvb = (couleur: Couleur): number[] => {
    const c = new THREE.Color(couleur);
    return [c.r, c.g, c.b];
  },
  /** Mélange deux couleurs : t = 0 donne a, t = 1 donne b. */
  melange = (a: Couleur, b: Couleur, t: number): Couleur =>
    '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
/** La même couleur, plus claire (k > 1) ou plus foncée : en proportion, pour ne pas la griser. */
export const nuance = (couleur: Couleur, k: number): string => {
  const c = new THREE.Color(couleur).multiplyScalar(k);
  return '#' + c.setRGB(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)).getHexString();
};
export const borne = (valeur: number, mini: number, maxi: number): number =>
    Math.max(mini, Math.min(maxi, valeur)),
  /** Ramène un angle entre −π et π, pour tourner du côté le plus court. */
  tourMin = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle)),
  PI = Math.PI;

// proportions de film d'animation : jambes courtes, buste ramassé, grosse tête (HC : centre de la tête)
export const tasse = (y: number): number =>
    y < 0.93 ? y * 0.74 : y < 1.47 ? 0.688 + (y - 0.93) * 0.92 : y - 0.285,
  CENTRE_TETE = 1.585;

/**
 * Les 35 os. Un os suit son parent : lever le bras (arm) emporte l'avant-bras (fore) et la main.
 * Le visage a aussi les siens : sourcils, paupières, joues et trois bouches qu'on montre ou qu'on aplatit.
 */
const OS: any[] = [
  ['hips', '', 0, 0.93, 0],
  ['spine', 'hips', 0, 1.06, 0],
  ['head', 'spine', 0, 1.47, 0],
  ['armL', 'spine', 0.185, 1.39, 0],
  ['foreL', 'armL', 0.215, 1.12, 0],
  ['armR', 'spine', -0.185, 1.39, 0],
  ['foreR', 'armR', -0.215, 1.12, 0],
  ['thighL', 'hips', 0.092, 0.9, 0],
  ['shinL', 'thighL', 0.1, 0.49, 0],
  ['footL', 'shinL', 0.105, 0.08, -0.01],
  ['thighR', 'hips', -0.092, 0.9, 0],
  ['shinR', 'thighR', -0.1, 0.49, 0],
  ['footR', 'shinR', -0.105, 0.08, -0.01],
  ['yeux', 'head', 0, CENTRE_TETE + 0.014, 0],
  ['regard', 'yeux', 0, CENTRE_TETE + 0.013, 0],
  ['paupiere', 'head', 0, CENTRE_TETE + 0.053, 0],
  ['joue', 'head', 0, CENTRE_TETE - 0.024, 0],
  ['sourcilL', 'head', 0.044, CENTRE_TETE + 0.062, 0.0965],
  ['sourcilR', 'head', -0.044, CENTRE_TETE + 0.062, 0.0965],
  ['bouche', 'head', 0, CENTRE_TETE - 0.046, 0],
  ['moue', 'head', 0, CENTRE_TETE - 0.058, 0],
  ['rond', 'head', 0, CENTRE_TETE - 0.06, 0],
  ['goutte', 'head', 0.09, CENTRE_TETE + 0.03, 0.072],
  ...(
    [
      ['L', 1],
      ['R', -1],
    ] as [string, number][]
  ).flatMap(([n, s]) => [
    ['main' + n, 'fore' + n, s * 0.23, 0.9, 0],
    ['doigts' + n, 'main' + n, s * 0.232, 0.822, 0],
    ['bouts' + n, 'doigts' + n, s * 0.232, 0.788, 0],
    ['index' + n, 'main' + n, s * 0.232, 0.824, 0.026],
    ['indexb' + n, 'index' + n, s * 0.232, 0.786, 0.026],
    ['pouce' + n, 'main' + n, s * 0.226, 0.875, 0.03],
  ]),
];
export const NUMERO = Object.fromEntries(OS.map((o, i) => [o[0], i])),
  POSITIONS = OS.map(([, , x, y, z]) => [x, tasse(y), z]),
  PARENTS = OS.map((o) => (o[1] ? NUMERO[o[1]] : -1));
