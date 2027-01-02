/**
 * La sauvegarde : l'avancement du joueur, gardé dans son navigateur, sans compte ni serveur.
 *
 * On écrit au début de chaque étape, à chaque galette dorée, en pause, et quand la page se ferme ou se cache.
 * La reprise est dans mission.ts (reprends) : elle repart toujours d'un endroit sûr.
 */
import { partie, monde } from './etat.js';
import { moi } from './outils.js';
import { STORY } from './histoire.js';

/** Une position au sol, avec sa direction. */
type Place = { x: number; z: number; yaw: number };
/** Ce qu'on retient. auVolant : le joueur conduisait la camionnette ; depart : où elle a été chargée. */
export type Sauvegarde = {
  v: 1;
  step: number;
  money: number;
  t: number;
  knock: number;
  fresh: number;
  joueur: Place;
  auVolant: boolean;
  van: Place;
  depart: Place | null;
};
const CLE = 'galettePartie';
const place = ({ x, z, yaw }: Place): Place => ({ x, z, yaw });

/** Dernier endroit où l'on pourrait reprendre : ni dans le métro, ni dans un bus. */
let dernier: Place = null;

/** Enregistre la partie. Sans stockage (navigation privée, disque plein), le jeu continue sans sauvegarde. */
export function save() {
  try {
    localStorage.galette = JSON.stringify([...partie.gold]);
    if (!partie.begun || !(partie.step >= 0)) return;
    if (!dernier || !(monde.metro?.on || monde.metro?.sous || monde.metro?.r || monde.reseau?.bus))
      dernier = place(moi());
    const s: Sauvegarde = {
      v: 1,
      step: partie.step,
      money: partie.money,
      t: partie.t,
      knock: partie.knock || 0,
      fresh: partie.fresh,
      joueur: dernier,
      auVolant: monde.voiture == partie.van,
      van: place(partie.van),
      depart: partie.vanLoad ? place(partie.vanLoad) : null,
    };
    localStorage[CLE] = JSON.stringify(s);
  } catch (e) {}
}

/** Relit la partie enregistrée, ou null s'il n'y en a pas ou si elle est abîmée. */
export function lis(): Sauvegarde | null {
  try {
    const s = JSON.parse(localStorage[CLE] || 'null') as Sauvegarde,
      bon = (p: Place) => !!p && [p.x, p.z, p.yaw].every(Number.isFinite);
    return s?.v === 1 &&
      Number.isInteger(s.step) &&
      s.step >= 0 &&
      s.step <= STORY.steps.length &&
      [s.money, s.t, s.knock, s.fresh].every(Number.isFinite) &&
      bon(s.joueur) &&
      bon(s.van) &&
      (s.depart === null || bon(s.depart))
      ? s
      : null;
  } catch (e) {
    return null;
  }
}

/** Oublie la partie enregistrée et les galettes dorées. */
export function oublie() {
  partie.gold.clear();
  try {
    localStorage.removeItem(CLE);
    localStorage.removeItem('galette');
  } catch (e) {}
}
