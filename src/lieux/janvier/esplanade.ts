/**
 * Les deux grandes salles de l'esplanade Charles-de-Gaulle : Le Liberté et le cinéma Pathé.
 */
import * as THREE from 'three';
import { Kit } from '../kit.js';
import { decale, Path, paths, rvb } from '../contours.js';
import { ecrit, oriente, panneaux, poteaux, ruban, trouve } from './volumes.js';
import { mk } from '../../image/textures.js';
import type { Point } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

const BLANC = rvb('#fbf8f2'),
  BETON = rvb('#e4ddd2'),
  METAL = rvb('#8e979d'),
  SOMBRE = rvb('#3b3d49'),
  TERRE = rvb('#a4705e'),
  LILAS = rvb('#c9adc4'),
  MAGENTA = rvb('#a02c68'),
  PIERRE_ROSE = rvb('#b89088'),
  PANNEAU = rvb('#dfe6ee');

/**
 * Le Liberté, la grande salle de 1961 : un rez-de-chaussée vitré, un étage de volets de terre cuite pris entre
 * deux rubans blancs, et une coque blanche à peine bombée.
 */
export function liberte(city: City) {
  const b = city.D.b.find((q) => /^Le Liberté$/.test(q.n || ''));
  if (!b) return;
  const contour = oriente(b.r),
    K = new Kit(city, 234, 494, true);
  for (const mur of paths(contour)) {
    const sud = mur.frame(mur.L / 2).n[1] > 0.8,
      n = Math.round(mur.L / 4.4);
    K.wall(mur, 0, mur.L, 0, { h: 4, m: 'baie' });
    for (let i = 0; i <= n; i++)
      K.box(
        mur.frame(Math.min(mur.L - 0.3, Math.max(0.3, (i * mur.L) / n))),
        0.5,
        4,
        0.5,
        0,
        0,
        0.15,
        'uni',
        BETON,
      );
    K.wall(mur, 0, mur.L, 4, { h: 4.6, m: 'uni', c: SOMBRE });
    etageDuLiberte(city, K, mur, sud);
  }
  K.band(contour, 3.95, 0.45, 0.85, 'uni', BLANC);
  K.band(contour, 8.4, 0.5, 0.85, 'uni', BLANC);
  K.cap(contour, 8.85, 'uni', [], rvb('#b5b3b6'));
  // l'attique de métal, puis la coque
  const attique = decale(contour, -3);
  for (const mur of paths(attique)) panneaux(K, mur, 0, mur.L, 8.8, 2.5, 5, 0.5, METAL, 'uni', 0.14);
  let bas = decale(contour, -2.6),
    y = 11.3;
  K.band(attique, 11.1, 0.3, 0.4, 'uni', BLANC);
  for (const [recul, h] of [
    [5, 13],
    [10, 15.4],
    [17, 17.8],
    [25, 19.4],
    [33, 20],
  ]) {
    const haut = decale(contour, -recul);
    K.slope(bas, y, haut, h, 'uni', BLANC, 6);
    bas = haut;
    y = h;
  }
  K.cap(bas, y, 'uni', [], BLANC);
  b.top = 17;
  mat(city, K, 206, 549);
}

/** L'étage : à gauche la baie noire et le panneau au nom de la salle, puis les volets, fermés ou entrouverts. */
function etageDuLiberte(city: City, K: Kit, mur: Path, sud: boolean) {
  let s = 0.6;
  if (sud) {
    K.panel(mur, 0.5, 15, 4.4, 4, 'baie', rvb('#8f95a8'));
    K.box(mur.frame(17.4), 4.4, 4, 0.2, 0, 4.4, 0.1, 'uni', LILAS);
    ruban(city, ecrit('LE LIBERTÉ', 3.6, 0.8, '#fff4fa', '#8c2a5e', 0.8), mur, 15.6, 19.2, 5.2, 0.8, 0.24);
    K.box(mur.frame(17.4), 1.1, 1.3, 0.1, -0.7, 6.5, 0.2, 'uni', MAGENTA);
    K.box(mur.frame(17.4), 1.1, 0.7, 0.1, 0.7, 7.1, 0.2, 'uni', MAGENTA);
    K.box(mur.frame(17.4), 4, 3.8, 0.3, 0, 0, 0.1, 'uni', MAGENTA);
    s = 20.2;
  }
  const pas = 1.3;
  for (let i = 0; s + pas < mur.L - 0.4; s += pas, i++) {
    const f = mur.frame(s + pas / 2),
      ouvert = i < 5 ? 0 : 0.5 + 0.6 * Math.sin(i * 0.23),
      g = new THREE.BoxGeometry(pas - 0.06, 3.9, 0.14)
        .rotateY(Math.atan2(f.n[0], f.n[1]) + Math.max(0, ouvert))
        .translate(f.o[0] + f.n[0] * 0.35, 6.4, f.o[1] + f.n[1] * 0.35);
    K.put('uni', g, TERRE.map((v) => v * (0.93 + K.R() * 0.14))); // prettier-ignore
  }
}

/** Un mât d'éclairage de l'esplanade : deux montants d'acier rouillé et leurs projecteurs. */
function mat(city: City, K: Kit, x: number, z: number) {
  const f = { o: [x, z] as Point, t: [1, 0] as Point, n: [0, 1] as Point },
    ROUILLE = rvb('#6e4238');
  K.box(f, 1.7, 1.2, 1, 0, 0, 0, 'uni', BETON);
  for (const u of [-0.5, 0.5]) K.box(f, 0.24, 25, 0.24, u, 1, 0, 'uni', ROUILLE);
  for (let y = 3; y < 26; y += 2.3) K.box(f, 1, 0.3, 0.16, 0, y, 0, 'uni', ROUILLE);
  K.box(f, 3.4, 0.2, 0.5, 0, 26, 0, 'uni', ROUILLE);
  for (const u of [-1.4, -0.5, 0.5, 1.4]) K.box(f, 0.6, 0.6, 0.6, u, 26.2, 0.1, 'uni', METAL);
  city.addCirc(x, z, 1);
}

/** Hauteur du dessous de l'étage du cinéma : toutes ses lignes sont en biais. cote : 1 sur la rue, 0 ailleurs. */
const dessous = (z: number, cote: number) => {
  const t = Math.min(1, Math.max(0, (z - 522) / 107));
  return 4.6 + 2.2 * t + cote * 3.2 * Math.sin(Math.PI * t);
};

/**
 * Le multiplexe Pathé, dessiné par Christian de Portzamparc : une longue boîte de métal clair portée par des
 * poteaux ronds, au-dessus d'un hall de verre sombre. Côté esplanade, un ruban blanc cerne une pierre rose.
 */
export function pathe(city: City) {
  const b = trouve(city, 306, 522.3);
  if (!b) return;
  const H = 16.5,
    contour = oriente([
      [306, 528.5],
      [337.4, 522.3],
      [359.7, 622.7],
      [330, 629.5],
    ]),
    hall = decale(contour, -2.6),
    K = new Kit(city, 333, 576, true);
  for (const mur of paths(hall)) {
    K.wall(mur, 0, mur.L, 0, { h: 0.4, m: 'uni', c: SOMBRE });
    K.wall(mur, 0, mur.L, 0.4, { h: 10.6, m: 'baie', c: rvb('#b9bccb') });
    poteaux(K, mur, 0, mur.L, 3.2, 0, 10.6, 0.14, 0.24, SOMBRE);
  }
  for (const mur of paths(contour)) {
    const f = mur.frame(mur.L / 2),
      rue = f.n[0] > 0.8 ? 1 : 0,
      esplanade = f.n[0] < -0.8,
      n = Math.round(mur.L / 2),
      bas = (s: number) => dessous(mur.at(s)[1], rue);
    for (let i = 0; i < n; i++) {
      const s0 = (i * mur.L) / n,
        s1 = ((i + 1) * mur.L) / n,
        k = i / n,
        [p, q] = [mur.at(s0), mur.at(s1)],
        [y0, y1] = [bas(s0), bas(s1)],
        rose = esplanade && k > 0.12 && k < 0.74;
      etageDuPathe(K, p, q, y0, y1, H, f.n, rose);
      // le dessous du porte-à-faux
      const r = 2.7,
        [a, c] = [p, q].map((v) => [v[0] - f.n[0] * r, v[1] - f.n[1] * r]);
      K.quad('uni', [[p[0], y0, p[1]], [q[0], y1, q[1]], [c[0], y1, c[1]], [a[0], y0, a[1]]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], BLANC.map((v) => v * 0.8)); // prettier-ignore
    }
    // les poteaux ronds
    for (let s = 4; s < mur.L - 3; s += 8.5) {
      const g = mur.frame(s);
      K.cyl(g.o[0] - g.n[0] * 0.9, g.o[1] - g.n[1] * 0.9, 0.48, 0.48, 0, bas(s) + 0.1, 'uni', METAL, 14);
    }
    if (esplanade) facadeEsplanade(city, K, mur, bas, H);
    else if (f.n[1] < -0.8) ruban(city, ecrit('PATHÉ', 12, 3, '#ffc93c', '#1c1c26', 0.95), mur, mur.L / 2 - 6, mur.L / 2 + 6, 11, 3, 0.2); // prettier-ignore
  }
  K.band(contour, H, 0.6, 0.3, 'uni', BLANC);
  K.cap(contour, H + 0.45, 'zinc');
  b.top = 17;
}

/** Une tranche de deux mètres de l'étage : panneaux de métal, ou pierre rose en grandes dalles. */
function etageDuPathe(
  K: Kit,
  p: Point,
  q: Point,
  y0: number,
  y1: number,
  H: number,
  n: Point,
  rose: boolean,
) {
  const rangs = rose ? 4 : 6;
  for (let j = 0; j < rangs; j++) {
    const y = (bas: number, k: number) => bas + ((H - bas) * k) / rangs,
      teinte = (rose ? PIERRE_ROSE : PANNEAU).map(
        (v) => v * (rose ? 0.86 + K.R() * 0.28 : 0.95 + K.R() * 0.08),
      );
    K.quad(
      'uni',
      [
        [p[0], y(y0, j), p[1]],
        [q[0], y(y1, j), q[1]],
        [q[0], y(y1, j + 1), q[1]],
        [p[0], y(y0, j + 1), p[1]],
      ],
      [n[0], 0, n[1]],
      [
        [0, 0],
        [0.5, 0],
        [0.5, 0.5],
        [0, 0.5],
      ],
      teinte,
    );
  }
}

/** Côté esplanade : le ruban blanc autour de la pierre, l'écran, le nom, et la ligne de lumières colorées. */
function facadeEsplanade(city: City, K: Kit, mur: Path, bas: (s: number) => number, H: number) {
  const point = (s: number, y: number, o: number): number[] => {
      const f = mur.frame(s);
      return [f.o[0] + f.n[0] * o, y, f.o[1] + f.n[1] * o];
    },
    a = mur.L * 0.12,
    b = mur.L * 0.74;
  K.beam(point(0, bas(0) + 0.6, 0.3), point(mur.L, bas(mur.L) + 0.6, 0.3), 1.1, 1.2, BLANC);
  K.beam(point(a, H - 0.5, 0.3), point(b, H - 0.5, 0.3), 1.1, 1.2, BLANC);
  for (const s of [a, b]) K.beam(point(s, bas(s), 0.3), point(s, H, 0.3), 1.1, 1.1, BLANC);
  const m = (a + b) / 2;
  K.panel(mur, m - 11, m - 1, 8.6, 5.4, 'baie', [1, 1, 1]);
  K.box(mur.frame(m - 6), 10.4, 5.8, 0.24, 0, 8.4, 0.02, 'uni', SOMBRE);
  ruban(city, affiche(), mur, m - 11, m - 1, 8.6, 5.4, 0.2);
  ruban(city, ecrit('PATHÉ', 12, 3.2, '#ffc93c', '#1c1c26', 0.95), mur, m + 3, m + 15, 9.8, 3.2, 0.2);
  const c = mk(1024, 16),
    g = c.getContext('2d'),
    v = g.createLinearGradient(0, 0, 1024, 0);
  ['#ff4d8d', '#ff9a3c', '#ffe14d', '#4de0b0', '#4d9bff', '#b45cff', '#ff4d8d'].forEach((t, i) =>
    v.addColorStop(i / 6, t),
  );
  g.fillStyle = v;
  g.fillRect(0, 0, 1024, 16);
  ruban(city, c, mur, 0.5, mur.L - 0.5, (s) => bas(s) + 0.45, 0.3, 0.9);
}

/** L'affiche géante du moment : une galette au clair de lune. */
function affiche() {
  const c = mk(1024, 552),
    g = c.getContext('2d'),
    v = g.createLinearGradient(0, 0, 0, 552);
  v.addColorStop(0, '#2a2466');
  v.addColorStop(1, '#ff7e5a');
  g.fillStyle = v;
  g.fillRect(0, 0, 1024, 552);
  const rond = (x: number, y: number, r: number, t: string) => {
    g.fillStyle = t;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  rond(760, 200, 150, '#ffe9a8');
  rond(760, 200, 118, '#f6c25e');
  rond(720, 170, 20, '#c9842f');
  rond(800, 240, 28, '#c9842f');
  rond(790, 150, 14, '#c9842f');
  g.fillStyle = '#1b1838';
  for (let i = 0; i < 18; i++) g.fillRect(i * 60, 430 - ((i * 53) % 90), 52, 200);
  g.fillStyle = '#fff6e2';
  g.font = '900 82px Figtree,Arial,sans-serif';
  g.fillText('LA NUIT', 60, 160);
  g.fillText('DES GALETTES', 60, 250, 520);
  return c;
}
