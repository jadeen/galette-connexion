/**
 * Le boulevard de Chézy vu du ciel : couleurs, liste des bâtiments, piste cyclable, allée et berge.
 */
import { rvb } from '../contours.js';
import { residence, hotel, rangee, maisonCreme, polychrome, panneaux, moellons } from './immeubles.js';
import type { Point } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';
import type { Path } from '../contours.js';

export const CREME = rvb('#ecd6a4'),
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
export const RES = {
  gen: residence,
  c: CREME,
  base: CLAIR,
  pas: 3.1,
  ga: 3.3,
  n: 3,
  fh: 2.8,
  toit: [1.3, 2.7],
};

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
export const centre = (contour: Point[]): Point => [
    contour.reduce((a, p) => a + p[0], 0) / contour.length,
    contour.reduce((a, p) => a + p[1], 0) / contour.length,
  ],
  ligne = (p: number[][]): Point[] => p.map(([x, z]): Point => [x, z]);

// décale une ligne ouverte : d > 0 vers la gauche du sens de marche
export const longe = (trace: Point[], ecart: number): Point[] =>
  trace.map((q, i): Point => {
    const a = trace[Math.max(0, i - 1)],
      b = trace[Math.min(trace.length - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [q[0] + ((b[1] - a[1]) / l) * ecart, q[1] - ((b[0] - a[0]) / l) * ecart];
  });

// du sud au nord : piste cyclable, allée piétonne et bord du canal
export const PISTE = ligne([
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
export const ALLEE = ligne([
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
export const BERGE = ligne([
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
export const PISTE_SUD = ligne([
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
export const chezyD = (city: City, x: number, z: number) =>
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
export const visible = (city: City, P: Path, s: number) => {
  const f = P.frame(s);
  return !city.inBuilding(f.o[0] + f.n[0] * 0.8, f.o[1] + f.n[1] * 0.8);
};
