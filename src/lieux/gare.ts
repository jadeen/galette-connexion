/**
 * La gare de Rennes, ses trains à quai, et le Roazhon Park.
 *
 * Deux grands ensembles que le plan ne sait pas décrire : le toit de la gare, bombé comme une dune,
 * et les tribunes du stade, en pente et couvertes.
 */
import * as THREE from 'three';
import { rvb, paths, decale, Path } from './contours.js';
import { emprise } from '../transports/metro/lignes.js';
import { mk, toon, tex } from '../image/textures.js';
import { Kit } from './kit.js';
import type { Point, Batiment, Couleur, Repere, Teinte } from '../commun/types.js';
import type { City } from '../ville/ville.js';

const BLANC = rvb('#f6f1e8'),
  GRIS = rvb('#aab4bf'),
  SOMBRE = rvb('#3a3f4c'),
  ROUGE = rvb('#d4202c'),
  NOIR = rvb('#26242c'),
  HERBE = rvb('#fff');

// stade : centre, axe long u et axe court v
const STADE = { x: -2443, z: 425.5, u: [0.936, -0.3515], v: [0.3515, 0.936] };

/** Ville → stade : [le long, en travers]. */
const loc = (x: number, z: number): Point => [
    (x - STADE.x) * STADE.u[0] + (z - STADE.z) * STADE.u[1],
    (x - STADE.x) * STADE.v[0] + (z - STADE.z) * STADE.v[1],
  ],
  /** Stade → ville. */
  glo = (a: number, b: number): Point => [
    STADE.x + STADE.u[0] * a + STADE.v[0] * b,
    STADE.z + STADE.u[1] * a + STADE.v[1] * b,
  ];

// au passage de chaque bâtiment : la gare est faite main, le stade remplace ses tribunes
export function marque(batiment: Batiment) {
  const x = batiment.r.reduce((a, p) => a + p[0], 0) / batiment.r.length,
    z = batiment.r.reduce((a, p) => a + p[1], 0) / batiment.r.length;
  if (batiment.n == 'Rennes' && Math.hypot(x - 565, z - 900) < 60) {
    batiment.cu = { H: 13, rise: null, gare: 1 };
    batiment.n = 'Gare de Rennes';
    return;
  }
  if (emprise(x, z)) {
    batiment.cu = { open: true, nu: true, H: 0 };
    return;
  }
  const [u, v] = loc(x, z);
  if (
    Math.abs(u) < 98 &&
    Math.abs(v) < 80 &&
    (/^Tribune /.test(batiment.n || '') || batiment.o.length > 90 || (Math.abs(u) < 88 && Math.abs(v) < 70))
  )
    batiment.cu = { open: true, nu: true, H: 0 };
}

/** Grandes lettres posées sur une façade. */
const enseigne = (
  city: City,
  texte: string,
  fond: Couleur | null,
  encre: Couleur,
  w: number,
  h: number,
  repere: Repere,
  y: number,
  o: number,
) => {
  const c = mk(1024, (1024 * h) / w),
    g = c.getContext('2d');
  if (fond) {
    g.fillStyle = fond;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.fillStyle = encre;
  g.font = `900 ${c.height * 0.66}px Figtree,Arial,sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(texte, 512, c.height * 0.54, 980);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    toon({ map: tex(c), transparent: !fond, roughness: 0.7 }),
  );
  m.position.set(repere.o[0] + repere.n[0] * o, y, repere.o[1] + repere.n[1] * o);
  m.rotation.y = Math.atan2(repere.n[0], repere.n[1]);
  m.receiveShadow = true;
  city.mailles(m);
};
function gare(city: City) {
  const b = city.D.b.find((q) => q.cu?.gare);
  if (!b) return;
  const ring = b.r.slice().reverse(),
    K = new Kit(city, 565, 900),
    P0 = paths(ring);
  for (const P of P0) {
    const n = P.L < 4 ? 0 : Math.max(1, Math.round(P.L / 5.2));
    K.facade(P, n, [
      {
        h: 4.6,
        m: 'uni',
        c: BLANC,
        op: () => ({ w: 3.7, h: 3.9, y: 0.1, fm: 'uni', fc: GRIS, f: 0.14, sill: 0, g: 'verriere' }),
      },
    ]);
    K.wall(P, 0, P.L, 4.6, { h: 0.5, m: 'uni', c: GRIS });
    K.wall(P, 0, P.L, 5.1, { h: 6.6, m: 'verriere' });
    K.wall(P, 0, P.L, 11.7, { h: 1.3, m: 'uni', c: BLANC });
    for (let i = 0; i <= n && n; i++) {
      const f = P.frame((i * P.L) / n);
      K.box(f, 0.3, 11.7, 0.5, 0, 0, 0.2, 'uni', BLANC);
    }
  }
  // toit blanc bombé, comme une dune
  K.band(ring, 12.8, 0.5, 2.6, 'uni', BLANC);
  let r = ring,
    y = 13.3,
    prev = decale(ring, 2.6);
  for (const [d, h] of [
    [-3, 15.2],
    [-7, 16.6],
    [-10.5, 17.2],
  ]) {
    r = decale(ring, d);
    K.slope(prev, y, r, h, 'uni', BLANC, 6);
    prev = r;
    y = h;
  }
  K.cap(prev, y, 'uni', [], BLANC);
  b.top = 17;
  const N = P0.filter((P) => P.frame(P.L / 2).n[1] < -0.5).sort((a, c) => c.L - a.L)[0];
  if (N) enseigne(city, 'GARE DE RENNES', '#fffaf0', '#c8202c', 27, 3, N.frame(N.L * 0.5), 9.2, 1.1);
}

// rame à quai : posée sur la voie la plus proche d'un point
/** voitures : nombre de voitures ; les trois couleurs : caisse, bande et nez. */
function train(city: City, x: number, z: number, voitures: number, [corps, bande, nez]: Teinte[]) {
  let best: [Path, number, any] = null,
    bd = 60;
  const LV = 23.5;
  for (const r of city.voies as any[]) {
    const P = new Path(r);
    if (P.L < voitures * LV + 6 || (P as any).pris) continue;
    for (let s = (voitures * LV) / 2 + 2; s < P.L - (voitures * LV) / 2 - 2; s += 6) {
      const q = P.at(s),
        d = Math.hypot(q[0] - x, q[1] - z);
      if (d < bd && !r.pris) {
        bd = d;
        best = [P, s, r];
      }
    }
  }
  if (!best) return;
  const [P, s0, r] = best;
  r.pris = 1;
  for (let i = 0; i < voitures; i++) {
    const a = P.at(s0 + (i - voitures / 2) * LV),
      b = P.at(s0 + (i + 1 - voitures / 2) * LV - 0.5),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      t: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      f: Repere = { o: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t, n: [-t[1], t[0]] },
      K = new Kit(city, ...(f.o as Point)),
      bout = i == 0 ? -1 : i == voitures - 1 ? 1 : 0;
    K.box(f, l - (bout ? 2.6 : 0), 2.9, 2.9, bout * -1.3, 0.75, 0, 'uni', corps);
    K.box(f, l - 1.2 - (bout ? 2.6 : 0), 0.95, 2.96, bout * -1.3, 2.05, 0, 'uni', SOMBRE);
    K.box(f, l - (bout ? 2.6 : 0), 0.4, 2.97, bout * -1.3, 1.05, 0, 'uni', bande);
    K.box(f, l - 3, 0.35, 2.2, 0, 3.6, 0, 'uni', GRIS);
    for (const u of [-0.32, 0.32]) {
      K.box(f, 1.3, 2.1, 3, u * l, 0.95, 0, 'uni', bande);
      K.box(f, 3, 0.7, 2.2, u * l * 1.1, 0.1, 0, 'uni', NOIR);
    }
    if (bout) {
      const g = new THREE.SphereGeometry(1, 16, 10, 0, 6.2832, 0, (Math.PI / 2) * 1.25).scale(3.4, 2.7, 1.45);
      g.rotateY(Math.atan2(f.n[0], f.n[1])).translate(
        f.o[0] + t[0] * bout * (l / 2 - 2.9),
        0.95,
        f.o[1] + t[1] * bout * (l / 2 - 2.9),
      );
      K.put('uni', g, nez);
    }
    for (const s of [-1.45, 1.45])
      city.addSeg(a[0] + f.n[0] * s, a[1] + f.n[1] * s, b[0] + f.n[0] * s, b[1] + f.n[1] * s, 3.6);
    if (bout) {
      const e = bout < 0 ? a : b;
      city.addSeg(
        e[0] + f.n[0] * 1.45,
        e[1] + f.n[1] * 1.45,
        e[0] - f.n[0] * 1.45,
        e[1] - f.n[1] * 1.45,
        3.6,
      );
    }
  }
}
function stade(city: City) {
  const K = new Kit(city, STADE.x, STADE.z),
    Rg = 13;
  // une tribune : milieu du premier rang, direction vers l'extérieur, longueur
  const tribune = (c: Point, d: Point, longueur: number, profondeur: number, haut: number, nom: string) => {
    const t: Point = [-d[1], d[0]],
      f: Repere = { o: c, t, n: d },
      point = (u: number, o: number): Point => [c[0] + t[0] * u + d[0] * o, c[1] + t[1] * u + d[1] * o];
    for (let i = 0; i < Rg; i++) {
      const p = profondeur / Rg,
        h = 1.1 + ((haut - 1.1) * i) / (Rg - 1),
        nb = 5;
      for (let k = 0; k < nb; k++) {
        const w = longueur / nb,
          u = -longueur / 2 + (k + 0.5) * w,
          rouge = (k + (i > 6 ? 1 : 0)) % 2;
        K.box(
          f,
          w - 1.1,
          h,
          p + 0.02,
          u,
          0,
          (i + 0.5) * p,
          'uni',
          i % 2 ? (rouge ? ROUGE : NOIR) : (rouge ? ROUGE : NOIR).map((v) => v * 0.78),
        );
      }
      K.box(f, longueur, h - 0.28, p, 0, 0, (i + 0.5) * p, 'uni', GRIS);
    }
    const dos = { o: point(0, profondeur), t: [-t[0], -t[1]], n: d };
    K.box({ o: point(0, profondeur), t, n: d }, longueur + 0.6, haut + 7, 0.5, 0, 0, 0.3, 'uni', BLANC);
    K.box({ o: point(0, profondeur), t, n: d }, longueur + 0.8, 1.6, 0.7, 0, 3.4, 0.35, 'uni', ROUGE);
    for (let i = 0; i <= 8; i++) {
      const u = -longueur / 2 + (i * longueur) / 8;
      K.box({ o: point(u, profondeur), t, n: d }, 0.7, haut + 9.5, 1, 0, 0, 0.7, 'uni', GRIS);
      K.beam(
        [...ins(point(u, profondeur + 0.6), haut + 9.4)],
        [...ins(point(u, 1.5), haut + 6.9)],
        0.35,
        0.6,
        GRIS,
      );
    }
    const A = point(-longueur / 2 - 1, profondeur + 1.2),
      B = point(longueur / 2 + 1, profondeur + 1.2),
      C = point(longueur / 2 + 1, 0.5),
      D = point(-longueur / 2 - 1, 0.5),
      y0 = haut + 8.6,
      y1 = haut + 6.6;
    for (const [e, nn, cc] of [
      [0.35, 1, BLANC],
      [0, -1, GRIS],
    ] as [number, number, Teinte][])
      K.quad(
        'uni',
        [
          [A[0], y0 + e, A[1]],
          [B[0], y0 + e, B[1]],
          [C[0], y1 + e, C[1]],
          [D[0], y1 + e, D[1]],
        ],
        [0, nn, 0],
        [
          [0, 0],
          [longueur / 4, 0],
          [longueur / 4, profondeur / 4],
          [0, profondeur / 4],
        ],
        cc,
      );
    K.box(f, longueur + 2, 1, 0.3, 0, y1 - 0.4, 0.5, 'uni', ROUGE);
    K.solid(
      [
        point(-longueur / 2, 0),
        point(longueur / 2, 0),
        point(longueur / 2, profondeur + 0.8),
        point(-longueur / 2, profondeur + 0.8),
      ],
      haut + 7,
    );
    if (nom)
      enseigne(
        city,
        nom,
        '#c8202c',
        '#fff6ea',
        34,
        3.4,
        { o: point(0, profondeur), n: d } as Repere,
        haut + 3.4,
        1.35,
      );
  };
  const ins = (p: Point, y: number) => [p[0], y, p[1]],
    oppose = (a: Point): Point => a.map((v) => -v) as Point;
  tribune(glo(0, 38.5), STADE.v as Point, 106, 21, 13, 'ROAZHON PARK');
  tribune(glo(0, -38.5), oppose(STADE.v as Point), 106, 21, 13, 'ROAZHON PARK');
  tribune(glo(59, 0), STADE.u as Point, 66, 21, 12, 'STADE RENNAIS');
  tribune(glo(-59, 0), oppose(STADE.u as Point), 66, 21, 12, 'STADE RENNAIS');
  terrain(city, ins, K);
}

/** Le terrain, ses lignes et les buts. */
function terrain(city: City, ins: (p: Point, y: number) => number[], K: Kit) {
  // terrain, lignes et buts
  const X = 52,
    Z = 33.5,
    trait = (p: Point[]) =>
      city.ribbon(
        '_mark',
        p.map((q) => glo(...q)),
        0.16,
        1,
        false,
      ),
    tour = (a: number, b: number, c: number, d: number) =>
      trait([
        [a, b],
        [c, b],
        [c, d],
        [a, d],
        [a, b],
      ]),
    rond = (cx: number, r: number, a0: number, a1: number) =>
      trait(
        Array.from({ length: 33 }, (_, i): Point => {
          const a = a0 + ((a1 - a0) * i) / 32;
          return [cx + Math.cos(a) * r, Math.sin(a) * r];
        }),
      );
  city.layer('_gazon', 'grass', 4, 0.045);
  city.layer('_gazon2', 'grass', 4, 0.046);
  city.M._gazon2.color.set('#c4dfb4');
  for (let i = 0; i < 12; i++) {
    const u = -58 + (i * 116) / 12,
      w = u + 116 / 12;
    city.poly(
      i % 2 ? '_gazon' : '_gazon2',
      (
        [
          [u, -38],
          [w, -38],
          [w, 38],
          [u, 38],
        ] as [number, number][]
      ).map((q) => glo(...q)),
      [],
      5,
    );
  }
  tour(-X, -Z, X, Z);
  trait([
    [0, -Z],
    [0, Z],
  ]);
  rond(0, 9.15, 0, Math.PI * 2);
  for (const s of [-1, 1]) {
    tour(s * X, -20.2, s * (X - 16.5), 20.2);
    tour(s * X, -9.2, s * (X - 5.5), 9.2);
    const a = Math.acos(5.5 / 9.15);
    rond(s * (X - 11), 9.15, s > 0 ? Math.PI - a : -a, s > 0 ? Math.PI + a : a);
    const p = (v: number, y: number, d: number = 0) => ins(glo(s * (X + d), v), y);
    for (const v of [-3.66, 3.66]) {
      K.beam(p(v, 0), p(v, 2.44), 0.12, 0.12, HERBE);
      K.beam(p(v, 2.44), p(v, 0, 2), 0.05, 0.05, HERBE);
      city.addCirc(...glo(s * X, v), 0.12);
    }
    K.beam(p(-3.66, 2.44), p(3.66, 2.44), 0.12, 0.12, HERBE);
  }
}
export function gareEtStade(city: City) {
  city.sansJardin.push(
    Object.assign(
      (
        [
          [-92, -72],
          [92, -72],
          [92, 72],
          [-92, 72],
        ] as [number, number][]
      ).map((q) => glo(...q)),
      { x0: STADE.x - 120, x1: STADE.x + 120, z0: STADE.z - 120, z1: STADE.z + 120 },
    ),
  );
  gare(city);
  stade(city);
  const TER = [BLANC, rvb('#2f7fd0'), rvb('#2f7fd0')],
    TGV = [rvb('#e9edf2'), rvb('#7d2a62'), rvb('#dfe5ec')];
  train(city, 400, 925, 5, TGV);
  train(city, 330, 905, 3, TER);
  train(city, 820, 850, 4, TER);
  train(city, 900, 830, 3, TGV);
}
