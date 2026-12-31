/**
 * Les toits d'un bâtiment ordinaire : pans d'ardoise, lucarnes, cheminées, ou toit plat.
 */
import * as THREE from 'three';
import { lin, vec2 } from './outils.js';
import type { Point } from '../commun/types.js';
import type { PartageBuilding } from './batiments.js';

/** Un pan de toit, ou un pignon vertical, avec ses lucarnes. */
export function panDeToit({
  ville,
  f,
  v,
  hauteur,
  pente,
  cx,
  cz,
  teinte,
  B,
  teinteToit,
  eglise,
  recul,
  batiment,
  R,
  surMesure,
  grand,
}: PartageBuilding) {
  let q = f.map((i) => v[i]);
  if (q.length < 3) return;

  // Bas du pan : les sommets posés sur le mur. Il donne la direction de l'égout.
  const base = q.filter((p) => p[2] < 0.02);
  const y = (p: number[]) => hauteur + p[2] * pente;
  const e = base.length > 1 ? [base[0], base[base.length - 1]] : [q[0], q[1]];
  let ex = e[1][0] - e[0][0],
    ez = e[1][1] - e[0][1];
  const el = Math.hypot(ex, ez) || 1;
  ex /= el;
  ez /= el;
  const P = q.map((p) => new THREE.Vector3(p[0], y(p), p[1]));
  const nn = new THREE.Vector3();
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      c = P[(i + 1) % P.length];
    nn.x += (a.y - c.y) * (a.z + c.z);
    nn.y += (a.z - c.z) * (a.x + c.x);
    nn.z += (a.x - c.x) * (a.y + c.y);
  }

  // La normale est la somme des produits en croix des côtés (méthode de Newell).
  nn.normalize();
  if (nn.y < 0) nn.negate();
  if (nn.y < 0.06) {
    // pignon vertical
    const W = ville.buf(cx, cz, 'trim'),
      gx = nn.x,
      gz = nn.z;
    const s = q.map((p) => W.v(p[0], y(p), p[1], gx, 0, gz, p[0] / 4, p[2] / 4, teinte));
    for (const o of [
      [0, 1, 2],
      [0, 2, 1],
    ])
      W.i.push(...o.map((i) => s[i]));
    return;
  }
  const tri = THREE.ShapeUtils.triangulateShape(
      q.map((p) => vec2(p[0], p[1])),
      [],
    ),
    s0 = Math.hypot(1, pente);
  const s = q.map((p) =>
    B.v(p[0], y(p), p[1], nn.x, nn.y, nn.z, (p[0] * ex + p[1] * ez) / 4, (p[2] * s0) / 4, teinteToit),
  );
  for (const t of tri) {
    const [a, c, d] = t.map((i) => q[i]);
    // Signe de l'aire : tourne chaque triangle vers le ciel, sinon il serait invisible.
    const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
    const o = cr < 0 ? t : [t[0], t[2], t[1]];
    B.i.push(...o.map((i) => s[i]));
  }
  // lucarnes
  if (!eglise && base.length > 1 && el > 5 && recul > 2.6 && batiment.l > 2 && R() < 0.8) {
    const nd = Math.min(5, Math.floor(el / 4.2));
    const hx = -ez,
      hz = ex;
    const mid = q.reduce((a, p): Point => [a[0] + p[0] / q.length, a[1] + p[1] / q.length], [0, 0]);
    const sgn = (mid[0] - e[0][0]) * hx + (mid[1] - e[0][1]) * hz > 0 ? 1 : -1;
    for (let i = 0; i < nd; i++) {
      const t = ((i + 0.5) / nd) * el,
        x = e[0][0] + ex * t + hx * sgn * 0.55,
        z = e[0][1] + ez * t + hz * sgn * 0.55;
      ville.dormer(
        cx,
        cz,
        x,
        z,
        hx * sgn,
        hz * sgn,
        hauteur + 0.5 * pente,
        surMesure ? surMesure.dorm : 1.05 + (grand ? 0.5 : 0),
        teinte,
      );
    }
  }
}

/** Les cheminées, posées sur les sommets du toit. */
export function cheminees({ ville, v, recul, eglise, batiment, R, cx, cz, hauteur, pente }: PartageBuilding) {
  // cheminées
  const sommets = v.filter((p) => p[2] > recul * 0.7);
  if (!eglise && sommets.length)
    for (let i = 0; i < (batiment.l > 2 ? 2 : 1); i++) {
      const p = sommets[(R() * sommets.length) | 0];
      ville.box(
        cx,
        cz,
        'trim',
        p[0],
        hauteur + p[2] * pente + 0.7,
        p[1],
        0.9 + R() * 0.5,
        2.3,
        0.8,
        R() * 3,
        lin('#e2734a'),
      );
      ville.box(cx, cz, 'trim', p[0], hauteur + p[2] * pente + 1.9, p[1], 1.35, 0.3, 1.15, 0, lin('#ffe6b8'));
    }
}

/** Toit plat, avec un local technique sur les grands immeubles. */
export function toitPlat({ ville, cx, cz, batiment, hauteur, teinte }: PartageBuilding) {
  const B = ville.buf(cx, cz, 'flatroof'),
    pts = [...batiment.r, ...batiment.hr.flat()],
    tri = THREE.ShapeUtils.triangulateShape(
      batiment.r.map((p) => vec2(...p)),
      batiment.hr.map((h) => h.map((p) => vec2(...p))),
    );
  const s = pts.map((p) => B.v(p[0], hauteur - 0.25, p[1], 0, 1, 0, p[0] / 3, p[1] / 3, [1, 1, 1]));
  for (const t of tri) {
    const [a, c, d] = t.map((i) => pts[i]);
    const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
    B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => s[i]));
  }
  batiment.top = hauteur;
  if (batiment.l > 3)
    ville.box(
      cx,
      cz,
      'trim',
      batiment.r[0][0] * 0.3 + cx * 0.7,
      hauteur + 0.9,
      batiment.r[0][1] * 0.3 + cz * 0.7,
      3,
      2.4,
      3,
      0,
      teinte,
    );
}
