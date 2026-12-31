/**
 * Couleurs, repères et éléments de façade communs aux bâtiments de la place de la République.
 */
import * as THREE from 'three';
import { rvb } from '../contours.js';
import type { Point, Repere, Teinte, Etage } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';
import type { Path } from '../contours.js';
import type { Kit } from '../kit.js';

export const NEUTRE = [1, 1, 1],
  OCRE = [1.06, 1.02, 0.93],
  PIERRE = rvb('#ecdcb8'),
  CLAIR = rvb('#fbf0d8'),
  GRES = [1.22, 1.3, 1.46],
  BLANC = rvb('#f7f4ec'),
  CREME = [1.02, 0.99, 0.92],
  BEIGE = rvb('#d9bb93'),
  PALE = rvb('#e6dfcf'),
  SOMBRE = rvb('#4a4448'),
  NOIR = rvb('#2a2d33'),
  BLEU = rvb('#8fa5ba'),
  ZINC = rvb('#c3cfda'),
  BRIQUE = rvb('#c8643f'),
  VERT = [2.2, 1.9, 0.95],
  ROUGE = rvb('#b3303a');
export const rect = (x0: number, z0: number, x1: number, z1: number): Point[] => [
  [x0, z1],
  [x1, z1],
  [x1, z0],
  [x0, z0],
];

/** La travée donne-t-elle sur la rue, ou est-elle collée à un voisin ? */
export const visible = (city: City, P: Path, s: number) => {
  const f = P.frame(s);
  return !city.inBuilding(f.o[0] + f.n[0] * 0.8, f.o[1] + f.n[1] * 0.8);
};

/** Point à u mètres le long du mur et o mètres en avant. */
export const place = (repere: Repere, u: number, o: number): Point => [
  repere.o[0] + repere.t[0] * u + repere.n[0] * o,
  repere.o[1] + repere.t[1] * u + repere.n[1] * o,
];

// garde-corps de fer en saillie, sur une dalle
export function balcon(
  K: Kit,
  repere: Repere,
  w: number,
  u: number,
  y: number,
  avancee: number,
  teinte: Teinte = PIERRE,
  fer: Teinte = NEUTRE,
  h: number = 0.95,
) {
  K.box(repere, w, 0.16, avancee + 0.1, u, y - 0.12, avancee / 2, 'uni', teinte);
  const grille = (a: Point, b: Point, l: number) => {
    const n = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l];
    K.quad(
      'rail',
      [
        [a[0], y, a[1]],
        [b[0], y, b[1]],
        [b[0], y + h, b[1]],
        [a[0], y + h, a[1]],
      ],
      n,
      [
        [0, 0],
        [l / 1.7, 0],
        [l / 1.7, 1],
        [0, 1],
      ],
      fer,
    );
  };
  const A = place(repere, u - w / 2, avancee),
    B = place(repere, u + w / 2, avancee);
  grille(A, B, w);
  grille(place(repere, u - w / 2, 0), A, avancee);
  grille(B, place(repere, u + w / 2, 0), avancee);
}

// oculus vitré dans son anneau de pierre
export function oculus(
  K: Kit,
  repere: Repere,
  u: number,
  y: number,
  rayon: number,
  o: number,
  teinte: Teinte,
  sy: number = 1.25,
  vitrage: string = 'vitre0',
) {
  const a = Math.atan2(repere.n[0], repere.n[1]),
    p = place(repere, u, o),
    pose = (G: THREE.BufferGeometry) => G.scale(1, sy, 1).rotateY(a).translate(p[0], y, p[1]);
  K.put(
    vitrage,
    pose(new THREE.CylinderGeometry(rayon, rayon, 0.1, 18).rotateX(Math.PI / 2)),
    vitrage == 'uni' ? teinte : NEUTRE,
  );
  K.put('uni', pose(new THREE.TorusGeometry(rayon * 1.12, rayon * 0.2, 6, 20)), teinte);
}

// grande lucarne de pierre, à fronton courbe ou triangulaire
export function lucarne(
  K: Kit,
  repere: Repere,
  u: number,
  y: number,
  w: number,
  h: number,
  arc: any,
  teinte: Teinte,
  o: number = -0.15,
  d: number = 2.6,
) {
  K.box(repere, w, h, d, u, y, o - d / 2, 'uni', teinte);
  const a = place(repere, u - w * 0.3, o + 0.03),
    b = place(repere, u + w * 0.3, o + 0.03),
    n = [repere.n[0], 0, repere.n[1]];
  K.quad(
    K.R() < 0.5 ? 'vitre0' : 'vitre1',
    [
      [a[0], y + 0.25, a[1]],
      [b[0], y + 0.25, b[1]],
      [b[0], y + h * 0.9, b[1]],
      [a[0], y + h * 0.9, a[1]],
    ],
    n,
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    NEUTRE,
  );
  K.box(repere, w + 0.4, 0.18, d + 0.3, u, y + h, o - d / 2 + 0.1, 'uni', teinte);
  K.fronton(
    repere,
    w + 0.3,
    w * (arc ? 0.36 : 0.4),
    d,
    u,
    y + h + 0.16,
    o - d + 0.15,
    arc ? 'uni' : 'slate',
    arc ? teinte : NEUTRE,
    arc,
  );
}
export function cheminee(
  K: Kit,
  x: number,
  z: number,
  y: number,
  h: number,
  teinte: Teinte,
  w: number = 1.5,
  d: number = 0.9,
) {
  const f: Repere = { o: [x, z], t: [1, 0], n: [0, 1] };
  K.box(f, w, h, d, 0, y, 0, 'uni', teinte);
  K.box(f, w + 0.3, 0.28, d + 0.3, 0, y + h, 0, 'uni', CLAIR);
  for (const u of [-0.3, 0.3]) K.cyl(x + u * w, z, 0.16, 0.12, y + h + 0.28, 0.5, 'uni', BRIQUE, 7);
}

// pan de toit au-dessus d'une façade droite, entre deux retraits
/** Le bas du pan est à la hauteur y0, en retrait de d0 ; le haut, à y1 et d1. */
export function pan(
  K: Kit,
  P: Path,
  y0: number,
  d0: number,
  y1: number,
  d1: number,
  matiere: string = 'slate',
  teinte: Teinte = NEUTRE,
) {
  const L = P.L,
    f = P.frame(L / 2),
    h = y1 - y0,
    r = d1 - d0,
    s = Math.hypot(h, r),
    point = (u: number, o: number, y: number) => {
      const q = place(f, u, -o);
      return [q[0], y, q[1]];
    };
  K.quad(
    matiere,
    [point(-L / 2, d0, y0), point(L / 2, d0, y0), point(L / 2, d1, y1), point(-L / 2, d1, y1)],
    [(f.n[0] * h) / s, r / s, (f.n[1] * h) / s],
    [
      [0, 0],
      [L / 4, 0],
      [L / 4, s / 4],
      [0, s / 4],
    ],
    teinte,
  );
}

// verrière posée sur un pan de toit
export function chassis(
  K: Kit,
  P: Path,
  s: number,
  w: number,
  a: number[],
  y0: number,
  d0: number,
  y1: number,
  d1: number,
) {
  const f = P.frame(s),
    h = y1 - y0,
    r = d1 - d0,
    l = Math.hypot(h, r),
    N = [(f.n[0] * h) / l, r / l, (f.n[1] * h) / l],
    point = (u: number, k: number, e: number) => {
      const q = place(f, u, -(d0 + r * k));
      return [q[0] + N[0] * e, y0 + h * k + N[1] * e, q[1] + N[2] * e];
    };
  for (const [e, g, m, c] of [
    [0.05, 0.12, 'uni', ZINC],
    [0.1, 0, 'vitre0', NEUTRE],
  ] as [number, number, string, any][])
    K.quad(
      m,
      [
        point(-w / 2 - g, a[0] - g / l, e),
        point(w / 2 + g, a[0] - g / l, e),
        point(w / 2 + g, a[1] + g / l, e),
        point(-w / 2 - g, a[1] + g / l, e),
      ],
      N,
      [
        [0, 0],
        [1, 0],
        [1, 0.5],
        [0, 0.5],
      ],
      c,
    );
}

/** Hauteurs du palais : arcades, premier et deuxième étages, entablement. */
export const RDC = 6.4,
  ET1 = 5,
  ET2 = 3.9,
  FR = 1,
  HP = RDC + ET1 + ET2 + FR; // arcades, deux étages, entablement
/** Positions ouest-est des ailes, des pavillons et du centre. */
export const X = [-6.4, 8.3, 52.1, 69.8, 113.4, 127.9],
  /** Positions nord-sud : façade, fond de galerie, arrière… */
  ZN = 181,
  ZA = 192.3,
  ZC = 190.6,
  ZG = 196.2,
  ZS = 208.4,
  ZP = 209.5,
  PAS = [58.65, 63.25]; // passage central
/** Les deux étages du palais, avec leurs ouvertures. */
export function etages(premier?: Etage['op'], second?: Etage['op']): Etage[] {
  return [
    { h: ET1, m: 'tuf', c: OCRE, op: premier },
    { h: ET2, m: 'tuf', c: OCRE, op: second },
    { h: FR, m: 'uni', c: CLAIR },
  ];
}
export const F1 = { w: 1.55, h: 3.4, y: 0.35, rail: 1, sill: 0, key: 1, r: 0.2, fc: CLAIR },
  F2 = { w: 1.45, h: 2.2, y: 0.7, fc: CLAIR };
export const corniche = (K: Kit, contour: Point[]) => {
  K.band(contour, RDC - 0.32, 0.34, 0.28, 'uni', CLAIR);
  K.band(contour, HP - FR - 0.1, 0.16, 0.14, 'uni', CLAIR);
  K.band(contour, HP - 0.3, 0.36, 0.6, 'uni', CLAIR);
};
export const denticules = (K: Kit, P: Path) => {
  const f = P.frame(P.L / 2),
    n = Math.round(P.L / 1.05);
  for (let i = 0; i < n; i++)
    K.box(f, 0.42, 0.26, 0.34, -P.L / 2 + ((i + 0.5) * P.L) / n, HP - 0.56, 0.16, 'uni', CLAIR);
};
export const pilastre = (K: Kit, repere: Repere, u: number = 0, w: number = 0.7) => {
  K.box(repere, w, ET1 + ET2 - 0.5, 0.26, u, RDC + 0.25, 0.1, 'uni', CLAIR);
  K.box(repere, w + 0.26, 0.3, 0.4, u, RDC, 0.12, 'uni', CLAIR);
  K.box(repere, w + 0.3, 0.46, 0.46, u, HP - FR - 0.5, 0.12, 'uni', CLAIR);
};
