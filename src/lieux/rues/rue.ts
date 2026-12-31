/**
 * Ce qu'il faut dire d'une rue pour la dessiner d'après photos.
 *
 * Une rue est une simple fiche : ses devantures, les commerces à déplacer ou à ajouter, et l'allure de ses
 * immeubles. Les fiches sont dans ce dossier, une par rue ; rues/toutes.ts les applique à la ville.
 */
import type { Couleur, Teinte } from '../../commun/types.js';
import type { Style } from '../../ville/commerces.js';

/** Une devanture, avec les commerces qui l'ont. */
export interface Devanture extends Style {
  pour: string[];
  /** Nom écrit au-dessus de la vitrine, quand celui de la photo n'est plus celui du plan. */
  enseigne?: string;
}

/** Une place sur un mur. muet : la vitrine se répète, mais pas le nom. */
export interface Place {
  x: number;
  z: number;
  muet?: boolean;
}

/** L'allure d'un immeuble : famille de façade, matière des étages, nombre de niveaux et teinte du mur. */
export interface Immeuble {
  /** Centre de l'immeuble. */
  x: number;
  z: number;
  k: string;
  matiere?: string;
  l: number;
  teinte: Couleur | Teinte;
  /** Correction du fond jaune de la texture, pour que le mur ait vraiment la couleur demandée. */
  fond?: Teinte;
}

/** La fiche d'une rue. */
export interface Rue {
  /** Rectangle qui contient la rue : ouest, nord, est, sud. Ailleurs, un même nom reste ordinaire. */
  zone: [number, number, number, number];
  devantures: Devanture[];
  /**
   * Commerces à poser ailleurs qu'au point du plan : au bon numéro, sur deux murs, ou sur toute une façade.
   * nom@z ne vise que celui des commerces du même nom dont le z arrondi est celui-là.
   */
  places?: Record<string, Place[]>;
  /** Commerces vus sur les photos mais absents du plan : x, z, métier, nom. */
  ajouts?: [number, number, number, string][];
  /** Les commerces qui sortent leurs tables sur les photos. */
  terrasses: string[];
  /** Trottoirs trop étroits : les commerces sans devanture relevée n'ont pas de terrasse non plus. */
  etroite?: boolean;
  immeubles: Immeuble[];
}

export const CREME = '#fff6e2',
  NOIR = '#2b2b31',
  BLANC_CASSE = '#f2efe8';

/** Teintes qui corrigent le fond jaune des textures, pour les façades vraiment blanches : enduit, puis pierre. */
export const ENDUIT_BLANC: Teinte = [1, 1.1, 1.45],
  PIERRE_BLANCHE: Teinte = [1.02, 1.15, 1.6];

/** Un immeuble d'après-guerre : murs lisses, volets roulants et garde-corps en fer. */
export const apresGuerre = (x: number, z: number, l: number, teinte: Couleur | Teinte): Immeuble => ({
  x,
  z,
  k: 'modern',
  matiere: 'modern1',
  l,
  teinte,
});
/** Un immeuble de pierre, puis de brique. */
export const pierre = (x: number, z: number, l: number, teinte: Couleur | Teinte): Immeuble => ({
    x,
    z,
    k: 'stone',
    l,
    teinte,
    fond: PIERRE_BLANCHE,
  }),
  brique = (x: number, z: number, l: number, teinte: Couleur | Teinte = '#ffffff'): Immeuble => ({
    x,
    z,
    k: 'brick',
    l,
    teinte,
  }),
  /** Une façade enduite à hautes fenêtres. */
  enduit = (x: number, z: number, l: number, teinte: Couleur | Teinte): Immeuble => ({
    x,
    z,
    k: 'plaster',
    matiere: 'plaster3',
    l,
    teinte,
    fond: ENDUIT_BLANC,
  });
