/**
 * Petits outils utilisés partout dans le jeu : calculs courants, messages à l'écran, distances.
 */
import { monde } from './etat.js';

/** Élément de la page portant cet identifiant. */
export const $ = (id: string): any => document.getElementById(id),
  /** Garde une valeur entre deux limites. */
  borne = (valeur: number, mini: number, maxi: number): number => Math.max(mini, Math.min(maxi, valeur)),
  /** Valeur intermédiaire : t = 0 donne a, t = 1 donne b. */
  entre = (a: number, b: number, t: number): number => a + (b - a) * t,
  /** Ramène un angle entre −π et π, pour toujours tourner du côté le plus court. */
  tourMin = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Affiche un message en bas de l'écran. */
export const toast = (texte: string, secondes: number = 3) => {
  const d = document.createElement('div');
  d.textContent = texte;
  $('toast').append(d);
  while ($('toast').children.length > 3) $('toast').firstChild.remove();
  setTimeout(() => d.remove(), secondes * 1000);
};
export const dist = (a: any, b: any): number => Math.hypot(a.x - b.x, a.z - b.z),
  /** Véhicule dans lequel se trouve le joueur (voiture ou bus). */
  aBord = () => monde.voiture || monde.reseau?.bus || null,
  /** Ce que le joueur déplace en ce moment : sa voiture ou lui-même. */
  moi = (): any => aBord() || monde.joueur;
