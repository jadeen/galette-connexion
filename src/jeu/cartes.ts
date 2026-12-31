/**
 * Les cartes : la petite, ronde, en haut de l'écran, et la grande, que l'on ouvre avec M.
 */
import { $, moi, dist, borne } from './outils.js';
import { partie, monde, vue } from './etat.js';
import { target } from './mission.js';
import { STORY } from './histoire.js';
import { etat as IMG } from '../image/qualite.js';
import { golds } from './decor.js';
import { carte, ZMIN, ZMAX } from './commandes.js';
import type { Pinceau, Couleur } from '../commun/types.js';

const pinceauMini = $('mm').getContext('2d');
let mt = 0,
  mc = 0;
const pastille = (pinceau: Pinceau, x: number, y: number, r: number, couleur: Couleur) => {
  pinceau.beginPath();
  pinceau.arc(x, y, r, 0, 7);
  pinceau.fillStyle = '#fff';
  pinceau.fill();
  pinceau.beginPath();
  pinceau.arc(x, y, r * 0.72, 0, 7);
  pinceau.fillStyle = couleur;
  pinceau.fill();
};
function itineraire(pinceau: Pinceau, echelle: number) {
  if (!partie.route) return;
  pinceau.strokeStyle = '#d3202a';
  pinceau.lineWidth = 5 / echelle;
  pinceau.lineJoin = 'round';
  pinceau.beginPath();
  partie.route.forEach((p: number[], i: any) =>
    i ? pinceau.lineTo(p[0], p[1]) : pinceau.moveTo(p[0], p[1]),
  );
  pinceau.stroke();
}

// on suit déjà l'itinéraire : on efface ce qui est derrière au lieu de tout recalculer
function suit(ici: any): boolean {
  const chemin = partie.route;
  let ecart = 20,
    k = -1;
  for (let i = 1; i < Math.min(chemin.length, 40); i++) {
    const d = monde.city.sd(ici.x, ici.z, {
      ax: chemin[i - 1][0],
      az: chemin[i - 1][1],
      bx: chemin[i][0],
      bz: chemin[i][1],
    });
    if (d < ecart) {
      ecart = d;
      k = i;
    }
  }
  if (k < 0) return false;
  chemin.splice(0, k, [ici.x, ici.z]);
  return true;
}

/** Petite carte ronde : elle tourne avec la caméra, et l'itinéraire est recalculé de temps en temps. */
export function mini(dt: number) {
  mt -= dt;
  const c = moi(),
    T = target();
  if (mt <= 0) {
    mt = 1.5;
    const veut = T && dist(T, c) > 12 && (STORY.steps[partie.step].type != 'chase' || dist(T, c) > 35),
      g = monde.voiture ? monde.city.car : monde.city.ped,
      sur =
        veut &&
        partie.route &&
        partie.versT == T &&
        partie.versG == g &&
        Math.hypot(partie.route.at(-1)[0] - T.x, partie.route.at(-1)[1] - T.z) < 3 &&
        suit(c);
    if (!veut) partie.route = null;
    else if (!sur) {
      partie.route = monde.city.route(g, c.x, c.z, T.x, T.z);
      partie.route[0] = [c.x, c.z];
      partie.route.push([T.x, T.z]);
      partie.versT = T;
      partie.versG = g;
    }
    const s = monde.metro?.nom || monde.city.street(c.x, c.z);
    if (s) $('st').textContent = s;
  }
  mc -= dt;
  if (mc > 0 || partie.map) return;
  mc = IMG.n ? 0 : 0.09;
  const g = pinceauMini,
    W = 360,
    s = monde.voiture ? 1.35 : 2;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#d9d3c5';
  g.fillRect(0, 0, W, W);
  g.translate(W / 2, W / 2);
  g.rotate(vue.cap + Math.PI);
  g.scale(s, s);
  g.translate(-c.x, -c.z);
  const pl = monde.city.plan(c.x, c.z);
  g.drawImage(pl.c, pl.x, pl.z, pl.d, pl.d);
  monde.reseau?.trace(
    g,
    (x) => x,
    (z) => z,
    9e3,
    1e9,
    1e9,
  );
  itineraire(g, s);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const place = (x: number, z: number): any => {
    const a = vue.cap + Math.PI,
      dx = (x - c.x) * s,
      dz = (z - c.z) * s;
    let X = dx * Math.cos(a) - dz * Math.sin(a),
      Y = dx * Math.sin(a) + dz * Math.cos(a);
    const l = Math.hypot(X, Y),
      m = W / 2 - 18;
    if (l > m) {
      X *= m / l;
      Y *= m / l;
      return [X + W / 2, Y + W / 2, 1];
    }
    return [X + W / 2, Y + W / 2, 0];
  };
  for (const q of golds)
    if (!q.got) {
      const [x, y, o] = place(q.x, q.z);
      if (!o) pastille(g, x, y, 7, '#e0a020');
    }
  if (T) {
    const [x, y] = place(T.x, T.z);
    pastille(g, x, y, 14, '#d3202a');
  }
  g.translate(W / 2, W / 2);
  g.rotate(vue.cap - moi().yaw);
  g.fillStyle = '#17181c';
  g.strokeStyle = '#fff';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, -17);
  g.lineTo(11, 12);
  g.lineTo(0, 6);
  g.lineTo(-11, 12);
  g.closePath();
  g.stroke();
  g.fill();
}
export function bigMap(ouverte: any) {
  partie.map = ouverte;
  carte.t = 0;
  montre();
}
export function montre() {
  const v = !!partie.map && partie.on && !partie.talk;
  if ($('bm').hidden == v) {
    $('bm').hidden = !v;
    document.body.classList.toggle('carte', v);
  }
  return v;
}
export function zoom(facteur: number) {
  carte.but = borne(carte.but * facteur, ZMIN, ZMAX);
}
export function drawMap(dt: number) {
  if (!montre()) return;
  carte.vue *= Math.pow(carte.but / carte.vue, 1 - Math.exp(-dt * 11));
  if ((carte.t -= dt) > 0) return;
  carte.t = IMG.n ? 0 : 0.06;
  const c = $('bc'),
    r = Math.min(2, devicePixelRatio || 1),
    w = c.clientWidth,
    h = c.clientHeight,
    W = Math.round(w * r),
    H = Math.round(h * r);
  if (!W) return;
  if (c.width != W || c.height != H) {
    c.width = W;
    c.height = H;
  }
  const pinceau = c.getContext('2d'),
    ici = moi(),
    bornes = monde.city.D.B,
    largeurVue = carte.vue,
    echelle = Math.min(w, h) / largeurVue,
    X = (x: number): number => w / 2 + (x - ici.x) * echelle,
    Y = (z: number): number => h / 2 + (z - ici.z) * echelle;
  pinceau.setTransform(r, 0, 0, r, 0, 0);
  pinceau.fillStyle = '#c4c3b4';
  pinceau.fillRect(0, 0, w, h);
  const pose = (image: any, x: number, z: number, longueur: number, haut: number) =>
    pinceau.drawImage(image, X(x), Y(z), longueur * echelle, haut * echelle);
  pose(monde.city.mapc, bornes[0], bornes[1], bornes[2] - bornes[0], bornes[3] - bornes[1]);
  if (largeurVue < 1500) {
    const large = (largeurVue * Math.max(w, h)) / Math.min(w, h),
      D = [560, 1000, 1800, 3000].find((d) => d > large * 1.6) || 3000,
      pl = monde.city.plan(ici.x, ici.z, D, IMG.n ? 1500 : 1000, 'pg');
    pose(pl.c, pl.x, pl.z, D, D);
  }
  monde.reseau?.trace(pinceau, X, Y, largeurVue, w, h);
  pinceau.save();
  pinceau.translate(X(0), Y(0));
  pinceau.scale(echelle, echelle);
  itineraire(pinceau, echelle);
  pinceau.restore();
  for (const q of golds) if (!q.got) pastille(pinceau, X(q.x), Y(q.z), 5, '#e0a020');
  pinceau.font = '700 14px Georgia,serif';
  pinceau.textAlign = 'center';
  pinceau.lineJoin = 'round';
  const mis = [[w / 2, h / 2, 12]];
  for (const [n, x, z] of [...(monde.reseau?.noms(largeurVue) || []), ...STORY.labels] as [
    string,
    number,
    number,
  ][]) {
    const a = X(x),
      b = Y(z),
      l = pinceau.measureText(n).width / 2 + 5;
    if (
      a < -l ||
      a > w + l ||
      b < 0 ||
      b > h + 12 ||
      mis.some((q) => Math.abs(q[0] - a) < q[2] + l && Math.abs(q[1] - b) < 17)
    )
      continue;
    mis.push([a, b, l]);
    pinceau.lineWidth = 4;
    pinceau.strokeStyle = '#fffbf0';
    pinceau.strokeText(n, a, b);
    pinceau.fillStyle = '#2a2320';
    pinceau.fillText(n, a, b);
  }
  const T = target();
  if (T) {
    let a = X(T.x) - w / 2,
      b = Y(T.z) - h / 2;
    const k = Math.min(1, (w / 2 - 14) / Math.abs(a || 1), (h / 2 - 14) / Math.abs(b || 1));
    pastille(pinceau, w / 2 + a * k, h / 2 + b * k, 8, '#d3202a');
  } // hors du cadre, l'objectif reste au bord
  pinceau.save();
  pinceau.translate(w / 2, h / 2);
  pinceau.rotate(Math.PI - ici.yaw);
  pinceau.beginPath();
  pinceau.moveTo(0, -12);
  pinceau.lineTo(8, 9);
  pinceau.lineTo(0, 5);
  pinceau.lineTo(-8, 9);
  pinceau.closePath();
  pinceau.lineWidth = 4;
  pinceau.strokeStyle = '#fff';
  pinceau.stroke();
  pinceau.fillStyle = '#17181c';
  pinceau.fill();
  pinceau.restore();
  const m = [20, 50, 100, 200, 500, 1000, 2000].findLast((q) => q * echelle < w * 0.34) || 20;
  $('be').style.width = m * echelle + 'px';
  $('be').textContent = m < 1000 ? m + ' m' : m / 1000 + ' km';
}
