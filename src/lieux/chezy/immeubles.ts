/**
 * Les façades du boulevard de Chézy et de la rue de Dinan : un style par fonction.
 */
import * as THREE from 'three';
import { decale, paths, Path, rvb } from '../contours.js';
import {
  ARD,
  visible,
  CLAIR,
  SOMBRE,
  GRIS,
  BLANC,
  TURQ,
  TUFFEAU,
  centre,
  RES,
  SABLE,
  BRIQUE,
  CREME,
} from './plan.js';
import type { Point, Teinte } from '../../commun/types.js';
import type { Kit } from '../kit.js';
import type { City } from '../../ville/ville.js';

// contour sans les petits décrochements, pour les toits
function simple(contour: Point[]): Point[] {
  contour = contour.slice();
  for (let ok = false; !ok && contour.length > 4;) {
    ok = true;
    for (let i = 0; i < contour.length; i++) {
      const n = contour.length,
        a = contour[(i + n - 1) % n],
        p = contour[i],
        b = contour[(i + 1) % n],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        h = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l;
      if (h < 0.9 || Math.hypot(p[0] - a[0], p[1] - a[1]) < 1.2) {
        contour.splice(i, 1);
        ok = false;
        break;
      }
    }
  }
  return contour;
}
function comble(
  K: Kit,
  city: City,
  contour: Point[],
  haut: number,
  [d, h]: number[],
  pas: number,
  teinte: Teinte,
  lucarnes: any = true,
) {
  // toit brisé en ardoise, avec lucarnes
  const r = simple(contour);
  K.band(contour, haut - 0.25, 0.3, 0.28, 'uni', teinte);
  K.slope(decale(r, 0.1), haut, decale(r, -d), haut + h, 'slate');
  K.cap(decale(r, -d), haut + h, 'zinc', [], ARD);
  K.band(decale(r, -d), haut + h - 0.05, 0.14, 0.1, 'uni', ARD);
  if (!lucarnes) return;
  for (const P of paths(r)) {
    const n = Math.max(1, Math.round(P.L / pas));
    if (P.L < 3) continue;
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) * P.L) / n,
        f = P.frame(s);
      if (visible(city, P, s))
        city.dormer(
          K.cx,
          K.cz,
          f.o[0] - f.n[0] * 0.12,
          f.o[1] - f.n[1] * 0.12,
          -f.n[0],
          -f.n[1],
          haut + 0.3,
          1.35,
          teinte,
        );
    }
  }
}

/** Moulure horizontale sur une seule façade. */
const filet = (K: Kit, P: Path, h: number, d: number, y: number, o: number, teinte: Teinte) => {
  for (let i = 1; i < P.p.length; i++) {
    const q = new Path([P.p[i - 1], P.p[i]]);
    K.box(q.frame(q.L / 2), q.L + 0.04, h, d, 0, y, o, 'uni', teinte);
  }
}; // moulure qui suit la façade
/** Résidence des années 1980 : enduit clair, loggias, toit brisé. */
export function residence(K: Kit, city: City, contour: Point[], style: any) {
  const F = { f: 0.1, fc: CLAIR };
  for (const P of paths(contour)) {
    const n = P.L < 2 ? 0 : Math.max(1, Math.round(P.L / style.pas)),
      bw = P.L / Math.max(1, n),
      vis = Array.from({ length: n }, (_, i) => visible(city, P, (i + 0.5) * bw)),
      door = n >> 1,
      loggia = (i: number) => style.loggia && n > 3 && i % style.loggia == 1;
    K.facade(P, n, [
      {
        h: style.ga,
        m: 'uni',
        c: style.base,
        op: (i) =>
          !vis[i]
            ? null
            : style.vitrine
              ? { w: bw - 0.5, h: 2.7, y: 0.15, d: 0.25, ...F, fc: SOMBRE }
              : i == door && n > 2
                ? { w: 1.6, h: 2.5, y: 0.05, d: 0.8, g: 'porte', ...F }
                : i % 2
                  ? { w: 1.2, h: 1.1, y: 1.3, ...F }
                  : null,
      },
      ...Array.from({ length: style.n }, (_, e) => ({
        h: style.fh,
        m: 'uni',
        c: style.c,
        op: (i: number) =>
          !vis[i]
            ? null
            : loggia(i)
              ? { w: Math.min(2.4, bw - 0.4), h: 2.3, y: 0.2, d: 1.1, sill: 0, ...F, fc: style.c }
              : style.balcon && i % style.balcon == 1
                ? { w: 1.4, h: 2.1, y: 0.2, rail: 1, sill: 0, ...F }
                : { w: i % 3 == 2 ? 0.85 : 1.3, h: 1.45, y: 0.85, ...F },
      })),
      { h: 0.3, m: 'uni', c: style.c },
    ]);
    if (!n) continue;
    filet(K, P, 0.12, 0.08, style.ga - 0.06, 0.03, CLAIR);
    if (style.base == CLAIR) for (const y of [0.8, 1.6, 2.4]) filet(K, P, 0.035, 0.03, y, 0, GRIS);
    for (let i = 0; i < n; i++) {
      if (!vis[i]) continue;
      const g = P.frame((i + 0.5) * bw);
      if (loggia(i))
        for (let e = 0; e < style.n; e++)
          K.box(g, Math.min(2.5, bw - 0.3), 0.95, 0.1, 0, style.ga + e * style.fh + 0.1, 0.1, 'uni', CLAIR);
      else if (style.balcon && i % style.balcon == 1)
        for (let e = 0; e < style.n; e++)
          K.box(g, 1.9, 0.14, 0.5, 0, style.ga + e * style.fh + 0.06, 0.2, 'uni', CLAIR);
      else if (style.volets)
        for (let e = 0; e < style.n; e++)
          if (i % 3 != 2)
            for (const q of [-1, 1])
              K.box(g, 0.5, 1.5, 0.05, q * 0.98, style.ga + e * style.fh + 0.82, 0.03, 'uni', BLANC);
    }
    if (style.arc && P.L > 9 && P.frame(P.L / 2).n[0] < -0.5) {
      const w = 4.4,
        g = P.frame(P.L * 0.42);
      K.fronton(g, w, 2, 0.5, 0, style.H - 0.05, -0.25, 'uni', CLAIR, true);
      K.box(g, w, 1.4, 0.3, 0, style.H - 1.4, 0.02, 'uni', CLAIR);
    }
  }
  if (style.toit) comble(K, city, contour, style.H, style.toit, style.pas * 1.25, CLAIR);
  else {
    K.band(contour, style.H - 0.2, 0.5, 0.12, 'uni', CLAIR);
    K.cap(contour, style.H + 0.05, 'uni', [], GRIS);
  }
  if (style.bow) {
    const [x, z] = style.bow;
    K.cyl(x, z, 1.75, 1.75, style.ga, 0.5, 'uni', CLAIR, 20);
    for (let e = 0; e <= style.n; e++) {
      const y = style.ga + 0.5 + e * style.fh;
      K.cyl(x, z, 1.62, 1.62, y, style.fh - 0.55, 'uni', TURQ, 10);
      for (let i = 0; i < 10; i++) {
        const a = ((i + 0.5) / 10) * Math.PI * 2,
          n: Point = [Math.sin(a), Math.cos(a)];
        K.box(
          { o: [x, z], t: [n[1], -n[0]], n },
          0.82,
          style.fh - 0.85,
          0.06,
          0,
          y + 0.15,
          1.56,
          'vitre0',
          [1, 1, 1],
        );
      }
      K.cyl(x, z, 1.75, 1.75, y + style.fh - 0.55, 0.55, 'uni', CLAIR, 20);
    }
    K.cyl(x, z, 1.8, 0.9, style.ga + 0.5 + (style.n + 1) * style.fh, 0.7, 'zinc', ARD, 20);
  }
}
export function hotel(K: Kit, city: City, contour: Point[], style: any) {
  // cinq travées, baies cintrées au rez-de-chaussée
  const T = { fc: TUFFEAU, fm: 'uni' };
  for (const P of paths(contour)) {
    const f = P.frame(P.L / 2),
      rue = f.n[0] < -0.7,
      n = rue ? 5 : 3,
      bw = P.L / n,
      donne = (i: number) => visible(city, P, (i + 0.5) * bw);
    K.facade(P, n, [
      { h: 0.6, m: 'granit' },
      {
        h: 3.9,
        m: 'tuf',
        op: (i) =>
          !donne(i)
            ? null
            : rue && i == 2
              ? { w: 1.5, h: 3.1, y: 0.02, r: 0.7, key: 1, g: 'porte', ...T }
              : rue || i == 1
                ? { w: 1.35, h: 2.7, y: 0.5, r: 0.65, key: 1, ...T }
                : null,
      },
      {
        h: 4.5,
        m: 'tuf',
        op: (i) =>
          donne(i) && (rue || i == 1) ? { w: 1.25, h: 2.7, y: 0.6, r: 0.2, key: 1, rail: 0.9, ...T } : null,
      },
    ]);
    K.box(f, P.L + 0.3, 0.26, 0.3, 0, 4.4, 0.08, 'uni', TUFFEAU);
    K.box(f, P.L + 0.3, 0.2, 0.24, 0, 8.3, 0.06, 'uni', TUFFEAU);
    if (rue) {
      K.box(f, 4.2, 0.2, 0.9, 0, 4.86, 0.4, 'uni', TUFFEAU);
      K.box(f, 4.2, 1, 0.08, 0, 5.05, 0.82, 'grille', [0.35, 0.38, 0.4]);
      K.fronton(P.frame(P.L / 2), 2.6, 1.1, 0.4, 0, 11.6, -0.55, 'uni', TUFFEAU, true);
    }
  }
  comble(K, city, contour, style.H, [1.2, 3], 3, TUFFEAU);
  const m = centre(contour);
  for (const p of [contour[0], contour[2]])
    K.box(
      { o: [p[0] * 0.8 + m[0] * 0.2, p[1] * 0.8 + m[1] * 0.2], t: [1, 0], n: [0, 1] },
      1.6,
      2.4,
      0.8,
      0,
      11.4,
      0,
      'uni',
      TUFFEAU,
    );
}
export function rangee(K: Kit, city: City, contour: Point[], style: any, batiment: any) {
  // trois maisons sur la même parcelle
  const mix = (a: Point, c: Point, t: number): Point => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t],
    A: Point = [-519.1, -220.2],
    B: Point = [-526.4, -244.2],
    I: Point = [-509.8, -223.3],
    J: Point = [-515, -239.6],
    T = { fc: TUFFEAU, fm: 'uni' };
  const bloc = (t0: number, t1: number) =>
      [mix(I, J, t0), mix(A, B, t0), mix(A, B, t1), mix(I, J, t1)].reverse(),
    ouest = (P: Path) => P.frame(P.L / 2).n[0] < -0.7;
  for (const [r, n, w, h, H] of [
    [bloc(0, 0.36), 2, 1.5, 3.2, 5.4],
    [bloc(0.36, 0.62), 2, 1.1, 2.3, 4.6],
  ] as [Point[], number, number, number, number][]) {
    for (const P of paths(r)) {
      K.facade(P, ouest(P) ? n : 0, [
        { h: 0.5, m: 'granit' },
        {
          h: H - 0.5,
          m: 'tuf',
          op: (i) =>
            n == 2 && H < 5 && i
              ? { w: 1.9, h: 2.5, y: 0, r: 0.6, g: 'porte', ...T }
              : { w, h, y: 0.5, r: 0.3, key: 1, ...T },
        },
      ]);
      if (ouest(P)) K.box(P.frame(P.L / 2), P.L, 0.2, 0.2, 0, H - 0.5, 0.06, 'uni', TUFFEAU);
    }
    comble(K, city, r, H, [1.1, 2.7], 3.4, TUFFEAU);
  }
  const i0 = batiment.r.findIndex((p: number[]) => p[0] == B[0]),
    rest = [];
  for (let i = i0; i < batiment.r.length; i++) rest.push(batiment.r[i]);
  for (let i = 0; i < batiment.r.length; i++) {
    rest.push(batiment.r[i]);
    if (batiment.r[i][0] == J[0]) break;
  }
  const r3 = [...rest, mix(I, J, 0.62), mix(A, B, 0.62)].reverse();
  residence(K, city, r3, { ...RES, n: 2, ga: 3.2, fh: 2.7, H: style.H, c: SABLE, balcon: 4, toit: null });
  comble(K, city, r3, style.H, [1.1, 2.6], 3.8, SABLE);
}
export function maisonCreme(K: Kit, city: City, contour: Point[]) {
  // façade crème à fronton courbe et balcons de fer
  const T = { fc: CLAIR, fm: 'uni' };
  for (const P of paths(contour)) {
    const f = P.frame(P.L / 2),
      rue = f.n[0] < -0.7,
      n = 3,
      bw = P.L / n,
      donne = (i: number) => visible(city, P, (i + 0.5) * bw),
      op = (h: number) => (i: number) =>
        !donne(i)
          ? null
          : rue && i == 1
            ? { w: 0.9, h: h - 0.3, y: 0.6, r: 0.4, key: 1, ...T }
            : { w: 1.15, h, y: 0.4, rail: rue ? 1 : 0, sill: 0, ...T };
    K.facade(P, n, [
      { h: 1, m: 'granit' },
      {
        h: 3,
        m: 'uni',
        c: SABLE,
        op: (i) => (rue && i == 1 ? { w: 1.2, h: 2.6, y: 0, g: 'porte', ped: 1, ...T } : op(2.3)(i)),
      },
      { h: 3.2, m: 'uni', c: SABLE, op: op(2.3) },
      { h: 3.2, m: 'uni', c: SABLE, op: op(2.2) },
    ]);
    for (const y of [4, 7.2, 10.2]) K.box(f, P.L + 0.1, 0.2, 0.2, 0, y - 0.1, 0.06, 'uni', CLAIR);
    if (rue) {
      K.fronton(f, 4.3, 1.5, 0.5, 0, 10.3, -0.3, 'uni', SABLE, true);
      K.put(
        'vitre0',
        new THREE.CylinderGeometry(0.45, 0.45, 0.1, 20)
          .rotateX(Math.PI / 2)
          .rotateY(Math.atan2(f.n[0], f.n[1]))
          .translate(f.o[0] + f.n[0] * 0.22, 10.95, f.o[1] + f.n[1] * 0.22),
      );
      for (const y of [4.2, 7.4])
        for (const u of [-bw, bw]) {
          K.box(f, 2.3, 0.18, 0.75, u, y, 0.35, 'uni', CLAIR);
          K.box(f, 2.3, 0.95, 0.06, u, y + 0.18, 0.7, 'grille', [0.3, 0.3, 0.32]);
        }
    }
  }
  K.band(contour, 10.2, 0.25, 0.3, 'uni', CLAIR);
}
export function polychrome(K: Kit, city: City, contour: Point[]) {
  // enduit ocre, chaînages de brique, soubassement rayé
  const T = { fc: BRIQUE, fm: 'uni', f: 0.26 },
    m = Math.max(...paths(contour).map((P) => P.L)) > 12;
  for (const P of paths(contour)) {
    const f = P.frame(P.L / 2),
      n = Math.max(1, Math.round(P.L / 2.9)),
      bw = P.L / n,
      donne = (i: number) => visible(city, P, (i + 0.5) * bw),
      rue = f.n[0] < -0.7,
      c = n >> 1;
    K.facade(P, n, [
      { h: 0.8, m: 'granit' },
      {
        h: 3.2,
        m: 'raye',
        op: (i) =>
          !donne(i)
            ? null
            : rue && i == c
              ? { w: 1.2, h: 2.7, y: 0, g: 'porte', ...T }
              : { w: 1.15, h: 2.1, y: 0.5, rail: 0.5, ...T },
      },
      ...[3.2, 3.2].map((h) => ({
        h,
        m: 'uni',
        c: rvb('#cdb58a'),
        op: (i: number) =>
          donne(i) ? { w: 1.1, h: 2, y: 0.7, r: rue && i == c ? 0.4 : 0, key: 1, rail: 0.5, ...T } : null,
      })),
    ]);
    for (const y of [4, 10.2]) K.box(f, P.L, 0.24, 0.2, 0, y - 0.1, 0.06, 'uni', CLAIR);
    if (rue && m) {
      K.box(f, 1.9, 2, 0.5, 0, 10.3, -0.2, 'uni', BRIQUE);
      K.box(f, 1, 1.4, 0.1, 0, 10.6, 0.06, 'vitre1', [1, 1, 1]);
      K.fronton(f, 2.4, 0.6, 0.6, 0, 12.3, -0.4, 'uni', CLAIR);
    }
  }
  K.band(contour, 10.2, 0.25, 0.32, 'uni', CLAIR);
}
export function panneaux(K: Kit, city: City) {
  // résidence contemporaine : grands panneaux crème et loggias sombres
  const ring: Point[] = [
      [-541.1, -352.3],
      [-552.1, -351.5],
      [-549.9, -363.5],
      [-547, -375.7],
      [-543.4, -384.6],
      [-535.8, -403.6],
      [-530.7, -414.9],
      [-520.9, -410.5],
      [-527, -393.6],
      [-534.4, -374.3],
      [-538.4, -359],
    ].reverse() as Point[],
    T = { f: 0.06, fc: TURQ, sill: 0 };
  for (const P of paths(ring)) {
    const n = Math.max(1, Math.round(P.L / 3.6)),
      bw = P.L / n,
      donne = (i: number) => visible(city, P, (i + 0.5) * bw),
      rue = P.frame(P.L / 2).n[0] < -0.7;
    K.facade(P, n, [
      { h: 1, m: 'uni', c: SABLE },
      {
        h: 2.3,
        m: 'uni',
        c: CLAIR,
        op: (i) =>
          donne(i)
            ? i % 4 == 2
              ? { w: 1.5, h: 2.1, y: 0, g: 'uni', gc: TURQ, ...T }
              : { w: 1.3, h: 1.4, y: 0.4, ...T }
            : null,
      },
      ...[0, 1, 2].map(() => ({
        h: 2.9,
        m: 'uni',
        c: CREME,
        op: (i: number) =>
          !donne(i)
            ? null
            : i % 2
              ? { w: Math.min(3, bw - 0.3), h: 2.5, y: 0.15, d: 1, f: 0.05, fc: SOMBRE, sill: 0 }
              : rue
                ? null
                : { w: 1.2, h: 1.4, y: 0.8, ...T },
      })),
    ]);
    for (let i = 0; i < n; i++) {
      if (!donne(i)) continue;
      const f = P.frame((i + 0.5) * bw);
      if (i % 2)
        for (let e = 0; e < 3; e++)
          K.box(f, Math.min(3, bw - 0.3), 0.95, 0.08, 0, 3.4 + e * 2.9, -0.02, 'uni', SOMBRE);
      else if (rue) K.box(f, bw * 0.96, 8.5, 0.28, 0, 3.4, 0.16, 'uni', CREME);
      if (rue && i % 4 == 2) {
        K.cyl(f.o[0] - f.n[0] * 1.2, f.o[1] - f.n[1] * 1.2, 1.35, 1.35, 12, 2.6, 'vitre0', [0.7, 1, 1], 18);
        K.cyl(f.o[0] - f.n[0] * 1.2, f.o[1] - f.n[1] * 1.2, 1.6, 1.4, 14.5, 0.4, 'uni', ARD, 18);
      }
    }
  }
  const r = decale(ring, -1.6);
  K.cap(ring, 12, 'uni', [], GRIS);
  K.band(ring, 11.8, 0.3, 0.1, 'uni', CLAIR);
  for (const P of paths(r))
    K.facade(
      P,
      Math.round(P.L / 3),
      [{ h: 2.3, m: 'uni', c: CLAIR, op: () => ({ w: 1.8, h: 1.7, y: 0.3, ...T }) }],
      12,
    );
  K.band(r, 14.2, 0.3, 0.9, 'uni', ARD);
  K.cap(decale(r, 0.1), 14.5, 'zinc', [], ARD);
}
export function moellons(K: Kit, city: City, contour: Point[], style: any) {
  // maison de schiste, encadrements de brique
  const T = { fc: BRIQUE, fm: 'uni', f: 0.2 };
  let porte = 0;
  for (const P of paths(contour)) {
    const n = Math.max(1, Math.round(P.L / 3)),
      bw = P.L / n,
      donne = (i: number) => visible(city, P, (i + 0.5) * bw),
      rue = P.frame(P.L / 2).n[0] < -0.5;
    K.facade(P, P.L < 2 ? 0 : n, [
      {
        h: 3.1,
        m: 'schiste',
        op: (i) =>
          !donne(i)
            ? null
            : rue && !porte && (porte = 1)
              ? { w: 1.05, h: 2.3, y: 0.1, g: 'porte', ...T }
              : { w: 1.1, h: 1.5, y: 1, ...T },
      },
      { h: style.H - 3.1, m: 'schiste', op: (i) => (donne(i) ? { w: 1.05, h: 1.5, y: 0.7, ...T } : null) },
    ]);
  }
  K.band(contour, style.H - 0.2, 0.24, 0.3, 'uni', CLAIR);
}
