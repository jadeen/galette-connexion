/**
 * Les déplacements à pied : marche, course, saut, murs infranchissables et chute dans l'eau.
 */
import { monde, touches, partie, vue, cars, safe } from './etat.js';
import { doigt as DOIGT } from './tactile.js';
import { tourMin, aBord, moi, toast } from './outils.js';
import { sfx } from '../commun/audio.js';
import { QUIPS, STORY } from './histoire.js';

const dernierBon = { x: 0, z: 0 };

/** Filet de sécurité : quoi qu'il arrive, on ne reste jamais dans un mur. */
export function solid(o: any) {
  if (!monde.city.inBuilding(o.x, o.z)) {
    dernierBon.x = o.x;
    dernierBon.z = o.z;
    return;
  }
  if (
    Math.hypot(dernierBon.x - o.x, dernierBon.z - o.z) < 6 &&
    !monde.city.inBuilding(dernierBon.x, dernierBon.z)
  ) {
    o.x = dernierBon.x;
    o.z = dernierBon.z;
  } else Object.assign(o, monde.city.free(o.x, o.z, monde.voiture ? 2 : 0.5));
  if (monde.voiture) monde.voiture.vx = monde.voiture.vz = monde.voiture.v = 0;
}

/** Déplace le joueur à pied ou à vélo, d'après le clavier ou la manette tactile. */
export function walk(dt: number) {
  let versAvant = (touches.KeyW || touches.ArrowUp ? 1 : 0) - (touches.KeyS || touches.ArrowDown ? 1 : 0),
    versCote = (touches.KeyA || touches.ArrowLeft ? 1 : 0) - (touches.KeyD || touches.ArrowRight ? 1 : 0);
  versAvant += DOIGT.y;
  versCote += DOIGT.x;
  if (partie.talk) versAvant = versCote = 0;
  const force = Math.min(1, Math.hypot(versAvant, versCote)),
    court = touches.ShiftLeft || touches.ShiftRight || Math.hypot(DOIGT.x, DOIGT.y) > 0.93,
    vitesseVoulue = force
      ? monde.joueur.velo
        ? court
          ? 9.5
          : 6
        : court
          ? 7.1
          : 2.6 * Math.max(0.45, force)
      : 0;
  if (DOIGT.on && force && versAvant > -0.35 && performance.now() - DOIGT.regarde > 700)
    vue.cap += Math.atan2(versCote, versAvant) * dt * 0.9;
  monde.joueur.v += (vitesseVoulue - monde.joueur.v) * Math.min(1, dt * (force ? 7 : 11));
  if (force) {
    const a = vue.cap + Math.atan2(versCote, versAvant);
    monde.joueur.yaw += tourMin(a - monde.joueur.yaw) * Math.min(1, dt * 11);
  }
  monde.joueur.x += Math.sin(monde.joueur.yaw) * monde.joueur.v * dt;
  monde.joueur.z += Math.cos(monde.joueur.yaw) * monde.joueur.v * dt;
  if (touches.Space && monde.joueur.y <= 0 && !partie.talk && !monde.joueur.velo) {
    monde.joueur.vy = 5.2;
    monde.joueur.y = 0.01;
  }
  if (monde.joueur.y > 0) {
    monde.joueur.vy -= 14 * dt;
    monde.joueur.y = Math.max(0, monde.joueur.y + monde.joueur.vy * dt);
  }
  if (monde.joueur.mode != 'talk')
    monde.joueur.mode = monde.joueur.velo ? 'velo' : monde.joueur.y > 0.05 ? 'air' : 'walk';
  monde.joueur.trou = !monde.joueur.velo;
  monde.city.push(monde.joueur, 0.33, monde.joueur.y);

  // Les voitures sont des obstacles : on ressort par le côté le plus proche.
  for (const c of cars) {
    if (c == aBord()) continue;
    const dx = monde.joueur.x - c.x,
      dz = monde.joueur.z - c.z;
    if (Math.abs(dx) + Math.abs(dz) > 9) continue;
    const f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw),
      s = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw),
      a = c.T.L / 2 + 0.3 - Math.abs(f),
      b = c.T.W / 2 + 0.3 - Math.abs(s);
    if (a > 0 && b > 0) {
      if (b < a) {
        const k = Math.sign(s) || 1;
        monde.joueur.x += Math.cos(c.yaw) * b * k;
        monde.joueur.z -= Math.sin(c.yaw) * b * k;
      } else {
        const k = Math.sign(f) || 1;
        monde.joueur.x += Math.sin(c.yaw) * a * k;
        monde.joueur.z += Math.cos(c.yaw) * a * k;
      }
    }
  }
  monde.pasFaits += monde.joueur.v * dt;
  if (monde.pasFaits > 1.1 && monde.joueur.y <= 0 && !monde.joueur.velo) {
    monde.pasFaits = 0;
    sfx.step();
  }
  monde.joueur.pose(dt);
}

/** Tombé à l'eau : retour au dernier endroit sec. */
export function wet() {
  const c = moi();
  if ((monde.voiture || monde.joueur.y <= 0) && monde.city.inWater(c.x, c.z)) {
    sfx.splash();
    toast(QUIPS.water[(Math.random() * QUIPS.water.length) | 0], 4);
    const o = monde.city.free(safe.x, safe.z, monde.voiture ? 2 : 0.6);
    c.x = o.x;
    c.z = o.z;
    if (monde.voiture) {
      monde.voiture.vx = monde.voiture.vz = monde.voiture.v = 0;
      if (STORY.steps[partie.step]?.start == 'load') partie.fresh -= 25;
    } else monde.joueur.v = 0;
  } else if (!monde.city.near2water(c)) {
    safe.x = c.x;
    safe.z = c.z;
  }
}
