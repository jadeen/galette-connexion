/**
 * L'hôtel de ville de Rennes, avec son beffroi.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { vec2, paths, PIERRE, rvb, Path, decale, contour, NOIR, BLANC } from './contours.js';
import { Kit } from './kit.js';
import { mk, toon, tex } from '../image/textures.js';
import { oculus } from './republique/outils.js';
import type { Point } from '../commun/types.js';
import type { City } from '../ville/ville.js';

/** Le tuffeau presque blanc des étages, et le granit gris-brun du rez-de-chaussée. */
const TUF = [1.03, 1.08, 1.2],
  GRANIT = [0.9, 0.93, 1.02];

export const statue = (ailes: any) =>
  mergeGeometries([
    new THREE.LatheGeometry(
      [
        [0.42, 0],
        [0.36, 0.5],
        [0.24, 1.05],
        [0.3, 1.4],
        [0.12, 1.62],
        [0.001, 1.64],
      ].map(vec2),
      10,
    ),
    new THREE.SphereGeometry(0.17, 10, 8).translate(0, 1.8, 0),
    new THREE.CapsuleGeometry(0.075, 0.7, 3, 6).translate(0, 0.38, 0).rotateZ(-0.7).translate(0.24, 1.4, 0),
    new THREE.CapsuleGeometry(0.075, 0.5, 3, 6).rotateZ(0.5).translate(-0.32, 1.15, 0.06),
    ...(ailes
      ? [-1, 1].map((s) =>
          new THREE.ConeGeometry(0.28, 1.3, 4)
            .scale(1, 1, 0.25)
            .rotateZ(-s * 0.75)
            .translate(s * 0.5, 1.55, -0.2),
        )
      : []),
  ]);

/** Points d'un arc d'ellipse, de l'angle a0 à l'angle a1. */
export const arc = (
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  a0: number,
  a1: number,
  n: number,
): Point[] =>
  Array.from({ length: n + 1 }, (_, i): Point => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + rx * Math.sin(a), cz + rz * Math.cos(a)];
  });
export const QUART = Math.PI / 2;

/** Hôtel de Ville : deux ailes concaves autour d'une niche vide et de la tour de l'horloge. */
export function mairie(city: City) {
  const K = new Kit(city, 0, -7),
    S = arc(6.9, -1.5, -7.7, 8.8, 0, QUART, 10),
    N = arc(6.4, -12.3, -7.4, -8.8, QUART, 0, 10); // les deux ailes concaves
  const ring: Point[] = [
    [12.6, 35],
    [12.6, 9.2],
    [6.9, 9.2],
    ...S,
    ...N,
    [6.4, -23.2],
    [11, -23.2],
    [10.6, -47.4],
    [-15.2, -47.6],
    [-15, -36.8],
    [-9.2, -36.8],
    [-9.1, -27.2],
    [-14.8, -27.2],
    [-13.8, 11.5],
    [-10, 11.4],
    [-9.7, 24],
    [-13.5, 24],
    [-13.2, 35.2],
  ];
  ailes(ring, K);
  oeilsDeBoeuf(city, ring, K);
  const zc = corpsCentral(K);
  // tour de l'horloge
  const X = -3.2,
    Z = zc;
  futDeLaTour(K, X, Z);
  const ouv = (r: any, a: any, w: any, h: any, y: any, m: any, c: any, b: any) => {
    const F = { n: [Math.sin(a), Math.cos(a)], t: [Math.cos(a), -Math.sin(a)] },
      g = (B: number, o: number, mm: string, cc: number[]) => {
        const C = contour(w, h, y, w / 2 - 0.01, B);
        K.tris(
          mm,
          C.map((q) => [X + F.n[0] * (r + o) + F.t[0] * q[0], q[1], Z + F.n[1] * (r + o) + F.t[1] * q[0]]),
          THREE.ShapeUtils.triangulateShape(C.map(vec2), []),
          [F.n[0], 0, F.n[1]],
          C.map((q): Point => [q[0] / w + 0.5, (q[1] - y) / h]),
          cc,
        );
      };
    if (b) g(b, 0.02, 'uni', c);
    g(0, 0.06, m, m == 'uni' ? NOIR : BLANC);
  };
  for (let i = 0; i < 4; i++) {
    const a = i * QUART;
    ouv(4, a, 2.1, 5.9, 18, 'uni', PIERRE, 0.3);
    for (const s of [-1, 1])
      for (const d of [0.5, 0.72]) {
        const q = a + s * d;
        K.column(X + Math.sin(q) * 4.1, Z + Math.cos(q) * 4.1, 0.24, 17.8, 6.5);
      }
  }
  horloge(city, K, X, Z);
  clocher(K, X, Z, ouv);
}

/** Les façades des deux ailes et leurs corniches. */
function ailes(ring: Point[], K: Kit) {
  for (const P of paths(ring)) {
    const f = P.frame(P.L / 2),
      main = f.n[0] > 0.9 && P.L > 20 && P.p.length == 2,
      n = P.L < 2.6 ? 0 : Math.max(1, Math.round(P.L / 4.4)),
      /** Travée masquée par la tour. */
      cachee = (i: number) => {
        const q = P.at(((i + 0.5) * P.L) / n);
        return f.n[0] > 0.5 && Math.abs(q[1] + 6.9) < 7.4 && q[0] < 5;
      },
      centrale = (i: number) => main && i == n >> 1;
    K.facade(P, n, [
      {
        h: 6.2,
        m: 'granit',
        c: GRANIT,
        op: (i) =>
          cachee(i)
            ? null
            : centrale(i)
              ? { w: 2.1, h: 3.9, y: 0.12, g: 'porte', fc: PIERRE, sill: 0 }
              : { w: 2, h: 4.5, y: 0.55, r: 0.98, fm: 'granit', fc: GRANIT, key: 1 },
      },
      {
        h: 5.7,
        m: 'tuf',
        c: TUF,
        op: (i) =>
          cachee(i)
            ? null
            : { w: 1.75, h: 4.2, y: 0.5, r: centrale(i) ? 0.87 : 0.16, rail: 1, key: 1, fc: TUF },
      },
      {
        h: 3.3,
        m: 'tuf',
        c: TUF,
        op: (i) => (cachee(i) ? null : { w: 1.55, h: 2, y: 0.55, r: 0.24, rail: 0.5, fc: TUF, key: 1 }),
      },
    ]);
    if (P.L > 4)
      for (const s of [0.5, P.L - 0.5]) K.box(P.frame(s), 0.9, 8.7, 0.14, 0, 6.5, 0.05, 'tuf', TUF); // chaînes d'angle
    if (main) {
      for (const u of [-2.3, -1.55, 1.55, 2.3]) {
        K.column(f.o[0] + f.t[0] * u + f.n[0] * 0.75, f.o[1] + f.t[1] * u + f.n[1] * 0.75, 0.27, 0, 5.7);
        K.column(f.o[0] + f.t[0] * u + f.n[0] * 0.3, f.o[1] + f.t[1] * u + f.n[1] * 0.3, 0.24, 6.5, 4.7);
      }
      K.box(f, 5.8, 0.5, 1.7, 0, 5.7, 0.75, 'uni', PIERRE);
      K.strip(
        'rail',
        [f.o[0] + f.t[0] * -2.9 + f.n[0] * 1.55, f.o[1] + f.t[1] * -2.9 + f.n[1] * 1.55],
        [f.o[0] + f.t[0] * 2.9 + f.n[0] * 1.55, f.o[1] + f.t[1] * 2.9 + f.n[1] * 1.55],
        6.2,
        1,
        2,
      );
      K.box(f, 5.8, 0.4, 0.9, 0, 11.2, 0.3, 'uni', PIERRE);
      K.fronton(f, 5.8, 1.5, 0.7, 0, 11.6, 0, 'uni', PIERRE);
      for (const u of [-1, 1]) {
        const g = new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6).rotateX(0.7).translate(0, 8.4, 1.7);
        g.rotateY(Math.atan2(f.n[0], f.n[1])).translate(f.o[0] + f.t[0] * u, 0, f.o[1] + f.t[1] * u);
        K.put('uni', g, rvb('#d8d4c8'));
      }
    }
  }
  K.band(ring, 0, 0.5, 0.12, 'granit', GRANIT);
  K.band(ring, 6.05, 0.35, 0.28);
  K.band(ring, 11.75, 0.24, 0.16);
  K.band(ring, 14.6, 0.35, 0.35);
  K.band(ring, 14.95, 0.32, 0.75);
}

/** Les lucarnes rondes du toit, en retrait au-dessus de la corniche. */
function oeilsDeBoeuf(city: City, ring: Point[], K: Kit) {
  const b = city.D.b.find((q) => /Hôtel-de-Ville de R/.test(q.n || '')),
    recul = Math.max(...(b?.rv || [0, 0, 11]).filter((_, i) => i % 3 == 2)),
    pente = 9 / recul;
  for (const P of paths(ring)) {
    const face = P.frame(P.L / 2).n[0] > 0.5;
    if (!face || P.L < 8) continue;
    const places = P.L > 20 && P.p.length == 2 ? [0.2, 0.5, 0.8] : [0.35, 0.7];
    for (const k of places) {
      const f = P.frame(P.L * k),
        o = -2.1,
        y = 15.2 + 2.1 * pente + 0.85,
        a = Math.atan2(f.n[0], f.n[1]);
      if (Math.abs(f.o[1] + 6.9) < 7 && f.o[0] < 5) continue;
      K.put(
        'slate',
        new THREE.CylinderGeometry(1.02, 1.02, 2.6, 16)
          .rotateX(Math.PI / 2)
          .translate(0, 0, -1.35)
          .rotateY(a)
          .translate(f.o[0] + f.n[0] * o, y, f.o[1] + f.n[1] * o),
      );
      oculus(K, f, 0, y, 0.72, o, PIERRE, 1.1);
      K.box(f, 2.5, 0.4, 0.7, 0, y - 1.2, o, 'uni', PIERRE);
    }
  }
}

/** Le corps central : grande niche vide, colonnes jumelées et fronton. */
function corpsCentral(K: Kit) {
  // corps central : grande niche vide, colonnes jumelées, fronton
  const x = 1.3,
    z0 = -1.3,
    z1 = -12.5,
    zc = (z0 + z1) / 2,
    P = new Path([
      [x, z0],
      [x, z1],
    ]),
    f = P.frame(P.L / 2),
    Bk: Point[] = [
      [x, z0],
      [x, z1],
      [-7, z1],
      [-7, z0],
    ];
  K.solid(
    [
      [x, z0],
      [x, z1],
      [-3, z1],
      [-3, z0],
    ],
    17,
  );
  K.facade(P, 1, [
    {
      h: 16.6,
      m: 'tuf',
      c: TUF,
      op: () => ({
        w: 3.5,
        h: 9.4,
        y: 1.4,
        r: 1.74,
        d: 1.1,
        g: 'tuf',
        gc: rvb('#fffdf6'),
        f: 0.34,
        fc: TUF,
        sill: 0,
      }),
    },
  ]);
  for (const q of paths(Bk).slice(1)) K.wall(q, 0, q.L, 0, { h: 16.6, m: 'tuf', c: TUF });
  for (let i = 0; i < 6; i++)
    K.cyl(
      x - 0.95,
      zc - 1.35 + i * 0.54,
      0.1,
      0.03,
      2,
      7.4 - Math.abs(i - 2.5) * 0.5,
      'uni',
      rvb('#fffdf4'),
      6,
    ); // drapé de la niche
  K.box(f, 4.4, 1.1, 1.3, 0, 0.3, 0.4, 'granit', GRANIT);
  for (const s of [-1, 1]) {
    K.box(f, 3.1, 7.6, 0.9, s * 3.95, 0, 0.3, 'granit', GRANIT);
    K.box(f, 3.3, 0.35, 1.2, s * 3.95, 7.6, 0.35, 'uni', PIERRE);
    for (const u of [3.1, 4.75]) K.column(x + 0.42, zc + s * u, 0.42, 7.95, 6.4);
  }
  K.box(f, 3.2, 1.1, 0.4, 0, 11.4, 0.1, 'uni', TUF);
  K.fronton(f, 3.6, 0.9, 0.5, 0, 12.5, 0, 'uni', PIERRE, 1);
  K.band(Bk, 14.35, 0.8, 0.85);
  K.band(Bk, 15.15, 0.4, 1.15);
  K.fronton(f, 13.2, 2.7, 1.5, 0, 15.55, -0.6, 'uni', PIERRE);
  K.cap(decale(Bk, 0.6), 16.7, 'zinc');
  return zc;
}

/** Le fût de la tour de l'horloge. */
function futDeLaTour(K: Kit, X: -3.2, Z: number) {
  K.lathe(
    'tuf',
    X,
    Z,
    [
      [4.35, 15],
      [4.35, 17.4],
      [4, 17.6],
      [4, 24.6],
    ].map(([a, b]): Point => [a, b]),
    TUF,
    32,
  );
  K.lathe(
    'uni',
    X,
    Z,
    [
      [4.1, 24.3],
      [4.35, 24.5],
      [4.4, 24.9],
      [4.85, 25.1],
      [4.85, 25.5],
      [2.9, 25.7],
    ],
    PIERRE,
    32,
  );
  K.lathe(
    'uni',
    X,
    Z,
    [
      [4.36, 17.3],
      [4.6, 17.4],
      [4.6, 17.7],
      [4, 17.8],
    ],
    PIERRE,
    32,
  );
}

/** Les quatre cadrans : le dessin, puis leur pose. */
function horloge(city: City, K: Kit, X: -3.2, Z: number) {
  const c = mk(256, 256),
    g = c.getContext('2d');
  g.fillStyle = '#c9a552';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#33567f';
  g.beginPath();
  g.arc(128, 128, 116, 0, 7);
  g.fill();
  g.strokeStyle = '#f0e2b4';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(128, 128, 82, 0, 7);
  g.stroke();
  g.fillStyle = '#f6e9bd';
  g.font = '700 25px Georgia,serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => {
    g.save();
    g.translate(128, 128);
    g.rotate((i * Math.PI) / 6);
    g.fillText(t, 0, -98);
    g.restore();
  });
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.strokeStyle = '#f6e9bd';
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(90, 100);
  g.moveTo(128, 128);
  g.lineTo(148, 58);
  g.stroke();
  const cm = toon({
    map: tex(c),
    emissiveMap: tex(c),
    emissive: 0xffffff,
    emissiveIntensity: 0,
    roughness: 0.6,
  });
  city.M.clock = cm;
  for (let i = 0; i < 4; i++) {
    const a = i * QUART;
    K.put(
      'uni',
      new THREE.CylinderGeometry(1.5, 1.5, 0.5, 28)
        .rotateX(QUART)
        .translate(0, 21.9, 4)
        .rotateY(a)
        .translate(X, 0, Z),
      PIERRE,
    );
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.32, 32), cm);
    m.position.set(X + Math.sin(a) * 4.27, 21.9, Z + Math.cos(a) * 4.27);
    m.rotation.y = a;
    city.group.add(m);
  }
}

/** Le dôme, le lanternon et la boule dorée. */
function clocher(
  K: Kit,
  X: -3.2,
  Z: number,
  ouv: (r: any, a: any, w: any, h: any, y: any, m: any, c: any, b: any) => void,
) {
  K.lathe(
    'slate',
    X,
    Z,
    [
      [3.7, 25.6],
      [3.5, 26.2],
      [3, 26.9],
      [2.95, 31],
      [3.5, 31.3],
      [3.5, 31.6],
      [3.1, 32.2],
      [3, 32.8],
      [2.5, 34],
      [1.6, 34.9],
      [1, 35.2],
    ],
    rvb('#e4eaf2'),
    24,
  );
  for (let i = 0; i < 8; i++) ouv(2.97, (i * Math.PI) / 4, 1.15, 3, 27.4, 'uni', rvb('#5a6672'), 0.14);
  K.lathe(
    'slate',
    X,
    Z,
    [
      [1, 35.1],
      [1, 35.5],
      [0.75, 35.7],
      [0.75, 36.6],
      [1.15, 36.8],
      [1.1, 37.2],
      [0.45, 38],
      [0.2, 38.5],
    ],
    BLANC,
    12,
  );
  K.lathe(
    'or',
    X,
    Z,
    [
      [0.2, 38.4],
      [0.3, 38.7],
      [0.08, 39],
      [0.05, 42],
      [0, 42.1],
    ],
    BLANC,
    8,
  );
  K.put('or', new THREE.SphereGeometry(0.28, 12, 8).translate(X, 40.2, Z));
}
