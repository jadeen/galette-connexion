/**
 * Poignée pour les essais : les scripts de tools/ pilotent le jeu par window.__g. Le jeu lui-même ne s'en sert pas.
 */
import { moi } from './outils.js';
import { monde, partie, touches, vue, star, cars, peds, traffic, npcs } from './etat.js';
import { choisir, etat as IMG } from '../image/qualite.js';
import { qualite } from './reglages.js';
import { doigt as DOIGT } from './tactile.js';
import { randomLook } from '../personnages/garderobe.js';
import { EMO } from '../personnages/expressions.js';
import { step, size } from './boucle.js';
import { collide, enter, leave } from './conduite.js';
import { draw } from './dessin.js';
import { use } from './commandes.js';
import { heure } from '../transports/star.js';
import { rendu, cam } from './scene.js';
import { STORY } from './histoire.js';
import { golds } from './decor.js';
import { folk } from './passants.js';
import { gratteurs } from './gratteurs.js';

// Poignée pour les essais : les scripts de tools/ pilotent le jeu par window.__g.
window.__g = {
  async va(x: number, z: number, y: any) {
    const c = moi();
    c.x = x;
    c.z = z;
    await monde.city.attends(x, z);
    this.tp(x, z, y);
  },
  qualite: (n: number) => {
    choisir(n);
    qualite();
  },
  IMG,
  DOIGT,
  randomLook,
  EMO,
  G: partie,
  K: touches,
  sim: step,
  collide,
  step: (n = 1, dt = 0.033) => {
    for (let i = 0; i < n; i++) step(dt);
    size();
    draw();
  },
  use,
  enter,
  leave,
  tp(x: number, z: number, y: number) {
    const c = moi();
    c.x = x;
    c.z = z;
    monde.city.avance(x, z, Infinity);
    if (y !== undefined) c.yaw = vue.cap = y;
  },
  cam: (y: number, p: number, d: number) => {
    vue.cap = y;
    vue.pente = p;
    if (d) vue.recul = d;
    vue.repos = 0;
  },
  heure,
  star,
  get metro() {
    return monde.metro;
  },
  get reseau() {
    return monde.reseau;
  },
  hour: (h: number) => {
    heure.dec = Math.round(heure.dec + (h - heure.h()) * 3600) || 1;
    star.passe = 0;
    monde.envH = -9;
  },
  get car() {
    return monde.voiture;
  },
  get P() {
    return monde.joueur;
  },
  get city() {
    return monde.city;
  },
  cars,
  peds,
  traffic,
  npcs,
  relief: () => monde.city.relief,
  draw,
  info: rendu.info,
  cv: cam,
  R: rendu,
  STORY,
  golds,
  gratteurs,
  get folk() {
    return folk;
  },
};
