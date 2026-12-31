/**
 * L'état du jeu : ce que tous les fichiers de jeu/ lisent et modifient.
 *
 * - monde : la ville, le joueur, le métro et quelques compteurs ;
 * - vue : la position de la caméra autour du joueur ;
 * - partie : l'avancement de l'histoire (étape, argent, galettes) ;
 * - les listes de voitures, de passants et de personnages présents.
 */
import type * as THREE from 'three';
import { Star } from '../transports/star.js';
import { definition } from '../image/qualite.js';
import type { Partie } from '../commun/types.js';
import type { Car } from './vehicules.js';
import type { Metro } from '../transports/metro/metro.js';
import type { Reseau } from '../transports/reseau.js';
import type { City } from '../ville/ville.js';
import type { Person } from '../personnages/personne.js';

/** Ce que tout le jeu partage. Un seul objet, pour que chaque fichier puisse lire et modifier les mêmes valeurs. */
export const monde: {
  city: City;
  /** Recueil des matières (voir image/textures.ts). */
  matieres: any;
  metro: Metro;
  /** Bus, arrêts et vélos. */
  reseau: Reseau;
  /** Nolwenn, le personnage du joueur. */
  joueur: Person;
  /** Voiture conduite, ou null à pied. */
  voiture: Car;
  /** Caisse de saucisses de la mission. */
  crate: THREE.Object3D;
  /** Personnage qui vient de parler. */
  causeur: any;
  /** Distance parcourue depuis le dernier bruit de pas. */
  pasFaits: number;
  /** Heure du dernier réglage du ciel ; -9 oblige à le refaire. */
  envH: number;
  /** Mesure de la vitesse d'affichage : secondes écoulées et images dessinées. */
  mesure: number;
  images: number;
  /** Points dessinés par point d'écran. */
  finesse: number;
} = {
  city: undefined,
  matieres: undefined,
  metro: null,
  reseau: null,
  joueur: undefined,
  voiture: null,
  crate: undefined,
  causeur: null,
  pasFaits: 0,
  envH: -9,
  mesure: -3,
  images: 0,
  finesse: definition(innerWidth, innerHeight),
};

/** La caméra autour du joueur : cap, pente et recul ; repos : temps sans y toucher ; choc : secousse après un accident. */
export const vue = { cap: 0, pente: 0.16, recul: 4.4, repos: 0, choc: 0 };

export const star = new Star();

/**
 * Tout ce qui décrit la partie en cours.
 * on : le jeu a commencé ; talk : dialogue en cours ; step : étape de l'histoire ; money : argent ;
 * gold : galettes trouvées ; t : temps de jeu ; fresh : fraîcheur des saucisses ; cr : recul actuel de la caméra ;
 * timer : compte à rebours ; map : grande carte ouverte.
 */
export const partie: Partie = {
  on: false,
  talk: null,
  step: -1,
  money: 20,
  gold: new Set(),
  t: 0,
  fresh: 100,
  cr: 4,
  timer: 0,
  map: false,
};
export let cars: Car[] = [],
  peds: any[] = [],
  traffic: any[] = [],
  npcs: Record<string, any> = {};

/** Touches enfoncées, par nom : touches.KeyW vaut 1 tant qu'on appuie. */
export const touches: Record<string, any> = {},
  safe = { x: 0, z: 0 };
try {
  partie.gold = new Set(JSON.parse(localStorage.galette || '[]'));
} catch (e) {}
