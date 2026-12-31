/**
 * La rue Vasselot, entre la rue Maréchal Joffre et son bout est : ses devantures et ses immeubles.
 *
 * D'après les photos de rue Panoramax prises le 1er février 2024 (licence CC-BY-SA). Les photos ont servi de
 * modèle pour les couleurs et les formes ; aucune n'est dans le jeu. La moitié ouest de la rue n'a pas de photo
 * récente : elle garde les devantures par métier de ville/commerces.ts.
 */
import { CREME, ENDUIT_BLANC, PIERRE_BLANCHE } from './rue.js';
import type { Devanture, Immeuble, Place, Rue } from './rue.js';

/** Les 16 devantures de la rue. */
const DEVANTURES: Devanture[] = [
  {
    pour: ['King Kebab'],
    c: '#c8614c',
    fonce: '#a5422f',
    texte: CREME,
    plan: 'baies',
    store: 'uni',
    toile: '#8a93a3',
    plus: ['appliques'],
  },
  {
    pour: ['Roadside', 'La Crique', 'La Joffrerie', 'Les Champs Rôtis'],
    c: '#3a3a46',
    fonce: '#24242d',
    texte: CREME,
    plan: 'grande',
    carreaux: 3,
    plus: ['appliques', 'menu'],
  },
  {
    pour: ["La Cité d'Ys"],
    c: '#98302a',
    fonce: '#7a221e',
    texte: '#f3dd98',
    plan: 'double',
    plus: ['guirlande', 'menu'],
  },
  {
    pour: ['Eurasie'],
    c: '#8cba30',
    fonce: '#75a024',
    texte: '#c8371a',
    plan: 'baies',
    plus: ['guirlande'],
  },
  {
    pour: ['French Fripes'],
    c: '#c3c8d2',
    fonce: '#a9afbc',
    texte: '#2c2c38',
    plan: 'grande',
    etal: 'habits',
  },
  {
    pour: ['Mariette par Goguette'],
    c: '#4467a0',
    fonce: '#2c4674',
    texte: CREME,
    plan: 'baies',
    plus: ['menu'],
  },
  {
    pour: ['Goguette', 'La Table de Balthazar'],
    c: '#f6ead0',
    fonce: '#e6d5b0',
    texte: '#4a4036',
    plan: 'etroite',
  },
  {
    pour: ['La Cabana Gio'],
    c: '#4d3456',
    fonce: '#2e1d35',
    texte: '#ffd02e',
    plan: 'grande',
    miroir: true,
    store: 'uni',
    toile: '#e2613a',
    etal: 'affiches',
    plus: ['tarifs'],
  },
  { pour: ['Les Piplettes'], c: '#98a340', fonce: '#747e2c', texte: '#ffe05a', plan: 'baies' },
  {
    pour: ['Histoires de Vins'],
    c: '#4570b8',
    fonce: '#325592',
    texte: '#f7dfa0',
    plan: 'grande',
    carreaux: 5,
    store: 'uni',
    toile: '#8d93a0',
    etal: 'bouteilles',
    plus: ['appliques', 'tonneau'],
  },
  { pour: ['Japanim'], c: '#55504a', fonce: '#38332f', texte: '#ffdc4a', plan: 'double', etal: 'affiches' },
  {
    pour: ['La Courte Échelle'],
    c: '#d43d36',
    fonce: '#b42e2b',
    texte: '#2b1a22',
    plan: 'grande',
    etal: 'livres',
    plus: ['poissons'],
  },
  { pour: ['Satio'], c: '#28665f', fonce: '#17433f', texte: CREME, plan: 'baies', plus: ['menu'] },
  {
    pour: ["Tête d'ail"],
    c: '#f29330',
    fonce: '#c9691a',
    texte: CREME,
    plan: 'grande',
    miroir: true,
    carreaux: 3,
    plus: ['menu'],
  },
  {
    pour: ['Le Vasselot', 'Batchi'],
    c: '#fbf3e4',
    fonce: '#efe3cd',
    texte: '#2f5f96',
    boiserie: '#4f86bd',
    plan: 'pierre',
  },
  {
    pour: ["Délice de l'Inde", 'Bella Ciao', 'Jozy', 'Casa Antonio'],
    c: '#d3a878',
    fonce: '#f3e4c8',
    texte: '#3a2a22',
    boiserie: '#6b3a2c',
    plan: 'pierre',
  },
];

const PLACES: Record<string, Place[]> = {
  'King Kebab': [
    { x: 169, z: 293.9, muet: true },
    { x: 174, z: 294 },
  ],
  Roadside: [{ x: 178.5, z: 294.8 }],
  "La Cité d'Ys": [
    { x: 201.3, z: 293.4 },
    { x: 203.3, z: 296 },
  ],
  Japanim: [
    { x: 166.6, z: 306.8 },
    { x: 169, z: 302.2, muet: true },
    { x: 174, z: 302.2 },
  ],
  'La Table de Balthazar': [{ x: 186.7, z: 307.2 }],
  // la librairie a deux vitrines : celle-ci est la seconde, que le plan place derrière l'immeuble
  'La Courte Échelle@327': [{ x: 194.3, z: 308 }],
};

/** Les seuls qui ont une terrasse sur les photos : ailleurs, le trottoir est trop étroit. */
const TERRASSES = [
  'King Kebab',
  'Roadside',
  "La Cité d'Ys",
  'Satio',
  'La Table de Balthazar',
  'Jozy',
  'Casa Antonio',
  'Le Saint-Charles',
];

// plaster2 : hautes fenêtres à cadre bleu ; plaster3 : à cadre vert sombre
const IMMEUBLES: Immeuble[] = [
  // côté nord, d'ouest en est
  { x: 154, z: 287, k: 'plaster', matiere: 'plaster3', l: 3, teinte: '#ffd08a' }, // angle Joffre, jaune
  { x: 171.5, z: 291, k: 'stone', l: 4, teinte: [1, 1.05, 1.3] }, // King Kebab
  { x: 178.5, z: 287, k: 'stone', l: 4, teinte: '#e6cfb4' }, // Roadside
  { x: 185, z: 283.5, k: 'modern', l: 5, teinte: '#ffffff' },
  { x: 203, z: 285.5, k: 'stone', l: 3, teinte: '#fff0d4' }, // La Cité d'Ys
  { x: 208.5, z: 288, k: 'timber', matiere: 'timber1', l: 3, teinte: '#f4dcd4' }, // Eurasie, pans de bois
  { x: 216.5, z: 286, k: 'plaster', matiere: 'plaster2', l: 3, teinte: ENDUIT_BLANC }, // la friperie, blanche et bleue
  { x: 225, z: 289.5, k: 'plaster', matiere: 'plaster2', l: 3, teinte: '#ffdba6' }, // La Crique, ocre et bleue
  { x: 238, z: 294.5, k: 'plaster', matiere: 'plaster3', l: 3, teinte: '#ffe4bc' }, // de Goguette aux Piplettes
  { x: 251, z: 298, k: 'plaster', matiere: 'plaster3', l: 4, teinte: '#eed3b0' }, // Histoires de Vins
  { x: 258.5, z: 301.5, k: 'plaster', matiere: 'plaster3', l: 3, teinte: '#e6cca8' }, // Bella Ciao
  // côté sud
  { x: 150.5, z: 311, k: 'stone', l: 3, teinte: [0.62, 0.65, 0.85] }, // angle Joffre, gris à encadrements blancs
  { x: 171.5, z: 309, k: 'plaster', matiere: 'plaster3', l: 3, teinte: ENDUIT_BLANC }, // Japanim
  { x: 179.5, z: 309, k: 'plaster', matiere: 'plaster3', l: 2, teinte: [0.36, 0.33, 0.38] }, // La Courte Échelle
  { x: 187, z: 315.3, k: 'stone', l: 5, teinte: PIERRE_BLANCHE }, // l'hôtel, en pierre blanche : La Table de Balthazar
  { x: 194.5, z: 313, k: 'modern', l: 4, teinte: '#ffe9d2' }, // seconde vitrine de La Courte Échelle
  { x: 203.5, z: 313.5, k: 'brick', l: 4, teinte: '#ffe9dc' }, // Satio, brique et pierre
  { x: 221.5, z: 313, k: 'stone', l: 3, teinte: PIERRE_BLANCHE }, // Grande-Maison des Carmes
  { x: 240, z: 314, k: 'stone', l: 3, teinte: '#e0b88c' }, // Délice de l'Inde, crépi ocre brun
  { x: 255, z: 320, k: 'modern', l: 4, teinte: '#ffe9d2' },
  { x: 272, z: 328, k: 'stone', l: 4, teinte: [0.66, 0.64, 0.78] }, // Jozy et Casa Antonio, granit
];

/** La fiche de la rue. */
export const VASSELOT: Rue = {
  zone: [140, 276, 290, 335],
  devantures: DEVANTURES,
  places: PLACES,
  terrasses: TERRASSES,
  etroite: true,
  immeubles: IMMEUBLES,
};
