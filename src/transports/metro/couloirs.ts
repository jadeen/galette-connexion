/**
 * Escaliers, paliers et couloirs du métro, entre chaque bouche dans la rue et la salle des billets.
 *
 * Un accès est une suite de formes vues du ciel : des rectangles (escalier, couloir, seuil) et des
 * ronds (paliers où le couloir tourne). Ces formes servent deux fois : à dessiner les murs, et à
 * savoir où l'on peut marcher. Le tracé de chaque accès vient de acces.ts.
 * Dans un rectangle, « l » mesure la distance le long de l'axe et « w » l'écart sur le côté.
 */
import * as THREE from 'three';
import { TR, marche, surface } from './tranchee.js';
import type { Point, Forme, Paire, Coloriage, Couleur } from '../../commun/types.js';

/** Hauteurs, en mètres sous la rue : les rails, puis le sol de la salle des billets. */
export const FOND = -9.27,
  SALLE = -4.47,
  /** Longueur de l'escalier de rue, de son milieu jusqu'au centre du palier du bas. */
  SOR = 9.4,
  /** Rayon des paliers ronds. */
  RAYON = 2.2,
  /** Hauteur sous plafond des couloirs. */
  HP = 2.7,
  /** Demi-largeur de l'escalier, puis des couloirs. */
  LE = 1.15,
  LC = 1.4,
  PENTE_ESCALIER = -SALLE / 9.5; // rail, salle, longueur de l'escalier, rayon des paliers, hauteurs et demi-largeurs, pente
/** Ramène v entre a et b. */
const borne = (valeur: number, mini: number, maxi: number): number => Math.max(mini, Math.min(maxi, valeur)),
  /** Valeur située entre a (t = 0) et b (t = 1). */
  melange = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Les deux sortes de formes. */
export const ROND = 1,
  RECT = 0;

/**
 * Rectangle d'origine o et d'axe d, de l0 à l1 en longueur et de w0 à w1 en largeur.
 * y(l) donne la hauteur du sol ; plaf est la hauteur du plafond au-dessus du sol.
 */
const rectangle = (
    origine: Point,
    axe: Point,
    l0: number,
    l1: number,
    w0: number,
    w1: number,
    sol: (l?: number) => number,
    plaf: number,
  ): Forme => ({ t: RECT, o: origine, d: axe, l0, l1, w0, w1, y: sol, plaf }),
  /** Palier rond, plat, de centre o. */
  rond = (centre: Point, sol: number): Forme => ({ t: ROND, o: centre, R: RAYON, y: () => sol, plaf: HP });

/** Position d'un point dans le repère d'un rectangle : [l, w]. */
export const rep = (forme: Forme, x: number, z: number): Point => {
  const a = x - forme.o[0],
    b = z - forme.o[1];
  return [a * forme.d[0] + b * forme.d[1], a * forme.d[1] - b * forme.d[0]];
}; // l le long, w en travers
/** Distance entre un point et le bord de la forme : positive à l'intérieur, négative dehors. */
export const marge = (forme: Forme, x: number, z: number): number => {
  if (forme.t) return forme.R - Math.hypot(x - forme.o[0], z - forme.o[1]);
  const [l, w] = rep(forme, x, z);
  return Math.min(l - forme.l0, forme.l1 - l, w - forme.w0, forme.w1 - w);
};

/** Hauteur du sol de la forme sous un point. */
export const solDe = (forme: Forme, x: number, z: number): number =>
  forme.t ? forme.y() : forme.y(rep(forme, x, z)[0]);

// escalier de rue : l = 2,5 en haut, sur le trottoir
/** Hauteur des marches : 0 sur le trottoir (l = 2,5), celle de la salle tout en bas. */
export const yEsc = (l: number): number => borne((l - 2.5) * PENTE_ESCALIER, SALLE, 0);

/** L'escalier d'une bouche, d'après sa position et son cap. */
export const escalierRue = (bouche: { x: number; z: number; yaw: number }): Forme =>
  rectangle([bouche.x, bouche.z], [Math.sin(bouche.yaw), Math.cos(bouche.yaw)], -SOR, 4, -LE, LE, yEsc, 99);

// suite de paliers et de couloirs ; ya, yb : niveau au début et à la fin
/**
 * Relie une suite de points par des paliers et des couloirs, en descendant régulièrement
 * de la hauteur ya à la hauteur yb. Renvoie [paliers, couloirs].
 */
export function chaine(points: Point[], ya: number, yb: number): [Forme[], Forme[]] {
  const paliers = points.map((p) => rond(p, 0)),
    retrait = Math.sqrt(RAYON * RAYON - LC * LC),
    al = ya == yb ? retrait : RAYON,
    couloirs: any[] = [];
  let total = 0;
  const longueurs = points.slice(1).map((p, i) => {
    const l = Math.hypot(p[0] - points[i][0], p[1] - points[i][1]);
    total += l - 2 * al;
    return l;
  });
  let y = ya;
  paliers[0].y = () => ya;
  longueurs.forEach((L, i) => {
    const a = points[i],
      b = points[i + 1],
      y0 = y,
      y1 = (y =
        melange(ya, yb, 0) +
        (yb - ya) * (longueurs.slice(0, i + 1).reduce((s, l) => s + l - 2 * al, 0) / total));
    paliers[i + 1].y = () => y1;
    const d: Point = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
      f = rectangle(a, d, 0, L, -LC, LC, (l) => melange(y0, y1, borne((l - al) / (L - 2 * al), 0, 1)), HP);
    couloirs.push(f);
    if (ya != yb) {
      f.court = [RAYON, L - RAYON];
      couloirs.push(
        { ...rectangle(a, d, 0, RAYON, -LC, LC, () => y0, HP), court: [retrait, RAYON] },
        { ...rectangle(a, d, L - RAYON, L, -LC, LC, () => y1, HP), court: [L - RAYON, L - retrait] },
      );
    } /* bout de couloir plat jusqu'au bord du palier */
  });
  return [paliers, couloirs];
}

// seuil entre la salle et le premier palier : B centre du palier, h direction vers la salle
/**
 * Passage entre le premier palier et la salle. palier : centre du palier ; vers : direction de la salle.
 */
export const seuil = (palier: Point, vers: Point, sol: number): Forme =>
  rectangle(palier, vers, 0, 4.4, -LC, LC, () => sol, HP);

// accès de République : la fosse, la porte vitrée, le vestibule jusqu'à la salle ; s = 1 à l'ouest
/**
 * Accès de République : l'escalier à ciel ouvert, la porte vitrée et le vestibule.
 * cote : côté (1 à l'ouest, −1 à l'est) ; vestibule : longueur du vestibule.
 */
export function accesFosse(cote: number, vestibule: number): Forme[] {
  const o: Point = [TR.x[cote > 0 ? 0 : 1], TR.z],
    d: Point = [-cote, 0],
    W = (a: number, b: number): Paire => (cote > 0 ? [a, b] : [-b, -a]);
  const f = (l0: number, l1: number, a: number, b: number, y: any, p: number) => {
    const [w0, w1] = W(a, b);
    return rectangle(o, d, l0, l1, w0, w1, y, p);
  };
  return [
    f(0.12, TR.L + 4, TR.l0, TR.hw, (l: number) => marche(l) + SALLE, 99),
    f(-1, 1.2, -1.55, 1.55, () => SALLE, 2.3),
    f(-vestibule - 1, -0.1, -TR.hw, TR.hw, () => SALLE, 3.3),
  ];
}

/**
 * Ce point est-il en plein air dans la fosse de République ? Sert à la caméra, pour ne pas entrer dans un mur.
 */
export const videFosse = (cote: number, x: number, y: number, z: number): boolean => {
  const d = -cote * (x - TR.x[cote > 0 ? 0 : 1]),
    l = z - TR.z;
  if (d < 0 || d > TR.L) return y > 0.25 && Math.abs(d) < 40;
  if (Math.abs(l) > TR.hw - 0.2) return y > 0.25;
  return y > surface(l, d) + SALLE + 0.35 && (d > 0.35 || y < SALLE + 2.8 || y > 0.25);
};

// face de quatre points, tournée vers « dedans » ; m : couleur ou matière (4 m par dalle)
/**
 * Ajoute au lot un panneau de quatre points, tourné vers le point « dedans ».
 * aspect : une couleur, une matière, ou { lot, c } pour choisir le lot et la couleur ; colorie : fonction qui colorie une forme.
 */
export function face(lot: any, colorie: Coloriage, aspect: any, coins: number[][], dedans?: number[]) {
  const sommets = coins.map((p) => new THREE.Vector3(...p)),
    normale = sommets[1].clone().sub(sommets[0]).cross(sommets[2].clone().sub(sommets[0])),
    t =
      dedans && normale.dot(new THREE.Vector3(...dedans).sub(sommets[0])) < 0
        ? [0, 2, 1, 0, 3, 2]
        : [0, 1, 2, 0, 2, 3],
    positions = [],
    textures = [],
    L = sommets[0].distanceTo(sommets[1]),
    plan = Math.abs(normale.y) > normale.length() * 0.5;
  for (const i of t) {
    positions.push(sommets[i].x, sommets[i].y, sommets[i].z);
    textures.push(
      ...(plan ? [sommets[i].x / 4, sommets[i].z / 4] : [(i == 1 || i == 2 ? L : 0) / 4, sommets[i].y / 4]),
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(textures, 2));
  g.computeVertexNormals();
  if (typeof aspect == 'string') lot.p.push(colorie(g, aspect));
  else if (aspect.isMaterial) {
    if (!lot.t.has(aspect)) lot.t.set(aspect, []);
    lot.t.get(aspect).push(g);
  } else aspect.lot.push(colorie(g, aspect.c));
}

// couloirs et paliers ; o : origine, trous : directions ouvertes de chaque palier [cap, demi-largeur]
/**
 * Construit les murs, sols, plafonds et lumières d'une suite de paliers et de couloirs.
 * origine : point d'origine ; ouvertures : pour chaque palier, les directions ouvertes [cap, demi-largeur] ;
 * mur, sol : matières ; accent : couleur de la ligne, pour la bande peinte sur les murs.
 */
export function batitCouloirs(
  lot: any,
  colorie: Coloriage,
  origine: Point,
  ronds: Forme[],
  bandes: Forme[],
  ouvertures: number[][][],
  mur: any,
  sol: any,
  accent: Couleur,
) {
  const X = (x: number) => x - origine[0],
    Z = (z: number) => z - origine[1],
    neon = { lot: lot.e, c: '#fff1d8' },
    bande = { lot: lot.l, c: accent },
    plafond = '#d6d2ca';
  /** Un pan de mur entre deux points, avec sa bande colorée et sa plinthe. */
  const panDeMur = (a: number[], b: number[], ya: number, yb: number, dedans: number[]) => {
    const A = [X(a[0]), Z(a[1])],
      C = [X(b[0]), Z(b[1])],
      D = [X(dedans[0]), (ya + yb) / 2 + 1, Z(dedans[1])],
      q = (u: number, v: number, m: any) =>
        face(
          lot,
          colorie,
          m,
          [
            [A[0], ya + u, A[1]],
            [C[0], yb + u, C[1]],
            [C[0], yb + v, C[1]],
            [A[0], ya + v, A[1]],
          ],
          D,
        );
    q(0, HP, mur);
    const k = Math.hypot(D[0] - A[0], D[2] - A[1]),
      dx = ((D[0] - A[0]) / k) * 0.02,
      dz = ((D[2] - A[1]) / k) * 0.02,
      r = (u: number, v: number, m: any) =>
        face(
          lot,
          colorie,
          m,
          [
            [A[0] + dx, ya + u, A[1] + dz],
            [C[0] + dx, yb + u, C[1] + dz],
            [C[0] + dx, yb + v, C[1] + dz],
            [A[0] + dx, ya + v, A[1] + dz],
          ],
          D,
        );
    r(0.95, 1.07, bande);
    r(0, 0.12, '#7b7770');
  };
  ronds.forEach((f, i) => {
    batitPalier({ f, X, Z, ouvertures, i, lot, colorie, sol, plafond, panDeMur, neon });
  });
  for (const f of bandes) {
    batitBande({ f, X, Z, panDeMur, lot, colorie, plafond, sol, neon });
  }
}

/** Ce que les étapes de batitCouloirs se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageBatitCouloirs {
  f?: Forme;
  X?: (x: number) => number;
  Z?: (z: number) => number;
  ouvertures?: number[][][];
  i?: number;
  lot?: any;
  colorie?: Coloriage;
  sol?: any;
  plafond?: '#d6d2ca';
  /** Un pan de mur entre deux points, avec sa bande colorée et sa plinthe. */
  panDeMur?: (a: number[], b: number[], ya: number, yb: number, dedans: number[]) => void;
  neon?: { lot: any; c: string };
}

/** Un palier rond : son mur percé, son sol et son plafond. */
function batitPalier({
  f,
  X,
  Z,
  ouvertures,
  i,
  lot,
  colorie,
  sol,
  plafond,
  panDeMur,
  neon,
}: PartageBatitCouloirs) {
  const y = f.y(),
    c = [X(f.o[0]), Z(f.o[1])],
    ou = ouvertures[i].map(([h, w]): Paire => [h, Math.asin(w / RAYON)]),
    N = 48,
    pt = (a: number, r = RAYON): Point => [f.o[0] + Math.sin(a) * r, f.o[1] + Math.cos(a) * r];
  for (let k = 0; k < N; k++) {
    const a = pt((k / N) * 6.2832),
      b = pt(((k + 1) / N) * 6.2832);
    face(
      lot,
      colorie,
      sol,
      [
        [c[0], y, c[1]],
        [X(a[0]), y, Z(a[1])],
        [X(b[0]), y, Z(b[1])],
        [c[0], y, c[1]],
      ],
      [c[0], y + 1, c[1]],
    );
    face(
      lot,
      colorie,
      plafond,
      [
        [c[0], y + HP, c[1]],
        [X(a[0]), y + HP, Z(a[1])],
        [X(b[0]), y + HP, Z(b[1])],
        [c[0], y + HP, c[1]],
      ],
      [c[0], y + 1, c[1]],
    );
  }
  const J = ou
    .map(([h, a]): Point => [(((h - a) % 6.28319) + 6.28319) % 6.28319, 2 * a])
    .sort((a, b) => a[0] - b[0]);
  J.forEach(([a, w], k) => {
    const de = a + w,
      vers = k + 1 < J.length ? J[k + 1][0] : J[0][0] + 6.28319,
      n = Math.max(1, Math.ceil((vers - de) / 0.22));
    if (vers - de > 0.01)
      for (let j = 0; j < n; j++)
        panDeMur(pt(melange(de, vers, j / n)), pt(melange(de, vers, (j + 1) / n)), y, y, f.o);
  });
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * 6.2832,
      b = ((k + 1) / 20) * 6.2832,
      p = (t: number, r: number) => {
        const q = pt(t, r);
        return [X(q[0]), y + HP - 0.03, Z(q[1])];
      };
    face(lot, colorie, neon, [p(a, 1), p(b, 1), p(b, 1.14), p(a, 1.14)], [c[0], y + 1, c[1]]);
  }
}

/** Une partie droite : murs, plafond, puis sol plat ou marches. */
function batitBande({ f, X, Z, panDeMur, lot, colorie, plafond, sol, neon }: PartageBatitCouloirs) {
  const { d } = f,
    W = f.w1,
    al = Math.sqrt(RAYON * RAYON - W * W),
    a = f.court ? f.court[0] : al,
    b = f.court ? f.court[1] : f.l1 - al,
    P = (l: number, w: number, y = 0) => [f.o[0] + d[0] * l + d[1] * w, y, f.o[1] + d[1] * l - d[0] * w],
    R = (p: any[]) => [X(p[0]), p[1], Z(p[2])],
    ya = f.y(a),
    yb = f.y(b),
    n = Math.max(1, Math.round((b - a) / 4)),
    pente = Math.abs(yb - ya) > 0.1,
    D = R(P((a + b) / 2, 0, (ya + yb) / 2 + 1.2));
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const p = P(melange(a, b, i / n), s * W),
        q = P(melange(a, b, (i + 1) / n), s * W),
        m = P(melange(a, b, (i + 0.5) / n), 0);
      panDeMur([p[0], p[2]], [q[0], q[2]], melange(ya, yb, i / n), melange(ya, yb, (i + 1) / n), [
        m[0],
        m[2],
      ]);
    }
  face(
    lot,
    colorie,
    plafond,
    [R(P(a, -W, ya + HP)), R(P(b, -W, yb + HP)), R(P(b, W, yb + HP)), R(P(a, W, ya + HP))],
    D,
  );
  if (!pente)
    face(
      lot,
      colorie,
      sol,
      [R(P(a, -W, ya)), R(P(b, -W, yb)), R(P(b, W, yb)), R(P(a, W, ya))],
      R(P((a + b) / 2, 0, ya + 1)),
    );
  else {
    const k = Math.round(Math.abs(yb - ya) / 0.17);
    for (let i = 0; i < k; i++) {
      const l0 = melange(a, b, i / k),
        l1 = melange(a, b, (i + 1) / k),
        y = melange(ya, yb, (yb > ya ? i + 1 : i) / k),
        y2 = melange(ya, yb, (yb > ya ? i : i + 1) / k),
        c = i % 2 ? '#cdc9c0' : '#bfbab0',
        H = R(P((l0 + l1) / 2, 0, y + 1)),
        nez = yb > ya ? l0 : l1;
      face(lot, colorie, c, [R(P(l0, -W, y)), R(P(l1, -W, y)), R(P(l1, W, y)), R(P(l0, W, y))], H);
      face(
        lot,
        colorie,
        '#a8a39a',
        [R(P(nez, -W, y2)), R(P(nez, W, y2)), R(P(nez, W, y)), R(P(nez, -W, y))],
        R(P(yb > ya ? l0 - 1 : l1 + 1, 0, y2 + 0.05)),
      );
    }
    for (const s of [-1, 1])
      face(
        lot,
        colorie,
        { lot: lot.l, c: '#e2e5e7' },
        [
          R(P(a, s * (W - 0.08), ya + 0.9)),
          R(P(b, s * (W - 0.08), yb + 0.9)),
          R(P(b, s * (W - 0.08), yb + 0.97)),
          R(P(a, s * (W - 0.08), ya + 0.97)),
        ],
        D,
      );
  }
  for (let i = 0; i < n; i++) {
    const l0 = melange(a, b, (i + 0.25) / n),
      l1 = melange(a, b, (i + 0.75) / n),
      h = (l: number) => melange(ya, yb, (l - a) / (b - a)) + HP - 0.03;
    face(
      lot,
      colorie,
      neon,
      [R(P(l0, -0.09, h(l0))), R(P(l1, -0.09, h(l1))), R(P(l1, 0.09, h(l1))), R(P(l0, 0.09, h(l0)))],
      D,
    );
  }
}
