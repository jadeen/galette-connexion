/**
 * Applique à la ville les rues dessinées d'après photos (une fiche par rue, dans ce dossier).
 */
import type { Batiment } from '../../commun/types.js';
import type { Devanture, Place, Rue } from './rue.js';
import { VASSELOT } from './vasselot.js';
import { SAINT_HELIER } from './saint-helier.js';
import { PRE_BOTTE } from './pre-botte.js';
import { LIBERTE } from './liberte.js';

const RUES: Rue[] = [VASSELOT, SAINT_HELIER, PRE_BOTTE, LIBERTE];

/** Toutes les devantures relevées sur photo, rue après rue. */
export const DEVANTURES: Devanture[] = RUES.flatMap((r) => r.devantures);

const contient = ({ zone: [x0, z0, x1, z1] }: Rue, x: number, z: number): boolean =>
  x > x0 && x < x1 && z > z0 && z < z1;

/** La devanture d'un commerce, si elle a été relevée. */
const trouve = (x: number, z: number, nom: string): Devanture | undefined => {
  for (const r of RUES) {
    const d = contient(r, x, z) && r.devantures.find((d) => d.pour.includes(nom));
    if (d) return d;
  }
};

/** Rang de la devanture propre à un commerce, ou -1. */
export const devantureDe = (x: number, z: number, nom: string): number =>
  DEVANTURES.indexOf(trouve(x, z, nom));

/** Nom à écrire au-dessus de la vitrine. */
export const enseigneDe = (x: number, z: number, nom: string): string => trouve(x, z, nom)?.enseigne ?? nom;

/** Le commerce sort-il ses tables ? ailleurs : la réponse pour le reste de la ville. */
export const terrasseDe = (x: number, z: number, nom: string, ailleurs: boolean): boolean => {
  const r = RUES.find(
    (r) =>
      contient(r, x, z) &&
      (r.etroite || r.devantures.some((d) => d.pour.includes(nom) || d.enseigne === nom)),
  );
  return r ? r.terrasses.includes(nom) : ailleurs;
};

/** Où poser un commerce : une seule place en général. */
export const placesDe = (x: number, z: number, nom: string): Place[] => {
  for (const r of RUES) {
    const p = contient(r, x, z) && (r.places?.[`${nom}@${Math.round(z)}`] || r.places?.[nom]);
    if (p) return p;
  }
  return [{ x, z }];
};

/** Commerces absents du plan, dans le carré de côté `cote` dont le coin est (x0, z0). */
export const ajoutsDans = (x0: number, z0: number, cote: number): any[] =>
  RUES.flatMap((r) => r.ajouts || []).filter(
    ([x, z]) => x >= x0 && x < x0 + cote && z >= z0 && z < z0 + cote,
  );

/** Donne à un immeuble de ces rues son allure réelle. Les autres bâtiments ne changent pas. */
export function habille(batiment: Batiment) {
  const [x0, z0, x1, z1] = batiment.bb,
    x = (x0 + x1) / 2,
    z = (z0 + z1) / 2;
  for (const r of RUES) {
    const i = contient(r, x, z) && r.immeubles.find((i) => Math.hypot(i.x - x, i.z - z) < 1.5);
    if (!i) continue;
    batiment.k = i.k;
    batiment.l = i.l;
    // les grands immeubles d'après-guerre ont un toit plat, pas des pans d'ardoise
    if (i.matiere == 'modern1' && i.l > 4) batiment.rv = batiment.rf = null;
    batiment.habit = { matiere: i.matiere || i.k, teinte: i.teinte, fond: i.fond };
    return;
  }
}
