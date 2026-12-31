/**
 * Les voitures qui circulent seules : elles suivent les rues, s'arrêtent et cèdent le passage.
 */
import { moi, dist, tourMin, borne } from './outils.js';
import { monde, traffic, cars, peds } from './etat.js';
import { newCar, collide } from './conduite.js';
import { sfx } from '../commun/audio.js';
import type { Graphe } from '../commun/types.js';

const COULEURS = ['#c8ccd0', '#23272e', '#8f1f24', '#2b4c7a', '#e8e6e0', '#4d6b58', '#c9a13b', '#6b7178'];

/** Croisement tiré au sort entre a et b mètres du joueur, hors de sa vue si possible. */
export const pick = (graphe: Graphe, mini: number, maxi: number): any => {
  const c = moi();
  return monde.city.carrefour(graphe, c.x, c.z, mini, maxi);
};

/** Choisit la prochaine rue à un croisement, sans faire demi-tour. */
export const rueSuivante = (croisement: any, origine: any, grandes?: boolean): any => {
  let o = croisement.e.filter((e: any) => e.ok && e.t != origine);
  if (grandes) {
    const b = o.filter((e: any) => !/living/.test(e.r.k));
    if (b.length) o = b;
  }
  return o.length ? o[(Math.random() * o.length) | 0] : croisement.e.find((e: any) => e.ok);
};

/**
 * Fait apparaître une voiture. Avec q, replace plus loin une voiture sortie du voisinage :
 * il n'y en a jamais plus d'une vingtaine, qui suivent le joueur.
 */
function spawnCar(auto?: any): any {
  const croisement = pick(monde.city.car, 70, 260);
  if (!croisement) return false;
  if (traffic.some((t) => dist(t.c, croisement) < 14) || cars.some((t) => dist(t, croisement) < 10))
    return false;
  const rue = rueSuivante(croisement, null);
  if (rue.r.w < 3.4 || /living/.test(rue.r.k)) return false;
  if (!auto) {
    const r = Math.random(),
      type = r < 0.52 ? 'citadine' : r < 0.85 ? 'berline' : 'camionnette';
    auto = { c: newCar(type, COULEURS[(Math.random() * COULEURS.length) | 0], croisement.x, croisement.z) };
    traffic.push(auto);
  }
  Object.assign(auto, { n: croisement, e: rue, d: 0, sp: 0, stop: 0, wait: 0 });
  auto.c.x = croisement.x;
  auto.c.z = croisement.z;
  auto.c.vx = auto.c.vz = 0;
  auto.c.yaw = Math.atan2(rue.t.x - croisement.x, rue.t.z - croisement.z);
  return true;
}

/**
 * Fait rouler la circulation. Chaque conducteur vise un point devant lui, sur sa file, et règle sa vitesse
 * sur ce qu'il voit : virage, voiture, piéton.
 */
export function runTraffic(dt: number) {
  if (traffic.length < 22 && Math.random() < 0.2) spawnCar();
  const centre = moi();
  for (const q of traffic) {
    const c = q.c,
      D = dist(c, centre);
    if (!q.e) {
      spawnCar(q);
      continue;
    }

    // Trop loin, ou coincée depuis longtemps : on la replace.
    if (D > 300 || q.wait > 14) {
      if (D > 40) spawnCar(q);
      else q.wait = 0;
      continue;
    }

    // Elle vient d'être heurtée : elle glisse et s'arrête.
    if (q.stop > 0) {
      q.stop -= dt;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.vx *= 0.92;
      c.vz *= 0.92;
      collide(c);
      c.v = 0;
      c.sync(dt);
      continue;
    }
    const fx = Math.sin(c.yaw),
      fz = Math.cos(c.yaw);

    // Vitesse permise selon la rue, puis réduite par les obstacles.
    let lim = /prim|second/.test(q.e.r.k) ? 11 : /tert|resid/.test(q.e.r.k) ? 8 : 4.5;
    const look = 5 + c.T.L / 2 + q.sp * 1.1,
      regarde = (obstacle: any, marge: number) => {
        const dx = obstacle.x - c.x,
          dz = obstacle.z - c.z,
          f = dx * fx + dz * fz,
          s = Math.abs(dx * fz - dz * fx);
        if (f > 0 && f < look + marge && s < 1.5)
          lim = Math.min(lim, Math.max(0, (f - c.T.L / 2 - marge - 1.6) * 1.1));
      };
    for (const o of cars) if (o != c && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 40) regarde(o, o.T.L / 2);
    if (!monde.voiture) regarde(monde.joueur, 0.5);
    for (const p of peds) if (Math.abs(p.p.x - c.x) + Math.abs(p.p.z - c.z) < 16) regarde(p.p, 0.3);
    const a = q.n,
      b = q.e.t,
      l = q.e.l,
      dx = (b.x - a.x) / l,
      dz = (b.z - a.z) / l,
      off = q.e.r.o || q.e.r.w < 4.6 ? 0 : q.e.r.w / 4;

    // Le point visé, décalé sur la file de droite.
    const la = Math.min(l, q.d + 3 + q.sp * 0.35),
      tx = a.x + dx * la - dz * off,
      tz = a.z + dz * la + dx * off;
    const want = Math.atan2(tx - c.x, tz - c.z),
      dy = tourMin(want - c.yaw);
    lim *= borne(1.25 - Math.abs(dy) * 1.1, 0.28, 1);
    q.sp += borne(lim - q.sp, -11 * dt, 3.5 * dt);
    if (q.sp < 0.3) q.wait += dt;
    else q.wait = 0;
    if (q.wait > 3 && q.wait < 3.03 && D < 25) sfx.horn();
    c.yaw += borne(dy, -2.1 * dt, 2.1 * dt) * Math.min(1, q.sp / 2);
    c.steer = borne(dy, -0.5, 0.5);
    c.v = q.sp;
    c.x += Math.sin(c.yaw) * q.sp * dt;
    c.z += Math.cos(c.yaw) * q.sp * dt;
    c.vx = Math.sin(c.yaw) * q.sp;
    c.vz = Math.cos(c.yaw) * q.sp;
    q.d = borne((c.x - a.x) * dx + (c.z - a.z) * dz, q.d, l);

    // Croisement atteint : rue suivante.
    if (q.d > l - 1.6 || l < 1.7) {
      q.n = b;
      q.e = rueSuivante(b, a, true);
      q.d = 0;
      if (!q.e) spawnCar(q);
    }
    if (Math.hypot(tx - c.x, tz - c.z) > 16) spawnCar(q);
    c.sync(dt);
  }
}
