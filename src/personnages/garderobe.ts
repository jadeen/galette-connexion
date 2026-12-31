/**
 * L'apparence des passants : peaux, cheveux et vêtements tirés au sort.
 */
import { rng } from '../image/textures.js';
import type { Look } from '../commun/types.js';
import type { Hasard } from '../commun/types.js';

const PEAUX = ['#f6cfae', '#e8b48c', '#cf9468', '#9a6644', '#6b4530', '#f8d9c0', '#b97f56'],
  CHEVEUX = ['#2f2018', '#5a3822', '#8a5428', '#d0a052', '#1e181c', '#c0562a', '#3a2a44'],
  GRIS = ['#d8d4d0', '#b9b2ac', '#f2eee6'],
  HAUTS = [
    '#ef5b50',
    '#3f8fd8',
    '#3fb47c',
    '#ffc94a',
    '#a98fdc',
    '#fff1d8',
    '#ff9a62',
    '#f48fb0',
    '#54b8b4',
    '#5a6fc0',
  ],
  BAS = ['#3f6cb0', '#4a4468', '#b98a5c', '#e2c08c', '#5a9478', '#8a4a58', '#2f3a5a'],
  YEUX = ['#6a4326', '#4a7a4a', '#3f78a8', '#3a2a22', '#7a5a2a'];

/** Nombre de silhouettes différentes. Au-delà, on les réutilise : la mémoire reste bornée. */
export const LOOKS = 48;

/**
 * Compose le look du passant numéro numero : âge, coiffure, vêtements, accessoires, démarche et humeur.
 */
export function randomLook(numero: number): Look {
  const hasard = rng(7001 + numero * 97),
    choix = (liste: any[]): any => liste[(hasard() * liste.length) | 0],
    chance = (probabilite: number): boolean => hasard() < probabilite,
    age = numero % 8 == 5 ? 'enfant' : numero % 6 == 2 ? 'vieux' : 'adulte',
    fem = numero % 2 == 0,
    o: Look = {
      skin: PEAUX[(numero * 3 + (numero >> 3)) % PEAUX.length],
      hair: age == 'vieux' ? choix(GRIS) : CHEVEUX[(numero * 5 + (numero >> 2)) % CHEVEUX.length],
      fem,
      eyes: choix(YEUX),
      top: HAUTS[(numero * 7) % HAUTS.length],
      pants: choix(BAS),
      shoes: choix(['#fff6ea', '#ef5b50', '#3a2f34', '#8a5a38', '#3f8fd8', '#ffc94a']),
      fat: +(0.94 + hasard() * 0.42).toFixed(2),
      scale: +(0.94 + hasard() * 0.15).toFixed(3),
    };
  if (chance(0.4)) o.nez = +(0.85 + hasard() * 0.7).toFixed(2);
  if (age == 'enfant') {
    tenueEnfant(o, hasard, fem, choix, chance);
  } else if (age == 'vieux') {
    tenueAgee(o, chance, choix, fem);
  } else {
    tenueAdulte(o, fem, choix, chance, numero);
  }
  for (const k in o) if (o[k] === undefined || o[k] === 0) delete o[k];
  return o;
}

/** Un enfant. */
function tenueEnfant(
  o: Look,
  hasard: Hasard,
  fem: boolean,
  choix: (liste: any[]) => any,
  chance: (probabilite: number) => boolean,
) {
  Object.assign(o, {
    scale: +(0.64 + hasard() * 0.1).toFixed(3),
    tete: 2.3,
    fat: 1.05,
    dem: 'sautillante',
    hum: 'joie',
    attente: 'hanches',
    style: fem ? choix(['couettes', 'tail', 'frise']) : choix(['meche', 'short', 'frise']),
  });
  if (chance(0.5)) o.bag = choix(HAUTS);
  choix([
    () => (o.salopette = choix(BAS)),
    () => {
      o.shorts = 1;
      o.short = 1;
      o.socks = '#fff6ea';
    },
    () => {
      Object.assign(o, {
        coat: '#ffc94a',
        court: 1,
        bottes: 1,
        shoes: '#ef5b50',
        capuche: '#ffc94a',
        hat: 'suroit',
        hatc: '#ffc94a',
      });
    },
    () => {
      o.jupe = fem ? choix(HAUTS) : 0;
      if (!fem) {
        delete o.jupe;
        o.capuche = o.top;
      }
    },
  ])();
  if (chance(0.4)) o.rousseurs = 1;
}

/** Une personne âgée. */
function tenueAgee(
  o: Look,
  chance: (probabilite: number) => boolean,
  choix: (liste: any[]) => any,
  fem: boolean,
) {
  Object.assign(o, {
    vieux: 1,
    scale: +(o.scale * 0.94).toFixed(3),
    dem: chance(0.6) ? 'menue' : 'canard',
    hum: choix(['tendre', 'neutre', 'fatigue']),
    attente: 'croises',
    style: fem ? choix(['bun', 'frise', 'carre']) : choix(['bald', 'short']),
    lunettes: [choix(['#8a4a58', '#4a4468', '#b98a5c']), 1],
  });
  if (fem) {
    o.jupe = choix(BAS);
    o.jupeL = 0.36;
    o.collant = '#8a7a84';
    o.collier = '#fffaf0';
    if (chance(0.5)) o.coat = choix(['#c98aa0', '#7f9ac0', '#a98fdc']);
  } else {
    o.moustache = 1;
    if (chance(0.6)) {
      o.hat = 'beret';
      o.hatc = choix(['#4a4468', '#8a4a58', '#2f3a5a']);
    }
    o.coat = choix(['#a8845c', '#7a8a6a', '#6a7090']);
  }
  o.tient = o.dem == 'menue' ? 'canne' : fem ? 'cabas' : undefined;
}

/** Un adulte. */
function tenueAdulte(
  o: Look,
  fem: boolean,
  choix: (liste: any[]) => any,
  chance: (probabilite: number) => boolean,
  numero: number,
) {
  o.style = fem
    ? choix(['long', 'carre', 'tail', 'bun', 'frise', 'tresse'])
    : choix(['short', 'meche', 'frise', 'short', 'bald']);
  o.dem = choix(['normale', 'pressee', 'trainante', 'fiere', 'dansante', 'chaloupee', 'canard', 'normale']);
  o.hum =
    { pressee: 'reflexion', trainante: 'fatigue', fiere: 'fier', dansante: 'joie', chaloupee: 'malice' }[
      o.dem
    ] || choix(['neutre', 'joie', 'tendre']);
  o.attente = choix(['hanches', 'croises', 'menton', 'croises']);
  [
    () => {
      o.capuche = o.top;
      o.large = 1;
    },
    () => {
      o.top = '#fffaf0';
      o.cravate = choix(HAUTS);
      o.coat = choix(BAS);
      o.court = 1;
      o.montre = 1;
    },
    () => {
      o.stripe = '#2f4a90';
      o.top = '#fff6ea';
      o.revers = 1;
    },
    () => {
      o.doudoune = 1;
      o.echarpe = choix(HAUTS);
    },
    () => {
      o.coat = choix(HAUTS);
      o.echarpe = choix(HAUTS);
      o.bottes = chance(0.5) ? 1 : 0;
    },
    () => {
      o.salopette = choix(BAS);
      o.pants = o.salopette;
      o.stripe = chance(0.5) ? '#fff6ea' : undefined;
    },
    () => {
      o.coat = '#ffc94a';
      o.capuche = '#ffc94a';
      o.bottes = 1;
      o.shoes = '#3f8fd8';
      o.boutons = '#8a5a38';
    },
    () => {
      if (fem) {
        o.jupe = o.top;
        o.pois = '#fff6ea';
        o.short = 1;
      } else {
        o.short = 1;
        o.shorts = 1;
        o.socks = '#fff6ea';
      }
    },
    () => {
      o.bicolore = choix(HAUTS);
      o.capuche = o.bicolore;
    },
    () => {
      o.pois = '#fffaf0';
      if (fem) {
        o.jupe = choix(BAS);
        o.collant = choix(['#4a4468', '#8a4a58']);
      } else o.noeud = choix(HAUTS);
    },
  ][(numero * 3 + (numero >> 4)) % 10]();
  if (!fem && chance(0.35)) o.beard = 1;
  else if (!fem && chance(0.2)) o.moustache = 1;
  if (fem && chance(0.45)) o.boucles = choix(['#ffd36a', '#ff8a8a', '#7fd0c4']);
  if (chance(0.24)) {
    o.hat = choix(['beanie', 'cap', 'beret', 'paille']);
    o.hatc = o.hat == 'paille' ? '#f0d08a' : choix(HAUTS);
  } else if (fem && numero % 12 == 4) o.foulard = choix(['#5f8fc0', '#c86a8a', '#8a6ab8']);
  else if (chance(0.2)) o.casque = choix(HAUTS);
  if (chance(0.28)) o.lunettes = [choix(['#3a2a34', '#ef5b50', '#3f78a8']), chance(0.6) ? 1 : 0];
  if (chance(0.2)) o.bag = choix(HAUTS);
  else if (chance(0.25)) o.sac = choix(['#b9764a', '#4a4468', '#ef5b50']);
  if (chance(0.15)) o.rousseurs = 1;
  o.tient = chance(0.5) ? choix(['telephone', 'cafe', 'baguette', 'cabas']) : undefined;
  if (o.tient == 'cabas') o.cabas = choix(HAUTS);
}
