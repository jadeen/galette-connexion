/**
 * Les immeubles autour de la place : un style par fonction.
 */
import { visible, place, BLANC, SOMBRE, balcon, CLAIR, cheminee, BRIQUE, PALE, ROUGE } from './outils.js';
import { rvb, paths } from '../contours.js';
import type { City } from '../../ville/ville.js';
import type { Path } from '../contours.js';
import type { Kit } from '../kit.js';
import type { Teinte, Point } from '../../commun/types.js';

// sous la galerie ou dans le passage, la caméra reste sous le plafond
export const abri = (city: City, x: number, z: number): number =>
  city.abris?.find((a) => x > a[0] && x < a[2] && z > a[1] && z < a[3])?.[4] ?? 99;

/** Direction dans laquelle regarde une façade. */
const rue = (P: Path) => {
  const f = P.frame(P.L / 2);
  return f.n;
};
function lucarnes(K: Kit, city: City, P: Path, haut: number, pas: number, w: number, teinte: Teinte) {
  const n = Math.max(1, Math.round(P.L / pas));
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) * P.L) / n,
      f = P.frame(s);
    if (visible(city, P, s))
      city.dormer(
        K.cx,
        K.cz,
        f.o[0] - f.n[0] * 0.3,
        f.o[1] - f.n[1] * 0.3,
        -f.n[0],
        -f.n[1],
        haut + 0.35,
        w,
        teinte,
      );
  }
}

// commerces : vitrines larges, bandeau et store
const TONS = ['#7d95ab', '#e9e4da', '#c9525a', '#3e4650', '#5f8f7e', '#d9a441', '#8a5a80'].map((h) => rvb(h));
function commerces(K: Kit, P: Path, n: number, h: number, ton?: Teinte) {
  const bw = P.L / n;
  for (let i = 0; i < n; i += 2) {
    const k = Math.min(2, n - i),
      c = ton || TONS[(K.R() * TONS.length) | 0],
      f = P.frame((i + k / 2) * bw);
    K.box(f, k * bw - 0.15, 0.6, 0.22, 0, h - 0.75, 0.12, 'uni', c);
    if (!ton && K.R() < 0.45) {
      const w = k * bw - 0.5,
        a = place(f, -w / 2, 0.1),
        b = place(f, w / 2, 0.1),
        d = place(f, w / 2, 1.3),
        e = place(f, -w / 2, 1.3);
      for (const s of [1, -1])
        K.quad(
          'uni',
          [
            [e[0], h - 1.35, e[1]],
            [d[0], h - 1.35, d[1]],
            [b[0], h - 0.8, b[1]],
            [a[0], h - 0.8, a[1]],
          ],
          [f.n[0] * 0.4 * s, 0.9 * s, f.n[1] * 0.4 * s],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          c,
        );
    }
  }
}

/** Hauteur d'un étage des immeubles des années 1950. */
export const FB = 2.85;
export function reconstruction(K: Kit, city: City, contour: Point[], style: any) {
  // immeuble des années 1950 : trame régulière, balcons à chaque fenêtre
  for (const P of paths(contour)) {
    const sud = rue(P)[1] > 0.6 && P.L > 4,
      n = P.L < 2 ? 0 : Math.max(1, Math.round(P.L / 2.95)),
      bw = P.L / Math.max(1, n),
      donne = (i: number) => visible(city, P, (i + 0.5) * bw),
      T = { f: 0.1, fc: BLANC };
    K.facade(P, n, [
      {
        h: 3.7,
        m: 'uni',
        c: sud ? BLANC : style.c,
        op: (i) =>
          !donne(i)
            ? null
            : sud
              ? { w: bw - 0.4, h: 2.65, y: 0.2, d: 0.3, f: 0.08, fc: SOMBRE }
              : { w: 1.3, h: 1.6, y: 1.2, ...T },
      },
      { h: 2.6, m: 'uni', c: style.c, op: (i) => (donne(i) ? { w: 1.65, h: 1.6, y: 0.6, ...T } : null) },
      ...Array.from({ length: style.n }, () => ({
        h: FB,
        m: 'uni',
        c: style.c,
        op: (i: number) =>
          donne(i) ? { w: 1.55, h: sud ? 2.25 : 1.5, y: sud ? 0.12 : 0.9, sill: sud ? 0 : 1, ...T } : null,
      })),
      { h: 0.35, m: 'uni', c: style.c },
    ]);
    if (!sud) continue;
    const f = P.frame(P.L / 2),
      H = 6.3 + style.n * FB;
    commerces(K, P, n, 3.8);
    K.box(f, P.L, 0.22, 0.9, 0, 3.7, 0.4, 'uni', style.dalle);
    K.box(f, P.L, 0.3, 0.75, 0, H + 0.15, 0.25, 'uni', style.dalle);
    for (let i = 0; i <= n; i++)
      K.box(
        P.frame(Math.max(0.2, Math.min(P.L - 0.2, i * bw))),
        style.lame,
        H - 3.8,
        0.3,
        0,
        3.9,
        0.12,
        'uni',
        style.clair,
      );
    for (let i = 0; i < n; i++)
      for (let e = 0; e < style.n; e++) {
        const g = P.frame((i + 0.5) * bw),
          y = 6.32 + e * FB;
        e
          ? balcon(K, g, 2, 0, y + 0.06, 0.62, style.dalle, style.fer)
          : i % 3 == 0 &&
            balcon(
              K,
              P.frame((Math.min(n, i + 3) * bw) / 2 + (i * bw) / 2),
              Math.min(3, n - i) * bw - 0.3,
              0,
              y + 0.06,
              0.7,
              style.dalle,
              style.fer,
            );
      }
    lucarnes(K, city, P, style.H, 2.95, 1.45, style.clair);
  }
  K.band(contour, style.H - 0.2, 0.2, 0.12, 'uni', style.dalle);
}
export function pierre(K: Kit, city: City, contour: Point[], style: any) {
  // immeuble du XIXe siècle : pierre de taille, balcons de fer filants
  const n0 = style.fl.length;
  for (const P of paths(contour)) {
    const n = P.L < 2 ? 0 : Math.max(1, Math.round(P.L / style.pas)),
      bw = P.L / Math.max(1, n),
      donne = (i: number) => visible(city, P, (i + 0.5) * bw),
      vu =
        n &&
        donne(n >> 1) &&
        P.L > 5 &&
        (rue(P)[1] > 0.6 ||
          (style.cotes || '').includes(
            rue(P)[0] > 0.6 ? 'e' : rue(P)[0] < -0.6 ? 'o' : rue(P)[1] < -0.6 ? 'n' : '-',
          )),
      T = { fc: style.cadre || CLAIR, fm: 'uni' };
    K.facade(P, n, [
      {
        h: style.ga,
        m: 'uni',
        c: vu ? style.boutique : style.c,
        op: (i) =>
          !donne(i)
            ? null
            : vu
              ? style.arcs
                ? {
                    w: bw - 0.9,
                    h: style.ga - 0.7,
                    y: 0.1,
                    r: (bw - 0.9) / 2 - 0.02,
                    d: 0.4,
                    f: 0.16,
                    fc: style.c,
                    key: 1,
                  }
                : { w: bw - 0.5, h: style.ga - 1.35, y: 0.35, d: 0.3, f: 0.1, fc: style.boutique }
              : { w: 1.1, h: 1.9, y: 1.1, ...T },
      },
      ...style.fl.map((h: number, e: number) => ({
        h,
        m: style.m || 'tuf',
        c: style.c,
        op: (i: number) =>
          donne(i)
            ? {
                w: 1.2,
                h: h - 0.95,
                y: 0.22,
                r: style.cintre ? 0.16 : 0,
                rail: vu && e == n0 - 1 ? 0.5 : 0,
                sill: 0,
                key: vu && e < 3 && style.cintre,
                ped: vu && style.ped && e == 1 ? 1 : 0,
                ...T,
              }
            : null,
      })),
      { h: 0.4, m: 'uni', c: style.c },
    ]);
    if (!vu) continue;
    const f = P.frame(P.L / 2);
    if (!style.arcs) commerces(K, P, n, style.ga, style.enseigne);
    let y = style.ga;
    style.fl.forEach((h: any, e: number) => {
      K.box(f, P.L, 0.2, 0.3, 0, y - 0.1, 0.08, 'uni', T.fc);
      if (style.filants.includes(e)) {
        balcon(K, f, P.L - 0.3, 0, y + 0.12, 0.8, T.fc);
        for (let i = 0; i <= n; i++)
          K.box(
            P.frame(Math.max(0.4, Math.min(P.L - 0.4, i * bw))),
            0.3,
            0.55,
            0.6,
            0,
            y - 0.65,
            0.3,
            'uni',
            T.fc,
          );
      } else if (e < n0 - 1)
        for (let i = 0; i < n; i++)
          if (donne(i)) balcon(K, P.frame((i + 0.5) * bw), 1.7, 0, y + 0.12, 0.42, T.fc);
      y += h;
    });
    if (style.chaines)
      for (const u of [0.4, P.L - 0.4])
        for (let k = 0; k < (style.H - style.ga) / 0.72 - 0.5; k++)
          K.box(P.frame(u), k % 2 ? 0.75 : 1, 0.56, 0.2, 0, style.ga + 0.1 + k * 0.72, 0.08, 'uni', T.fc);
    if (style.rise > 3) lucarnes(K, city, P, style.H, style.pas * 1.5, 1.2, CLAIR);
  }
  K.band(contour, style.H - 0.35, 0.35, 0.4, 'uni', style.cadre || CLAIR);
  if (style.brique) {
    const P = paths(contour).reduce((a, p) => (p.L > a.L ? p : a)),
      k = Math.round(P.L / 9);
    for (let i = 1; i < k; i++) {
      const q = place(P.frame((P.L * i) / k), 0, -3.5);
      cheminee(K, q[0], q[1], style.H + 1.5, 4.6, BRIQUE, 2, 0.8);
    }
  }
}
export function magasin(K: Kit, city: City, contour: Point[], style: any) {
  // grand magasin blanc, bannières rouges
  for (const P of paths(contour)) {
    const n = P.L < 2 ? 0 : Math.max(1, Math.round(P.L / 3.8)),
      bw = P.L / Math.max(1, n),
      donne = (i: number) => visible(city, P, (i + 0.5) * bw),
      vu = P.L > 8 && (rue(P)[1] > 0.5 || rue(P)[0] > 0.5),
      T = { f: 0.12, fc: BLANC };
    K.facade(P, n, [
      {
        h: 4.3,
        m: 'uni',
        c: PALE,
        op: (i) => (donne(i) ? { w: bw - 0.7, h: 3.2, y: 0.15, d: 0.3, f: 0.1, fc: SOMBRE } : null),
      },
      ...[3.1, 3.1, 3].map((h) => ({
        h,
        m: 'uni',
        c: BLANC,
        op: (i: number) => (donne(i) ? { w: bw - 1.5, h: 2.1, y: 0.5, ...T } : null),
      })),
      { h: 0.5, m: 'uni', c: BLANC },
    ]);
    if (!vu) continue;
    const f = P.frame(P.L / 2);
    K.box(f, P.L, 0.25, 1.2, 0, 4.2, 0.55, 'uni', SOMBRE);
    K.box(f, P.L, 0.35, 0.6, 0, 13.6, 0.2, 'uni', CLAIR);
    for (let i = 0; i <= n; i++) {
      const g = P.frame(Math.max(0.3, Math.min(P.L - 0.3, i * bw)));
      K.box(g, 0.55, 9, 0.3, 0, 4.5, 0.1, 'uni', CLAIR);
      if (i % 3 == 1 && i < n)
        K.box({ o: place(g, 0, 0.75), t: g.n, n: g.t }, 0.9, 5.2, 0.08, 0, 6.6, 0, 'uni', ROUGE);
    }
  }
  K.cap(contour, 13.4, 'uni', [], PALE);
}
