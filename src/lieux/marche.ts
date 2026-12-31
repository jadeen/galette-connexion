/**
 * Le marché des Lices : les étals, dehors et sous les halles.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, mk, tex, toon } from '../image/textures.js';
import { QUART } from './mairie.js';
import type { City } from '../ville/ville.js';
import type { Point } from '../commun/types.js';

// marché couvert : [enseigne, tablier du vendeur, réplique]
const METIERS = [
  [
    'LÉGUMES',
    '#3f6b46',
    'Cocos de Paimpol, artichauts, tout vient de la région. Les carottes, elles, viennent en chantant.',
  ],
  [
    'FROMAGES',
    '#e9dfc6',
    'Ce fromage-là, on l’emballe deux fois. Pas pour le protéger lui. Pour vous protéger, vous.',
  ],
  ['POISSONS', '#2d557c', 'Pêché cette nuit ! Regardez-le, il a l’œil plus vif que le mien.'],
  ['CIDRE', '#6d4a2c', 'Brut ou doux ? Attention, il y a une mauvaise réponse.'],
  ['FLEURS', '#7a4a7a', 'Des tulipes pour vous faire pardonner ? Prenez deux bouquets, on ne sait jamais.'],
  ['PAIN', '#efe6d2', 'La miche est encore tiède. Le boulanger aussi, il est debout depuis deux heures.'],
  ['HUÎTRES', '#2f6f78', 'Des creuses de Cancale. Avec un citron, et surtout pas de question.'],
  ['MIEL', '#c98f22', 'Miel de sarrasin. Les abeilles ont le permis de travailler le samedi.'],
  ['VOLAILLES', '#a5322c', 'Un poulet coucou de Rennes ! Une célébrité locale, un peu plate en interview.'],
  ['GALETTES', '#24262b', 'Blé noir, eau, sel. Celui qui ajoute du lait, je le raccompagne à la porte.'],
];

/** Modèles des étals : une forme par métier, recopiée ensuite. */
function etals() {
  // marchandises, une géométrie et une matière par métier
  const g = (l: any[]) => mergeGeometries(l.map((q: any) => (q.index ? q.toNonIndexed() : q))),
    repete = (nx: number, nz: number, f: (x: number, z: number, i: number, k: number) => any) => {
      const o = [];
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++)
          o.push(f(-1.25 + (2.5 * (i + 0.5)) / nx, -0.12 + (0.7 * (k + 0.5)) / nz, i, k));
      return g(o);
    },
    cy = (r: number, r2: number, h: number, s: number, x: number, y: number, z: number) =>
      new THREE.CylinderGeometry(r, r2, h, s).translate(x, y, z),
    sp = (r: number, x: number, y: number, z: number, a = 1, b = 1, c = 1) =>
      new THREE.SphereGeometry(r, 8, 6).scale(a, b, c).translate(x, y, z),
    Y = 0.86;
  return [
    [repete(9, 3, (x, z, i) => sp(0.11, x, Y + 0.09, z, 1, 0.8 + (i % 3) * 0.25, 1)), '#6f9a3c'],
    [repete(5, 2, (x, z, i, k) => cy(0.2, 0.2, 0.13 + ((i + k) % 2) * 0.1, 16, x, Y + 0.09, z)), '#e6bf62'],
    [
      repete(7, 2, (x, z) => sp(0.09, x, Y + 0.07, z, 1, 0.6, 2.4)),
      '#a9bcc8',
      { metalness: 0.45, roughness: 0.3 },
    ],
    [repete(10, 2, (x, z) => cy(0.025, 0.055, 0.34, 8, x, Y + 0.17, z)), '#2f4a2a', { roughness: 0.15 }],
    [
      repete(8, 3, (x, z, i, k) =>
        new THREE.IcosahedronGeometry(0.13, 0).translate(x, Y + 0.26 + (k % 2) * 0.08, z),
      ),
      '#d65a86',
    ],
    [repete(6, 2, (x, z) => sp(0.13, x, Y + 0.08, z, 0.8, 0.6, 1.5)), '#b87b3c'],
    [repete(9, 4, (x, z, i) => sp(0.075, x, Y + 0.04, z, 1, 0.45, 1.3)), '#8d8f88'],
    [repete(9, 2, (x, z) => cy(0.075, 0.075, 0.17, 10, x, Y + 0.09, z)), '#d8931f', { roughness: 0.2 }],
    [repete(6, 2, (x, z) => sp(0.13, x, Y + 0.1, z, 0.9, 0.75, 1.25)), '#e3b894'],
    [repete(4, 2, (x, z, i) => cy(0.24, 0.24, 0.06 + (i % 2) * 0.05, 18, x, Y + 0.05, z)), '#8a6034'],
  ];
}

/** Installe les étals, les vendeurs et les clients dans les halles. */
export function marcheCouvert(city: City, couleur: any, boite: any) {
  const by = METIERS.map((): any[] => []),
    all = [],
    lampes = [],
    R = rng(1871);
  city.folk = [];
  let k = 0;
  for (const h of city.halls) {
    const place = (u: number, v: number): Point => [
      h.x + h.t[0] * u + h.n[0] * v,
      h.z + h.t[1] * u + h.n[1] * v,
    ];
    let q = 0;
    for (const [v, s] of [
      [4, -1],
      [-4, 1],
      [h.W - 2.9, -1],
      [2.9 - h.W, 1],
    ])
      for (const d of [-1, 1])
        for (let u = 4.6; u + 1.5 < h.L - 3.4; u += 4.1) {
          // s : côté des clients
          const p = place(u * d, v),
            yaw = Math.atan2(h.n[0] * s, h.n[1] * s),
            m = (k++ * 3) % METIERS.length,
            l = [p[0], 0, p[1], yaw, 1];
          by[m].push(l);
          all.push(l);
          for (const x of [-0.95, 0, 0.95])
            city.addCirc(p[0] + Math.cos(yaw) * x, p[1] - Math.sin(yaw) * x, 0.62);
          if (q++ % 3 != 2) {
            const w = place(u * d + (R() - 0.5), v - s * 1.15);
            city.folk.push({
              x: w[0],
              z: w[1],
              yaw,
              apron: METIERS[m][1],
              who: METIERS[m][0],
              line: METIERS[m][2],
            });
          }
        }
    const e = h.L - 2,
      w = h.W - 5.6;
    for (const sg of [1, -1])
      for (let i = 0; i < 4; i++) {
        const loop = (
          [
            [-e + 0.5, 0],
            [0, 0],
            [e - 0.5, 0],
            [e, w * sg],
            [0, w * sg],
            [-e, w * sg],
          ] as [number, number][]
        ).map((c) => place(...c));
        city.folk.push({
          loop,
          i: (i * 2 + (sg > 0 ? 0 : 1)) % 6,
          off: (R() - 0.5) * 1.4,
          sp: 0.8 + R() * 0.5,
        });
      }
    for (const v of [-1, 0, 1])
      for (let u = -h.L + 6; u <= h.L - 5; u += (h.L * 2 - 12) / 4) {
        const p = place(u, v * (h.W - 5.6));
        lampes.push([p[0], v ? 4.4 : 5.4, p[1], 0, 1]);
      }
  }
  poseEtals({ city, boite, couleur, all, by, lampes });
  city.inst(new THREE.SphereGeometry(0.11, 10, 8), city.M.lamp, lampes, false);
  return lampes;
}

/** Ce que les étapes de marcheCouvert se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageMarcheCouvert {
  city?: City;
  boite?: any;
  couleur?: any;
  all?: any[];
  by?: any[][];
  lampes?: any[];
}

/** Les étals, leurs marchandises et leurs lampes. */
function poseEtals({ city, boite, couleur, all, by, lampes }: PartageMarcheCouvert) {
  city.inst(
    mergeGeometries([
      boite(2.9, 0.06, 1.15, 0, 0.82, 0.22),
      boite(2.9, 0.8, 0.04, 0, 0.41, 0.78),
      boite(0.04, 0.8, 1, -1.43, 0.41, 0.22),
      boite(0.04, 0.8, 1, 1.43, 0.41, 0.22),
    ]),
    couleur(0xb89468),
    all,
  );
  city.inst(
    mergeGeometries(
      [-1.4, 1.4].map((x) => new THREE.CylinderGeometry(0.025, 0.025, 2.55, 5).translate(x, 1.27, -0.3)),
    ),
    couleur(0x3b4745, { metalness: 0.5 }),
    all,
  );
  etals().forEach(([g, c, o], i) => {
    if (!by[i].length) return;
    city.inst(g, couleur(c, o), by[i]);
    city.inst(
      mergeGeometries([
        boite(2.96, 0.3, 0.03, 0, 0.72, 0.82),
        boite(2.96, 0.02, 0.3, 0, 0.86, 0.68),
        ...Array.from({ length: 8 }, (_, a) =>
          new THREE.CylinderGeometry(0.18, 0.18, 0.03, 12)
            .rotateX(QUART)
            .translate(-1.3 + a * 0.371, 0.57, 0.82),
        ),
      ]),
      couleur(METIERS[i][1], { roughness: 0.95 }),
      by[i],
    );
    if (METIERS[i][0] == 'FLEURS')
      city.inst(
        mergeGeometries(
          Array.from({ length: 24 }, (_, a) =>
            new THREE.CylinderGeometry(0.09, 0.06, 0.24, 7).translate(
              -1.25 + (2.5 * ((a >> 2) + 0.5)) / 6,
              0.98,
              -0.12 + (0.7 * ((a % 4) + 0.5)) / 4,
            ),
          ),
        ),
        couleur(0x4d7a3d),
        by[i],
      );
    const cv = mk(512, 96),
      x = cv.getContext('2d');
    x.fillStyle = METIERS[i][1];
    x.fillRect(0, 0, 512, 96);
    const clair = /^#(e|f)/.test(METIERS[i][1]);
    x.fillStyle = x.strokeStyle = clair ? '#3a2c1e' : '#fdf3da';
    x.lineWidth = 4;
    x.strokeRect(8, 8, 496, 80);
    x.font = '700 58px Georgia,serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(METIERS[i][0], 256, 51, 460);
    const t = tex(cv);
    city.inst(
      mergeGeometries([
        new THREE.PlaneGeometry(2.7, 0.5).translate(0, 2.35, -0.27),
        new THREE.PlaneGeometry(2.7, 0.5).rotateY(Math.PI).translate(0, 2.35, -0.33),
      ]),
      toon({ map: t, roughness: 0.8 }),
      by[i],
      false,
    );
  });
  city.inst(
    mergeGeometries([
      new THREE.CylinderGeometry(0.06, 0.34, 0.24, 14, 1, true).translate(0, 0.12, 0),
      new THREE.CylinderGeometry(0.012, 0.012, 1.6, 4).translate(0, 1, 0),
    ]),
    couleur(0x24413b, { side: 2, metalness: 0.4 }),
    lampes,
    false,
  );
}
