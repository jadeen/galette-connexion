/**
 * Le contour d'un bâtiment vu du ciel, et son découpage en façades (Path).
 */
import * as THREE from 'three';
import type { Couleur, Teinte, Point, Repere } from '../commun/types.js';

export const vec2 = (p: number[]): THREE.Vector2 => new THREE.Vector2(p[0], p[1]);

/** Couleur CSS → teinte, éclaircie ou assombrie par k. */
export const rvb = (couleur: Couleur, force: number = 1): Teinte => {
  const c = new THREE.Color(couleur);
  return [c.r * force, c.g * force, c.b * force];
};
export const BLANC = [1, 1, 1],
  TUF = rvb('#efe4cd'),
  GRANIT = rvb('#ffffff'),
  FER = rvb('#7d9a98'),
  NOIR = rvb('#1b1e22'),
  PIERRE = rvb('#e2d3b4');

/** Une façade vue du ciel : une ligne que l'on parcourt en mètres. */
export class Path {
  /** Points de la ligne. */
  p: Point[];
  /** Distance de chaque point depuis le début. */
  c: number[];
  /** Longueur totale. */
  L: number;

  constructor(points: Point[]) {
    this.p = points;
    this.c = [0];
    for (let i = 1; i < points.length; i++)
      this.c.push(
        this.c[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
      );
    this.L = this.c.at(-1);
  }
  /** Point situé à s mètres du début. */
  at(s: number): Point {
    let i = 1;
    while (i < this.p.length - 1 && this.c[i] < s) i++;
    const a = this.p[i - 1],
      b = this.p[i],
      t = (s - this.c[i - 1]) / (this.c[i] - this.c[i - 1]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  /** Repère de façade à s mètres du début. */
  frame(s: number, ecart: number = 0.3): Repere {
    const a = this.at(Math.max(0, s - ecart)),
      b = this.at(Math.min(this.L, s + ecart)),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      t: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return { o: this.at(s), t, n: [-t[1], t[0]] };
  }
}

// coupe un contour fermé en façades, aux angles de plus de 25°
export function paths(contour: Point[]): Path[] {
  const n = contour.length,
    direction = (i: number) => {
      const a = contour[i % n],
        b = contour[(i + 1) % n];
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    },
    angles: number[] = [];
  for (let i = 0; i < n; i++) {
    const q = direction(i) - direction(i + n - 1);
    if (Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > 0.43) angles.push(i);
  }
  return angles.map((s, k) => {
    const e = angles[(k + 1) % angles.length] + (k + 1 == angles.length ? n : 0),
      o = [];
    for (let i = s; i <= e; i++) o.push(contour[i % n]);
    return new Path(o);
  });
}

// décale un contour fermé vers l'extérieur
export const decale = (contour: Point[], distance: number): Point[] =>
  contour.map((p, i): Point => {
    const n = contour.length,
      a = contour[(i + n - 1) % n],
      b = contour[(i + 1) % n],
      l1 = Math.hypot(p[0] - a[0], p[1] - a[1]),
      l2 = Math.hypot(b[0] - p[0], b[1] - p[1]),
      n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1],
      n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2],
      k = Math.max(0.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + ((n1[0] + n2[0]) / k) * distance, p[1] + ((n1[1] + n2[1]) / k) * distance];
  });
export const rect = (x0: number, z0: number, x1: number, z1: number): Point[] => [
  [x0, z1],
  [x1, z1],
  [x1, z0],
  [x0, z0],
];

// contour d'une ouverture (r : flèche de l'arc) et le même élargi de b
export function contour(
  largeur: number,
  hauteur: number,
  y: number,
  fleche: number,
  bord: number = 0,
): Point[] {
  const x = largeur / 2,
    o: Point[] = [
      [-x - bord, y],
      [x + bord, y],
    ];
  if (!fleche) return [...o, [x + bord, y + hauteur + bord], [-x - bord, y + hauteur + bord] as Point];
  const R = (x * x + fleche * fleche) / (2 * fleche),
    cy = y + hauteur - R,
    a0 = Math.atan2(y + hauteur - fleche - cy, x),
    n = 10;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((Math.PI - 2 * a0) * i) / n;
    o.push([Math.cos(a) * (R + bord), cy + Math.sin(a) * (R + bord)]);
  }
  return o;
}
