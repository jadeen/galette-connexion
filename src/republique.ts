/**
 * La place de la République : Palais du Commerce, immeubles des quais, arbres en boule et parterres.
 *
 * D'après des photos de Wikimedia Commons (2007 à 2022). Les bâtiments n'ont pas de nom dans les données :
 * la liste SPECS les reconnaît à la position de leur centre et leur donne un style et des réglages.
 * Chaque style est une fonction : reconstruction (années 1950), pierre (XIXe siècle), magasin, etc.
 *
 * K est toujours la boîte à outils de places.ts, et P une façade vue du ciel (Path).
 * x va vers l'est, z vers le sud.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, Path, paths, decale, rvb } from './places.js';
import { mk, tex, rng, toon } from './textures.js';
import { panneau, rond } from './stations.js';
import { boiteArrondie } from './geo.js';
import type { City } from './city.js';
import type { Couleur, Etage, Matiere, Ouverture, Pinceau, Point, Point3, Repere, Teinte } from './types.js';

const NEUTRE = [1, 1, 1],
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
const rect = (x0: number, z0: number, x1: number, z1: number): Point[] => [
  [x0, z1],
  [x1, z1],
  [x1, z0],
  [x0, z0],
];
/** La travée donne-t-elle sur la rue, ou est-elle collée à un voisin ? */
const visible = (city: City, P: Path, s: number) => {
  const f = P.frame(s);
  return !city.inBuilding(f.o[0] + f.n[0] * 0.8, f.o[1] + f.n[1] * 0.8);
};
/** Point à u mètres le long du mur et o mètres en avant. */
const place = (repere: Repere, u: number, o: number): Point => [
  repere.o[0] + repere.t[0] * u + repere.n[0] * o,
  repere.o[1] + repere.t[1] * u + repere.n[1] * o,
];

// ---------- éléments ----------
// garde-corps de fer en saillie, sur une dalle
function balcon(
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
function oculus(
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
function lucarne(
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
function cheminee(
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
function pan(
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
function chassis(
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

// ---------- Palais du Commerce ----------
/** Hauteurs du palais : arcades, premier et deuxième étages, entablement. */
const RDC = 6.4,
  ET1 = 5,
  ET2 = 3.9,
  FR = 1,
  HP = RDC + ET1 + ET2 + FR; // arcades, deux étages, entablement
/** Positions ouest-est des ailes, des pavillons et du centre. */
const X = [-6.4, 8.3, 52.1, 69.8, 113.4, 127.9],
  /** Positions nord-sud : façade, fond de galerie, arrière… */
  ZN = 181,
  ZA = 192.3,
  ZC = 190.6,
  ZG = 196.2,
  ZS = 208.4,
  ZP = 209.5,
  PAS = [58.65, 63.25]; // passage central
/** Les deux étages du palais, avec leurs ouvertures. */
function etages(premier?: Etage['op'], second?: Etage['op']): Etage[] {
  return [
    { h: ET1, m: 'tuf', c: OCRE, op: premier },
    { h: ET2, m: 'tuf', c: OCRE, op: second },
    { h: FR, m: 'uni', c: CLAIR },
  ];
}
const F1 = { w: 1.55, h: 3.4, y: 0.35, rail: 1, sill: 0, key: 1, r: 0.2, fc: CLAIR },
  F2 = { w: 1.45, h: 2.2, y: 0.7, fc: CLAIR };
const corniche = (K: Kit, contour: Point[]) => {
  K.band(contour, RDC - 0.32, 0.34, 0.28, 'uni', CLAIR);
  K.band(contour, HP - FR - 0.1, 0.16, 0.14, 'uni', CLAIR);
  K.band(contour, HP - 0.3, 0.36, 0.6, 'uni', CLAIR);
};
const denticules = (K: Kit, P: Path) => {
  const f = P.frame(P.L / 2),
    n = Math.round(P.L / 1.05);
  for (let i = 0; i < n; i++)
    K.box(f, 0.42, 0.26, 0.34, -P.L / 2 + ((i + 0.5) * P.L) / n, HP - 0.56, 0.16, 'uni', CLAIR);
};
const pilastre = (K: Kit, repere: Repere, u: number = 0, w: number = 0.7) => {
  K.box(repere, w, ET1 + ET2 - 0.5, 0.26, u, RDC + 0.25, 0.1, 'uni', CLAIR);
  K.box(repere, w + 0.26, 0.3, 0.4, u, RDC, 0.12, 'uni', CLAIR);
  K.box(repere, w + 0.3, 0.46, 0.46, u, HP - FR - 0.5, 0.12, 'uni', CLAIR);
};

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
      for (const u of [2.75, 3.75, 6.1, 7.1])
        K.column(...place(f, s * u, 0.5), 0.36, RDC + 0.9, h - 1, CLAIR);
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

function palais(city: City) {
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
// sous la galerie ou dans le passage, la caméra reste sous le plafond
export const abri = (city: City, x: number, z: number): number =>
  city.abris?.find((a) => x > a[0] && x < a[2] && z > a[1] && z < a[3])?.[4] ?? 99;

// ---------- immeubles des quais ----------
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
const FB = 2.85;
function reconstruction(K: Kit, city: City, contour: Point[], style: any) {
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
function pierre(K: Kit, city: City, contour: Point[], style: any) {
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
function magasin(K: Kit, city: City, contour: Point[], style: any) {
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
function veranda(K: Kit, city: City, contour: Point[]) {
  // terrasse vitrée du café, contre le pavillon ouest
  for (const P of paths(decale(contour, -0.05))) {
    const n = Math.max(1, Math.round(P.L / 1.5));
    K.wall(P, 0, P.L, 0, { h: 0.7, m: 'uni', c: BLEU });
    K.wall(P, 0, P.L, 0.7, { h: 2, m: 'verriere' });
    K.wall(P, 0, P.L, 2.7, { h: 0.5, m: 'uni', c: BLEU });
    for (let i = 0; i <= n; i++)
      K.box(
        P.frame(Math.max(0.02, Math.min(P.L - 0.02, (i * P.L) / n))),
        0.1,
        2.1,
        0.1,
        0,
        0.65,
        0.02,
        'uni',
        BLEU,
      );
  }
  K.band(contour, 3.1, 0.22, 0.4, 'uni', ZINC);
  K.cap(contour, 3.25, 'zinc');
  K.cap(contour, 0.06, 'uni', [], PIERRE);
  for (const x of [-2.4, 4.3]) {
    K.lathe(
      'zinc',
      x,
      174.6,
      [
        [3.5, 3.15],
        [3.45, 3.35],
        [2.1, 4.3],
        [0.5, 5],
        [0.12, 5.2],
        [0.2, 5.45],
        [0, 5.9],
      ],
      NEUTRE,
      12,
    );
  }
}
function ascenseur(K: Kit, city: City, contour: Point[], style: any, batiment: any) {
  // tour d'ascenseur du métro : deux coques de métal bronze, du verre entre les deux
  const [x0, z0, x1, z1] = batiment.bb,
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    H = 5.3,
    w = 1.32,
    e = 1.05,
    ouest = cx < 61,
    sens = ouest ? 'La Poterie' : 'Kennedy',
    B1 = rvb('#c9b291').map((v) => v * 1.55),
    B2 = rvb('#bfa885').map((v) => v * 1.5),
    INOX = rvb('#d5dade');
  if (!city.M.disque) {
    const c = mk(256, 256),
      g = c.getContext('2d');
    g.beginPath();
    g.arc(128, 128, 124, 0, 7);
    g.fillStyle = '#20307c';
    g.fill();
    g.fillStyle = '#fff';
    g.font = '800 190px Figtree,"Trebuchet MS",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('m', 128, 116);
    city.M.disque = toon({ map: tex(c), alphaTest: 0.5, roughness: 0.4 });
  }
  const nom = 'ligne' + (ouest ? 'O' : 'E');
  city.M[nom] = panneau(
    720,
    130,
    '#f6e7a0',
    [
      ['↓', 74, '#20307c', 58, 70, 'center', 800],
      [sens, 62, '#20307c', 58, 430, 'center', 800, 420],
      ['Ascenseur vers le quai ' + sens, 24, '#20307c', 110, 360, 'center', 600],
    ],
    {
      apres: (pinceau: Pinceau) => {
        rond(pinceau, 150, 58, 32, '#20307c', 'm');
        rond(pinceau, 222, 58, 32, '#e2443b', 'a');
      },
    },
  ).m as Matiere;
  city.M.nomRep ||= panneau(512, 110, '#20307c', [['République', 78, '#fff', 58, 256, 'center', 800]])
    .m as Matiere;
  for (const s of [-1, 1]) {
    const n = 7,
      R = 2.1,
      a = Math.asin(w / R),
      point = (t: number, r: number): Point => [
        cx + Math.sin(t) * r,
        cz + s * (e + (Math.cos(t) - Math.cos(a)) * r),
      ];
    for (let i = 0; i < n; i++) {
      const t0 = -a + (2 * a * i) / n,
        t1 = -a + (2 * a * (i + 1)) / n;
      for (let k = 0; k < 5; k++) {
        const y0 = (k * H) / 5 + (k ? 0.02 : 0),
          y1 = ((k + 1) * H) / 5 - 0.02,
          q = [point(t0, R), point(t1, R)],
          N = [Math.sin((t0 + t1) / 2), 0, s * Math.cos((t0 + t1) / 2)],
          uv = [
            [0, 0],
            [0.2, 0],
            [0.2, 0.3],
            [0, 0.3],
          ];
        K.quad(
          'uni',
          [
            [q[0][0], y0, q[0][1]],
            [q[1][0], y0, q[1][1]],
            [q[1][0], y1, q[1][1]],
            [q[0][0], y1, q[0][1]],
          ],
          N,
          uv,
          k % 2 ? B1 : B2,
        );
      }
      const o = [point(t0, R), point(t1, R), [point(t1, R)[0], cz + s * e], [point(t0, R)[0], cz + s * e]];
      K.quad(
        'uni',
        o.map((v) => [v[0], H, v[1]]),
        [0, 1, 0],
        [
          [0, 0],
          [0.2, 0],
          [0.2, 0.2],
          [0, 0.2],
        ],
        B2,
      );
    }
    const f = { o: [cx, cz + s * e], t: [s, 0], n: [0, s] };
    K.box({ ...f, n: [0, -s], t: [-s, 0] } as Repere, w * 2, H, 0.06, 0, 0, 0, 'uni', B2);
    const y = 3.9,
      r = 0.55,
      zz = cz + s * (e + (1 - Math.cos(a)) * R + 0.05);
    K.quad(
      'disque',
      [
        [cx - s * r, y - r, zz],
        [cx + s * r, y - r, zz],
        [cx + s * r, y + r, zz],
        [cx - s * r, y + r, zz],
      ],
      [0, 0, s],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      NEUTRE,
    );
  }
  for (const s of [-1, 1]) {
    // faces vitrées ; la porte regarde le milieu de la place
    const f: Repere = { o: [cx + s * w, cz], t: [0, -s], n: [s, 0] },
      porte = s > 0 == ouest,
      plan = (m: string, l: any, h: number, y: number, o: number, c: Teinte = NEUTRE) => {
        const a = place(f, -l / 2, o),
          b = place(f, l / 2, o);
        K.quad(
          m,
          [
            [a[0], y, a[1]],
            [b[0], y, b[1]],
            [b[0], y + h, b[1]],
            [a[0], y + h, a[1]],
          ],
          [s, 0, 0],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          c,
        );
      };
    plan('verriere', e * 2, H - 0.15, 0.05, -0.02);
    for (const u of [-e + 0.04, e - 0.04]) K.box(f, 0.08, H, 0.1, u, 0, 0, 'uni', INOX);
    for (const y of [2.35, H - 0.1]) K.box(f, e * 2, 0.1, 0.1, 0, y, 0, 'uni', INOX);
    if (!porte) continue;
    K.box(f, 1.3, 2.35, 0.1, 0, 0, 0.02, 'uni', INOX);
    for (const u of [-0.29, 0.29]) K.box(f, 0.56, 2.2, 0.04, u, 0.05, 0.06, 'uni', rvb('#aeb6bc'));
    for (const u of [-0.29, 0.29]) K.box(f, 0.44, 2, 0.03, u, 0.15, 0.08, 'uni', rvb('#7fa3b2'));
    plan(nom, 2.1, 0.38, 2.42, 0.09);
    plan('disque', 1, 1, 3.65, 0.07);
    plan('nomRep', 1.3, 0.28, 3.18, 0.07);
  }
  K.box({ o: [cx, cz], t: [1, 0], n: [0, 1] }, w * 2 + 0.1, 0.1, e * 2, 0, H - 0.12, 0, 'uni', INOX);
  K.box({ o: [cx, cz], t: [1, 0], n: [0, 1] }, 0.9, 0.12, 0.9, 0, 0.02, 0, 'uni', INOX);
}
function kiosque(K: Kit, contour: Point[], teinte: Teinte) {
  for (const P of paths(contour)) {
    const n = 3;
    K.facade(P, n, [
      {
        h: 2.9,
        m: 'uni',
        c: teinte,
        op: (i) => ({ w: P.L / n - 0.45, h: 1.7, y: 0.8, d: 0.12, f: 0.07, fc: NOIR, sill: 0 }),
      },
    ]);
  }
  K.band(decale(contour, 0), 2.8, 0.24, 0.95, 'uni', NOIR);
  K.slope(decale(contour, 0.95), 3.04, decale(contour, -1.9), 4.5, 'zinc');
  K.cap(decale(contour, -1.9), 4.5, 'zinc');
  K.cap(decale(contour, 0.95), 2.82, 'uni', [], PALE, -1);
}
const kiosqueB = (K: Kit, city: City, contour: Point[]) =>
  kiosque(K, contour.length == 4 ? contour : rect(-1.3, 140.4, 3.2, 144.9), SOMBRE);

/**
 * Réglages communs aux immeubles de la reconstruction. gen : style ; n : étages ; H : hauteur ; rise : toit.
 */
const REC = { gen: reconstruction, n: 5, H: 6.3 + 5 * FB + 0.35, rise: 4.4, lame: 0.55 },
  XIX = {
    gen: pierre,
    pas: 2.6,
    ga: 3.9,
    fl: [3.2, 3.2, 3, 2.8],
    c: [1, 0.98, 0.92],
    boutique: BLEU,
    filants: [1],
    rise: 4.6,
  };
/** Complète un style avec sa hauteur totale. */
const haut = (style: any) => ({
  ...style,
  H: style.ga + style.fl.reduce((a: any, b: any) => a + b, 0) + 0.4,
});
/** Les bâtiments de la place et leur style. */
const SPECS = [
  // [x, z] : centre du bâtiment
  [72, 104, { ...REC, c: BEIGE, clair: rvb('#e3c9a4'), dalle: rvb('#b59a7a'), fer: VERT }],
  [93, 112, { ...REC, c: PALE, clair: BLANC, dalle: rvb('#c9c1b2'), fer: VERT }],
  [115, 110, { ...REC, c: PALE, clair: BLANC, dalle: rvb('#c9c1b2'), fer: VERT }],
  [136, 111, { ...REC, c: PALE, clair: BLANC, dalle: rvb('#c9c1b2'), fer: NEUTRE }],
  [
    149,
    105,
    haut({
      ...XIX,
      c: BLANC,
      m: 'uni',
      boutique: BLANC,
      filants: [0, 1, 2, 3],
      fl: [3.1, 3, 3, 2.9, 2.7],
      cotes: 'e',
    }),
  ],
  [
    46,
    106,
    haut({
      ...XIX,
      m: 'granit',
      c: [1.18, 1.22, 1.28],
      chaines: 1,
      cintre: 1,
      ped: 1,
      cadre: rvb('#dcc79d'),
      cotes: 'e',
      enseigne: BLEU,
    }),
  ],
  [
    31,
    106,
    haut({
      ...XIX,
      gen: pierre,
      m: 'uni',
      c: BLANC,
      cadre: BLANC,
      boutique: PALE,
      enseigne: PALE,
      ga: 4.4,
      pas: 3,
      filants: [1, 2],
      rise: 1.4,
    }),
  ],
  [
    15,
    106,
    haut({ ...XIX, c: CREME, cintre: 1, filants: [0, 2], fl: [3.1, 3.1, 2.9, 2.6], boutique: SOMBRE }),
  ],
  [1, 107, haut({ ...XIX, c: PIERRE, filants: [1], fl: [3.1, 3, 2.7], cotes: 'o', boutique: PALE })],
  [-53, 96, { gen: magasin, H: 13.4, rise: null }],
  [
    173,
    183,
    haut({
      ...XIX,
      m: 'uni',
      c: BLANC,
      cadre: BLANC,
      arcs: 1,
      ga: 5.4,
      pas: 3,
      filants: [0, 3],
      cotes: 'no',
      brique: 1,
    }),
  ],
  [
    195,
    181,
    haut({
      ...XIX,
      m: 'uni',
      c: BLANC,
      cadre: BLANC,
      arcs: 1,
      ga: 5.4,
      pas: 3,
      filants: [0, 3],
      cotes: 'ne',
      brique: 1,
    }),
  ],
  [-31, 175, haut({ ...XIX, c: CREME, cintre: 1, filants: [1], fl: [3.1, 3, 2.7], cotes: 'ne', brique: 1 })],
  [-26, 190, haut({ ...XIX, c: PIERRE, filants: [], fl: [3, 2.9, 2.6], cotes: 'e' })],
  [-56, 180, haut({ ...XIX, c: BLANC, m: 'uni', filants: [1, 2], cotes: 'n', brique: 1 })],
  [1, 175, { gen: veranda, H: 3.3, rise: null }],
  [48, 176, { gen: ascenseur, H: 5.2, rise: null }],
  [74, 176, { gen: ascenseur, H: 5.2, rise: null }],
  [1, 143, { gen: kiosqueB, H: 3, rise: null }],
];
// avant la construction : gabarits et arbres taillés en boule de la place
export function prepareRepublique(city: City) {
  for (const b of city.D.b) {
    const X = b.r.map((p) => p[0]),
      Z = b.r.map((p) => p[1]),
      x = (Math.min(...X) + Math.max(...X)) / 2,
      z = (Math.min(...Z) + Math.max(...Z)) / 2,
      s = SPECS.find((s) => Math.abs(s[0] - x) < 1.6 && Math.abs(s[1] - z) < 1.6);
    if (s) {
      b.cu = { dorm: 1, ...s[2] };
      b.l = Math.min(b.l, 2);
    }
  }
  city.D.roads = city.D.roads.filter(
    (r) => r.k != 'steps' || !r.pts.some((p) => p[0] > 24 && p[0] < 98 && p[1] > 178 && p[1] < 188),
  ); // les marches du métro sont construites en vrai
  city.boules = [];
}
/** Zone où les arbres sont taillés en boule. */
export const enBoule = (x: number, z: number): boolean => x > -6 && x < 155 && z > 119 && z < 156;

// parterres, treillages fleuris et sol sablé
const PARTERRES = [
    [23.5, 137.4, 40.5, 147.6],
    [72, 134.5, 92, 148],
  ],
  TREILLES = [97, 102.5, 108].flatMap((x) => [
    [x, 136],
    [x, 146],
  ]),
  KIOSQUE = [118, 139.4, 122.6, 144];
export function republique(city: City) {
  palais(city);
  city.layer('_sable', 'sand', 2, 0.028);
  city.layer('_bordure', 'kerb', 2.5, 0.031);
  city.layer('_plante', 'grass', 3.5, 0.043);
  city.M._sable.color.set('#fff1dc');
  city.M._bordure.color.set('#cfc8bb');
  for (const [x0, x1] of [
    [-7, 57],
    [63, 152],
  ]) {
    city.poly('_sable', rect(x0, 128.6, x1, 155.6).reverse(), [], 5);
    for (const l of [
      [
        [x0, 128.6],
        [x1, 128.6],
      ],
      [
        [x0, 155.6],
        [x1, 155.6],
      ],
      [
        [x0, 128.6],
        [x0, 155.6],
      ],
      [
        [x1, 128.6],
        [x1, 155.6],
      ],
    ] as [Point, Point][])
      city.ribbon('_bordure', l, 0.45, 2, false);
  }
  const [a, b, c, d] = PARTERRES[1];
  city.poly('_plante', rect(a, b, c, d).reverse(), [], 5);
  for (const [x0, z0, x1, z1] of PARTERRES) {
    const K = new Kit(city, x0, z0),
      r = rect(x0, z0, x1, z1);
    for (const P of paths(r)) K.box(P.frame(P.L / 2), P.L + 0.2, 0.22, 0.22, 0, 0, 0, 'uni', PALE);
  }
  {
    const [x0, z0, x1, z1] = KIOSQUE,
      K = new Kit(city, x0, z0),
      r = rect(x0, z0, x1, z1);
    kiosque(K, r, rvb('#a83a3c'));
    K.solid(r, 3);
  }
  for (const [x, z] of TREILLES) {
    const K = new Kit(city, x, z),
      f: Repere = { o: [x, z], t: [0, 1], n: [1, 0] };
    for (const u of [-1.9, 0, 1.9])
      for (const o of [-0.35, 0.35]) K.box(f, 0.09, 1.75, 0.09, u, 0, o, 'uni', BLANC);
    for (const y of [0.3, 0.85, 1.4]) K.box(f, 4, 0.1, 0.8, 0, y, 0, 'uni', BLANC);
    for (const o of [-0.4, 0.4]) city.addSeg(x + o, z - 2, x + o, z + 2, 1.7, 1);
  }
}

// mobilier et végétation, en exemplaires répétés
export function republiqueLife(city: City) {
  const R = rng(1886),
    peinture = (c: THREE.ColorRepresentation, o: any = {}) => toon({ color: c, roughness: 0.8, ...o }),
    B: any[] = [];
  for (const [x, z] of city.boules) B.push([x, z < 124 ? 121.75 : z < 131 ? 130.9 : z < 134 ? 133.3 : z]);
  /** La place est-elle déjà occupée ? */
  const pris = (x: number, z: number, r: number) => B.some((b) => Math.hypot(b[0] - x, b[1] - z) < r),
    pose = (x: number, z: number) => {
      if (pris(x, z, 2.4) || city.onRoad(x, z, 0.8) || city.push({ x, z }, 1)) return;
      B.push([x, z]);
    };
  for (let x = 22; x < 46; x += 4.3) pose(x, 131.6);
  for (let x = 66; x < 142; x += 4.6) {
    pose(x, 131.2);
    pose(x, 151.4);
  }
  for (let x = 64.5; x < 142; x += 9.2) pose(x, 121.75);
  const L = B.map(([x, z]) => {
    const s = 0.92 + R() * 0.16;
    city.addCirc(x, z, 0.72);
    return [x, 0, z, (((R() * 3) | 0) * Math.PI) / 2, s];
  });
  city.inst(
    mergeGeometries([
      boiteArrondie(1.3, 1, 1.3).translate(0, 0.56, 0),
      boiteArrondie(1.42, 0.14, 1.42).translate(0, 1.06, 0),
      boiteArrondie(1.1, 0.12, 1.1).translate(0, 0.06, 0),
    ]),
    peinture(0xf6f2e6),
    L,
    true,
    80,
  );
  city.inst(new THREE.CylinderGeometry(0.06, 0.08, 1.7, 7).translate(0, 1.9, 0), city.M.bark, L, true, 80);
  /** Arbre taillé en boule. */
  const boule = (d: number) => {
    const g = new THREE.SphereGeometry(1.08, d, (d * 0.7) | 0),
      p = g.attributes.position,
      c = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 1 + 0.045 * Math.sin(x * 9 + z * 5) * Math.cos(y * 8 + x * 3);
      p.setXYZ(i, x * k, y * k * 0.95 + 3.3, z * k);
      const v = 0.62 + (0.3 * (y + 1)) / 2 + 0.06 * Math.sin(x * 14 + y * 11 + z * 9);
      c.push(v * 0.8, v, v * 0.75);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  };
  city.inst(boule(20), city.M.leaf0, L, true, 80, boule(9));
  // graminées, lavandes, haies basses et fleurs
  const T: any[] = [[], [], []],
    H = [],
    F: any[] = [[], [], []];
  for (const [x0, z0, x1, z1] of PARTERRES) {
    const nz = 5,
      pas = (z1 - z0) / nz;
    for (let k = 0; k <= nz; k++)
      if (k && k < nz) for (let x = x0 + 1; x < x1 - 0.8; x += 1.5) H.push([x, 0, z0 + k * pas, 0, 1]);
    for (let i = 0; i < 260; i++) {
      const x = x0 + 0.7 + R() * (x1 - x0 - 1.4),
        z = z0 + 0.6 + R() * (z1 - z0 - 1.2),
        q = ((z - z0) / pas) % 1;
      if (q < 0.16 || q > 0.84) continue;
      const e = R();
      (e < 0.5 ? T[(R() * 3) | 0] : F[(R() * 3) | 0]).push([x, 0, z, R() * 6, 0.7 + R() * 0.6]);
    }
  }
  const touffe = (n: number, h: number, r: number) =>
    mergeGeometries(
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.28;
        return new THREE.ConeGeometry(0.07, h, 4)
          .translate(0, h / 2, 0)
          .rotateX(r)
          .rotateY(a);
      }),
    );
  (
    [
      ['#e8cf8a', 0.95, 0.42],
      ['#9a86d0', 0.7, 0.35],
      ['#a9b98a', 0.8, 0.5],
    ] as [string, number, number][]
  ).forEach(([c, h, r], i) => city.inst(touffe(9, h, r), peinture(c), T[i], false, 80));
  city.inst(boiteArrondie(1.52, 0.5, 0.55, 0.12).translate(0, 0.25, 0), peinture(0x5fa23f), H, false, 80);
  const fleurs = mergeGeometries(
    [0, 1, 2, 3, 4].map((i) =>
      new THREE.IcosahedronGeometry(0.13, 0).translate(
        Math.cos(i * 2.4) * 0.26,
        0.3 + (i % 2) * 0.12,
        Math.sin(i * 2.4) * 0.26,
      ),
    ),
  );
  for (const [x, z] of TREILLES)
    for (const y of [0.12, 0.67, 1.2])
      for (let k = -1.7; k < 1.8; k += 0.5)
        F[(R() * 3) | 0].push([x + (R() - 0.5) * 0.3, y, z + k, R() * 6, 1]);
  ['#e8434f', '#ffd23f', '#ff8fb4'].forEach((c, i) => city.inst(fleurs, peinture(c), F[i], false, 80));
  // longs bancs blancs à lattes
  const N: any[] = [],
    banc = (x: number, z: number, y: number) => {
      const c = Math.cos(y) * 1.7,
        s = Math.sin(y) * 1.7;
      N.push([x, 0, z, y, 1]);
      city.addSeg(x - c, z + s, x + c, z - s, 0.5, 1);
    };
  for (const x of [27, 32, 37]) for (const z of [135.6, 149.6]) banc(x, z, 0);
  for (const x of [75, 79.5, 84, 88.5]) banc(x, 133, 0);
  for (const z of [137, 141.2, 145.4]) banc(94, z, Math.PI / 2);
  city.inst(
    mergeGeometries([
      ...[-0.2, 0, 0.2].map((z) => boiteArrondie(3.4, 0.07, 0.16).translate(0, 0.46, z)),
      ...[-1.4, 0, 1.4].map((x) => boiteArrondie(0.1, 0.44, 0.5).translate(x, 0.22, 0)),
    ]),
    peinture(0xf3efe4),
    N,
    true,
    80,
  );
}
