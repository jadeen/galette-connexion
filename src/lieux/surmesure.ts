/**
 * La liste des bâtiments dessinés à la main, que la construction automatique doit laisser de côté.
 */
import type { Batiment } from '../commun/types.js';

// H : hauteur des murs ; rise : hauteur du toit (null = toit fait à la main) ; dorm : largeur des lucarnes
const SUR_MESURE: any[] = [
  { re: /Hôtel-de-Ville de R/, H: 15.2, rise: 6.5, dorm: 1.1 },
  { re: /Opéra de R/, H: 13.4, rise: 4.2, dorm: 1.2 },
  { re: /Parlement de Bretagne$/, only: 'grand', H: 15.2, rise: null },
  { re: /Palais du Commerce/, H: 16.3, rise: null, open: true },
  { re: /^Halles Martenot/, H: 6, rise: null, open: true },
  { re: /Hôtel du Molant/, H: 9.2, rise: 7, dorm: 1.7 },
];

/** Réglages d'un bâtiment fait sur mesure, ou undefined si c'est un bâtiment ordinaire. */
export const customOf = (batiment: Batiment): any =>
  batiment.cu ||
  (batiment.n && SUR_MESURE.find((c) => c.re.test(batiment.n) && (!c.only || c.only == batiment.k)));
