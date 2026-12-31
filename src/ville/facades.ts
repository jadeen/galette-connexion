/**
 * Les murs d'un bâtiment ordinaire, étage par étage : vitrines, travées, chaînes d'angle et corniche.
 */
import { lin, BLANC } from './outils.js';
import type { Point, Point3, Teinte } from '../commun/types.js';
import { COLONNES, RANGEES, STYLES, mouleDe, nuanceDe, partage, styleDe } from './commerces.js';
import type { Commerce } from './commerces.js';
import type { Ville } from './ville.js';
import type { Sac } from './sac.js';
import type { PartageMurs } from './batiments.js';

/** Monte les murs d’un contour, côté par côté, puis la corniche. cour : vrai pour une cour intérieure. */
export function monteMurs({
  ville,
  contour,
  cour,
  famille,
  etages,
  hauteur,
  hautRez,
  surMesure,
  cx,
  cz,
  teinte,
  eglise,
  teinteBas,
  grand,
  seed,
  R,
  matiereRez,
  matiereEtage,
  batiment,
}: PartageMurs) {
  const n = contour.length,
    cotes = contour.map((a, i) => {
      const c = contour[(i + 1) % n],
        dx = c[0] - a[0],
        dz = c[1] - a[1],
        L = Math.hypot(dx, dz) || 1e-6,
        nx = dz / L,
        nz = -dx / L;
      return {
        a,
        c,
        L,
        nx,
        nz,
        free: cour || !ville.inBuilding((a[0] + c[0]) / 2 + nx * 0.9, (a[1] + c[1]) / 2 + nz * 0.9),
      };
    });
  // contour décalé vers la rue, sauf du côté des murs mitoyens
  const ring = (avancee: number): Point[] =>
    contour.map((p, i): Point => {
      const e = cotes[(i + n - 1) % n],
        f = cotes[i],
        q = e.free ? avancee : 0,
        s = f.free ? avancee : 0,
        D = e.nx * f.nz - e.nz * f.nx;
      if (Math.abs(D) < 0.35) {
        const m = Math.max(q, s);
        return [p[0] + f.nx * m, p[1] + f.nz * m];
      }
      return [p[0] + (q * f.nz - s * e.nz) / D, p[1] + (s * e.nx - q * f.nx) / D];
    });

  // Les maisons à pans de bois avancent un peu plus à chaque étage : c'est l'encorbellement.
  const encorbellement = famille == 'timber' && !cour,
    hautNiveau = etages ? (hauteur - hautRez) / etages : 0,
    niveaux = encorbellement ? Array.from({ length: etages }, (_, f) => ring(0.2 + 0.17 * f)) : null;
  /** Quadrilatère : quatre coins p, une normale nn, quatre points de texture uv, une teinte c. */
  const quad = (sac: Sac, coins: Point3[], normale: Point3, uv: Point[], teinteCoin: Teinte) => {
    const s = sac.v(...coins[0], ...normale, ...uv[0], teinteCoin);
    for (let q = 1; q < 4; q++) sac.v(...coins[q], ...normale, ...uv[q], teinteCoin);
    sac.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  };

  // Un passage par côté du contour.
  for (let i = 0; i < n; i++) {
    const { a, c, L, nx, nz, free } = cotes[i];
    if (!cour && L > 3 && (surMesure || grand)) panneaux(ville, a, c, L, nx, nz);
    if (L < 0.05 || surMesure) continue;
    const N: Point3 = [nx, 0, nz],
      rel = free && !cour;
    const { pan, travees } = outilsDeFacade({ ville: ville, quad, cx, cz, N, rel, nx, nz, teinte });

    // Chaînes d'angle en pierre, là où deux façades libres se rencontrent.
    const nx2 = cotes[(i + 1) % n];
    chaineDAngle({ ville: ville, rel, nx2, L, famille, nx, nz, a, c, hautRez, teinte, etages, hautNiveau });
    if (eglise) {
      const nb = L < 3.5 ? 0 : Math.max(1, Math.round(L / 6));
      pan('church', a, c, 0, hauteur, 0, nb ? nb / 2 : 0.06, 0, 1, teinteBas, teinte);
      travees('church', a, c, nb, 0, hauteur, () => 0, 0);
      continue;
    }
    const nb = L < 1.5 ? 0 : Math.max(1, Math.round(L / (grand ? 3.6 : 2.7))),
      s0 = (seed + i) % 4,
      u0 = nb ? s0 / 4 : 0,
      u1 = nb ? u0 + nb / 4 : 0.02,
      col4 = (t: number) => (s0 + t) % 4;

    // Grands édifices : une seule matière du sol au toit.
    if (grand) {
      pan('grand', a, c, 0, hauteur, u0, u1, 0, hauteur / 10, teinteBas, teinte);
      for (let f = 0; f < etages; f++) travees('grand', a, c, nb, f * 5, 5, col4, 0);
      continue;
    }
    vitrines({
      ville: ville,
      cour,
      a,
      L,
      R,
      pan,
      c,
      hautRez,
      rel,
      nx,
      nz,
      matiereRez,
      u0,
      u1,
      teinteBas,
      teinte,
      travees,
      nb,
      col4,
    });
    const r0 = seed % 3;
    monteEtages({
      ville: ville,
      etages,
      niveaux,
      i,
      a,
      n,
      c,
      hautRez,
      hautNiveau,
      r0,
      pan,
      matiereEtage,
      u0,
      u1,
      teinte,
      travees,
      nb,
      col4,
      free,
      contour,
      quad,
      cx,
      cz,
    });
  }
  if (surMesure) return;
  corniche({
    ville: ville,
    encorbellement,
    etages,
    grand,
    famille,
    cx,
    cz,
    ring,
    teinte,
    hauteur,
    batiment,
    n,
    cotes,
    quad,
  });
}

/** Prépare, pour un côté du bâtiment, de quoi monter un pan de mur et y noter les travées à mettre en relief. */
export function outilsDeFacade({ ville, quad, cx, cz, N, rel, nx, nz, teinte }: PartageMurs) {
  /**
   * Pan de mur vertical entre A et C, de y0 à y1. Les u et v disent quelle partie de la texture montrer.
   */
  const pan = (
    matiere: string,
    A: Point,
    C: Point,
    y0: number,
    y1: number,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    c0: Teinte,
    c1: Teinte,
  ) =>
    quad(
      ville.buf(cx, cz, matiere),
      [
        [C[0], y0, C[1]],
        [A[0], y0, A[1]],
        [A[0], y1, A[1]],
        [C[0], y1, C[1]],
      ],
      N,
      [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ],
      c1,
    );
  // volumes : la travée t part de c (à gauche vu de la rue)
  const travees = (
    matiere: string,
    A: Point,
    C: Point,
    nombre: number,
    y: number,
    haut: number,
    modele: (t: number) => number,
    rangee: number,
  ) => {
    if (!rel) return;
    for (let t = 0; t < nombre; t++) {
      const part = (t + 0.5) / nombre;
      ville.relief.bay(
        matiere,
        modele(t),
        rangee,
        C[0] + (A[0] - C[0]) * part,
        y,
        C[1] + (A[1] - C[1]) * part,
        nx,
        nz,
        Math.hypot(A[0] - C[0], A[1] - C[1]) / nombre,
        haut,
        teinte,
      );
    }
  };
  return { pan, travees };
}

/** Chaîne d'angle : des pierres en relief, là où deux façades libres se rencontrent. */
export function chaineDAngle({
  ville,
  rel,
  nx2,
  L,
  famille,
  nx,
  nz,
  a,
  c,
  hautRez,
  teinte,
  etages,
  hautNiveau,
}: PartageMurs) {
  if (
    rel &&
    nx2.free &&
    L > 1.5 &&
    nx2.L > 1.5 &&
    /stone|plaster|brick/.test(famille) &&
    Math.abs(nx * nx2.nx + nz * nx2.nz) < 0.35 &&
    nx * nx2.nz - nz * nx2.nx > 0
  ) {
    // pas de pierres au rez-de-chaussée si une devanture touche l'angle, d'un côté ou de l'autre
    const avant = partage(L, ville.shopEdges.get(a.join()) || []),
      apres = partage(nx2.L, ville.shopEdges.get(c.join()) || []);
    if (!avant.at(-1).commerce && !apres[0].commerce)
      ville.relief.corner(c[0], 0, c[1], [nx, nz], [nx2.nx, nx2.nz], hautRez, teinte);
    for (let f = 0; f < etages; f++)
      ville.relief.corner(
        c[0],
        hautRez + f * hautNiveau,
        c[1],
        [nx, nz],
        [nx2.nx, nx2.nz],
        hautNiveau,
        teinte,
      );
  }
}

/** Rez-de-chaussée occupé par un commerce. */
export function vitrines({
  ville,
  cour,
  a,
  L,
  R,
  pan,
  c,
  hautRez,
  rel,
  nx,
  nz,
  matiereRez,
  u0,
  u1,
  teinteBas,
  teinte,
  travees,
  nb,
  col4,
}: PartageMurs) {
  const commerces = !cour && ville.shopEdges.get(a.join());
  if (!commerces) {
    pan(matiereRez, a, c, 0, hautRez, u0, u1, 0, 1, teinteBas, teinte);
    travees(matiereRez, a, c, nb, 0, hautRez, col4, 0);
    return;
  }
  R(); // un tirage, comme avant : le reste du bâtiment garde ainsi la même allure
  for (const part of partage(L, commerces)) {
    const p = (u: number): Point => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u],
      A = p(part.u0),
      C = p(part.u1),
      large = L * (part.u1 - part.u0),
      { commerce } = part;
    if (!commerce) {
      const n = Math.max(1, Math.round(large / 2.7));
      pan(matiereRez, A, C, 0, hautRez, u0, u0 + n / 4, 0, 1, teinteBas, teinte);
      travees(matiereRez, A, C, n, 0, hautRez, col4, 0);
      continue;
    }
    const s = styleDe(commerce),
      nuance = nuanceDe(commerce),
      teindre = (couleur: string) => lin(couleur).map((v, k) => v * nuance[k]),
      { c: mur, fonce, miroir } = STYLES[s],
      moule = mouleDe(s),
      colonne = moule % COLONNES,
      rangee = (moule / COLONNES) | 0,
      // place d'un point du moule (en pixels) sur la planche
      U = (x: number) => (colonne + (miroir ? 1 - x / 512 : x / 512)) / COLONNES,
      W = (y: number) => 1 - (rangee + y / 512) / RANGEES,
      m = p((part.u0 + part.u1) / 2),
      // le bandeau sous le nom : la même peinture, un peu en avant et d'une autre couleur
      devant = (q: Point): Point => [q[0] + nx * 0.05, q[1] + nz * 0.05],
      bord = (part.u1 - part.u0) * (14 / 512);
    pan('g_shop', A, C, 0, hautRez, U(1.5), U(510.5), W(510.5), W(1.5), teindre(mur), teindre(mur));
    pan(
      'g_shop',
      devant(p(part.u0 + bord)),
      devant(p(part.u1 - bord)),
      hautRez * (1 - 110 / 512),
      hautRez * (1 - 18 / 512),
      U(24),
      U(488),
      W(104),
      W(24),
      teindre(fonce),
      teindre(fonce),
    );
    if (rel) ville.relief.bay('g_shop', s, 0, m[0], 0, m[1], nx, nz, large, hautRez, nuance);
    annonce(ville, commerce, m, nx, nz, 0.08, hautRez * 0.875, large * 0.88);
  }
}

/** Note le nom d'un commerce, à écrire quand le carré sera fini. recul : distance au mur ; y : hauteur. */
function annonce(
  ville: Ville,
  commerce: Commerce,
  m: Point,
  nx: number,
  nz: number,
  recul: number,
  y: number,
  largeur: number,
) {
  if (!commerce.nom) return;
  ville.cur?.noms.push({
    nom: commerce.nom,
    x: m[0] + nx * recul,
    y,
    z: m[1] + nz * recul,
    nx,
    nz,
    largeur,
    couleur: STYLES[styleDe(commerce)].texte,
  });
}

/**
 * Grands édifices et bâtiments faits sur mesure : leur rez-de-chaussée est déjà dessiné.
 * Chaque commerce y reçoit seulement un panneau à son nom.
 */
export function panneaux(ville: Ville, a: Point, c: Point, L: number, nx: number, nz: number) {
  for (const { u0, u1, commerce } of partage(L, ville.shopEdges.get(a.join()) || [])) {
    if (!commerce?.nom) continue;
    const u = (u0 + u1) / 2,
      m: Point = [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u],
      large = Math.min(L * (u1 - u0) - 0.3, 5),
      fond = lin(STYLES[styleDe(commerce)].fonce),
      sac = ville.buf(m[0], m[1], 'uni'),
      e = 0.42,
      // coin du panneau : k à gauche ou à droite, d distance au mur
      coin = (k: number, y: number, d: number): Point3 => [
        m[0] + (nz * k * large) / 2 + nx * d,
        y,
        m[1] - (nx * k * large) / 2 + nz * d,
      ],
      face = (coins: Point3[], n: Point3) => {
        const s = sac.v(...coins[0], ...n, 0, 0, fond);
        for (let i = 1; i < 4; i++) sac.v(...coins[i], ...n, 0, 0, fond);
        sac.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
      },
      bas = 2.98,
      haut = 3.62;
    face([coin(-1, bas, e), coin(1, bas, e), coin(1, haut, e), coin(-1, haut, e)], [nx, 0, nz]);
    face([coin(-1, haut, e), coin(1, haut, e), coin(1, haut, 0), coin(-1, haut, 0)], [0, 1, 0]);
    face([coin(-1, bas, 0), coin(1, bas, 0), coin(1, bas, e), coin(-1, bas, e)], [0, -1, 0]);
    face([coin(1, bas, e), coin(1, bas, 0), coin(1, haut, 0), coin(1, haut, e)], [nz, 0, -nx]);
    face([coin(-1, bas, 0), coin(-1, bas, e), coin(-1, haut, e), coin(-1, haut, 0)], [-nz, 0, nx]);
    annonce(ville, commerce, m, nx, nz, e + 0.02, (bas + haut) / 2, large - 0.3);
  }
}

/** Les étages, un par un. */
export function monteEtages({
  ville,
  etages,
  niveaux,
  i,
  a,
  n,
  c,
  hautRez,
  hautNiveau,
  r0,
  pan,
  matiereEtage,
  u0,
  u1,
  teinte,
  travees,
  nb,
  col4,
  free,
  contour,
  quad,
  cx,
  cz,
}: PartageMurs) {
  // Étages, un par un.
  for (let f = 0; f < etages; f++) {
    const P = niveaux?.[f],
      A = P ? P[i] : a,
      C = P ? P[(i + 1) % n] : c,
      y = hautRez + f * hautNiveau,
      v = (r0 + f) / 3;
    pan(matiereEtage, A, C, y, y + hautNiveau, u0, u1, v, v + 1 / 3, teinte, teinte);
    travees(matiereEtage, A, C, nb, y, hautNiveau, col4, 2 - ((r0 + f) % 3));
    if (P && free) {
      const O = f ? niveaux[f - 1] : contour,
        A0 = O[i],
        C0 = O[(i + 1) % n];
      quad(
        ville.buf(cx, cz, 'trim'),
        [
          [C0[0], y, C0[1]],
          [A0[0], y, A0[1]],
          [A[0], y, A[1]],
          [C[0], y, C[1]],
        ],
        [0, -1, 0],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        lin('#8a4a2c'),
      );
    }
  }
}

/** La corniche et l’avant-toit, tout autour du bâtiment. */
export function corniche({
  ville,
  encorbellement,
  etages,
  grand,
  famille,
  cx,
  cz,
  ring,
  teinte,
  hauteur,
  batiment,
  n,
  cotes,
  quad,
}: PartageMurs) {
  // corniche et avant-toit
  const off = encorbellement
      ? 0.2 + 0.17 * (etages - 1) + 0.42
      : grand
        ? 0.85
        : famille == 'modern'
          ? 0.2
          : 0.55,
    hh = grand ? 0.8 : 0.34,
    B = ville.buf(cx, cz, 'trim'),
    P = ring(off),
    TT = famille == 'timber' ? lin('#a5522e') : teinte,
    y1 = hauteur + 0.04,
    y0 = y1 - hh,
    S = ville.buf(cx, cz, batiment.rv ? 'slate' : 'trim'),
    drop = batiment.rv ? 0.22 : 0;
  for (let i = 0; i < n; i++) {
    const { a: ai, c: ci, nx, nz, free } = cotes[i],
      a = P[i],
      c = P[(i + 1) % n],
      L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L < 0.05) continue;
    quad(
      B,
      [
        [c[0], y0 - drop, c[1]],
        [a[0], y0 - drop, a[1]],
        [a[0], y1 - drop, a[1]],
        [c[0], y1 - drop, c[1]],
      ],
      [nx, 0, nz],
      [
        [0, 0],
        [L / 2, 0],
        [L / 2, 0.3],
        [0, 0.3],
      ],
      TT,
    );
    quad(
      B,
      [
        [ci[0], y0 - 0.15, ci[1]],
        [ai[0], y0 - 0.15, ai[1]],
        [a[0], y0 - drop, a[1]],
        [c[0], y0 - drop, c[1]],
      ],
      [0, -1, 0],
      [
        [0, 0],
        [L / 2, 0],
        [L / 2, 0.2],
        [0, 0.2],
      ],
      TT,
    );
    quad(
      S,
      [
        [c[0], y1 - drop, c[1]],
        [a[0], y1 - drop, a[1]],
        [ai[0], y1 + 0.06, ai[1]],
        [ci[0], y1 + 0.06, ci[1]],
      ],
      [nx * 0.3, 0.95, nz * 0.3],
      [
        [0, 0],
        [L / 4, 0],
        [L / 4, 0.2],
        [0, 0.2],
      ],
      batiment.rv ? BLANC : TT,
    );
  }
}
