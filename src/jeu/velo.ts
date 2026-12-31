/**
 * Prendre, conduire et rendre un vélo STAR.
 */
import * as THREE from 'three';
import { VELO } from '../transports/reseau.js';
import { toon } from '../image/textures.js';
import { scene } from './scene.js';
import { monde } from './etat.js';
import { sfx } from '../commun/audio.js';
import { toast } from './outils.js';

let velo: THREE.Mesh = null;
export function prendsVelo(station: any) {
  velo ||= new THREE.Mesh(VELO, toon({ vertexColors: true, roughness: 0.5 }));
  velo.castShadow = true;
  scene.add(velo);
  velo.visible = true;
  station.v--;
  station.l++;
  monde.joueur.velo = station;
  monde.reseau.tm = 0;
  sfx.door();
  toast(`Vélo STAR, station ${station.n}. Rends-le à n’importe quelle station.`);
}
export function poseVelo() {
  const v = monde.reseau.velo(monde.joueur);
  if (v && v.l > 0) {
    v.v++;
    v.l--;
    toast('Vélo rendu à la station ' + v.n);
  } else {
    toast('Le vélo repart tout seul vers sa station. C’est un jeu.');
    if (monde.joueur.velo) {
      monde.joueur.velo.v++;
      monde.joueur.velo.l--;
    }
  }
  monde.joueur.velo = null;
  velo.visible = false;
  monde.joueur.y = 0;
  monde.joueur.mode = 'walk';
  monde.reseau.tm = 0;
  sfx.door();
}

/** Le vélo suit le joueur. */
export function roulVelo() {
  if (monde.metro.on || monde.voiture) {
    monde.joueur.velo = null;
    velo.visible = false;
    return;
  }
  velo.position.set(monde.joueur.x, 0, monde.joueur.z);
  velo.rotation.y = monde.joueur.yaw;
}
