/**
 * Autour des accès du métro : véranda, ascenseur et kiosque.
 */
import { paths, decale, rvb } from '../contours.js';
import { BLEU, ZINC, PIERRE, NEUTRE, place, NOIR, PALE, rect, SOMBRE } from './outils.js';
import { mk, toon, tex } from '../../image/textures.js';
import { panneau, rond } from '../../transports/metro/catalogue.js';
import type { Kit } from '../kit.js';
import type { City } from '../../ville/ville.js';
import type { Point, Pinceau, Matiere, Repere, Teinte } from '../../commun/types.js';

export function veranda(K: Kit, city: City, contour: Point[]) {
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
export function ascenseur(K: Kit, city: City, contour: Point[], style: any, batiment: any) {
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
  const nom = peintPanneaux(city, ouest, sens);
  coquesDeMetal({ w, cx, cz, e, H, K, B1, B2 });
  facesVitrees({ cx, w, cz, ouest, K, e, H, INOX, nom });
  K.box({ o: [cx, cz], t: [1, 0], n: [0, 1] }, w * 2 + 0.1, 0.1, e * 2, 0, H - 0.12, 0, 'uni', INOX);
  K.box({ o: [cx, cz], t: [1, 0], n: [0, 1] }, 0.9, 0.12, 0.9, 0, 0.02, 0, 'uni', INOX);
}

/** Ce que les étapes de ascenseur se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageAscenseur {
  w?: 1.32;
  cx?: number;
  cz?: number;
  e?: 1.05;
  H?: 5.3;
  K?: Kit;
  B1?: number[];
  B2?: number[];
  ouest?: boolean;
  INOX?: Teinte;
  nom?: string;
}

/** Peint le disque et les panneaux de l’ascenseur. */
function peintPanneaux(city: City, ouest: boolean, sens: 'La Poterie' | 'Kennedy') {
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
  return nom;
}

/** Les deux coques de métal bronze. */
function coquesDeMetal({ w, cx, cz, e, H, K, B1, B2 }: PartageAscenseur) {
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
}

/** Les faces vitrées, dont la porte. */
function facesVitrees({ cx, w, cz, ouest, K, e, H, INOX, nom }: PartageAscenseur) {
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
}
export function kiosque(K: Kit, contour: Point[], teinte: Teinte) {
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
export const kiosqueB = (K: Kit, city: City, contour: Point[]) =>
  kiosque(K, contour.length == 4 ? contour : rect(-1.3, 140.4, 3.2, 144.9), SOMBRE);
