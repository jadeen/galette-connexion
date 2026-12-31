/**
 * Le dessin d'une image : ne garder que ce qui est visible, puis passer par les effets de film.
 */
import * as THREE from 'three';
import { Film } from '../image/film.js';
import { rendu, scene, cam } from './scene.js';
import { monde, peds, npcs, partie } from './etat.js';
import { night } from './ciel.js';
import { niveau, etat as IMG } from '../image/qualite.js';
import { folk } from './passants.js';

export const film = new Film(rendu),
  /** Dessine l'image. Sous terre, tout ce qui appartient à la surface est caché le temps du dessin. */
  draw = () => {
    if (!monde.metro?.sous) {
      cadrer();
      return film.render(scene, cam, night * (1 - (monde.metro?.fond || 0)));
    }
    monde.joueur.net(3);
    const garde = [monde.metro.salles, monde.joueur.m, ...monde.metro.gens.map((g) => g.p.m)],
      vus = scene.children.filter((o) => o.visible && !(o as THREE.Light).isLight && !garde.includes(o));
    for (const o of vus) o.visible = false;
    film.render(scene, cam, 0);
    for (const o of vus) o.visible = true;
  };
let tour = 0;
const regard = new THREE.Vector3();

// avant chaque image : ce qui est loin ou hors champ n'est pas dessiné
function cadrer() {
  if (!monde.city?.ou || !monde.joueur) return;
  const reglage = niveau(),
    oeil = cam.position;
  cam.getWorldDirection(regard);
  monde.city.cadre(oeil.x, oeil.z);
  monde.city.relief.update(
    oeil.x,
    oeil.z,
    Math.atan2(regard.x, regard.z),
    Math.atan(Math.tan((cam.fov * Math.PI) / 360) * Math.max(cam.aspect, 0.6)),
  );
  if (reglage.saute > 1 && ++tour % reglage.saute == 0) rendu.shadowMap.needsUpdate = true;
  for (const l of [peds, folk]) for (const e of l) e.p.net(Math.hypot(e.p.x - oeil.x, e.p.z - oeil.z));
  for (const k in npcs) npcs[k].net(Math.hypot(npcs[k].x - oeil.x, npcs[k].z - oeil.z));
  monde.joueur.net(partie.talk ? 0 : IMG.n ? 0 : 9);
}
