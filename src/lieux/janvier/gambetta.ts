/**
 * Autour de l'avenue Gambetta : la tour de la Sécurité sociale, l'hôtel des impôts et la cité Paul-Ricœur.
 */
import * as THREE from 'three';
import { Kit } from '../kit.js';
import { decale, Path, paths, rvb } from '../contours.js';
import { ecrit, lames, oriente, panneaux, poteaux, ruban } from './volumes.js';
import type { Point, Teinte } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

const BETON = rvb('#d9d2c6'),
  BETON_CLAIR = rvb('#e6e2dc'),
  SOMBRE = rvb('#383a46'),
  TOIT = rvb('#a5a4aa'),
  ALU = rvb('#d3dae3'),
  ALU_CLAIR = rvb('#eef1f5'),
  BLANC: Teinte = [1, 1, 1];

/**
 * La tour de la Sécurité sociale (Louis Arretche, 1973), où loge la CPAM : dix-sept étages de caissons de béton
 * posés sur de gros piliers.
 */
export function cpam(city: City) {
  const b = city.D.b.find((q) => /^CPAM d'Ille/.test(q.n || ''));
  if (!b) return;
  const contour = oriente(b.r),
    K = new Kit(city, 377, 607, true),
    BAS = 7.6,
    NIVEAUX = 16,
    h = 3,
    H = BAS + NIVEAUX * h;
  // le rez-de-chaussée : vitres noires en retrait derrière les piliers
  const hall = decale(contour, -1.6);
  for (const mur of paths(hall)) {
    K.wall(mur, 0, mur.L, 0, { h: 1.2, m: 'uni', c: BETON });
    K.wall(mur, 0, mur.L, 1.2, { h: BAS - 1.2, m: 'baie', c: rvb('#a4a7b8') });
  }
  for (const mur of paths(contour)) {
    const n = Math.round(mur.L / 6.6);
    for (let i = 0; i <= n; i++) {
      const s = Math.min(mur.L - 0.7, Math.max(0.7, (i * mur.L) / n));
      K.box(mur.frame(s), 1.3, BAS, 1.5, 0, 0, -0.75, 'uni', BETON);
    }
    K.box(mur.frame(mur.L / 2), mur.L, 1, 0.4, 0, 0, -0.2, 'uni', BETON); // le muret
  }
  K.cap(decale(contour, 0.5), BAS, 'uni', [], BETON.map((v) => v * 0.75), -1); // prettier-ignore
  // les étages débordent un peu
  const corps = decale(contour, 0.5);
  K.band(corps, BAS - 0.1, 0.5, 0.25, 'uni', BETON);
  for (const mur of paths(corps)) {
    const n = Math.round(mur.L / 2.25);
    for (let e = 0; e < NIVEAUX; e++)
      for (let i = 0; i < n; i++) caisson(K, mur, (i * mur.L) / n, mur.L / n, BAS + 0.4 + e * h, h);
  }
  // le couronnement, en retrait, qui cache les machines
  K.band(corps, H + 0.4, 0.5, 0.2, 'uni', BETON);
  K.cap(corps, H + 0.85, 'uni', [], TOIT);
  const haut = decale(contour, -1.8);
  for (const mur of paths(haut)) {
    K.wall(mur, 0, mur.L, H + 0.8, { h: 4.2, m: 'uni', c: BETON });
    lames(K, mur, 0.2, mur.L - 0.2, 1.1, H + 1.2, 3.4, 0.4, 0.35, BETON_CLAIR);
  }
  K.band(haut, H + 4.8, 0.4, 0.4, 'uni', BETON);
  K.cap(haut, H + 5.1, 'uni', [], TOIT);
  b.top = H + 5;
  pavillon(city);
}

/** Le pavillon vitré de la CAF, au pied de la tour, sous un toit blanc qui déborde. C'est lui qui porte l'enseigne. */
function pavillon(city: City) {
  const b = city.D.b.find((q) => /^Caf d'Ille/.test(q.n || ''));
  if (!b) return;
  const contour = oriente(b.r),
    K = new Kit(city, 400, 597, true),
    H = 7.4;
  for (const mur of paths(contour)) {
    K.wall(mur, 0, mur.L, 0, { h: 0.9, m: 'granit', c: [0.95, 1, 1.12] });
    K.wall(mur, 0, mur.L, 0.9, { h: H - 0.9, m: 'baie' });
    if (mur.L > 8) poteaux(K, mur, 0.2, mur.L - 0.2, 1.6, 0.9, H - 0.9, 0.1, 0.16, ALU_CLAIR);
  }
  K.band(contour, 3.9, 0.5, 0.14, 'uni', ALU);
  // l'auvent s'évase vers le haut
  K.band(contour, H, 0.35, 0.7, 'uni', ALU_CLAIR);
  K.band(contour, H + 0.35, 0.45, 1.3, 'uni', ALU_CLAIR);
  K.cap(contour, H + 0.8, 'uni', [], TOIT);
  b.top = H + 0.8;
  // l'enseigne, contre la tour, côté esplanade
  const sud = paths(contour).find((m) => m.L > 25 && m.frame(m.L / 2).n[1] > 0.8);
  if (!sud) return;
  K.box(sud.frame(5.6), 10.6, 1.9, 0.3, 0, 4.3, 0.3, 'uni', SOMBRE);
  ruban(city, ecrit('SÉCURITÉ SOCIALE', 10, 1.2, '#ffffff', null, 0.92), sud, 0.6, 10.6, 4.65, 1.2, 0.5);
}

/** Un caisson de façade : un cadre de béton dont les bords plongent vers une petite fenêtre. */
function caisson(K: Kit, mur: Path, s: number, l: number, y: number, h: number) {
  const f = mur.frame(s + l / 2),
    N = [f.n[0], 0, f.n[1]],
    T = [f.t[0], 0, f.t[1]],
    p = (u: number, v: number, d: number) => [
      f.o[0] + f.t[0] * u - f.n[0] * d,
      y + v,
      f.o[1] + f.t[1] * u - f.n[1] * d,
    ],
    /** Rectangle centré, à la profondeur d. */
    cadre = (w: number, bas: number, haut: number, d: number) => [
      p(-w / 2, bas, d),
      p(w / 2, bas, d),
      p(w / 2, haut, d),
      p(-w / 2, haut, d),
    ],
    A = cadre(l, 0, h, 0),
    B = cadre(l - 0.36, 0.3, h - 0.2, 0),
    C = cadre(l * 0.5, 0.85, h - 0.55, 0.62),
    uv = [
      [0, 0],
      [0.5, 0],
      [0.5, 0.5],
      [0, 0.5],
    ],
    k = 0.96 + K.R() * 0.08,
    cotes = [
      [0, 0.9, 0], // l'appui regarde le ciel
      [-T[0] * 0.8, 0, -T[2] * 0.8],
      [0, -0.9, 0],
      [T[0] * 0.8, 0, T[2] * 0.8],
    ];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      biais = cotes[i].map((v, q) => v + N[q] * 0.55);
    K.quad('uni', [A[i], A[j], B[j], B[i]], N, uv, BETON.map((v) => v * k)); // prettier-ignore
    K.quad('uni', [B[i], B[j], C[j], C[i]], biais, uv, BETON_CLAIR.map((v) => v * [1, 0.88, 0.7, 0.94][i])); // prettier-ignore
  }
  // un carreau pris au hasard dans la texture : les bureaux ne s'allument pas tous
  const u = Math.floor(K.R() * 4) / 4,
    v = Math.floor(K.R() * 4) / 4;
  K.quad(
    'baie',
    C,
    N,
    [
      [u, v],
      [u + 0.25, v],
      [u + 0.25, v + 0.25],
      [u, v + 0.25],
    ],
    [1.5, 1.6, 1.7],
  );
}

/** L'hôtel des impôts : une barre de béton clair aux fenêtres décalées, et un corps bas à gros piliers. */
export function impots(city: City) {
  if (!city.D.b.some((q) => /^Hôtel des impôts/.test(q.n || ''))) return;
  const K = new Kit(city, 372, 512, true),
    h = 3.15,
    ANNEXE: Point[] = [
      [371, 481],
      [378, 479.5],
      [375.7, 468.5],
      [383.4, 467],
      [388, 488.9],
      [373.3, 492],
    ],
    BARRE: Point[] = [
      [353.5, 462.2],
      [368.3, 459.5],
      [381.9, 523.1],
      [367.2, 526.3],
    ],
    BAS: Point[] = [
      [356.5, 528.8],
      [396.5, 519.8],
      [404.5, 556.4],
      [364.5, 565.3],
    ];
  for (const forme of [BARRE, ANNEXE]) {
    const contour = oriente(forme),
      autre = forme == BARRE ? ANNEXE : BARRE,
      H = 0.9 + 5 * h;
    for (const mur of paths(contour)) {
      const n = Math.max(1, Math.round(mur.L / 2.6)),
        cache = (i: number) => {
          const f = mur.frame(((i + 0.5) * mur.L) / n),
            x = f.o[0] + f.n[0] * 0.6,
            z = f.o[1] + f.n[1] * 0.6;
          return city.dans(x, z, autre) || city.dans(x, z, BAS);
        };
      K.facade(mur, n, [
        { h: 0.9, m: 'granit', c: [0.95, 1, 1.12] },
        ...Array.from({ length: 5 }, (_, e) => ({
          h,
          m: 'uni',
          c: BETON_CLAIR.map((v) => v * (0.97 + (e % 2) * 0.04)),
          op: (i: number) =>
            cache(i)
              ? null
              : {
                  w: (i + e * 2) % 3 ? 1.55 : 0.75, // une fenêtre étroite sur trois, décalée à chaque étage
                  h: 1.55,
                  y: 0.95,
                  d: 0.3,
                  f: 0.1,
                  fc: BETON,
                  sill: 0,
                  g: 'baie',
                  gc: [1.4, 1.5, 1.6],
                },
        })),
      ]);
    }
    for (let e = 1; e < 5; e++) K.band(contour, 0.87 + e * h, 0.07, 0.03, 'uni', TOIT); // les joints des panneaux
    K.band(contour, H, 0.45, 0.12, 'uni', BETON_CLAIR);
    K.cap(contour, H + 0.4, 'uni', [], TOIT);
    for (const mur of paths(decale(contour, -0.6))) {
      const [p, q] = [mur.at(0), mur.at(mur.L)];
      K.beam([p[0], H + 1.4, p[1]], [q[0], H + 1.4, q[1]], 0.07, 0.07, SOMBRE);
    }
  }

  // le corps bas : deux rangs de grandes fenêtres carrées entre des piliers
  const bas = oriente(BAS);
  for (const mur of paths(bas)) {
    const n = Math.round(mur.L / 3.3);
    K.facade(mur, n, [
      { h: 0.7, m: 'granit', c: [0.95, 1, 1.12] },
      ...[0, 1].map(() => ({
        h: 4,
        m: 'uni',
        c: BETON,
        op: () => ({ w: 2.3, h: 2.4, y: 0.9, d: 0.7, f: 0.08, fc: BETON, sill: 0, g: 'baie' }),
      })),
    ]);
    poteaux(K, mur, 0.3, mur.L - 0.3, mur.L / n, 0, 8.7, 0.6, 0.55, BETON_CLAIR);
  }
  K.band(bas, 4.6, 0.3, 0.35, 'uni', BETON_CLAIR);
  K.band(bas, 8.6, 0.7, 0.75, 'uni', BETON_CLAIR);
  K.cap(bas, 9.25, 'uni', [], TOIT);
  ruban(
    city,
    ecrit('FINANCES PUBLIQUES', 11, 0.9, '#ffffff', '#22408c', 0.7),
    paths(bas).find((m) => m.frame(m.L / 2).n[0] < -0.8),
    13,
    24,
    4.35,
    0.9,
    0.62,
  );
  cloture(city, K);
}

/** Le muret et la grille verte, le long de l'avenue. */
function cloture(city: City, K: Kit) {
  const mur = new Path([
      [346.6, 463.9],
      [359.8, 526],
    ]),
    VERT = rvb('#2f5a5c');
  K.box(mur.frame(mur.L / 2), mur.L, 1.1, 0.24, 0, 0, 0, 'uni', VERT);
  K.strip('rail', mur.at(0), mur.at(mur.L), 1.1, 1.3, 1.7);
  poteaux(K, mur, 0, mur.L, 4, 0, 2.5, 0.12, 0.12, VERT);
  const [p, q] = [mur.at(0), mur.at(mur.L)];
  city.addSeg(p[0], p[1], q[0], q[1], 2.4);
}

/**
 * La cité internationale Paul-Ricœur (Hérault Arnod, 2016) : un socle vitré sous une jupe de métal plissé, une tour
 * de logements posée au nord, hérissée de balcons en biais, et un gymnase aux verrières rouges côté esplanade.
 */
export function ricoeur(city: City) {
  const b = city.D.b.find((q) => /^Cité Internationale Paul Ric/.test(q.n || ''));
  if (!b) return;
  const K = new Kit(city, 315, 476, true);
  socle(city, K);
  gymnase(K);
  tourRicoeur(K);
  b.top = 36;
}

/** Le socle : restaurant et bureaux derrière les vitres, sous la jupe de métal. */
function socle(city: City, K: Kit) {
  const contour = oriente([
    [298.3, 440.5],
    [322.5, 440.2],
    [322.8, 465.4],
    [299.6, 465.4],
  ]);
  for (const mur of paths(contour)) {
    const nord = mur.frame(mur.L / 2).n[1] < -0.8;
    // les longs côtés n'ont de grandes vitres que près du boulevard ; le bas y est plein ensuite
    const est = mur.frame(mur.L / 2).n[0] > 0.8,
      a = nord ? 0 : est ? mur.L - 7 : 0,
      c = nord ? mur.L : est ? mur.L : 7;
    K.wall(mur, 0, mur.L, 0, { h: 4.6, m: 'uni', c: ALU.map((v) => v * 0.9) });
    K.wall(new Path([dehors(mur, a, 0.06), dehors(mur, c, 0.06)]), 0, c - a, 0.1, { h: 4.4, m: 'baie', c: rvb('#a6f0b4', 1.4) }); // prettier-ignore
    K.wall(mur, 0, mur.L, 4.6, { h: 3, m: 'baie' });
    K.wall(mur, 0, mur.L, 7.6, { h: 1.9, m: 'uni', c: ALU });
    lames(K, mur, 0.1, mur.L - 0.1, 0.8, 7.4, 2.5, 0.16, 0.3, ALU_CLAIR);
    lames(K, mur, 0.1, mur.L - 0.1, 1.6, 4.4, 3.2, 0.14, 0.3, ALU);
    if (!nord)
      lames(K, mur, est ? 0.1 : 7.4, est ? mur.L - 7.4 : mur.L - 0.1, 0.8, 1.5, 3, 0.16, 0.2, ALU_CLAIR);
    poteaux(K, mur, a, c, 1.8, 0, 4.5, 0.12, 0.2, SOMBRE);
    K.box(mur.frame(mur.L / 2), mur.L, 0.16, 0.36, 0, 4.4, 0.12, 'uni', SOMBRE);
    if (nord)
      ruban(city, ecrit('CITÉ INTERNATIONALE PAUL RICŒUR', 15, 0.75, '#ffffff', null, 0.9), mur, mur.L / 2 - 7.5, mur.L / 2 + 7.5, 3.4, 0.75, 0.26); // prettier-ignore
  }
  K.cap(contour, 9.5, 'uni', [], TOIT);
}

/** Le gymnase : un bas de béton et de vitres, une boîte plissée par-dessus, et l'angle rouge sur l'esplanade. */
function gymnase(K: Kit) {
  const contour = oriente([
      [299.6, 465.4],
      [322.8, 465.4],
      [332.1, 508.3],
      [308.4, 513.4],
      [307.3, 508.3],
      [301.9, 508.6],
    ]),
    H = 13.6,
    ROUGE = rvb('#ff6a3c', 1.3),
    ORANGE = rvb('#ffb066', 1.3);
  for (const mur of paths(contour)) {
    const f = mur.frame(mur.L / 2),
      sud = f.n[1] > 0.8 && mur.L > 15;
    if (f.n[1] < -0.9 && f.o[1] < 470) {
      // le mur du fond, au-dessus du socle
      panneaux(K, mur, 0, mur.L, 9.4, H - 9.4, 1.6, 2.1, ALU, 'uni', 0.08);
      continue;
    }
    K.wall(mur, 0, mur.L, 0, { h: 3.8, m: 'uni', c: BETON });
    if (mur.L > 8) {
      // vitrines basses, puis poteaux sombres
      const [a, c] = sud ? [2, mur.L - 1] : [mur.L * 0.3, mur.L * 0.62];
      K.wall(new Path([dehors(mur, a, 0.06), dehors(mur, c, 0.06)]), 0, c - a, 0.2, { h: 3.3, m: 'baie', c: sud ? ROUGE : BLANC }); // prettier-ignore
      poteaux(K, mur, a, c, 1.9, 0, 3.6, 0.1, 0.2, SOMBRE);
    }
    K.wall(mur, 0, mur.L, 3.8, { h: H - 3.8, m: 'uni', c: ALU });
    if (sud) {
      // la grande verrière rouge, derrière ses brise-soleil
      K.wall(new Path([dehors(mur, 0.4, 0.05), dehors(mur, mur.L - 5, 0.05)]), 0, mur.L - 5.4, 4.6, { h: 7.8, m: 'baie', c: ROUGE }); // prettier-ignore
      for (let y = 4.8; y < 12.3; y += 0.62)
        K.box(mur.frame((mur.L - 4.6) / 2), mur.L - 5.6, 0.08, 0.24, 0, y, 0.3, 'uni', ALU_CLAIR);
      poteaux(K, mur, 0.4, mur.L - 5, 3.4, 4.5, 8, 0.16, 0.42, SOMBRE);
      lames(K, mur, mur.L - 4.6, mur.L - 0.1, 0.8, 4, H - 4, 0.16, 0.3, ALU_CLAIR);
      lames(K, mur, 0.1, mur.L - 5, 0.8, 12.5, H - 12.5, 0.16, 0.3, ALU_CLAIR);
    } else if (mur.L > 8) {
      // le bandeau vitré du haut, coupé de poteaux en V
      K.wall(new Path([dehors(mur, 1, 0.05), dehors(mur, mur.L - 1, 0.05)]), 0, mur.L - 2, 8.2, { h: 3.6, m: 'baie', c: ORANGE }); // prettier-ignore
      const n = Math.round(mur.L / 5);
      for (let i = 0; i < n; i++) {
        const s0 = 1 + ((mur.L - 2) * i) / n,
          pas = (mur.L - 2) / n,
          p = (s: number, y: number) => {
            const q = dehors(mur, s, 0.14);
            return [q[0], y, q[1]];
          };
        K.beam(p(s0, 11.8), p(s0 + pas / 2, 8.2), 0.2, 0.12, SOMBRE);
        K.beam(p(s0 + pas / 2, 8.2), p(s0 + pas, 11.8), 0.2, 0.12, SOMBRE);
      }
      lames(K, mur, 0.1, mur.L - 0.1, 0.8, 3.9, 4.2, 0.16, 0.3, ALU_CLAIR);
      lames(K, mur, 0.1, mur.L - 0.1, 0.8, 11.9, H - 11.9, 0.16, 0.3, ALU_CLAIR);
      lames(K, mur, 1, mur.L - 1, 0.8, 8.2, 3.7, 0.08, 0.5, ALU);
    } else lames(K, mur, 0.1, mur.L - 0.1, 0.8, 3.9, H - 3.9, 0.16, 0.3, ALU_CLAIR);
  }
  K.band(contour, H, 0.3, 0.32, 'uni', ALU_CLAIR);
  K.cap(contour, H + 0.25, 'uni', [], TOIT);
}

/** Point du mur à s mètres du début, avancé de o mètres vers la rue. */
const dehors = (mur: Path, s: number, o: number): Point => {
  const f = mur.frame(s);
  return [f.o[0] + f.n[0] * o, f.o[1] + f.n[1] * o];
};

/** La tour de logements : le verre des jardins d'hiver au nord, et des balcons en biais sur les autres faces. */
function tourRicoeur(K: Kit) {
  const BAS = 10.8,
    h = 2.95,
    NIVEAUX = 8,
    H = BAS + NIVEAUX * h,
    // deux blocs accolés et décalés, comme sur les photos
    blocs = [
      oriente([
        [301, 440.4],
        [322.4, 440.2],
        [320.6, 452.5],
        [303, 452.5],
      ]),
      oriente([
        [299.4, 452.5],
        [317.4, 452.5],
        [319.6, 463.6],
        [301, 464.4],
      ]),
    ];
  for (const [k, contour] of blocs.entries()) {
    // un pied sombre en retrait : la tour semble flotter
    for (const mur of paths(decale(contour, -2))) K.wall(mur, 0, mur.L, 9.4, { h: 1.5, m: 'uni', c: SOMBRE });
    K.cap(contour, BAS, 'uni', [], ALU.map((v) => v * 0.7), -1); // prettier-ignore
    for (const mur of paths(contour)) {
      const f = mur.frame(mur.L / 2),
        nord = f.n[1] < -0.9 && !k,
        collee = (f.n[1] > 0.9 && !k) || (f.n[1] < -0.9 && k);
      if (nord) jardinsDHiver(K, mur, BAS, h, NIVEAUX);
      else {
        const n = Math.round(mur.L / 3);
        K.facade(
          mur,
          n,
          Array.from({ length: NIVEAUX }, (_, e) => ({
            h,
            m: 'uni',
            c: ALU_CLAIR.map((v) => v * (0.97 + (e % 2) * 0.03)),
            op: (i: number) =>
              collee && i > 0 && i < n - 1
                ? null
                : { w: 1.15, h: 2.1, y: 0.25, d: 0.25, f: 0.05, fc: SOMBRE, sill: 0 },
          })),
          BAS,
        );
        if (!collee)
          for (let e = 0; e < NIVEAUX; e++)
            for (let i = (e + k) % 2; i < n; i++)
              if (K.R() < 0.72)
                balconEnBiais(K, mur, ((i + 0.5) * mur.L) / n, BAS + e * h, K.R() < 0.5 ? 1 : -1);
      }
    }
    const pied = k ? H - h * 0.6 : H;
    K.band(contour, H, 0.3, 0.1, 'uni', ALU_CLAIR);
    K.cap(contour, H + 0.25, 'uni', [], TOIT);
    if (!k) K.box({ o: [312, 447], t: [1, 0], n: [0, 1] }, 6, 1.8, 4, 0, pied + 0.2, 0, 'uni', ALU);
  }
}

/** La façade du boulevard : un damier de vitres pleines et d'ouvrants étroits. */
function jardinsDHiver(K: Kit, mur: Path, y0: number, h: number, niveaux: number) {
  const n = Math.round(mur.L / 1.8);
  for (let e = 0; e < niveaux; e++) {
    const y = y0 + e * h;
    for (let i = 0; i < n; i++) {
      const s = (i * mur.L) / n,
        ouvrant = (i + (e % 2)) % 2 == 0,
        k = 1 + K.R() * 0.2;
      // les panneaux fixes renvoient le ciel, les ouvrants laissent voir le logement
      if (ouvrant) K.panel(mur, s, s + mur.L / n, y + 0.3, h - 0.3, 'baie', [1.3, 1.35, 1.5]);
      else K.panel(mur, s, s + mur.L / n, y + 0.3, h - 0.3, 'uni', rvb('#a9c3dc', k));
    }
    K.box(mur.frame(mur.L / 2), mur.L, 0.3, 0.3, 0, y, 0, 'uni', ALU_CLAIR);
  }
}

/** Un balcon en pointe, tourné à gauche ou à droite (cote : -1 ou 1), avec son garde-corps de métal. */
function balconEnBiais(K: Kit, mur: Path, s: number, y: number, cote: number) {
  const f = mur.frame(s),
    plan = [
      [-1.35, 0],
      [1.35, 0],
      [1.35 * (cote > 0 ? 1.25 : 0.55), cote > 0 ? 1.95 : 1],
      [-1.35 * (cote > 0 ? 0.55 : 1.25), cote > 0 ? 1 : 1.95],
    ],
    p = (i: number, v: number) => {
      const [u, o] = plan[i % 4];
      return [f.o[0] + f.t[0] * u + f.n[0] * o, v, f.o[1] + f.t[1] * u + f.n[1] * o];
    },
    uv = [
      [0, 0],
      [0.5, 0],
      [0.5, 0.2],
      [0, 0.2],
    ],
    gris = rvb('#a9b2bf');
  for (const i of [1, 2, 3]) {
    const a = p(i, y),
      b = p(i + 1, y),
      l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    let N = [(b[2] - a[2]) / l, 0, -(b[0] - a[0]) / l];
    // la normale doit s'éloigner du milieu du balcon
    const m = [f.o[0] + f.n[0] * 0.7, f.o[1] + f.n[1] * 0.7];
    if (((a[0] + b[0]) / 2 - m[0]) * N[0] + ((a[2] + b[2]) / 2 - m[1]) * N[2] < 0) N = N.map((v) => -v);
    const face = [p(i, y - 0.1), p(i + 1, y - 0.1), p(i + 1, y + 1.05), p(i, y + 1.05)];
    K.quad('uni', face, N, uv, gris);
    K.quad('uni', face, N.map((v) => -v), uv, gris.map((v) => v * 0.8)); // prettier-ignore
  }
  const sol = [0, 1, 2, 3];
  K.quad('uni', sol.map((i) => p(i, y - 0.1)), [0, -1, 0], uv, gris.map((v) => v * 0.7)); // prettier-ignore
  K.quad('uni', sol.map((i) => p(i, y + 0.02)), [0, 1, 0], uv, gris); // prettier-ignore
}
