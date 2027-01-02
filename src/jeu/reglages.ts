/**
 * Applique le niveau de qualité choisi (voir image/qualite.ts) à la scène et aux matières.
 */
import type * as THREE from 'three';
import { niveau, etat as IMG } from '../image/qualite.js';
import { sun, lampes } from './ciel.js';
import { rendu, scene } from './scene.js';
import { film } from './dessin.js';
import { monde, peds } from './etat.js';
import { $ } from './outils.js';

const grains = new WeakMap();
export function qualite() {
  const reglage = niveau(),
    ombre = sun.shadow,
    champOmbre = reglage.champ;
  ombre.mapSize.set(reglage.ombre, reglage.ombre);
  ombre.map?.dispose();
  ombre.map = null;
  Object.assign(ombre.camera, { left: -champOmbre, right: champOmbre, top: champOmbre, bottom: -champOmbre });
  ombre.camera.updateProjectionMatrix();
  ombre.radius = reglage.n ? 3.2 : 2.4;
  rendu.shadowMap.autoUpdate = reglage.saute == 1;
  rendu.shadowMap.needsUpdate = true;
  (scene.fog as THREE.Fog).near = reglage.vue * 0.08;
  (scene.fog as THREE.Fog).far = reglage.vue * 0.92;
  lampes.forEach((p, i) => (p.visible = i < reglage.lampes));
  film.regle();
  monde.mesure = -3;
  monde.images = 0;
  if (monde.matieres)
    for (const m of Object.values(monde.matieres) as any[]) {
      if (!m?.isMaterial) continue;
      let u = grains.get(m);
      if (!u) grains.set(m, (u = { nm: m.normalMap, rm: m.roughnessMap }));
      const n = (reglage.grain && u.nm) || null,
        r = ((reglage.grain || m.userData.garde) && u.rm) || null;
      if (m.normalMap != n || m.roughnessMap != r) {
        m.normalMap = n;
        m.roughnessMap = r;
        m.needsUpdate = true;
      }
    }
  if ($('img'))
    $('img').textContent = 'Image : ' + (IMG.choix === null ? `auto (${reglage.nom})` : reglage.nom);
  if (typeof monde.joueur == 'object' && monde.joueur)
    while (peds.length > reglage.foule) {
      const p = peds.pop().p;
      scene.remove(p.m);
      p.m.skeleton.dispose();
    }
}
