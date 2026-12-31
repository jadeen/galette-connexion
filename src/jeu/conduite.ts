/**
 * Conduire : monter, descendre, accélérer, tourner, et les chocs contre les murs ou entre voitures.
 */
import { Car } from './vehicules.js';
import { scene } from './scene.js';
import { cars, traffic, monde, partie, vue } from './etat.js';
import { toast, borne } from './outils.js';
import { sfx, radio, engine } from '../commun/audio.js';
import { doigt as DOIGT } from './tactile.js';
import type { Couleur } from '../commun/types.js';

export function newCar(type: string, couleur: Couleur, x: number, z: number, cap: number = 0): Car {
  const c = new Car(type, couleur, scene);
  Object.assign(c, { x, z, yaw: cap });
  c.sync(0);
  cars.push(c);
  return c;
}

/** Monter dans une voiture. Si elle roulait, son conducteur la quitte. */
export function enter(cible: Car) {
  const t = traffic.findIndex((q) => q.c == cible);
  if (t >= 0) {
    traffic.splice(t, 1);
    toast('« Hé ! Rendez-la avec le plein ! »');
  }
  monde.voiture = cible;
  monde.joueur.m.visible = false;
  sfx.door();
  const r = radio.start();
  if (r) toast('♪ ' + r + (DOIGT.on ? '' : ' (R pour changer)'));
  partie.hint = '';
  vue.repos = 2;
}

/** Descendre, à gauche de la voiture, là où il y a la place. */
export function leave() {
  const s = [Math.cos(monde.voiture.yaw), -Math.sin(monde.voiture.yaw)];
  const w = monde.voiture.T.W / 2 + 0.7,
    o = monde.city.free(monde.voiture.x + s[0] * w, monde.voiture.z + s[1] * w, 0.4);
  monde.joueur.x = o.x;
  monde.joueur.z = o.z;
  monde.joueur.y = 0;
  monde.joueur.yaw = monde.voiture.yaw;
  monde.joueur.v = 0;
  monde.voiture.vx = monde.voiture.vz = monde.voiture.v = 0;
  monde.joueur.m.visible = true;
  monde.voiture = null;
  engine(false, 0, 0);
  sfx.door();
}

/**
 * Fait rouler une voiture. gaz : accélérateur (−1 à 1) ; volant : volant (−1 à 1) ; freinMain : frein à main.
 * Renvoie la force du choc éventuel.
 * On sépare la vitesse en deux : v dans l'axe des roues, l en travers. Les pneus freinent très vite
 * la seconde ; le frein à main la laisse vivre, et c'est ce qui fait déraper.
 */
export function drive(auto: Car, dt: number, gaz: number, volant: number, freinMain: any): number {
  const T = auto.T,
    avant = [Math.sin(auto.yaw), Math.cos(auto.yaw)],
    cote = [avant[1], -avant[0]];
  let v = auto.vx * avant[0] + auto.vz * avant[1],
    l = auto.vx * cote[0] + auto.vz * cote[1];
  const v0 = v;
  if (gaz > 0) v += (v < -0.5 ? 20 : T.acc * (1 - Math.max(0, v) / T.max)) * gaz * dt;
  else if (gaz < 0) v += (v > 0.5 ? -19 : -5 * (1 + v / 8)) * -gaz * dt;
  else v -= Math.sign(v) * Math.min(Math.abs(v), 2.2 * dt);
  if (freinMain) v -= Math.sign(v) * Math.min(Math.abs(v), 7 * dt);
  v -= (v * Math.abs(v) * 0.0011 * dt * 10) / 10;
  const braquage = 0.58 / (1 + Math.abs(v) * 0.055);
  auto.steer += (volant * braquage - auto.steer) * Math.min(1, dt * 7);
  auto.yaw += (v / T.wb) * Math.tan(auto.steer) * dt * (freinMain ? 1.5 : 1);
  l *= Math.exp(-dt * (freinMain ? 1.4 : 8.5));
  if (freinMain && Math.abs(l) > 2 && Math.random() < 0.3) sfx.skid();
  const avant2 = [Math.sin(auto.yaw), Math.cos(auto.yaw)],
    cote2 = [avant2[1], -avant2[0]];
  const keep = 0.55;
  auto.vx = avant2[0] * v + cote2[0] * l + (avant[0] * v - avant2[0] * v) * keep;
  auto.vz = avant2[1] * v + cote2[1] * l + (avant[1] * v - avant2[1] * v) * keep;
  auto.v = v;

  // On avance par petits pas de 50 cm au plus, pour ne jamais traverser un mur.
  const pas = Math.ceil((Math.hypot(auto.vx, auto.vz) * dt) / 0.5) || 1;
  let choc = 0;
  for (let i = 0; i < pas; i++) {
    auto.x += (auto.vx * dt) / pas;
    auto.z += (auto.vz * dt) / pas;
    choc = Math.max(choc, collide(auto));
  }
  auto.pitch += (borne((-(v - v0) / dt) * 0.0035, -0.05, 0.05) - auto.pitch) * dt * 8;
  auto.roll += (borne(v * auto.steer * 0.012, -0.07, 0.07) - auto.roll) * dt * 6;
  return choc;
}

/** Écarte une voiture des murs. La voiture est vue comme trois cercles alignés (cinq pour un bus). */
export function collide(auto: Car): number {
  let choc = 0;
  const T = auto.T,
    rayon = T.W / 2,
    demiLongueur = T.L / 2 - rayon;
  for (const k of T.L > 8 ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1]) {
    const fx = Math.sin(auto.yaw),
      fz = Math.cos(auto.yaw),
      o = { x: auto.x + fx * demiLongueur * k, z: auto.z + fz * demiLongueur * k },
      ox = o.x,
      oz = o.z,
      mur = monde.city.push(o, rayon);
    if (mur) {
      const dx = o.x - ox,
        dz = o.z - oz;
      auto.x += dx;
      auto.z += dz;
      const vitesseMur = auto.vx * mur[0] + auto.vz * mur[1];
      if (vitesseMur < 0) {
        choc = Math.max(choc, -vitesseMur);
        auto.vx -= vitesseMur * mur[0] * 1.25;
        auto.vz -= vitesseMur * mur[1] * 1.25;
        auto.vx *= 0.985;
        auto.vz *= 0.985;
      }
      auto.yaw += borne((dz * fx - dx * fz) * -k * 0.35, -0.05, 0.05);
    }
  }
  return choc;
}

/** Choc entre deux voitures : on les écarte et on échange une partie de leur vitesse. */
export function carCar(a: Car, b: Car): number {
  const ra = a.T.W / 2 + 0.05,
    rb = b.T.W / 2 + 0.05;
  let imp = 0;
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) {
      const A = a.T.L / 2 - ra,
        B = b.T.L / 2 - rb,
        ax = a.x + Math.sin(a.yaw) * A * i,
        az = a.z + Math.cos(a.yaw) * A * i,
        bx = b.x + Math.sin(b.yaw) * B * j,
        bz = b.z + Math.cos(b.yaw) * B * j,
        dx = ax - bx,
        dz = az - bz,
        d = Math.hypot(dx, dz);
      if (d < ra + rb && d > 0.001) {
        const nx = dx / d,
          nz = dz / d,
          p = (ra + rb - d) / 2;
        a.x += nx * p;
        a.z += nz * p;
        b.x -= nx * p;
        b.z -= nz * p;
        const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (vn < 0) {
          imp = Math.max(imp, -vn);
          a.vx -= vn * nx * 0.7;
          a.vz -= vn * nz * 0.7;
          b.vx += vn * nx * 0.7;
          b.vz += vn * nz * 0.7;
        }
      }
    }
  return imp;
}
