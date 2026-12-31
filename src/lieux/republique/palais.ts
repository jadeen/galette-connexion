/**
 * Le Palais du Commerce : ailes, pavillons et corps central.
 */
import * as THREE from 'three';
import { Kit } from '../kit.js';
import { Path, paths, decale, rvb } from '../contours.js';
import {
  ZA,
  ZS,
  ZG,
  GRES,
  RDC,
  etages,
  F1,
  F2,
  CLAIR,
  PIERRE,
  SOMBRE,
  rect,
  place,
  ET1,
  ET2,
  HP,
  FR,
  oculus,
  NOIR,
  pilastre,
  denticules,
  corniche,
  pan,
  ZINC,
  lucarne,
  chassis,
  cheminee,
  ZN,
  ZP,
  OCRE,
  X,
  ZC,
  PAS,
  NEUTRE,
} from './outils.js';
import type { City } from '../../ville/ville.js';
import type { Point, Point3, Teinte, Ouverture } from '../../commun/types.js';
import type { Repere } from '../../commun/types.js';

/** Aile du palais, avec sa galerie d'arcades où l'on peut marcher. */
function aile(K: Kit, city: City, x0: number, x1: number) {
  const n = 9,
    N = new Path([
      [x1, ZA],
      [x0, ZA],
    ]),
    S = new Path([
      [x0, ZS],
      [x1, ZS],
    ]),
    Q = new Path([
      [x0, ZA + 0.75],
      [x1, ZA + 0.75],
    ]),
    B = new Path([
      [x1, ZG],
      [x0, ZG],
    ]),
    bw = N.L / n,
    arc = { w: 3.5, h: 5.35, y: 0, r: 1.72, d: 0.75, f: 0.3, fm: 'granit', fc: GRES, key: 1, g: 'vide' };
  galerie({ K, N, n, arc, Q, B, x0, x1, city });
  colonnade({ n, N, bw, x1, K, x0, city });
  K.facade(S, n, [
    {
      h: RDC,
      m: 'granit',
      c: GRES,
      op: (i) =>
        i == 4
          ? { ...arc, w: 2.6, r: 1.28, h: 4.6, g: 'porte' }
          : { w: 2.4, h: 4.6, y: 0.6, r: 1.18, key: 1, fm: 'granit', fc: GRES },
    },
    ...etages(
      () => F1,
      () => F2,
    ),
  ]);
  for (let i = 1; i < n; i++) pilastre(K, S.frame(i * bw));
  denticules(K, N);
  corniche(K, rect(x0, ZA, x1, ZS));
  toitDeLAile({ N, S, K, n, bw, x0, x1 });
}

/** Ce que les étapes de aile se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageAile {
  K?: Kit;
  N?: Path;
  n?: 9;
  arc?: {
    w: number;
    h: number;
    y: number;
    r: number;
    d: number;
    f: number;
    fm: string;
    fc: number[];
    key: number;
    g: string;
  };
  Q?: Path;
  B?: Path;
  x0?: number;
  x1?: number;
  city?: City;
  bw?: number;
  S?: Path;
}

/** Les arcades ouvertes sur la place, la galerie et les vitrines du fond. */
function galerie({ K, N, n, arc, Q, B, x0, x1, city }: PartageAile) {
  // arcades ouvertes sur la place, galerie et vitrines du fond
  K.facade(N, n, [
    { h: RDC, m: 'granit', c: GRES, op: () => arc },
    ...etages(
      () => F1,
      () => F2,
    ),
  ]);
  K.facade(Q, n, [{ h: RDC, m: 'uni', c: GRES, op: () => ({ ...arc, d: 0, f: 0.12, key: 0, fm: 'uni' }) }]);
  K.facade(B, n, [
    {
      h: RDC,
      m: 'uni',
      c: CLAIR,
      op: (i) =>
        i % 3 == 1
          ? { w: 2.2, h: 3.9, y: 0.02, r: 0.9, d: 0.3, g: 'porte', fc: PIERRE, sill: 0 }
          : { w: 3.3, h: 4, y: 0.5, r: 0.7, d: 0.25, f: 0.16, fc: SOMBRE },
    },
  ]);
  K.cap(rect(x0, ZA, x1, ZG), RDC - 0.25, 'uni', [], CLAIR, -1);
  city.poly('_halle', rect(x0, ZA - 0.1, x1, ZG).reverse(), [], 3);
}

/** Le décor des piles et de l’étage, travée par travée. */
function colonnade({ n, N, bw, x1, K, x0, city }: PartageAile) {
  for (let i = 0; i <= n; i++) {
    const f = N.frame(Math.min(N.L - 0.02, Math.max(0.02, i * bw))),
      x = x1 - i * bw,
      w = (bw - 3.5) / 2;
    if (i && i < n) {
      K.column(...place(f, 0, 0.3), 0.36, RDC, ET1 + ET2 - 0.1, CLAIR);
      K.box(f, 1.05, 0.3, 0.9, 0, RDC - 0.05, 0.3, 'uni', CLAIR);
      K.box(f, 1, 0.3, 0.8, 0, HP - FR - 0.2, 0.25, 'uni', CLAIR);
      oculus(K, f, 0, 4.7, 0.32, 0.1, CLAIR, 1, 'uni');
      K.box(
        { o: [x, (ZA + ZG) / 2], t: [1, 0], n: [0, 1] },
        0.7,
        0.5,
        ZG - ZA,
        0,
        RDC - 0.7,
        0,
        'uni',
        PIERRE,
      );
    }
    const a = Math.max(x0, x - w),
      b = Math.min(x1, x + w);
    if (b - a > 0.1)
      for (const s of [
        [a, ZA, b, ZA],
        [a, ZA + 0.75, b, ZA + 0.75],
        [a, ZA, a, ZA + 0.75],
        [b, ZA, b, ZA + 0.75],
      ] as [number, number, number, number][])
        city.addSeg(...s, HP);
    if (i < n) {
      const q = N.at((i + 0.5) * bw);
      K.put('or', new THREE.SphereGeometry(0.2, 10, 8).translate(q[0], RDC - 1.1, q[1] + 2.4));
      K.cyl(q[0], q[1] + 2.4, 0.02, 0.02, RDC - 1, 0.8, 'uni', NOIR, 5);
    }
  }
}

/** Le toit d’ardoise de l’aile. */
function toitDeLAile({ N, S, K, n, bw, x0, x1 }: PartageAile) {
  const y0 = HP + 0.05,
    y1 = y0 + 4.9,
    y2 = y1 + 2.9,
    m = (ZS - ZA) / 2;
  for (const P of [N, S]) {
    pan(K, P, y0, 0.1, y1, 2.5);
    pan(K, P, y1, 2.5, y2, m);
    K.box(P.frame(P.L / 2), P.L, 0.2, 0.26, 0, y1 - 0.08, -2.45, 'uni', ZINC);
    for (let i = 0; i < n; i++) {
      const f = P.frame((i + 0.5) * bw);
      i % 2
        ? lucarne(K, f, 0, y0 + 0.25, 1.35, 1.7, 0, SOMBRE, -0.35)
        : lucarne(K, f, 0, y0 + 0.1, 1.9, 2.3, 1, CLAIR);
      chassis(K, P, (i + 0.5) * bw, 2.5, [0.2, 0.7], y1, 2.5, y2, m);
      if (i % 3 == 2 && i < 8) {
        const q = P.at((i + 1) * bw);
        cheminee(K, q[0], q[1] + (P == N ? 3 : -3), y1 - 1.2, 4.6, CLAIR);
      }
    }
  }
  K.box(
    { o: [(x0 + x1) / 2, (ZA + ZS) / 2], t: [1, 0], n: [0, 1] },
    x1 - x0,
    0.3,
    0.5,
    0,
    y2 - 0.1,
    0,
    'uni',
    ZINC,
  );
}

/** Pavillon d'angle, coiffé d'un dôme. est : vrai pour celui de l'est. */
function pavillon(K: Kit, city: City, x0: number, x1: number, est: any) {
  const r = rect(x0, ZN, x1, ZP),
    dedans = est ? x0 : x1; // côté de la cour d'honneur
  for (const P0 of paths(r)) {
    const f0 = P0.frame(P0.L / 2),
      cour = Math.abs(f0.n[0]) > 0.5 && Math.abs(f0.o[0] - dedans) < 0.1;
    let P = P0;
    if (cour) {
      P = est
        ? new Path([
            [x0, ZN],
            [x0, ZA],
          ])
        : new Path([
            [x1, ZA],
            [x1, ZN],
          ]);
      const G = est
        ? new Path([
            [x0, ZA],
            [x0, ZG],
          ])
        : new Path([
            [x1, ZG],
            [x1, ZA],
          ]);
      K.wall(G, 0, G.L, 0, { h: RDC, m: 'uni', c: CLAIR });
      const g = est
        ? new Path([
            [x0, ZS],
            [x0, ZP],
          ])
        : new Path([
            [x1, ZP],
            [x1, ZS],
          ]);
      K.wall(g, 0, g.L, 0, { h: HP, m: 'uni', c: OCRE });
    }
    const front = Math.abs(f0.n[1]) > 0.5,
      n = front ? 3 : cour ? 3 : 7,
      bw = P.L / n,
      mid = n >> 1;
    K.facade(P, n, [
      {
        h: RDC,
        m: 'granit',
        c: GRES,
        op: (i) =>
          i == mid && !cour
            ? { w: 2.9, h: 5, y: 0.02, r: 1.42, key: 1, g: 'porte', fm: 'granit', fc: GRES, sill: 0 }
            : { w: front ? 2 : 1.7, h: 3.7, y: 1.1, r: front ? 0.98 : 0, key: 1, fm: 'granit', fc: GRES },
      },
      ...etages(
        (i) => ({ ...F1, ped: i == mid ? 'arc' : 0, h: i == mid ? 3 : 3.4 }),
        (i) => (front && i != mid ? null : F2),
      ),
    ]);
    for (let i = 0; i <= n; i++) {
      const e = i == 0 ? 0.45 : i == n ? -0.45 : 0,
        f = P.frame(Math.max(0.02, Math.min(P.L - 0.02, i * bw)));
      if (front && e == 0) {
        for (const u of [-0.55, 0.55])
          K.column(...place(f, u, 0.32), 0.34, RDC + 0.1, ET1 + ET2 - 0.2, CLAIR);
        K.box(f, 2, 0.3, 0.8, 0, RDC - 0.05, 0.28, 'uni', CLAIR);
        K.box(f, 2, 0.3, 0.8, 0, HP - FR - 0.2, 0.25, 'uni', CLAIR);
      } else pilastre(K, f, e, 0.8);
    }
    if (front)
      for (const i of [0, 2]) oculus(K, P.frame((i + 0.5) * bw), 0, RDC + ET1 + 1.8, 0.62, 0.05, CLAIR);
    denticules(K, P);
  }
  corniche(K, r);
  const R = [
    [0.15, 0],
    [0.9, 2.4],
    [1.9, 4.9],
    [3.1, 7],
    [4, 8.2],
  ].map(([d, y]): [Point[], number] => [decale(r, -d), HP + 0.05 + y]);
  for (let i = 1; i < R.length; i++) K.slope(...R[i - 1], ...R[i], 'slate');
  const [t, yt] = R.at(-1);
  K.band(t, yt - 0.1, 0.3, 0.22, 'uni', ZINC);
  K.slope(t, yt + 0.1, decale(t, -3), yt + 1, 'zinc');
  K.cap(decale(t, -3), yt + 1, 'zinc');
  for (const P of paths(r)) {
    // grande lucarne sculptée au centre, petites lucarnes de part et d'autre
    const f = P.frame(P.L / 2),
      front = Math.abs(f.n[1]) > 0.5;
    if (front || Math.abs(f.o[0] - dedans) > 0.1) {
      lucarne(K, f, 0, HP + 0.1, 3.2, 4.1, 1, CLAIR, 0.1, 3.4);
      for (const s of [-1, 1]) {
        K.box(f, 0.5, 3.6, 0.5, s * 1.55, HP + 0.1, 0.15, 'uni', CLAIR);
        K.fronton(f, 1.5, 0.9, 0.5, s * 2.5, HP + 0.1, -0.3, 'uni', CLAIR, true);
      }
      K.put(
        'uni',
        new THREE.SphereGeometry(0.42, 10, 8)
          .scale(1, 1.3, 1)
          .translate(...(((q) => [q[0], HP + 5.9, q[1]])(place(f, 0, -0.2)) as Point3)),
        CLAIR,
      );
    }
    for (const u of front ? [-4.6, 4.6] : [-9.6, -5.6, 5.6, 9.6]) {
      if (!front && Math.abs(f.o[0] - dedans) < 0.1 && u * (est ? 1 : -1) > 0) continue;
      lucarne(K, f, u, HP + 0.3, 1.5, 1.9, 1, ZINC, -0.4, 2.2);
    }
  }
  for (const x of [x0 + 5, x1 - 5])
    for (const z of [ZN + 5.2, ZP - 5.2]) cheminee(K, x, z, yt - 0.2, 2.6, CLAIR, 1.7, 1);
}
function coeur(K: Kit, city: City) {
  // pavillon central : passage voûté, grande baie, fronton, dôme et lanterne
  const [a, b] = [X[2], X[3]],
    r = rect(a, ZC, b, ZP - 0.4),
    N = new Path([
      [b, ZC],
      [a, ZC],
    ]),
    S = new Path([
      [a, ZP - 0.4],
      [b, ZP - 0.4],
    ]),
    m = N.L / 2,
    w = PAS[1] - PAS[0],
    port = { w, h: 5.7, y: 0, r: w / 2 - 0.02, d: 0.9, f: 0.42, fm: 'granit', fc: CLAIR, key: 1, g: 'vide' },
    f = N.frame(m),
    cx = (a + b) / 2;
  for (const P of [N, S]) {
    const f = facadeCentrale(P, m, K, port);
    attique(K, f);
  }
  drapeaux(f, K, a, b);
  passageVoute(K, w, cx, city);
  dome(K, r, a, b, cx);
}

/** Une des deux façades du pavillon central, du passage voûté au balcon. */
function facadeCentrale(
  P: Path,
  m: number,
  K: Kit,
  port: {
    w: number;
    h: number;
    y: number;
    r: number;
    d: number;
    f: number;
    fm: string;
    fc: Teinte;
    key: number;
    g: string;
  },
) {
  const f = P.frame(m),
    p = (s0: number, s1: number, y: number, h: number, mt: string, c: Teinte, op?: Ouverture) =>
      K.panel(P, s0, s1, y, h, mt, c, op),
    c1 = m - 2.9,
    c2 = m + 2.9;
  p(c1, c2, 0, RDC, 'granit', GRES, port);
  for (const [s0, s1] of [
    [m - 7, c1],
    [c2, m + 7],
  ]) {
    p(s0, s1, 0, RDC, 'granit', GRES, {
      w: 1.4,
      h: 2.7,
      y: 0.02,
      g: 'porte',
      fm: 'granit',
      fc: CLAIR,
      sill: 0,
      ped: 1,
    });
    oculus(K, P.frame((s0 + s1) / 2), 0, 4.9, 0.5, 0.08, CLAIR, 1, 'uni');
  }
  p(0, m - 7, 0, RDC, 'granit', GRES);
  p(m + 7, P.L, 0, RDC, 'granit', GRES);
  const h = ET1 + ET2;
  p(m - 2.3, m + 2.3, RDC, h, 'tuf', OCRE, {
    w: 3.5,
    h: 7.8,
    y: 0.3,
    r: 1.7,
    d: 0.8,
    f: 0.3,
    fc: CLAIR,
    key: 1,
    sill: 0,
  });
  for (const s of [-1, 1]) {
    p(...([m + s * 2.3, m + s * 7.4].sort((q, k) => q - k) as Point), RDC, h, 'tuf', OCRE, {
      w: 1.3,
      h: 3,
      y: 1.3,
      r: 0.62,
      d: 0.55,
      g: 'uni',
      gc: PIERRE,
      fc: CLAIR,
      key: 1,
    });
    p(...((s < 0 ? [0, m - 7.4] : [m + 7.4, P.L]) as Point), RDC, h, 'tuf', OCRE);
    oculus(K, f, s * 4.85, RDC + 6.7, 0.6, 0.06, CLAIR, 1.25, 'uni');
    const q = place(f, s * 4.85, -0.1);
    K.lathe(
      'uni',
      q[0],
      q[1],
      [
        [0.4, RDC + 1.35],
        [0.34, RDC + 1.8],
        [0.22, RDC + 2.5],
        [0.28, RDC + 2.9],
        [0.1, RDC + 3.15],
        [0.17, RDC + 3.3],
        [0.15, RDC + 3.55],
        [0, RDC + 3.68],
      ],
      CLAIR,
      10,
    );
    for (const u of [2.75, 3.75, 6.1, 7.1]) K.column(...place(f, s * u, 0.5), 0.36, RDC + 0.9, h - 1, CLAIR);
    K.box(f, 1.95, 0.95, 1, s * 3.25, RDC, 0.42, 'uni', CLAIR);
    K.box(f, 1.95, 0.95, 1, s * 6.6, RDC, 0.42, 'uni', CLAIR);
  }
  K.wall(P, 0, P.L, RDC + h, { h: FR, m: 'uni', c: CLAIR });
  K.box(f, 15.4, FR, 1, 0, RDC + h, 0.4, 'uni', CLAIR);
  K.box(f, 15.8, 0.3, 1.5, 0, HP - 0.2, 0.5, 'uni', CLAIR);
  denticules(K, P);
  K.box(f, 5.2, 0.34, 1.7, 0, RDC - 0.1, 0.8, 'uni', CLAIR);
  const A = place(f, -2.4, 1.4),
    B = place(f, 2.4, 1.4);
  K.balustrade(A, B, RDC + 0.2, CLAIR);
  for (const u of [-2, 2]) K.box(f, 0.5, 0.9, 1, u, RDC - 1, 0.45, 'uni', CLAIR);
  return f;
}

/** L’attique à trois fenêtres et le fronton sculpté. */
function attique(K: Kit, f: Repere) {
  // attique à trois fenêtres et fronton sculpté
  K.box(f, 11, 4.1, 5, 0, HP, -2.45, 'tuf', OCRE);
  for (const u of [-2.9, 0, 2.9]) {
    const q = place(f, u, 0.08),
      v = [f.t[0] * 0.65, f.t[1] * 0.65];
    K.box(f, 1.8, 2.7, 0.2, u, HP + 0.7, 0.02, 'uni', CLAIR);
    K.quad(
      'vitre0',
      [
        [q[0] - v[0], HP + 0.9, q[1] - v[1]],
        [q[0] + v[0], HP + 0.9, q[1] + v[1]],
        [q[0] + v[0], HP + 3.1, q[1] + v[1]],
        [q[0] - v[0], HP + 3.1, q[1] - v[1]],
      ].map((v) => [v[0] + f.n[0] * 0.06, v[1], v[2] + f.n[1] * 0.06]),
      [f.n[0], 0, f.n[1]],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      NEUTRE,
    );
  }
  for (const u of [-5, -1.45, 1.45, 5]) K.box(f, 0.55, 3.9, 0.3, u, HP + 0.1, 0.1, 'uni', CLAIR);
  K.box(f, 11.8, 0.35, 5.6, 0, HP + 4.1, -2.3, 'uni', CLAIR);
  K.fronton(f, 11.6, 2.7, 5.2, 0, HP + 4.45, -4.9, 'uni', CLAIR);
  for (const [u, y, s] of [
    [0, 7.1, 1.25],
    [-1.3, 6.5, 0.85],
    [1.3, 6.5, 0.85],
    [-5.3, 4.5, 0.8],
    [5.3, 4.5, 0.8],
  ]) {
    const q = place(f, u, -0.5);
    K.lathe(
      'uni',
      q[0],
      q[1],
      [
        [0.45, 0],
        [0.38, 0.6],
        [0.24, 1.1],
        [0.3, 1.45],
        [0.1, 1.65],
        [0.18, 1.8],
        [0.15, 2],
        [0, 2.15],
      ].map(([e, v]): Point => [e * s, HP + y + v * s]),
      CLAIR,
      10,
    );
  }
}

/** Les drapeaux au-dessus du passage, et les retours des façades. */
function drapeaux(f: Repere, K: Kit, a: number, b: number) {
  // drapeaux au-dessus du passage
  [
    ['#2b4fa8', '#ffffff', '#d8323c'],
    ['#2447a8', '#2447a8', '#2447a8'],
    ['#2b4fa8', '#ffffff', '#d8323c'],
  ].forEach((c, i) => {
    const u = (i - 1) * 1.5,
      p = place(f, u, 1.5),
      q = place(f, u * 1.25, 3.1);
    K.beam([p[0], RDC + 1.2, p[1]], [q[0], RDC + 3.6, q[1]], 0.07, 0.07, NOIR);
    c.forEach((h, k) => {
      const e = 0.3 + k * 0.22,
        z = place(f, u * (1 + e * 0.25) + 0.04, 1.5 + 1.6 * e);
      K.box(
        { ...f, o: z, t: f.n.map((v) => -v) as Point, n: f.t },
        0.36,
        1.15,
        0.05,
        0,
        RDC + 0.15 + 2.4 * e,
        0,
        'uni',
        rvb(h),
      );
    });
  });
  for (const s of [1, -1]) {
    const P =
      s > 0
        ? new Path([
            [a, ZC],
            [a, ZG],
          ])
        : new Path([
            [b, ZG],
            [b, ZC],
          ]);
    K.wall(P, 0, P.L, 0, { h: HP, m: 'uni', c: OCRE });
    const T =
      s > 0
        ? new Path([
            [a, ZS],
            [a, ZP - 0.4],
          ])
        : new Path([
            [b, ZP - 0.4],
            [b, ZS],
          ]);
    K.wall(T, 0, T.L, 0, { h: HP, m: 'uni', c: OCRE });
  }
}

/** Le passage qui traverse le palais : murs, arcs et sol. */
function passageVoute(K: Kit, w: number, cx: number, city: City) {
  // passage : murs, arcs et sol
  const [p0, p1] = PAS,
    z0 = ZC + 0.9,
    z1 = ZP - 1.3;
  for (const P of [
    new Path([
      [p0, z1],
      [p0, z0],
    ]),
    new Path([
      [p1, z0],
      [p1, z1],
    ]),
  ])
    K.facade(P.frame(1).n[0] > 0 == (P.p[0][0] == p0) ? P : new Path(P.p.slice().reverse()), 4, [
      { h: 3.6, m: 'granit', c: GRES, op: () => ({ w: 1.5, h: 2.6, y: 0.4, r: 0.5, d: 0.2, fc: CLAIR }) },
    ]);
  {
    const n = 10,
      y = 3.4,
      R = w / 2,
      q = (i: number) => {
        const t = (Math.PI * i) / n;
        return [cx - Math.cos(t) * R, y + Math.sin(t) * R, Math.cos(t), -Math.sin(t)];
      };
    for (let i = 0; i < n; i++) {
      const g = q(i),
        d = q(i + 1),
        e = q(i + 0.5);
      K.quad(
        'uni',
        [
          [g[0], g[1], z0],
          [g[0], g[1], z1],
          [d[0], d[1], z1],
          [d[0], d[1], z0],
        ],
        [e[2], e[3], 0],
        [
          [0, 0],
          [4, 0],
          [4, 0.2],
          [0, 0.2],
        ],
        CLAIR,
      );
    }
    for (let k = 0; k < 4; k++) {
      const z = z0 + ((k + 0.5) * (z1 - z0)) / 4;
      K.put('or', new THREE.SphereGeometry(0.24, 10, 8).translate(cx, 4.6, z));
      K.cyl(cx, z, 0.02, 0.02, 4.8, 0.9, 'uni', NOIR, 5);
    }
  }
  city.poly('_halle', rect(p0, ZC - 0.1, p1, ZP - 0.3).reverse(), [], 3);
}

/** Le dôme d’ardoise et son lanternon. */
function dome(K: Kit, r: Point[], a: number, b: number, cx: number) {
  // dôme d'ardoise sur plan carré, adouci vers le sommet
  corniche(K, r);
  const D = [
    [0.3, 0],
    [0.55, 2.4],
    [1.1, 4.8],
    [2, 7],
    [3.3, 9],
    [4.9, 10.6],
    [6.3, 11.5],
  ].map(([d, y]): [Point[], number] => [decale(r, -d), HP + 0.05 + y]);
  for (let i = 1; i < D.length; i++) K.slope(...D[i - 1], ...D[i], 'slate');
  const [t, yt] = D.at(-1),
    cz = (ZC + ZP - 0.4) / 2;
  K.band(t, yt - 0.1, 0.45, 0.3, 'uni', ZINC);
  K.cap(decale(t, 0.28), yt + 0.35, 'zinc');
  for (const x of [a + 2.1, b - 2.1])
    for (const z of [ZC + 6.2, ZP - 6.6]) cheminee(K, x, z, HP + 2, 9, CLAIR, 1.5, 1.3);
  K.lathe(
    'zinc',
    cx,
    cz,
    [
      [2.9, yt + 0.3],
      [2.9, yt + 0.8],
      [2.45, yt + 1],
      [2.35, yt + 3.3],
      [2.8, yt + 3.5],
      [2.75, yt + 3.8],
      [2.4, yt + 4.7],
      [1.75, yt + 5.7],
      [0.95, yt + 6.4],
      [0.75, yt + 6.7],
      [0.8, yt + 7.4],
      [1, yt + 7.5],
      [0.55, yt + 8],
      [0.22, yt + 9],
      [0.12, yt + 10.8],
      [0.3, yt + 11],
      [0.06, yt + 11.3],
      [0, yt + 12.4],
    ],
    NEUTRE,
    16,
  );
  for (let i = 0; i < 8; i++) {
    const g = (i * Math.PI) / 4,
      n: Point = [Math.sin(g), Math.cos(g)];
    oculus(K, { o: [cx, cz], t: [n[1], -n[0]], n }, 0, yt + 2.2, 0.58, 2.42, CLAIR, 1);
    K.beam(
      [cx + n[0] * 2.75, yt + 3.9, cz + n[1] * 2.75],
      [cx + n[0] * 1.75, yt + 5.8, cz + n[1] * 1.75],
      0.16,
      0.16,
      ZINC,
    );
  }
}
export function palais(city: City) {
  const kit = (x: number) => new Kit(city, x, 200);
  pavillon(kit(1), city, X[0], X[1], 0);
  aile(kit(30), city, X[1], X[2]);
  coeur(kit(61), city);
  aile(kit(92), city, X[3], X[4]);
  pavillon(kit(121), city, X[4], X[5], 1);
  const [p0, p1] = PAS,
    zs = ZP - 0.4,
    K = kit(61); // la galerie et le passage restent libres
  K.solid(
    [
      [X[0], ZN],
      [X[1], ZN],
      [X[1], ZG],
      [X[2], ZG],
      [X[2], ZC],
      [p0, ZC],
      [p0, zs],
      [X[2], zs],
      [X[2], ZS],
      [X[1], ZS],
      [X[1], ZP],
      [X[0], ZP],
    ],
    HP,
  );
  K.solid(
    [
      [p1, ZC],
      [X[3], ZC],
      [X[3], ZG],
      [X[4], ZG],
      [X[4], ZN],
      [X[5], ZN],
      [X[5], ZP],
      [X[4], ZP],
      [X[4], ZS],
      [X[3], ZS],
      [X[3], zs],
      [p1, zs],
    ],
    HP,
  );
  city.abris = [
    [X[1], ZA, X[2], ZG, RDC - 0.8],
    [X[3], ZA, X[4], ZG, RDC - 0.8],
    [p0, ZC, p1, zs, 4.3],
  ];
}
