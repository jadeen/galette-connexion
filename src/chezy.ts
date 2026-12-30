/**
 * Le boulevard de Chézy et la rue de Dinan, le long du canal.
 *
 * D'après les photos de rue Panoramax (2018 à 2023). Même principe que republique.ts : SPECS reconnaît chaque
 * bâtiment à son centre et lui donne un style ; chaque style est une fonction qui dessine les façades.
 *
 * prepare() passe avant la ville, chezyBuild() pose le décor, chezyLife() plante arbres et lampadaires.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, Path, paths, decale, rvb } from './places.js';
import { rng, toon } from './textures.js';
import { boiteArrondie } from './geo.js';
import type { City } from './city.js';
import type { Couleur, Point, Teinte } from './types.js';

const CREME = rvb('#ecd6a4'),
  SABLE = rvb('#e2cfa6'),
  CLAIR = rvb('#efe8d6'),
  BLANC = rvb('#f4f1e8'),
  TUFFEAU = rvb('#e9dfc6'),
  BRIQUE = rvb('#b5664a'),
  GRIS = rvb('#8a8780'),
  SOMBRE = rvb('#5a4a42'),
  TURQ = rvb('#3f9a98'),
  ARD = rvb('#6b7280');
// pas : largeur d'une travée ; ga : rez-de-chaussée ; n × fh : étages ; toit : [retrait, hauteur]
const RES = { gen: residence, c: CREME, base: CLAIR, pas: 3.1, ga: 3.3, n: 3, fh: 2.8, toit: [1.3, 2.7] };
/** Les bâtiments du quartier : leur centre (at), leur style (gen) et leurs réglages. */
const SPECS: any[] = [
  { at: [-512, -215], gen: hotel, H: 9 },
  { at: [-502, -238], gen: rangee, H: 8.6 }, // hôtel de tuffeau et maisons mitoyennes
  { at: [-525, -276], ...RES, loggia: 4, bow: [-532.5, -275] },
  { at: [-532, -297], ...RES, loggia: 3, arc: 1 },
  { at: [-544, -324], gen: maisonCreme, H: 10.4, rise: 1.6 },
  { at: [-546, -332], gen: polychrome, H: 10.4, rise: 1.4 },
  { at: [-547, -343], gen: polychrome, H: 10.4, rise: 1.6 },
  { at: [-537, -382], gen: panneaux, H: 12 },
  { at: [-497, -431], ...RES, c: BLANC, n: 4, loggia: 5 },
  { at: [-472, -544], ...RES, c: SABLE, n: 3, toit: null },
  ...[
    [-461, -575],
    [-477, -534],
    [-469, -554],
    [-476, -524],
  ].map((at) => ({ at, gen: moellons, H: 6, rise: 3 })),
  { at: [-382, -219], ...RES, n: 4, toit: [3, 5.4], volets: 1, base: GRIS },
  { at: [-411, -232], ...RES, n: 4 },
  { at: [-408, -247], ...RES, n: 4, balcon: 3 },
  { at: [-405, -264], ...RES, c: SABLE, n: 3 },
  { at: [-399, -280], ...RES, n: 2, balcon: 3 },
  { at: [-393, -310], ...RES, n: 3, balcon: 4 },
  { at: [-386, -351], ...RES, c: SABLE, n: 3, vitrine: 1 },
];
const centre = (contour: Point[]): Point => [
    contour.reduce((a, p) => a + p[0], 0) / contour.length,
    contour.reduce((a, p) => a + p[1], 0) / contour.length,
  ],
  ligne = (p: number[][]): Point[] => p.map(([x, z]): Point => [x, z]);
// décale une ligne ouverte : d > 0 vers la gauche du sens de marche
const longe = (trace: Point[], ecart: number): Point[] =>
  trace.map((q, i): Point => {
    const a = trace[Math.max(0, i - 1)],
      b = trace[Math.min(trace.length - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [q[0] + ((b[1] - a[1]) / l) * ecart, q[1] - ((b[0] - a[0]) / l) * ecart];
  });
// du sud au nord : piste cyclable, allée piétonne et bord du canal
const PISTE = ligne([
  [-541.9, -252.3],
  [-548.1, -279.4],
  [-556.3, -306.6],
  [-563.6, -333.2],
  [-564.9, -350.5],
  [-564.6, -358.6],
  [-561.4, -377.2],
  [-559.5, -383.2],
  [-541.4, -425],
  [-530.1, -452.5],
  [-514.8, -489.5],
  [-507.3, -508.2],
  [-499.3, -527.3],
  [-489.6, -550.5],
  [-481.4, -570],
  [-476.5, -581.4],
  [-467.5, -603.1],
  [-458.9, -624],
  [-450.5, -644.1],
  [-439.6, -669.5],
]);
const ALLEE = ligne([
  [-545.7, -256.7],
  [-552.3, -275.7],
  [-563.2, -309.5],
  [-568.2, -325.2],
  [-570.1, -334.4],
  [-571.4, -348.7],
  [-570.8, -358.6],
  [-569.4, -369.4],
  [-566.7, -378.1],
  [-561.6, -391.7],
  [-549.8, -420],
  [-529.5, -468.6],
  [-519.6, -491.8],
  [-507.3, -521.5],
  [-481.1, -583.4],
  [-460.3, -633.6],
]);
const BERGE = ligne([
  [-549.4, -253.6],
  [-565.8, -305.1],
  [-574.2, -334.3],
  [-574.5, -357.8],
  [-569.9, -382],
  [-563.1, -398.6],
  [-558.2, -410.4],
  [-546.6, -438.3],
  [-524.2, -492],
  [-497.9, -555.4],
  [-453.8, -658.9],
  [-449.3, -674.2],
]);
const PISTE_SUD = ligne([
    [-510.6, -131.6],
    [-535.2, -219.2],
    [-541.9, -252.3],
  ]),
  MURET = ligne([
    [-505.4, -141],
    [-512, -164],
    [-528.3, -221],
    [-531.6, -236],
  ]); // passage Saint-Cast, entre le canal et le boulevard

// avant la construction : largeurs, revêtements et gabarits réels
export function prepare(city: City) {
  for (const b of city.D.b) {
    const c = centre(b.r).map(Math.trunc),
      s = SPECS.find((s) => s.at[0] == c[0] && s.at[1] == c[1]);
    if (s) b.cu = { ...s, H: s.H ?? s.ga + s.n * s.fh + 0.3, rise: s.rise ?? null, dorm: 1 };
    if (c[0] == -338 && c[1] == -276) Object.assign(b, { k: 'plaster', l: 2 });
    if (c[0] == -496 && c[1] == -191) Object.assign(b, { k: 'brick', l: 3 });
  }
  city.chezy = [];
  for (const r of city.D.roads) {
    if (r.n == 'Rue de Dinan') {
      r.k = 'residential';
      r.w = 4.4;
    }
    if (r.n == 'Passage Saint-Cast') {
      r.w = 5;
      r.lampes = 1;
    }
    if (r.n != 'Boulevard de Chézy') continue;
    r.w = r.k == 'primary' ? 5.4 : 4.8;
    r.lampes = 1;
    const p = r.p;
    for (let i = 0; i + 3 < p.length; i += 2)
      city.chezy.push({ ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], w: r.w });
  }
  for (const c of city.D.cross) {
    const s = city.chezy.find((s: any) => city.sd(c[0], c[1], s) < 1.5);
    if (s) c[3] = s.w;
  }
}
/** Le point est-il dans le quartier ? Donne ses règles propres pour les arbres et le mobilier. */
const chezyD = (city: City, x: number, z: number) =>
  Math.min(...city.chezy.map((s: any) => city.sd(x, z, s)));
// nature du bord du canal : « haie » plantée, « mur » de quai, ou rien de particulier
export function berge(city: City, x: number, z: number) {
  if (x < -615 || x > -440 || z > -128 || z < -676) return null;
  return z > -254 && chezyD(city, x, z) < 21 ? 'mur' : 'haie';
}
export function parapet(city: City, u: Point, v: Point) {
  const l = Math.hypot(v[0] - u[0], v[1] - u[1]),
    a = -Math.atan2(v[1] - u[1], v[0] - u[0]),
    x = (u[0] + v[0]) / 2,
    z = (u[1] + v[1]) / 2;
  city.box(x, z, 'uni', x, 0.45, z, l + 0.02, 0.9, 0.34, a, rvb('#a9a498'));
  city.box(x, z, 'uni', x, 0.95, z, l + 0.02, 0.12, 0.5, a, rvb('#c4beb0'));
}

/** La travée donne-t-elle sur la rue, ou est-elle collée à un voisin ? */
const visible = (city: City, P: Path, s: number) => {
  const f = P.frame(s);
  return !city.inBuilding(f.o[0] + f.n[0] * 0.8, f.o[1] + f.n[1] * 0.8);
};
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
function residence(K: Kit, city: City, contour: Point[], style: any) {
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
function hotel(K: Kit, city: City, contour: Point[], style: any) {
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
function rangee(K: Kit, city: City, contour: Point[], style: any, batiment: any) {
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
function maisonCreme(K: Kit, city: City, contour: Point[]) {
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
function polychrome(K: Kit, city: City, contour: Point[]) {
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
function panneaux(K: Kit, city: City) {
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
function moellons(K: Kit, city: City, contour: Point[], style: any) {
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

// muret et garde-corps entre le passage bas et le boulevard
function muret(city: City) {
  for (let i = 1; i < MURET.length; i++) {
    const a = MURET[i - 1],
      b = MURET[i],
      P = new Path([a, b]),
      K = new Kit(city, ...a),
      f = P.frame(P.L / 2),
      n = Math.round(P.L / 2);
    K.box(f, P.L, 0.45, 0.3, 0, 0, 0, 'uni', rvb('#a9a498'));
    for (let k = 0; k < n; k++) {
      const u = P.at((k / n) * P.L),
        v = P.at(((k + 1) / n) * P.L);
      K.quad(
        'rail',
        [
          [u[0], 0.45, u[1]],
          [v[0], 0.45, v[1]],
          [v[0], 1.4, v[1]],
          [u[0], 1.4, u[1]],
        ],
        [f.n[0], 0, f.n[1]],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        [1, 1, 1],
      );
    }
    city.addSeg(...a, ...b, 1.4, 1);
  }
}
// mur de clôture en schiste, ouvert là où passe un chemin
function mur(city: City, trace: Point[], haut: number) {
  const roads = city.D.roads.filter((r) => !r.t),
    coupe = (a: Point, b: Point) => {
      const o = [];
      for (const r of roads)
        for (let i = 1; i < r.pts.length; i++) {
          const p = r.pts[i - 1],
            q = r.pts[i],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            ex = q[0] - p[0],
            ez = q[1] - p[1],
            den = dx * ez - dz * ex;
          if (Math.abs(den) < 1e-6) continue;
          const t = ((p[0] - a[0]) * ez - (p[1] - a[1]) * ex) / den,
            w = ((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / den;
          if (t >= -0.02 && t <= 1.02 && w >= 0 && w <= 1) o.push([t * Math.hypot(dx, dz), r.w / 2 + 1]);
        }
      return o.sort((p, q) => p[0] - q[0]);
    };
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1],
      b = trace[i],
      P = new Path([a, b]),
      K = new Kit(city, ...a),
      f = P.frame(P.L / 2);
    let s = 0;
    const bout = (s0: number, s1: number) => {
      if (s1 - s0 < 0.8) return;
      const u = P.at(s0),
        v = P.at(s1),
        o = (p: number[], d: number): Point => [p[0] + f.n[0] * d, p[1] + f.n[1] * d];
      for (const [p, q] of [
        [o(u, 0.22), o(v, 0.22)],
        [o(v, -0.22), o(u, -0.22)],
      ])
        K.wall(new Path([p, q]), 0, s1 - s0, 0, { h: haut, m: 'schiste' });
      const m = P.frame((s0 + s1) / 2);
      K.box(m, s1 - s0 + 0.1, 0.14, 0.62, 0, haut, 0, 'granit', [0.9, 0.9, 0.9]);
      for (const e of [-1, 1])
        K.box(m, 0.16, haut, 0.46, e * ((s1 - s0) / 2), 0, 0, 'granit', [0.85, 0.85, 0.85]);
      city.addSeg(...u, ...v, haut);
    };
    for (const [t, w] of coupe(a, b)) {
      bout(s, t - w);
      s = Math.max(s, t + w);
    }
    bout(s, P.L);
  }
}

// après la chaussée : bâtiments, revêtements, murs
export function chezyBuild(city: City) {
  for (const b of city.D.b)
    if (b.cu?.gen)
      b.cu.gen(
        new Kit(city, (b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2),
        city,
        b.r.slice().reverse(),
        b.cu,
        b,
      );
  city.layer('_voie', 'asphalt', 4, 0.055);
  city.M._voie.color.set('#ffe3c0');
  city.layer('_herbe', 'grass', 3, 0.045);
  city.poly('_herbe', [...longe(PISTE, 1.3), ...BERGE.slice().reverse()], [], 5);
  city.ribbon('_voie', PISTE, 2.6, 5);
  city.ribbon('_voie', ALLEE, 2.2, 5);
  city.layer('_beton', 'kerb', 4, 0.055);
  city.M._beton.color.set('#c2bdb2');
  city.ribbon('_beton', longe(PISTE_SUD, 0.3), 3, 4);
  muret(city);
  const V = longe(
    ligne([
      [-556.7, -322.7],
      [-559.5, -335],
      [-560.4, -350],
      [-559.3, -362.2],
      [-556.5, -375.3],
      [-551.7, -388],
      [-542, -412],
    ]),
    -4.1,
  );
  city.ribbon('_herbe', V, 1.7, 5, false); // accotement planté devant les immeubles
  const schiste = new Path(
    [
      [-385.8, -278.9],
      [-395, -241.5],
    ].map(([x, z]): Point => [x - 0.16, z - 0.04]),
  );
  new Kit(city, -390, -260).facade(schiste, 10, [
    {
      h: 6.6,
      m: 'schiste',
      op: () => ({
        w: 1.3,
        h: 3.2,
        y: 1.8,
        r: 0.65,
        d: 0.14,
        f: 0.16,
        fm: 'uni',
        fc: BRIQUE,
        g: 'uni',
        gc: SOMBRE,
        sill: 0,
      }),
    },
    { h: 0.6, m: 'uni', c: CLAIR },
  ]);
  mur(
    city,
    [
      [-385.4, -279.6],
      [-381, -300],
      [-375.2, -320],
      [-361, -357],
      [-339, -356.6],
      [-329.6, -354],
    ],
    3.3,
  );
  mur(
    city,
    [
      [-326, -417.6],
      [-338.6, -416.8],
      [-346, -397.6],
      [-355, -373.2],
      [-339.4, -369.4],
    ],
    3.1,
  );
  mur(
    city,
    [
      [-310.4, -517],
      [-312.3, -508.7],
      [-314.8, -497.2],
    ],
    2.9,
  );
}

// mobilier : platanes, haies, lampadaires, bordure de la piste
export function chezyLife(city: City) {
  const R = rng(1838),
    peinture = (c: THREE.ColorRepresentation, o: any = {}) => toon({ color: c, roughness: 0.8, ...o }),
    libre = (x: number, z: number, r: number) =>
      !city.inBuilding(x, z) && !city.inWater(x, z) && !city.onRoad(x, z, r),
    /** Appelle fn tous les d mètres le long d'une ligne. */
    avance = (p: Point[], d: number, fn: (...a: any[]) => any) => {
      const P = new Path(p);
      for (let s = d / 2; s < P.L; s += d) fn(P.frame(s), s);
    };
  const A: any[] = [[], []],
    T: any[] = [],
    H: any[] = [[], []],
    B: any[] = [],
    L: any[] = [],
    C: any[] = [];
  const platane = (x: number, z: number, s: number) => {
    const l = [x, 0, z, R() * 6, s];
    T.push(l);
    A[R() < 0.5 ? 0 : 1].push(l);
    city.addCirc(x, z, 0.4);
  };
  const milieu = PISTE.slice(0, -3).map((p, i): Point => {
    let b = null,
      d = 1e9;
    for (let k = 1; k < ALLEE.length; k++) {
      const a = ALLEE[k - 1],
        c = ALLEE[k],
        dx = c[0] - a[0],
        dz = c[1] - a[1],
        t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))),
        q = [a[0] + dx * t, a[1] + dz * t],
        e = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (e < d) {
        d = e;
        b = q;
      }
    }
    return [p[0] * 0.5 + b[0] * 0.5, p[1] * 0.5 + b[1] * 0.5];
  });
  avance(milieu.slice(1), 9.5, ({ o }) => platane(o[0] + R() * 0.5, o[1] + R() - 0.5, 1.65 + R() * 0.4)); // rangée de platanes
  for (const p of city.waterP)
    for (const r of p)
      for (let i = 0; i < r.length; i++) {
        const a = r[i],
          c = r[(i + 1) % r.length],
          l = Math.hypot(c[0] - a[0], c[1] - a[1]);
        for (let d = R(); d < l; d += 1.5) {
          const x = a[0] + ((c[0] - a[0]) * d) / l,
            z = a[1] + ((c[1] - a[1]) * d) / l;
          if (berge(city, x, z) != 'haie' || city.onRoad(x, z, 2.5, 1)) continue;
          const n = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l],
            s = city.inWater(x + n[0] * 0.6, z + n[1] * 0.6) ? -1 : 1,
            k = 0.55 + R() * 0.5;
          if (R() < 0.12) continue;
          H[R() < 0.5 ? 0 : 1].push([x + n[0] * s * 0.5, -0.15, z + n[1] * s * 0.5, R() * 6, k]);
          if (R() < 0.07 && libre(x + n[0] * s * 1.2, z + n[1] * s * 1.2, 1.3))
            platane(x + n[0] * s * 1.2, z + n[1] * s * 1.2, 0.9 + R() * 0.5);
        }
      }
  const { tronc, crown } = city.arbre;
  city.inst(tronc, city.M.platane, T, true, 160);
  for (const [l, ...c] of [
    [A[0], 5, 52, 2.1, 2.3, 5.6],
    [A[1], 9, 46, 1.9, 2.6, 5.6],
    [H[0], 12, 26, 1, 0.8, 0.9],
    [H[1], 14, 24, 0.9, 1.1, 1.1],
  ])
    city.inst(crown(...c), city.M.leaf0, l, true, 80, crown(...c, false));
  const pres = (x: number, z: number) =>
    city.D.cross.some((c) => Math.hypot(c[0] - x, c[1] - z) < 6) ||
    city.D.roads.some(
      (r) =>
        !/Chézy|Saint-Cast/.test(r.n) &&
        /ary|resid|living|service|unclass/.test(r.k) &&
        r.pts.some(
          (p, i) =>
            i &&
            city.sd(x, z, { ax: r.pts[i - 1][0], az: r.pts[i - 1][1], bx: p[0], bz: p[1] }) < r.w / 2 + 2,
        ),
    );
  const bord = (p: Point[], d: number) =>
    avance(longe(p, d), 2, ({ o, t }) => {
      if (chezyD(city, ...(o as Point)) > 2.45 && !pres(...(o as Point)))
        B.push([o[0], 0, o[1], Math.atan2(-t[1], t[0]), 1]);
    });
  bord(PISTE, -1.35);
  bord(PISTE_SUD, -1.4);
  city.inst(boiteArrondie(2.02, 0.2, 0.34).translate(0, 0.12, 0), peinture(0xb9b4a8), B);
  const lampadaire = (p: Point[], d: number, e: number) =>
    avance(longe(p, d), e, ({ o, n }) => {
      if (city.inWater(...(o as Point)) || city.inBuilding(...(o as Point))) return;
      const s = chezyD(city, o[0] + n[0], o[1] + n[1]) < chezyD(city, ...(o as Point)) ? 1 : -1;
      L.push([o[0], 0, o[1], Math.atan2(n[0] * s, n[1] * s), 1]);
      city.addCirc(...(o as Point), 0.14);
    });
  lampadaire(PISTE.slice(0, -3), 1.9, 27);
  lampadaire(MURET, 0, 27);
  const bras = new THREE.TorusGeometry(1.3, 0.045, 6, 12, Math.PI * 0.5)
    .rotateY(-Math.PI / 2)
    .translate(0, 7.2, 1.3);
  city.inst(
    mergeGeometries([
      new THREE.CylinderGeometry(0.06, 0.11, 7.2, 8).translate(0, 3.6, 0),
      bras,
      new THREE.CylinderGeometry(0.2, 0.1, 0.14, 10).translate(0, 8.45, 1.5),
    ]),
    peinture(0x7f858a, { metalness: 0.5, roughness: 0.5 }),
    L,
  );
  city.inst(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10).translate(0, 8.36, 1.5), city.M.lamp, L, false);
  city.lamps.push(...L);
  avance(
    longe(
      ligne([
        [-556.7, -322.7],
        [-559.5, -335],
        [-560.4, -350],
        [-559.3, -362.2],
        [-556.5, -375.3],
        [-551.7, -388],
        [-542, -412],
      ]),
      -4.3,
    ),
    4.5,
    ({ o }) => {
      C.push([o[0], 0, o[1], R(), 1]);
    },
  );
  city.inst(boiteArrondie(0.28, 0.45, 0.28).translate(0, 0.22, 0), peinture(0x9c968a), C);
}
