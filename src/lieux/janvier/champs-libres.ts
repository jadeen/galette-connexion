/**
 * Les Champs Libres (Christian de Portzamparc, 2006). Trois bâtiments emboîtés, un par institution :
 * le coffre de pierre rose du musée de Bretagne, posé sur un rez-de-chaussée de verre ; la bibliothèque, pyramide de
 * verre à l'envers ; le dôme de zinc du planétarium. Et Le 360, le long immeuble de verre voisin.
 */
import { Kit } from '../kit.js';
import { decale, Path, paths, rvb } from '../contours.js';
import { ecrit, lames, oriente, poteaux, repereProche, ruban } from './volumes.js';
import { BAS, COFFRE, HALL, HAUT, RESERVES, SOMMET, hall, pyramide } from './hall.js';
import { hallAt } from '../halles.js';
import type { Point, Teinte } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

const ROSE = rvb('#d2a9a6'),
  JOINT = rvb('#77504f'),
  SOMBRE = rvb('#3a3b46'),
  ZINC = rvb('#b3bac4'),
  ARDOISE = rvb('#949ba9'),
  BLANC = rvb('#f3f3f1'),
  BETON = rvb('#d5d1cb'),
  TOIT = rvb('#a5a4aa'),
  BRUN = rvb('#7d5a50');

export function champsLibres(city: City) {
  const b = city.D.b.find((q) => /^Les Champs Libres$/.test(q.n || ''));
  if (!b) return;
  const K = new Kit(city, 395, 686, true);
  // le parvis est dallé : pas de pelouse semée au hasard ici
  const parvis: Point[] = [
    [236, 682],
    [345, 656],
    [344, 726],
    [306, 712],
    [240, 706],
  ];
  city.sansJardin.push(Object.assign(parvis, { x0: 236, x1: 345, z0: 656, z1: 726 }));
  hall(city);
  rezDeChaussee(city, K);
  coffre(K);
  bibliotheque(K);
  // le dôme du planétarium
  const profil: number[][] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * (Math.PI / 2);
    profil.push([Math.max(0.01, 11.8 * Math.cos(a)), 10 + 11.5 * Math.sin(a)]);
  }
  K.lathe('zinc', 366, 686.6, profil, ZINC, 40);
  for (const i of [3, 6, 9, 11]) {
    const [r, y] = profil[i];
    K.cyl(366, 686.6, r + 0.07, r + 0.05, y, 0.1, 'uni', ZINC.map((v) => v * 0.8), 40); // prettier-ignore
  }
  barreDeZinc(K);
  b.top = 26;
}

/** Le rez-de-chaussée vu de la rue : le hall est vitré et ouvert, les réserves, au sud, restent fermées. */
function rezDeChaussee(city: City, K: Kit) {
  for (const mur of paths(RESERVES)) {
    const f = mur.frame(mur.L / 2);
    if (hallAt(city, f.o[0] + f.n[0], f.o[1] + f.n[1])) continue; // mur intérieur : voir hall.ts
    K.wall(mur, 0, mur.L, 0, { h: BAS, m: 'baie', c: [1.25, 1.3, 1.35] });
    if (mur.L > 5) poteaux(K, mur, 0.1, mur.L - 0.1, 3.6, 0, BAS, 0.14, 0.18, BRUN);
    K.box(mur.frame(mur.L / 2), mur.L, 0.12, 0.16, 0, 2.7, 0.05, 'uni', BRUN);
  }
  // les grands panneaux de couleur de l'entrée ouest
  const ouest = repereProche(HALL, 341, 684).mur;
  const couleurs: [number, Teinte][] = [
    [0.3, rvb('#9bcb3c')],
    [0.44, rvb('#e8b45c')],
    [0.58, rvb('#4e9fd6')],
    [0.72, rvb('#f0e6da')],
  ];
  for (const [t, teinte] of couleurs)
    K.box(ouest.frame(ouest.L * t), 3.4, 1.6, 0.1, 0, 2.9, 0.12, 'uni', teinte);

  // les piliers du passage couvert, le long du cours des Alliés
  const nord = new Path([
    [440.4, 650.6],
    [338.2, 672.8],
  ]);
  for (let s = 1; s < nord.L; s += 8.4) {
    const [x, z] = nord.at(s);
    if ((x > 368 && x < 376) || Math.abs(x - 382) < 3) continue; // un sentier, puis la porte
    K.cyl(x, z, 0.32, 0.32, 0, BAS, 'uni', BETON, 14);
    city.addCirc(x, z, 0.36);
  }
  const vitre = repereProche(HALL, 408, 664);
  ruban(city, ecrit('les Champs Libres', 14, 1.7, '#ffffff', null, 0.86), vitre.mur, vitre.s - 7, vitre.s + 7, 2.75, 1.6, 0.24); // prettier-ignore

  // le sas de verre de l'auditorium, à l'ouest
  const sas = oriente([
    [342.4, 697.6],
    [331.7, 700],
    [333.7, 709.3],
    [344.4, 707.1],
  ]);
  for (const mur of paths(sas)) {
    K.wall(mur, 0, mur.L, 0, { h: 4.3, m: 'baie', c: [1.1, 1.1, 1.15] });
    poteaux(K, mur, 0.1, mur.L - 0.1, 2.6, 0, 4.4, 0.16, 0.2, BRUN);
  }
  K.band(sas, 4.2, 0.35, 0.15, 'uni', BRUN);
  K.cap(sas, 4.5, 'uni', [], SOMBRE);
  K.solid(sas, 4.5);
  const entree = repereProche(sas, 337, 698.8);
  ruban(city, ecrit('les Champs Libres', 9.4, 1.3, '#ffffff', null, 0.86), entree.mur, entree.mur.L / 2 - 4.7, entree.mur.L / 2 + 4.7, 2.75, 1.3, 0.24); // prettier-ignore
}

/** Le coffre du musée : de grandes plaques roses, fissurées comme une falaise, aux joints de travers. */
function coffre(K: Kit) {
  const contour = COFFRE;
  for (const mur of paths(contour)) {
    K.wall(mur, 0, mur.L, BAS, { h: HAUT - BAS, m: 'uni', c: JOINT });
    plaques(K, mur);
  }
  K.cap(contour, BAS, 'uni', [decale(HALL, -0.03)], rvb('#8d8480'), -1);
  K.band(contour, HAUT, 0.18, 0.12, 'uni', ROSE);
  K.cap(contour, HAUT + 0.12, 'uni', [], TOIT);
  // les rares fenêtres : de longs cadres qui dépassent du mur
  for (const [x, z, l, h, y] of [
    [389, 660.5, 9.5, 1.7, 7.4],
    [339.2, 683, 6.4, 1.7, 7.4],
    [345.4, 711.5, 3.6, 1.2, 8.2],
    [347.4, 720.8, 1.5, 1.2, 8.2],
  ]) {
    const { mur, s } = repereProche(contour, x, z),
      f = mur.frame(s);
    for (const haut of [0, 1]) K.box(f, l, 0.24, 0.85, 0, y + haut * (h - 0.24), 0.35, 'uni', ROSE);
    for (const cote of [-1, 1]) K.box(f, 0.24, h, 0.85, cote * (l / 2 - 0.12), y, 0.35, 'uni', ROSE);
    const vitre = [dehors(mur, s - l / 2 + 0.2, 0.3), dehors(mur, s + l / 2 - 0.2, 0.3)] as Point[];
    K.wall(new Path(vitre), 0, l - 0.4, y + 0.2, { h: h - 0.4, m: 'baie', c: [1.5, 1.6, 1.7] });
  }
}

/** Couvre un mur de plaques irrégulières, sur deux rangs, puis trace leurs fissures. */
function plaques(K: Kit, mur: Path) {
  const n = Math.round(mur.L / 7.2),
    pas = mur.L / n,
    ecart = 0.045,
    h = HAUT - BAS,
    // les coins des plaques, partagés entre voisines
    coins = [0, 1, 2].map((j) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const bord = i == 0 || i == n;
        return [
          i * pas + (bord ? 0 : (K.R() - 0.5) * pas * 0.45),
          j == 1 ? BAS + h * (0.5 + (bord ? 0 : (K.R() - 0.5) * 0.34)) : BAS + (j * h) / 2,
        ];
      }),
    ),
    f = mur.frame(mur.L / 2),
    N = [f.n[0], 0, f.n[1]],
    p = ([s, y]: number[], o: number) => {
      const q = dehors(mur, s, o);
      return [q[0], y, q[1]];
    },
    uv = (s: number[][]) => s.map((q) => [q[0] / 4, q[1] / 4]);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < n; i++) {
      const C = [coins[j][i], coins[j][i + 1], coins[j + 1][i + 1], coins[j + 1][i]],
        milieu = [0, 1].map((k) => C.reduce((a, q) => a + q[k], 0) / 4),
        plaque = C.map((q) => q.map((v, k) => v + Math.sign(milieu[k] - v) * ecart)),
        teinte = ROSE.map((v) => v * (0.92 + K.R() * 0.16));
      K.quad('uni', plaque.map((q) => p(q, 0.07)), N, uv(plaque), teinte); // prettier-ignore
      // un point de la plaque, u et v allant de 0 à 1
      const dans = (u: number, v: number) =>
        [0, 1].map(
          (k) =>
            (plaque[0][k] * (1 - u) + plaque[1][k] * u) * (1 - v) +
            (plaque[3][k] * (1 - u) + plaque[2][k] * u) * v,
        );
      for (let q = 0; q < 3; q++) {
        let v = 0.15 + K.R() * 0.7,
          a = dans(0.03, v);
        const m = 5,
          pente = (K.R() - 0.5) * 0.12;
        for (let u = 1; u <= m; u++) {
          v = Math.min(0.95, Math.max(0.05, v + pente + (K.R() - 0.5) * 0.12));
          const b = dans(0.03 + (0.94 * u) / m, v),
            e = 0.035 + K.R() * 0.05;
          // une ombre et, dessous, un bord éclairé : le trait paraît creusé
          for (const [d, k] of [
            [0, 0.68],
            [-e, 1.16],
          ]) {
            const trait = [
              [a[0], a[1] + d],
              [b[0], b[1] + d],
              [b[0], b[1] + d + e],
              [a[0], a[1] + d + e],
            ];
            K.quad('uni', trait.map((t) => p(t, 0.085)), N, uv(trait), teinte.map((t) => t * k)); // prettier-ignore
          }
          a = b;
        }
      }
    }
}

/** La bibliothèque : cinq étages de verre qui s'élargissent vers le haut, sous une dalle blanche. */
function bibliotheque(K: Kit) {
  const ETAGES = 4,
    y = (e: number) => HAUT + (e * (SOMMET - HAUT)) / ETAGES,
    anneau = (e: number) => pyramide(y(e));
  for (let e = 0; e < ETAGES; e++) {
    const A = anneau(e),
      B = anneau(e + 1);
    A.forEach((a, i) => {
      const j = (i + 1) % A.length,
        P = [a, A[j], B[j], B[i]],
        l = Math.hypot(P[1][0] - a[0], P[1][1] - a[1]),
        t = [(P[1][0] - a[0]) / l, (P[1][1] - a[1]) / l],
        h = y(1) - y(0),
        N = [-t[1] * 0.93, -0.36, t[0] * 0.93];
      K.quad(
        'baie',
        P.map((q, k) => [q[0], y(e + (k > 1 ? 1 : 0)), q[1]]),
        N,
        P.map((q, k) => [((q[0] - a[0]) * t[0] + (q[1] - a[1]) * t[1]) / 4 + e * 0.37, k > 1 ? h / 4 : 0]),
        [1.75, 1.95, 1.95],
      );
      if (e) return;
      // les montants blancs, d'une seule pièce du coffre au toit
      const C = pyramide(SOMMET),
        n = Math.round(l / 2.4),
        point = (D: Point[], u: number, yy: number) => [
          D[i][0] + (D[j][0] - D[i][0]) * u - t[1] * 0.05,
          yy,
          D[i][1] + (D[j][1] - D[i][1]) * u + t[0] * 0.05,
        ];
      for (let k = 0; k <= n; k++) K.beam(point(A, k / n, HAUT), point(C, k / n, SOMMET), 0.12, 0.12, BLANC);
    });
    K.band(A, y(e) - 0.12, 0.26, 0.16, 'uni', BLANC);
  }
  const haut = y(ETAGES),
    dalle = decale(pyramide(SOMMET), 0.9);
  K.cap(dalle, haut, 'uni', [], BLANC, -1);
  K.band(dalle, haut, 0.55, 0.05, 'uni', BLANC);
  K.cap(dalle, haut + 0.5, 'uni', [], rvb('#d9d8d6'));
}

/** Les bureaux, au sud : une longue coque de zinc sombre, au bout arrondi, percée de petites fenêtres. */
function barreDeZinc(K: Kit) {
  const contour = oriente([
      [357, 709.5],
      [365.1, 708.2],
      [426.5, 694.8],
      [450, 688.2],
      [452.4, 699.6],
      [358.6, 720.4],
    ]),
    H = 7.2;
  for (const mur of paths(contour)) {
    const n = Math.round(mur.L / 4.2),
      bout = mur.frame(mur.L / 2).n[0] < -0.8;
    K.facade(
      mur,
      Math.max(1, n),
      [0, 1].map((e) => ({
        h: H / 2,
        m: 'zinc',
        c: ARDOISE,
        op: (i: number) =>
          bout
            ? { w: 4, h: 3, y: 0.3, d: 0.1, f: 0.1, fc: SOMBRE, sill: 0, g: 'baie', gc: [1.5, 1.6, 1.7] as Teinte }
            : mur.L > 8 && (i * 3 + e) % 4
              ? { w: 1, h: 1.4, y: 1.1, d: 0.15, f: 0.08, fc: BLANC, sill: 0, g: 'baie', gc: [1.5, 1.6, 1.7] as Teinte }
              : null,
      })),
      HAUT,
    ); // prettier-ignore
  }
  const A = contour,
    B = decale(contour, -0.7),
    C = decale(contour, -2.2);
  K.slope(A, HAUT + H, B, HAUT + H + 1.1, 'zinc', ARDOISE);
  K.slope(B, HAUT + H + 1.1, C, HAUT + H + 1.8, 'zinc', ARDOISE);
  K.cap(C, HAUT + H + 1.8, 'zinc', [], ARDOISE);
}

/** Point du mur à s mètres du début, avancé de o mètres vers la rue. */
const dehors = (mur: Path, s: number, o: number): Point => {
  const f = mur.frame(s);
  return [f.o[0] + f.n[0] * o, f.o[1] + f.n[1] * o];
};

/** Le 360 : une façade de verre de soixante mètres où se reflètent les platanes du cours des Alliés. */
export function le360(city: City) {
  const b = city.D.b.find((q) => /^Le 360$/.test(q.n || ''));
  if (!b) return;
  const contour = oriente(b.r),
    K = new Kit(city, 272, 694, true),
    H = 11,
    ROUILLE = rvb('#a5674c');
  for (const mur of paths(contour)) {
    const f = mur.frame(mur.L / 2);
    if (f.n[1] < -0.8 && mur.L > 40) {
      K.wall(mur, 0, mur.L, 0, { h: H, m: 'baie', c: [1.15, 1.25, 1.35] });
      poteaux(K, mur, 0.1, mur.L - 0.1, 4, 0, H, 0.1, 0.16, SOMBRE);
      for (const y of [3.6, 7.3]) K.box(mur.frame(mur.L / 2), mur.L, 0.1, 0.14, 0, y, 0.05, 'uni', SOMBRE);
    } else if (f.n[0] > 0.8 && f.o[0] > 300) {
      // le pignon : une grille de métal rouillée au-dessus d'un socle noir
      K.wall(mur, 0, mur.L, 0, { h: 3.4, m: 'uni', c: SOMBRE });
      K.wall(mur, 0, mur.L, 3.4, { h: H - 3.4, m: 'uni', c: ROUILLE });
      lames(K, mur, 0.1, mur.L - 0.1, 0.45, 3.4, H - 3.4, 0.08, 0.16, ZINC);
    } else {
      const n = Math.max(1, Math.round(mur.L / 3.2));
      K.facade(
        mur,
        n,
        [0, 1, 2].map(() => ({
          h: H / 3,
          m: 'uni',
          c: BETON,
          op: () =>
            mur.L > 4 ? { w: 2.3, h: 1.7, y: 1, d: 0.2, f: 0.06, fc: SOMBRE, sill: 0, g: 'baie' } : null,
        })),
      );
    }
  }
  K.band(contour, H, 0.3, 0.12, 'uni', SOMBRE);
  K.cap(contour, H + 0.25, 'uni', [], TOIT);
  b.top = H;
}
