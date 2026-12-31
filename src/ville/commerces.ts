/**
 * Les commerces de Rennes : leur métier, le style de leur devanture et leur place sur le mur.
 *
 * Les noms et les places viennent d'OpenStreetMap (tools/commerces.mjs). Les couleurs et les formes sont
 * inventées par métier : elles aident à reconnaître une boulangerie ou un bar, sans copier la vraie façade.
 * Quelques rues ont leurs propres devantures, relevées sur des photos (dossier lieux/rues/).
 */
import { DEVANTURES } from '../lieux/rues/toutes.js';
import type { Couleur } from '../commun/types.js';

/** Un commerce posé sur un mur. */
export interface Commerce {
  metier: number;
  nom: string;
  /** Place le long du mur, en mètres depuis son premier point. */
  u: number;
  /** Numéro de sa propre devanture, si elle a été dessinée d'après photo. */
  style?: number;
}

/** Un détail en volume, dessiné dans travees.ts. */
export type Detail =
  | 'croix'
  | 'barbier'
  | 'seaux'
  | 'cageots'
  | 'lanternes'
  | 'menu'
  | 'drapeau'
  | 'appliques'
  | 'guirlande'
  | 'tarifs'
  | 'tonneau'
  | 'poissons'
  | 'feuillage';

/** L'allure d'une devanture. */
export interface Style {
  /** Couleur de la devanture, couleur foncée du bandeau, couleur du nom. */
  c: string;
  fonce: string;
  texte: string;
  /**
   * Disposition : deux vitrines, grande vitrine, baies de café, porte d'atelier, rideau baissé, deux hautes
   * baies entre des pilastres, fenêtre et porte percées dans un mur de pierre, deux arcades, ou façade
   * entièrement vitrée.
   */
  plan: 'double' | 'grande' | 'baies' | 'atelier' | 'rideau' | 'etroite' | 'pierre' | 'arcades' | 'pleine';
  /** Porte à droite plutôt qu'à gauche. */
  miroir?: boolean;
  /** Nombre de carreaux d'une grande vitrine. */
  carreaux?: number;
  /** Couleur des portes et des fenêtres d'un mur de pierre ou d'arcades. */
  boiserie?: string;
  /** Store : rayé, uni, ou aucun. */
  store?: 'raye' | 'uni';
  /** Couleur du store, si ce n'est pas celle de la devanture. */
  toile?: string;
  /** Ce que l'on voit dans la vitrine. */
  etal?:
    'pains' | 'livres' | 'bouteilles' | 'fleurs' | 'habits' | 'fruits' | 'bijoux' | 'affiches' | 'objets';
  /** Détails en volume. */
  plus?: Detail[];
}

const CREME = '#fff6e2',
  OR = '#ffe08a';

/** Les 24 devantures par métier. */
const PAR_METIER: Style[] = [
  { c: '#2fa06a', fonce: '#1d6a48', texte: CREME, plan: 'double', store: 'raye', etal: 'objets' },
  { c: '#8a6fc0', fonce: '#4c3a80', texte: CREME, plan: 'grande', etal: 'objets' },
  { c: '#e8a23c', fonce: '#7d4522', texte: OR, plan: 'double', store: 'raye', etal: 'pains' },
  { c: '#d5483c', fonce: '#84211f', texte: CREME, plan: 'baies', store: 'uni', plus: ['menu'] },
  { c: '#2f5f96', fonce: '#1b3a63', texte: CREME, plan: 'baies', store: 'raye', plus: ['menu'] },
  {
    c: '#3f7a52',
    fonce: '#234a33',
    texte: OR,
    plan: 'double',
    store: 'uni',
    etal: 'bouteilles',
    plus: ['menu'],
  },
  { c: '#a83358', fonce: '#5c1833', texte: OR, plan: 'baies', plus: ['lanternes'] },
  { c: '#2e5148', fonce: '#1b322d', texte: OR, plan: 'baies', store: 'uni', plus: ['lanternes'] },
  { c: '#f0912c', fonce: '#94481a', texte: CREME, plan: 'baies', store: 'raye' },
  { c: '#f4f7f2', fonce: '#23a55a', texte: '#ffffff', plan: 'double', etal: 'affiches', plus: ['croix'] },
  { c: '#f08fb0', fonce: '#a8456c', texte: '#ffffff', plan: 'grande', etal: 'affiches', plus: ['barbier'] },
  { c: '#3a3c4c', fonce: '#22232f', texte: CREME, plan: 'grande', etal: 'affiches', plus: ['barbier'] },
  { c: '#f3e6d0', fonce: '#4a4250', texte: CREME, plan: 'grande', etal: 'habits' },
  { c: '#6fb0cf', fonce: '#2d5f7d', texte: '#ffffff', plan: 'double', etal: 'habits' },
  {
    c: '#3563b5',
    fonce: '#1e3a73',
    texte: OR,
    plan: 'double',
    store: 'raye',
    etal: 'livres',
    plus: ['drapeau'],
  },
  {
    c: '#3fb3a4',
    fonce: '#1f7168',
    texte: CREME,
    plan: 'double',
    store: 'raye',
    etal: 'fleurs',
    plus: ['seaux'],
  },
  { c: '#7b2f4d', fonce: '#4a1a2d', texte: OR, plan: 'double', etal: 'bijoux' },
  {
    c: '#6bb33a',
    fonce: '#35701c',
    texte: '#ffffff',
    plan: 'grande',
    store: 'raye',
    etal: 'fruits',
    plus: ['cageots'],
  },
  { c: '#c8322f', fonce: '#7c1a1a', texte: CREME, plan: 'grande', store: 'raye', etal: 'bouteilles' },
  { c: '#8497ab', fonce: '#3b4f66', texte: '#ffffff', plan: 'grande', etal: 'affiches', plus: ['drapeau'] },
  {
    c: '#f6c22e',
    fonce: '#c43c22',
    texte: '#ffffff',
    plan: 'double',
    store: 'uni',
    etal: 'affiches',
    plus: ['menu'],
  },
  { c: '#e07a3a', fonce: '#4d4f5e', texte: CREME, plan: 'atelier' },
  { c: '#b99c7e', fonce: '#5f4a3a', texte: CREME, plan: 'grande', etal: 'objets' },
  { c: '#a7a5b0', fonce: '#76747f', texte: CREME, plan: 'rideau' },
];

/** Toutes les devantures dessinées. */
export const STYLES: Style[] = [...PAR_METIER, ...DEVANTURES];
/** Numéro de la première devanture dessinée d'après photo. */
export const D_APRES_PHOTO = PAR_METIER.length;

/**
 * Les moules : une seule peinture blanche pour toutes les devantures de même forme et de même étal. Chaque
 * commerce teint son moule à sa couleur, sauf les vitres et ce qu'elles montrent. Une centaine de devantures
 * tient ainsi sur une petite planche.
 */
const formeDe = (s: Style): string => s.plan + ' ' + (s.etal || '');
const FORMES = [...new Set(STYLES.map(formeDe))];
export const MOULES: Style[] = FORMES.map((f) => {
  const { plan, etal } = STYLES.find((s) => formeDe(s) == f);
  return { c: '#ffffff', fonce: '#d6d0d2', texte: '#ffffff', boiserie: '#ffffff', plan, etal };
});
/** Numéro du moule d'un style. */
export const mouleDe = (style: number): number => FORMES.indexOf(formeDe(STYLES[style]));

/** Colonnes et rangées de la planche où les moules sont peints. */
export const COLONNES = 8,
  RANGEES = Math.ceil(MOULES.length / COLONNES);

/**
 * Styles possibles de chaque métier. Même ordre que METIERS, dans tools/commerces.mjs : boutique, boulangerie,
 * restaurant, bar, café, pharmacie, coiffeur, vêtements, librairie, fleuriste, bijouterie, épicerie, bouche,
 * agence, restauration rapide, atelier, maison, vide.
 */
const METIERS: number[][] = [
  [0, 1],
  [2],
  [3, 4, 5],
  [6, 7],
  [8],
  [9],
  [10, 11],
  [12, 13],
  [14],
  [15],
  [16],
  [17],
  [18],
  [19],
  [20],
  [21],
  [22],
  [23],
];

/** Restaurant, bar et café : ils installent une terrasse. */
export const aTerrasse = (metier: number): boolean => metier >= 2 && metier <= 4;

/** Nombre tiré du nom : une enseigne garde ainsi la même allure à chaque partie. */
const empreinte = (nom: string): number => {
  let h = 7;
  for (let i = 0; i < nom.length; i++) h = (h * 31 + nom.charCodeAt(i)) >>> 0;
  return h;
};

/** Numéro du style d'un commerce. */
export const styleDe = ({ metier, nom, style }: Commerce): number => {
  if (style !== undefined) return style;
  const choix = METIERS[metier] || METIERS[0];
  return choix[empreinte(nom) % choix.length];
};

/** Légères nuances, pour que deux voisins du même métier ne soient pas jumeaux. */
const NUANCES = [
  [1, 1, 1],
  [1, 0.93, 0.86],
  [0.88, 0.95, 1],
  [0.94, 0.87, 0.92],
  [0.9, 0.97, 0.88],
];
export const nuanceDe = ({ nom, style }: Commerce): number[] =>
  NUANCES[style === undefined ? (empreinte(nom) >>> 4) % NUANCES.length : 0];

/** Une part de mur : de u0 à u1 (0 à 1, depuis le premier point), avec son commerce s'il y en a un. */
export interface Part {
  u0: number;
  u1: number;
  commerce: Commerce | null;
}

/**
 * Partage un mur de longueur L entre ses commerces, chacun à sa vraie place.
 * Une devanture mesure autour de 5 m ; les parts sans commerce restent du mur ordinaire.
 */
export function partage(L: number, commerces: Commerce[]): Part[] {
  const l: Commerce[] = commerces.slice().sort((a, b) => a.u - b.u),
    n = Math.max(1, Math.round(L / 5.4), l.length),
    parts: Part[] = Array.from({ length: n }, (_, i) => ({
      u0: i / n,
      u1: (i + 1) / n,
      commerce: null as Commerce,
    }));
  let libre = 0;
  l.forEach((commerce, i) => {
    // au plus près de sa place, en laissant de quoi loger les suivants
    const k = Math.max(libre, Math.min(n - (l.length - i), Math.floor((commerce.u / L) * n)));
    parts[k].commerce = commerce;
    libre = k + 1;
  });
  return parts;
}

/** Couleur d'un élément de vitrine, tirée au hasard dans la palette de l'étal. */
export const ETALS: Record<string, Couleur[]> = {
  pains: ['#e0a04a', '#c97a2e', '#f2c878', '#b8642a'],
  livres: ['#e2543f', '#f2b92c', '#3fb3a4', '#f5ecd8', '#7a4fc0'],
  bouteilles: ['#2f6b46', '#7c2438', '#c9a24a', '#3d5c7a'],
  fleurs: ['#ff7a9c', '#ffd23f', '#ff9f6b', '#c78be8', '#fff3d0'],
  habits: ['#e2736a', '#f5ecd8', '#5b7fb0', '#e9b44c', '#4a4a5a'],
  fruits: ['#f08a2c', '#e0403a', '#8fc93a', '#ffd23f'],
  bijoux: ['#ffe08a', '#fff6e2', '#9fd8e8'],
  affiches: ['#fff6e2', '#ffd9a0', '#bfe0ea', '#f7b8b0'],
  objets: ['#ffcf4a', '#ff7a59', '#7fd08a', '#fff3d0', '#ff9fc0'],
};
