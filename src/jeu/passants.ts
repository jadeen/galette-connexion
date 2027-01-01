/**
 * Les passants : ceux qui marchent dans les rues, et les marchands qui restent à leur place.
 */
import { pick, rueSuivante } from './circulation.js';
import { monde, peds, cars, partie } from './etat.js';
import { hallAt } from '../lieux/halles.js';
import { Person } from '../personnages/personne.js';
import { randomLook, LOOKS } from '../personnages/garderobe.js';
import { scene } from './scene.js';
import { niveau } from '../image/qualite.js';
import { moi, dist, toast, tourMin } from './outils.js';
import { sfx } from '../commun/audio.js';
import { QUIPS } from './histoire.js';

let lookN = 0;

/** Fait apparaître un passant, ou replace celui qui est trop loin. */
export function spawnPed(passant?: any) {
  const n = pick(monde.city.ped, passant?.near ? 8 : 35, 105);
  if (!n) return;
  if (!passant) {
    passant = { p: new Person(randomLook((lookN++ * 7) % LOOKS), scene) };
    peds.push(passant);
  }
  const e = rueSuivante(n, null);
  Object.assign(passant, {
    n,
    e,
    d: Math.random() * e.l,
    sp: (1 + Math.random() * 0.5) * passant.p.allure,
    pause: 0,
    vu: 0,
    off:
      (Math.random() < 0.5 ? -1 : 1) *
      (e.r.w > 4 && !/ped|living|foot|steps/.test(e.r.k) ? e.r.w / 2 + 1.2 : 0.4 + Math.random() * 0.9),
    st: 0,
  });
  const l = e.l,
    dx = (e.t.x - n.x) / l,
    dz = (e.t.z - n.z) / l;
  passant.p.x = n.x + dx * passant.d - dz * passant.off;
  passant.p.z = n.z + dz * passant.d + dx * passant.off;
  passant.p.y = 0;
  passant.p.mode = 'walk';
  const o = { x: passant.p.x, z: passant.p.z };
  monde.city.push(o, 0.3);
  passant.p.x = o.x;
  passant.p.z = o.z;
}

/** Fait vivre les passants : marcher, saluer, fuir une voiture, tomber, se relever, faire une pause. */
export function runPeds(dt: number) {
  if (peds.length < niveau().foule) spawnPed();
  const centre = moi();
  for (const q of peds) {
    const p = q.p,
      D = dist(p, centre);
    if (D > 120) {
      spawnPed(q);
      continue;
    }

    // Il a été renversé : il vole, retombe, se relève et proteste.
    if (q.st > 0) {
      q.st -= dt;
      p.v = 0;
      if (p.y > 0 || q.vy > 0) {
        q.vy -= 14 * dt;
        p.y = Math.max(0, p.y + q.vy * dt);
        p.x += q.hx * dt;
        p.z += q.hz * dt;
        monde.city.push(p, 0.35);
      }
      if (q.st < 1.6 && p.mode == 'fall') {
        p.mode = 'walk';
        p.sent('colere', 5, 'menace');
        p.vise = centre;
      }
      if (D < 75) p.pose(dt);
      continue;
    }
    p.vise = D < 5 && !monde.voiture ? monde.joueur : null;

    // Le joueur passe tout près : un bonjour, de temps en temps.
    if (p.vise && D < 3.4 && q.vu <= 0 && !p.emo) {
      q.vu = 25;
      const r = Math.random();
      if (r < 0.3) p.sent('joie', 2.6, p.o.tient && p.o.tient != 'baguette' ? null : 'salut');
      else if (r < 0.55) p.sent('tendre', 2.5);
      else if (r < 0.7) p.sent('reflexion', 2);
    }
    q.vu -= dt;
    if (monde.joueur.v > 5 && D < 2 && !monde.voiture && p.emo != 'surprise') p.sent('surprise', 1.6);
    let fuiteX = 0,
      fuiteZ = 0;
    ({ fuiteX, fuiteZ } = eviteVoitures(p, q, fuiteX, fuiteZ));
    const a = q.n,
      b = q.e.t,
      l = q.e.l,
      dx = (b.x - a.x) / l,
      dz = (b.z - a.z) / l;
    if (!(fuiteX || fuiteZ) && q.pause > 0) {
      q.pause -= dt;
      p.v = 0;
      if (D < 75) p.pose(dt);
      continue;
    }
    if (fuiteX || fuiteZ) {
      if (p.emo != 'peur') p.sent('peur', 1.8);
      q.pause = 0;
      p.v = 5;
      p.x += fuiteX * 4.6 * dt;
      p.z += fuiteZ * 4.6 * dt;
      p.yaw += tourMin(Math.atan2(fuiteX, fuiteZ) - p.yaw) * dt * 12;
    } else {
      q.d += q.sp * dt;
      const tx = a.x + dx * q.d - dz * q.off,
        tz = a.z + dz * q.d + dx * q.off,
        ex = tx - p.x,
        ez = tz - p.z,
        d = Math.hypot(ex, ez),
        v = Math.min(q.sp * 1.5, d * 2.5);
      p.v = v > 0.25 ? q.sp : 0;
      if (d > 0.02) {
        p.x += (ex / d) * Math.min(d, v * dt);
        p.z += (ez / d) * Math.min(d, v * dt);
        if (v > 0.2) p.yaw += tourMin(Math.atan2(ex, ez) - p.yaw) * Math.min(1, dt * 6);
      }
      if (d > 5) q.d -= q.sp * dt;
      if (d > 9) {
        spawnPed(q);
        continue;
      }
      if (q.d >= l) {
        q.n = b;
        q.e = rueSuivante(b, a);
        q.d = 0;
        if (Math.random() < 0.16 && b.e.every((e: any) => /ped|foot|path|living/.test(e.r.k)) && !p.vise)
          q.pause = 4 + Math.random() * 7;
      }
    }
    monde.city.push(p, 0.28);

    // Personne ne marche sur l'eau.
    if (monde.city.inWater(p.x, p.z)) {
      spawnPed(q);
      continue;
    }
    if (!monde.voiture) {
      const ex = p.x - monde.joueur.x,
        ez = p.z - monde.joueur.z,
        d = Math.hypot(ex, ez);
      if (d < 0.6 && d > 0.01) {
        p.x += (ex / d) * (0.6 - d);
        p.z += (ez / d) * (0.6 - d);
      }
    }
    if (D < 75) p.pose(dt);
    else {
      p.m.position.set(p.x, 0, p.z);
      p.m.rotation.y = p.yaw;
    }
  }
}

/** Chaque voiture proche peut renverser le passant, ou le faire fuir. */
function eviteVoitures(p: any, q: any, fuiteX: number, fuiteZ: number) {
  // Chaque voiture proche peut le renverser, ou le faire fuir.
  for (const c of cars) {
    const dx = p.x - c.x,
      dz = p.z - c.z;
    if (Math.abs(dx) + Math.abs(dz) > 14) continue;
    const sp = Math.hypot(c.vx, c.vz);
    const f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw),
      s = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw);
    if (Math.abs(f) < c.T.L / 2 + 0.3 && Math.abs(s) < c.T.W / 2 + 0.3) {
      if (sp > 3.5) {
        q.st = 3.6;
        q.vy = 2.5 + sp * 0.16;
        q.hx = c.vx * 0.65;
        q.hz = c.vz * 0.65;
        p.mode = 'fall';
        p.sent('surprise', 2);
        if (c == monde.voiture) {
          sfx.hit(0.7);
          sfx.ouch();
          toast(QUIPS.hit[(Math.random() * QUIPS.hit.length) | 0]);
          partie.money = Math.max(0, partie.money - 5);
          partie.knock = (partie.knock || 0) + 1;
        }
      } else {
        const k = Math.sign(s) || 1;
        p.x += Math.cos(c.yaw) * k * 0.1;
        p.z -= Math.sin(c.yaw) * k * 0.1;
      }
      break;
    }
    if (sp > 3 && Math.sign(f) == Math.sign(c.v || 1) && Math.abs(f) < 3 + sp * 0.75 && Math.abs(s) < 2.1) {
      const k = Math.sign(s) || 1;
      fuiteX += Math.cos(c.yaw) * k;
      fuiteZ -= Math.sin(c.yaw) * k;
    }
  }
  return { fuiteX, fuiteZ };
}
export const adulte = (numero: number): any => {
  while (numero % 8 == 5) numero++;
  return randomLook(numero);
};
export let folk: any[] = [];

/** Marchands et clients des halles et du marché. */
export const mkFolk = () => {
  folk = monde.city.folk.map((f, i) => {
    const p = new Person(
      { ...adulte((i * 5 + 3) % LOOKS), tient: undefined, ...(f.apron && { apron: f.apron }) },
      scene,
    );
    if (f.loop) {
      const a = f.loop[f.i];
      p.x = a[0];
      p.z = a[1];
    } else Object.assign(p, { x: f.x, z: f.z, yaw: f.yaw });
    p.m.visible = false;
    return { p, f, st: 0, wait: 0 };
  });
};
export function runFolk(dt: number) {
  const c = moi();
  for (const q of folk) {
    const p = q.p,
      f = q.f,
      D = dist(p, c);
    const portee = f.portee || 75; // à l'intérieur d'un bâtiment, on les distingue de moins loin
    p.m.visible = D < portee;
    if (D > portee + 10) continue;
    // sous un toit, pas d'ombre au soleil à calculer
    p.abrite = !!hallAt(monde.city, p.x, p.z);
    p.v = 0;
    if (!partie.talk) {
      p.vise = D < 5 && !monde.voiture ? monde.joueur : null;
      q.vu = (q.vu || 0) - dt;
      if (p.vise && q.vu <= 0) {
        q.vu = 20;
        if (!f.loop) p.sent('joie', 3, 'salut');
      }
    }
    if (q.st > 0) q.st -= dt;
    else if (!f.loop) p.yaw += tourMin(f.yaw - p.yaw) * Math.min(1, dt * 4);
    else if (q.wait > 0) q.wait -= dt;
    else {
      const n = f.loop[(f.i + 1) % 6],
        a = f.loop[f.i],
        l = Math.hypot(n[0] - a[0], n[1] - a[1]),
        ex = n[0] - ((n[1] - a[1]) / l) * f.off - p.x,
        ez = n[1] + ((n[0] - a[0]) / l) * f.off - p.z,
        d = Math.hypot(ex, ez);
      if (d < 1) {
        f.i = (f.i + 1) % 6;
        if (Math.random() < 0.5) q.wait = 2 + Math.random() * 5;
      } else {
        p.v = f.sp;
        p.x += (ex / d) * f.sp * dt;
        p.z += (ez / d) * f.sp * dt;
        p.yaw += tourMin(Math.atan2(ex, ez) - p.yaw) * Math.min(1, dt * 6);
        monde.city.push(p, 0.28);
      }
    }
    if (!monde.voiture && D < 0.6 && D > 0.01) {
      const k = (0.6 - D) / D;
      if (f.loop) {
        p.x += (p.x - monde.joueur.x) * k;
        p.z += (p.z - monde.joueur.z) * k;
        monde.city.push(p, 0.28);
      } else {
        monde.joueur.x -= (p.x - monde.joueur.x) * k;
        monde.joueur.z -= (p.z - monde.joueur.z) * k;
      }
    }
    p.pose(dt);
  }
}
