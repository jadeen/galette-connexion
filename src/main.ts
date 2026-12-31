/**
 * Le point de départ du jeu.
 *
 * Ce fichier ne fait que réunir les morceaux et lancer le démarrage. Pour comprendre le jeu, lire dans jeu/ :
 * - demarrage.ts : charge le plan, construit la ville, place les personnages ;
 * - boucle.ts    : appelée à chaque image, elle calcule puis dessine ;
 * - etat.ts      : tout ce que les morceaux du jeu ont en commun (joueur, ville, caméra, partie).
 *
 * Conventions : un cap de 0 regarde vers le sud ; « avant » vaut (sin cap, cos cap) ;
 * dt est toujours un temps en secondes, ce qui rend le jeu indépendant de la vitesse de l'ordinateur.
 */
import { boot } from './jeu/demarrage.js';
import { $ } from './jeu/outils.js';
import './jeu/commandes.js';
import './jeu/essais.js';

boot().catch((e) => {
  $('lt').textContent = 'Le jeu n’a pas pu démarrer : ' + e.message;
  console.error(e);
});
