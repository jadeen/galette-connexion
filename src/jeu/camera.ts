/**
 * La caméra : elle suit le joueur, évite les murs, et s'approche des visages pendant les dialogues.
 */
import * as THREE from 'three';
import { cam } from './scene.js';
import { partie, monde, npcs, peds, vue } from './etat.js';
import { film } from './dessin.js';
import { folk } from './passants.js';
import { dist, entre, aBord, moi, tourMin, borne } from './outils.js';
import { doigt as DOIGT } from './tactile.js';
import { hallAt, plafond } from '../lieux/halles.js';
import { sousCoffre } from '../lieux/janvier/hall.js';
import { abri } from '../lieux/republique/immeubles.js';

const champ = (angle: number): number =>
  cam.aspect >= 1.1
    ? angle
    : Math.min(
        88,
        (2 * Math.atan(Math.tan((angle * Math.PI) / 360) * Math.min(1.75, 1.1 / cam.aspect)) * 180) / Math.PI,
      ); // écran en hauteur : on ouvre le champ
let plan = 0;
const vA = new THREE.Vector3(),
  vB = new THREE.Vector3(); // gros plan sur la personne qui parle, décor flou
/** Pendant un dialogue, la caméra glisse vers un gros plan de celui qui parle, décor flou. */
export function closeup(dt: number) {
  const vedette = partie.talk?.who,
    on = !monde.voiture && vedette;
  plan = on ? Math.min(1, plan + dt * 2.2) : 0;
  film.dof = plan;
  if (!on) {
    film.focus = partie.cr || 4;
    return;
  }
  const interlocuteur =
      vedette == monde.joueur
        ? Object.values(npcs)
            .concat(
              peds.map((q) => q.p),
              folk.map((q) => q.p),
            )
            .filter((q) => q && q != monde.joueur && q.m.visible)
            .sort((angle, b) => dist(angle, monde.joueur) - dist(b, monde.joueur))[0]
        : monde.joueur,
    near = interlocuteur && dist(interlocuteur, vedette) < 6,
    angle =
      (near ? Math.atan2(interlocuteur.x - vedette.x, interlocuteur.z - vedette.z) : vedette.yaw) +
      (vedette == monde.joueur ? -0.5 : 0.5),
    taille = vedette.o.scale || 1,
    assis = vedette.assis ? 0.19 : 0,
    recul = Math.min(
      1.12,
      Math.max(0.8, monde.city.ray(vedette.x, vedette.z, Math.sin(angle), Math.cos(angle), 2.2, 1.4) - 0.3),
    );
  vA.set(vedette.x + Math.sin(angle) * recul, 1.47 * taille - assis, vedette.z + Math.cos(angle) * recul);
  vB.set(
    vedette.x + Math.cos(angle) * 0.14,
    (DOIGT.on && cam.aspect > 1.3 ? 1.24 : 1.36) * taille - assis,
    vedette.z - Math.sin(angle) * 0.14,
  );
  const doux = plan * plan * (3 - 2 * plan);
  cam.position.lerp(vA, doux);
  cam.lookAt(vB.lerpVectors(vA.set(monde.joueur.x, 1.42, monde.joueur.z), vB, doux));
  cam.fov = entre(cam.fov, champ(46), doux);
  cam.updateProjectionMatrix();
  film.focus = cam.position.distanceTo(vA.set(vedette.x, 1.3 * taille, vedette.z));
  monde.joueur.m.visible = vedette == monde.joueur || dist(monde.joueur, cam.position) > 0.7;
}

/** La caméra tourne autour du joueur. Si un mur la gêne, elle avance ; elle recule ensuite doucement. */
export function camera(dt: number) {
  if (monde.metro?.on) {
    cam.fov += (champ(66) - cam.fov) * Math.min(1, dt * 4);
    cam.updateProjectionMatrix();
    monde.metro.camera(cam, vue.cap, vue.pente, vue.recul);
    return;
  }
  const car = aBord(),
    ici = moi(),
    hauteur = car ? (car.T.L > 8 ? 3 : 1.5) : 1.3,
    recul = car ? vue.recul + car.T.L * 0.75 : vue.recul;
  vue.repos += dt;
  if (car && vue.repos > 1 && Math.abs(car.v) > 1.5) {
    vue.cap += tourMin((car.v < -1 ? car.yaw + Math.PI : car.yaw) - vue.cap) * Math.min(1, dt * 2.6);
    vue.pente += (0.2 - vue.pente) * dt * 1.5;
  }
  let versX = -Math.sin(vue.cap) * Math.cos(vue.pente),
    versZ = -Math.cos(vue.cap) * Math.cos(vue.pente),
    versY = Math.sin(vue.pente);
  const aPlat = Math.hypot(versX, versZ) || 1;
  const libre =
    monde.city.ray(
      ici.x,
      ici.z,
      versX / aPlat,
      versZ / aPlat,
      recul * aPlat + 0.5,
      hauteur + (monde.joueur.y || 0),
      versY / aPlat,
    ) - 0.45;
  const place = borne(libre / aPlat, 0.5, recul);
  if (monde.metro) monde.metro.t0 = 0;
  partie.cr = place < (partie.cr ?? recul) ? place : entre(partie.cr, place, Math.min(1, dt * 4));
  const y = hauteur + (car ? 0 : monde.joueur.y);
  cam.position.set(
    ici.x + versX * partie.cr,
    Math.max(0.25, y + versY * partie.cr + 0.12),
    ici.z + versZ * partie.cr,
  );
  const hal = hallAt(monde.city, ici.x, ici.z);
  if (hal) cam.position.y = Math.min(cam.position.y, plafond(hal, cam.position.x, cam.position.z));
  cam.position.y = Math.min(
    cam.position.y,
    abri(monde.city, ici.x, ici.z),
    abri(monde.city, cam.position.x, cam.position.z),
    sousCoffre(monde.city, cam.position.x, cam.position.z),
  );
  vue.choc *= Math.exp(-dt * 6);
  cam.position.y += Math.sin(partie.t * 60) * vue.choc * 0.05;
  cam.lookAt(ici.x, y + 0.12, ici.z);
  monde.joueur.m.visible = !car && partie.cr > 0.8;
  const champVoulu = champ(62) + (car ? borne(Math.abs(car.v) - 8, 0, 20) * 0.7 : 0);
  cam.fov += (champVoulu - cam.fov) * Math.min(1, dt * 4);
  cam.updateProjectionMatrix();
}
