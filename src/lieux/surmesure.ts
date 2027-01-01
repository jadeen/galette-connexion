/**
 * La liste des bâtiments dessinés à la main, que la construction automatique doit laisser de côté.
 */
import type { Batiment } from '../commun/types.js';

// re : son nom, ou coin : son coin nord-ouest quand le plan ne le nomme pas ; H : hauteur des murs ; rise : hauteur du toit (null = toit fait à la main) ; dorm : largeur des lucarnes
const SUR_MESURE: any[] = [
  { re: /Hôtel-de-Ville de R/, H: 15.2, rise: 9, dorm: 1.1 },
  { re: /Opéra de R/, H: 13.4, rise: 4.2, dorm: 1.2 },
  { re: /Parlement de Bretagne$/, only: 'grand', H: 15.2, rise: null },
  { re: /Palais du Commerce/, H: 16.3, rise: null, open: true },
  { re: /^Halles Martenot/, H: 6, rise: null, open: true },
  { re: /Hôtel du Molant/, H: 9.2, rise: 7, dorm: 1.7 },
  { re: /^Théâtre national de Bretagne/, H: 14.4, rise: null },
  { re: /^L'Ubu/, H: 5.8, rise: null },
  { re: /^France 3 Bretagne/, H: 9.8, rise: null },
  { coin: [549.2, 333.2], H: 50, rise: null }, // la tour de diffusion de France 3
  { coin: [285.4, 220.3], H: 14, rise: null }, // la cité scolaire Émile-Zola
  { re: /^Le Liberté$/, H: 9, rise: null },
  { re: /^CPAM d'Ille/, H: 56, rise: null },
  { re: /^Caf d'Ille/, H: 7.8, rise: null },
  { re: /^Hôtel des impôts/, H: 9, rise: null },
  { re: /^Cité Internationale Paul Ric/, H: 9.5, rise: null },
  { re: /^Les Champs Libres$/, H: 12, rise: null, open: true }, // ouvert : on passe sous le coffre
  { re: /^Le 360$/, H: 11, rise: null },
  // l'esplanade Charles-de-Gaulle : quatre kiosques, puis les boutiques sous la verrière du métro
  { coin: [186.9, 520.9], H: 3, rise: null },
  { coin: [196.5, 556.2], H: 3, rise: null },
  { coin: [202.3, 583.4], H: 3, rise: null },
  { coin: [209.6, 616.1], H: 3, rise: null },
  { coin: [216.7, 659], H: 3, rise: null },
  { coin: [203.5, 655.3], H: 3, rise: null },
  { coin: [213.1, 651.8], H: 3, rise: null },
  { coin: [306, 522.3], H: 16.5, rise: null }, // le cinéma Pathé
];

/** Réglages d'un bâtiment fait sur mesure, ou undefined si c'est un bâtiment ordinaire. */
export const customOf = (batiment: Batiment): any =>
  batiment.cu ||
  SUR_MESURE.find((c) =>
    c.re
      ? batiment.n && c.re.test(batiment.n) && (!c.only || c.only == batiment.k)
      : batiment.bb &&
        Math.abs(batiment.bb[0] - c.coin[0]) < 0.4 &&
        Math.abs(batiment.bb[1] - c.coin[1]) < 0.4,
  );
