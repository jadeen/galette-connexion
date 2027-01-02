/**
 * Le modelage du corps. body() en donne l'ordre, et chaque étape a sa fonction : le buste, les bras,
 * les mains et les jambes ici, la tête dans tete.ts, les vêtements et les objets tenus dans vetements.ts.
 *
 * Chaque point du corps est « attaché » à un ou deux os. Quand un os bouge, les points suivent.
 *
 * Le corps est modelé avec des proportions réalistes, puis tassé par tasse() pour lui donner
 * celles d'un film d'animation.
 */
import * as THREE from 'three';
import { rvb, PI, borne, NUMERO, melange, CENTRE_TETE, tasse } from './squelette.js';
import { boiteArrondie } from '../commun/geo.js';
import type { Look, Couleur } from '../commun/types.js';
import { modeleBouche, modeleChapeau, modeleLunettes, modeleTete } from './tete.js';
import { modeleCheveux } from './cheveux.js';
import { MATIERE } from './matiere.js';
import { habilleBuste, habilleLong, modeleBassin, modeleObjet } from './vetements.js';

/** Corps déjà modelés : deux passants identiques partagent le même maillage. */
const cache = new Map();

/** Modèle le corps décrit par le look o. loin : version légère, pour les gens éloignés. */
export function body(look: Look, loin: boolean = false): THREE.BufferGeometry {
  const cle = JSON.stringify(look) + loin,
    detail = (n: number, m = 3) => (loin ? Math.max(m, Math.round(n * 0.5)) : n);
  if (cache.has(cle)) return cache.get(cle);
  const {
    loft,
    add,
    boule,
    souple,
    tore,
    gelule,
    points,
    normales,
    couleurs,
    poidsDuPoint,
    osDuPoint,
    triangles,
    matieres,
    prendre,
  } = creeModeleur(detail, look.skin);
  const carrure = (look.fat || 1) * 1.1,
    { top, pants: pt, skin: sk, fem, hair } = look,
    DOS = NUMERO.spine,
    TETE = NUMERO.head;
  if (look.doudoune) prendre(MATIERE.satin);
  const { rayons, devant, bretelle, ruban } = modeleBuste({
    fem,
    look,
    top,
    carrure,
    DOS,
    loft,
    add,
    detail,
  });
  prendre(MATIERE.tissu);
  modeleBassin({ look, loft, pt, carrure, top, rayons, add, boule, DOS, souple });
  habilleLong({ look, souple, loft, carrure, DOS, add, boule });
  habilleBuste({ look, add, tore, DOS, boule, devant, top, gelule, bretelle, carrure, ruban });

  // ---------- bras, mains, jambes ----------
  const sl = look.robe || look.coat || (look.bicolore ?? top),
    manche = look.gilet ? top : sl;
  for (const s of [1, -1]) {
    if (look.doudoune) prendre(MATIERE.satin);
    const { M, n, T, G } = modeleBras({ s, look, carrure, sk, manche, loft, add, tore });
    prendre(MATIERE.tissu);
    modeleMain({ look, sk, s, add, gelule, boule, M, n });
    modeleJambe({ look, s, carrure, sk, pt, T, G, loft, add, tore, n, boule, gelule });
  }

  // ---------- tête ronde, joues pleines, grands yeux ----------
  const Y = CENTRE_TETE,
    cil = melange(hair, '#24121a', 0.75),
    sb = melange(hair, '#24121a', 0.25),
    arc = (
      R: number,
      r: number,
      a: number,
      b: number,
      x: number,
      y: number,
      z: number,
      sx: number = 1,
      sy: number = 1,
    ) =>
      new THREE.TorusGeometry(R, r, detail(8), detail(16, 7), b - a)
        .rotateZ(a)
        .scale(sx, sy, 1)
        .translate(x, y, z),
    demi = (r: number, a: number, x: number, y: number, z: number, sy: number = 1) =>
      new THREE.CircleGeometry(r, 20, a, PI).scale(1, sy, 1).translate(x, y, z);
  prendre(MATIERE.peau);
  modeleTete({ loft, sk, DOS, TETE, add, boule, Y, look, arc, fem, cil, gelule, sb, detail });
  modeleBouche({ sk, add, demi, Y, arc, fem, tore, boule });

  // ---------- cheveux, chapeaux, accessoires ----------
  /** Calotte de cheveux ou de chapeau. ouverture : ouverture ; bascule : bascule vers l'arrière. */
  const calotte = (
      r: number,
      couleur: Couleur,
      ouverture: number,
      bascule: number,
      y: number,
      z: number = -0.012,
    ) =>
      add(
        new THREE.SphereGeometry(r, detail(26), detail(14), 0, PI * 2, 0, ouverture)
          .rotateX(-bascule)
          .scale(1.05, 1, 1)
          .translate(0, y, z),
        couleur,
        TETE,
      ),
    st = look.style;
  prendre(st == 'frise' ? MATIERE.frise : MATIERE.cheveux);
  modeleCheveux({ st, look, calotte, hair, Y, add, boule, TETE, tore, detail });
  if (st == 'bald')
    for (const s of [1, -1]) add(boule(0.034, s * 0.098, Y + 0.012, -0.03, 0.5, 1.1, 1.5, 12), hair, TETE);
  if (look.beard) add(boule(0.09, 0, Y - 0.07, 0.0035, 1.1, 0.7, 0.98, 20), hair, TETE, MATIERE.frise);
  if (look.beard || look.moustache)
    for (const s of [1, -1]) add(boule(0.021, s * 0.019, Y - 0.034, 0.0965, 1.4, 0.55, 0.5, 12), hair, TETE);
  prendre(MATIERE.tissu);
  modeleChapeau({ look, calotte, Y, add, tore, TETE, boule, gelule, loft, DOS });
  prendre(MATIERE.cuir);
  modeleLunettes({ look, add, tore, Y, TETE, gelule, boule });
  modeleObjet(look, add, gelule, DOS, boule);

  // Tout est modelé : on tasse les hauteurs, puis on assemble le maillage.
  ombrage(points, normales, couleurs, osDuPoint, matieres);
  for (let i = 1; i < points.length; i += 3) points[i] = tasse(points[i]);
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [
    ['position', points, 3],
    ['normal', normales, 3],
    ['color', couleurs, 3],
    ['skinWeight', poidsDuPoint, 4],
    ['matiere', matieres, 1],
  ] as [string, number[], number][])
    g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(osDuPoint, 4));
  g.setIndex(triangles);
  g.computeBoundingSphere();
  cache.set(cle, g);
  return g;
}

/**
 * Assombrit les creux une fois pour toutes, dans la couleur des sommets : sous le menton, entre les jambes,
 * sous les bras et dans les cheveux du dessous.
 */
function ombrage(points: number[], normales: number[], couleurs: number[], os: number[], matieres: number[]) {
  for (let i = 0; i < points.length / 3; i++) {
    const [x, y] = [points[i * 3], points[i * 3 + 1]],
      nx = normales[i * 3],
      b = os[i * 4],
      m = matieres[i];
    let k = 1;
    if (b == NUMERO.spine || b == NUMERO.hips) {
      k -= 0.24 * borne((y - 1.37) / 0.06, 0, 1); // ombre de la tête sur le cou et les épaules
      k -= 0.16 * borne((1.2 - Math.abs(y - 1.2) * 4) * (Math.abs(x) - 0.1) * 8, 0, 1) * Math.abs(nx); // flancs
    } else if (b == NUMERO.thighL || b == NUMERO.thighR || b == NUMERO.shinL || b == NUMERO.shinR)
      k -= 0.3 * borne(-nx * Math.sign(x), 0, 1) * borne((y - 0.1) / 0.4, 0.3, 1); // intérieur des jambes
    else if (b == NUMERO.armL || b == NUMERO.armR || b == NUMERO.foreL || b == NUMERO.foreR)
      k -= 0.24 * borne(-nx * Math.sign(x), 0, 1); // dessous des bras
    else if (b == NUMERO.head && (m == MATIERE.cheveux || m == MATIERE.frise))
      k = 0.78 + 0.3 * borne((y - 1.4) / 0.28, 0, 1); // cheveux : plus clairs au sommet
    if (k != 1) for (let q = 0; q < 3; q++) couleurs[i * 3 + q] *= k;
  }
}

/** Ce que les étapes de body se partagent. Chacune ne reçoit que ce dont elle a besoin. */
export interface PartageBody {
  fem?: boolean;
  look?: Look;
  top?: string;
  carrure?: number;
  DOS?: any;
  /**
   * Peau tendue sur des anneaux empilés. Chaque anneau : centre, deux rayons, couleur, et les os qu'il suit ;
   * poids2 partage le mouvement entre os1 et os2, ce qui fait plier le tissu au lieu de le casser.
   */
  loft?: (anneaux: any[], cotes?: number) => number;
  /** Ajoute une forme d'une seule couleur, attachée à un seul os. */
  add?: (forme: THREE.BufferGeometry, couleur: Couleur | Couleur[], os: number, matiere?: number) => void;
  detail?: (n: number, m?: number) => number;
  pt?: string;
  /** Largeur et profondeur du buste à la hauteur y. */
  rayons?: (y: number) => number[];
  boule?: (
    r: number,
    x: number,
    y: number,
    z: number,
    sx?: number,
    sy?: number,
    sz?: number,
    finesse?: number,
  ) => THREE.SphereGeometry;
  souple?: (premier: number, bas: number) => void;
  tore?: (R: number, r: number, a?: number, b?: number) => THREE.TorusGeometry;
  devant?: (x: number, y: number, ecart?: number) => number;
  gelule?: (r: number, l: number, finesse?: number) => THREE.CapsuleGeometry;
  bretelle?: (cote: number, x: number, bas: number, couleur: Couleur, r: number) => void;
  /** Cordon posé sur le buste : bretelle, écharpe, lanière de sac. */
  ruban?: (trace: number[][], couleur: Couleur, r?: number) => void;
  s?: number;
  sk?: string;
  manche?: any;
  M?: any;
  n?: 'L' | 'R';
  T?: any;
  G?: any;
  TETE?: any;
  Y?: 1.585;
  arc?: (
    R: number,
    r: number,
    a: number,
    b: number,
    x: number,
    y: number,
    z: number,
    sx?: number,
    sy?: number,
  ) => THREE.TorusGeometry;
  cil?: string;
  sb?: string;
  demi?: (r: number, a: number, x: number, y: number, z: number, sy?: number) => THREE.CircleGeometry;
  st?: string;
  /** Calotte de cheveux ou de chapeau. ouverture : ouverture ; bascule : bascule vers l'arrière. */
  calotte?: (r: number, couleur: Couleur, ouverture: number, bascule: number, y: number, z?: number) => void;
  hair?: string;
}

/** Prépare les listes du maillage et les outils qui les remplissent : peau tendue entre des anneaux, boule, gélule, tore. */
function creeModeleur(detail: (n: number, m?: number) => number, sk: Couleur) {
  // Les six listes qui décriront le maillage : points, normales, couleurs, triangles, os et poids.
  const points: number[] = [],
    normales: number[] = [],
    couleurs: number[] = [],
    triangles: any = [],
    osDuPoint: any = [],
    poidsDuPoint: number[] = [],
    matieres: number[] = [];
  /** Matière des prochaines pièces. Parmi les vêtements, ce qui a la couleur de la peau est de la peau. */
  let enCours = MATIERE.tissu;
  const prendre = (m: number) => (enCours = m),
    matiereDe = (couleur: any, os: number): number =>
      os == NUMERO.yeux || os == NUMERO.regard
        ? MATIERE.oeil
        : os == NUMERO.footL || os == NUMERO.footR
          ? MATIERE.cuir
          : enCours == MATIERE.tissu && couleur == sk
            ? MATIERE.peau
            : enCours;
  // anneaux [x, y, z, rx, rz, couleur, os1, os2, poids2]
  /**
   * Peau tendue sur des anneaux empilés. Chaque anneau : centre, deux rayons, couleur, et les os qu'il suit ;
   * poids2 partage le mouvement entre os1 et os2, ce qui fait plier le tissu au lieu de le casser.
   */
  const loft = (anneaux: any[], cotes: number = 14): number => {
    cotes = detail(cotes, 5);
    const s0 = points.length / 3;
    anneaux.forEach((r, j) => {
      const a = anneaux[Math.max(0, j - 1)],
        b = anneaux[Math.min(anneaux.length - 1, j + 1)],
        dy = b[1] - a[1] || 1e-3,
        dr = (b[3] - a[3]) / dy,
        c0 = rvb(r[5]),
        w = r[8] || 0;
      for (let i = 0; i <= cotes; i++) {
        const t = (i / cotes) * PI * 2,
          c = Math.cos(t),
          s = Math.sin(t),
          v = new THREE.Vector3(
            c / Math.max(r[3], 0.01),
            -dr / Math.max(r[3], 0.02),
            s / Math.max(r[4], 0.01),
          ).normalize();
        points.push(r[0] + c * r[3], r[1], r[2] + s * r[4]);
        normales.push(v.x, v.y, v.z);
        couleurs.push(...c0);
        osDuPoint.push(r[6], r[7] ?? r[6], 0, 0);
        poidsDuPoint.push(1 - w, w, 0, 0);
        matieres.push(matiereDe(r[5], r[6]));
      }
    });
    const up = anneaux[anneaux.length - 1][1] > anneaux[0][1];
    for (let j = 0; j < anneaux.length - 1; j++)
      for (let i = 0; i < cotes; i++) {
        const a = s0 + j * (cotes + 1) + i,
          b = a + cotes + 1;
        triangles.push(...(up ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
      }
    return s0;
  };
  // le bas d'une jupe ou d'un manteau suit les cuisses
  const souple = (premier: number, bas: number) => {
    for (let i = premier; i < points.length / 3; i++) {
      const x = points[i * 3],
        y = points[i * 3 + 1];
      if (y > 0.94) continue;
      const w = borne((0.94 - y) / (0.94 - bas), 0, 1) ** 0.8 * 0.86,
        l = 0.5 + 0.5 * borne(x / 0.09, -1, 1);
      osDuPoint.splice(i * 4, 4, 0, NUMERO.thighL, NUMERO.thighR, 0);
      poidsDuPoint.splice(i * 4, 4, 1 - w, w * l, w * (1 - l), 0);
    }
  };
  /** Ajoute une forme attachée à un seul os. Deux couleurs : dégradé, du haut vers le bas. */
  const add = (forme: THREE.BufferGeometry, couleur: Couleur | Couleur[], os: number, matiere?: number) => {
    const s = points.length / 3,
      p = forme.attributes.position,
      n = forme.attributes.normal,
      deux = Array.isArray(couleur) ? couleur.map((q) => rvb(q as Couleur)) : null,
      c = deux ? deux[0] : rvb(couleur as Couleur),
      mat = matiere ?? matiereDe(couleur, os);
    forme.computeBoundingBox();
    const { min, max } = forme.boundingBox;
    for (let i = 0; i < p.count; i++) {
      points.push(p.getX(i), p.getY(i), p.getZ(i));
      normales.push(n.getX(i), n.getY(i), n.getZ(i));
      const t = (max.y - p.getY(i)) / (max.y - min.y || 1);
      couleurs.push(...(deux ? c.map((v, k) => v + (deux[1][k] - v) * t) : c));
      matieres.push(mat);
      osDuPoint.push(os, 0, 0, 0);
      poidsDuPoint.push(1, 0, 0, 0);
    }
    if (forme.index) for (const i of forme.index.array) triangles.push(s + i);
    else for (let i = 0; i < p.count; i++) triangles.push(s + i);
  };
  const boule = (
      r: number,
      x: number,
      y: number,
      z: number,
      sx: number = 1,
      sy: number = 1,
      sz: number = 1,
      finesse: number = 14,
    ) =>
      new THREE.SphereGeometry(
        r,
        detail(finesse, r > 0.05 ? 8 : 5),
        detail((finesse * 0.75) | 0, r > 0.05 ? 6 : 4),
      )
        .scale(sx, sy, sz)
        .translate(x, y, z),
    gelule = (r: number, l: number, finesse: number = 8) =>
      new THREE.CapsuleGeometry(r, l, detail(3, 1), detail(finesse, 4)),
    tore = (R: number, r: number, a: number = 8, b: number = 20) =>
      new THREE.TorusGeometry(R, r, detail(a), detail(b, 8));
  return {
    loft,
    add,
    boule,
    souple,
    tore,
    gelule,
    points,
    normales,
    couleurs,
    poidsDuPoint,
    osDuPoint,
    triangles,
    matieres,
    prendre,
  };
}

/** Modèle le buste, et rend de quoi y poser des vêtements : rayons à une hauteur donnée, point de la poitrine, rubans. */
function modeleBuste({ fem, look, top, carrure, DOS, loft, add, detail }: PartageBody) {
  // ---------- buste ----------
  const profil = [
    [0.93, 0.155, 0.115],
    [0.99, 0.15, 0.11],
    [1.06, fem ? 0.125 : 0.143, 0.1],
    [1.14, fem ? 0.13 : 0.15, 0.105],
    [1.24, fem ? 0.15 : 0.165, fem ? 0.128 : 0.118],
    [1.32, 0.166, 0.12],
    [1.37, 0.148, 0.108],
    [1.41, 0.115, 0.09],
    [1.44, 0.078, 0.07],
    [1.465, 0.05, 0.05],
  ];
  /** Largeur et profondeur du buste à la hauteur y. */
  const rayons = (y: number): number[] => {
    for (let i = 1; i < profil.length; i++)
      if (y <= profil[i][0]) {
        const a = profil[i - 1],
          b = profil[i],
          t = (y - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      }
    return profil[profil.length - 1].slice(1);
  };
  /** Bourrelets d'une doudoune. */
  const gonfle = (y: number): number =>
      look.doudoune ? 1.13 + 0.06 * Math.abs(Math.sin((y - 0.93) * 27)) : 1,
    tissu = (y: number, rang: number): Couleur =>
      look.stripe && rang % 3 == 0 && y < 1.4 ? look.stripe : look.bicolore && y > 1.22 ? look.bicolore : top;
  {
    const T = [];
    let i = 0;
    for (let y = 0.93; y < 1.455; y += 0.0165, i++)
      for (const q of [y, y + 0.0165]) {
        const [a, b] = rayons(q),
          g = gonfle(q);
        T.push([
          0,
          q,
          0,
          a * carrure * g,
          b * carrure * g,
          tissu(y, i),
          0,
          DOS,
          borne((y - 0.95) / 0.12, 0, 1),
        ]);
      }
    loft(T, 20);
  }
  const devant = (x: number, y: number, ecart: number = 0): number => {
    const [a, b] = rayons(y),
      g = gonfle(y),
      t = borne(x / (a * carrure * g), -0.95, 0.95);
    return b * carrure * g * Math.sqrt(1 - t * t) + ecart + (look.coat ? 0.016 : 0);
  }; // avant du buste
  /** Cordon posé sur le buste : bretelle, écharpe, lanière de sac. */
  const ruban = (trace: number[][], couleur: Couleur, r: number = 0.0135) =>
      add(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(trace.map((q) => new THREE.Vector3(...q))),
          detail(22, 8),
          r,
          detail(7, 4),
        ),
        couleur,
        DOS,
      ),
    bretelle = (cote: number, x: number, bas: number, couleur: Couleur, r: number) =>
      ruban(
        [
          ...[bas, 1.2, 1.29, 1.355].map((y) => [cote * x, y, devant(x, y, 0.004)]),
          [cote * x * 0.96, 1.41, 0.062],
          [cote * x * 0.92, 1.432, 0],
          [cote * x * 0.96, 1.39, -0.07],
          [cote * x, 1.3, -0.135 * carrure],
          [cote * x, 1.15, -0.125 * carrure],
        ],
        couleur,
        r,
      );
  return { rayons, devant, bretelle, ruban };
}

/** Ce que les étapes de habilleBuste se partagent. Chacune ne reçoit que ce dont elle a besoin. */
export interface PartageHabilleBuste {
  look?: Look;
  add?: (forme: THREE.BufferGeometry, couleur: Couleur | Couleur[], os: number, matiere?: number) => void;
  DOS?: any;
  boule?: (
    r: number,
    x: number,
    y: number,
    z: number,
    sx?: number,
    sy?: number,
    sz?: number,
    finesse?: number,
  ) => THREE.SphereGeometry;
  devant?: (x: number, y: number, ecart?: number) => number;
  carrure?: number;
  ruban?: (trace: number[][], couleur: Couleur, r?: number) => void;
  bretelle?: (cote: number, x: number, bas: number, couleur: Couleur, r: number) => void;
}

/** Un bras, avec sa manche et sa montre. s : côté, 1 à gauche et -1 à droite. */
function modeleBras({ s, look, carrure, sk, manche, loft, add, tore }: PartageBody) {
  const n: 'L' | 'R' = s > 0 ? 'L' : 'R',
    A = NUMERO['arm' + n],
    F = NUMERO['fore' + n],
    M = NUMERO['main' + n],
    T = NUMERO['thigh' + n],
    G = NUMERO['shin' + n],
    g2 = look.doudoune || look.coat ? 1.14 : 1;
  const arm = [
      [1.415, 0.012, 0.115],
      [1.41, 0.036, 0.13],
      [1.38, 0.056, 0.158],
      [1.345, 0.06, 0.18],
      [1.3, 0.054, 0.195],
      [1.2, 0.047, 0.206],
      [1.12, 0.043, 0.215],
      [1.04, 0.041, 0.221],
      [0.94, 0.036, 0.228],
      [0.905, 0.034, 0.23],
    ],
    R = [];
  let j = 0;
  for (let i = 0; i < arm.length - 1; i++)
    for (let k = 0; k < 4; k++, j++)
      for (const e of [0, 1]) {
        const a = arm[i],
          b = arm[i + 1],
          t = (k + e) / 4,
          y = a[0] + (b[0] - a[0]) * t,
          nu = look.short && y < 1.25,
          r =
            (a[1] + (b[1] - a[1]) * t) *
            (nu ? 0.9 : g2 * (look.doudoune ? 1 + 0.1 * Math.abs(Math.sin(y * 32)) : 1)),
          raye = look.stripe && !look.coat && !look.robe && j % 4 == 1;
        R.push([
          s * (a[2] + (b[2] - a[2]) * t),
          y,
          0,
          r * (0.8 + carrure * 0.2),
          r,
          nu ? sk : raye ? look.stripe : manche,
          A,
          F,
          borne((1.17 - y) / 0.1, 0, 1),
        ]);
      }
  loft(R, 12);
  if (!look.short)
    add(
      tore(0.036 * g2, 0.0115, 8, 16)
        .rotateX(PI / 2)
        .translate(s * 0.23, 0.912, 0),
      look.gants || melange(manche, '#2a1a30', 0.12),
      F,
    );
  if (look.montre && s > 0) {
    add(
      tore(0.037, 0.008, 6, 14)
        .rotateX(PI / 2)
        .translate(s * 0.229, 0.935, 0),
      '#3a2a34',
      F,
    );
    add(boiteArrondie(0.012, 0.03, 0.03, 0.005).translate(s * 0.266, 0.935, 0), '#ffe9a8', F);
  }
  return { M, n, T, G };
}

/** Une main : paume, trois doigts, index et pouce articulés. */
function modeleMain({ look, sk, s, add, gelule, boule, M, n }: PartageBody) {
  // main : paume, trois doigts, index et pouce articulés
  const h = look.gants || sk,
    X = s * 0.232,
    ph = (r: number, l: number, y: number, z: number, b: number) =>
      add(gelule(r, l).translate(X, y, z), h, b);
  add(boule(0.043, X, 0.861, 0.001, 0.62, 1.05, 0.98, 16), h, M);
  add(boule(0.028, s * 0.23, 0.895, 0, 0.85, 1, 0.95, 12), h, M);
  [
    [0.006, 0.0148, 1],
    [-0.014, 0.0142, 0.95],
    [-0.032, 0.0125, 0.8],
  ].forEach(([z, r, l]) => {
    ph(r, 0.026 * l, 0.806, z, NUMERO['doigts' + n]);
    ph(r * 0.95, 0.022 * l, 0.776 + (1 - l) * 0.03, z, NUMERO['bouts' + n]);
  });
  ph(0.0145, 0.028, 0.807, 0.026, NUMERO['index' + n]);
  ph(0.0138, 0.024, 0.775, 0.026, NUMERO['indexb' + n]);
  add(
    gelule(0.0152, 0.034)
      .rotateX(-0.62)
      .translate(s * 0.222, 0.852, 0.05),
    h,
    NUMERO['pouce' + n],
  );
}

/** Une jambe, avec revers et chaussure ou botte. */
function modeleJambe({ look, s, carrure, sk, pt, T, G, loft, add, tore, n, boule, gelule }: PartageBody) {
  // jambes
  const leg = [
    [0.93, 0.085, 0.085],
    [0.86, 0.094, 0.088],
    [0.76, 0.085, 0.09],
    [0.62, 0.068, 0.095],
    [0.53, 0.06, 0.099],
    [0.5, 0.058, 0.1],
    [0.44, 0.056, 0.102],
    [0.34, 0.055, 0.104],
    [0.27, 0.052, 0.1045],
    [0.265, 0.051, 0.1045],
    [0.2, 0.046, 0.105],
    [0.09, 0.044, 0.105],
  ].map(([y, r, x]) => {
    const cache = (look.jupe || (look.coat && !look.court)) && y > 0.55 && y < 0.9 ? 0.84 : 1,
      // sous une jupe, pas de pantalon : rien de sombre ne dépasse quand la cuisse se lève
      nu = look.jupe || (look.shorts && y < 0.51),
      ch = look.socks && y < 0.268,
      l = look.large && !nu ? 1 + borne((0.6 - y) * 0.75, 0, 0.3) : 1;
    return [
      s * x,
      y,
      y > 0.4 || y < 0.2 ? 0 : -0.008,
      r * (0.7 + carrure * 0.3) * l * cache * (nu && y < 0.51 ? 0.82 : 1),
      r * 1.08 * l * cache * (nu && y < 0.51 ? 0.82 : 1),
      ch ? look.socks : nu ? look.collant || sk : pt,
      T,
      G,
      borne((0.56 - y) / 0.14, 0, 1),
    ];
  });
  loft(leg, 14);
  if ((look.shorts || look.revers) && !look.jupe)
    add(
      tore((look.shorts ? 0.064 : 0.047) * (0.7 + carrure * 0.3), 0.011, 8, 18)
        .rotateX(PI / 2)
        .translate(s * (look.shorts ? 0.099 : 0.105), look.shorts ? 0.52 : 0.125, -0.004),
      melange(pt, '#ffffff', 0.2),
      look.shorts ? T : G,
    );
  const sh = look.shoes || '#3a2f34',
    E = NUMERO['foot' + n];
  add(boule(0.069, s * 0.105, 0.06, 0.038, 1, 1, 1.95, 18), sh, E);
  add(
    boiteArrondie(0.118, 0.03, 0.245, 0.012).translate(s * 0.105, 0.014, 0.036),
    look.semelle || '#fff6e6',
    E,
  );
  if (look.bottes) {
    loft(
      [
        [s * 0.105, 0.05, 0, 0.06, 0.064, sh, G],
        [s * 0.105, 0.2, -0.004, 0.064, 0.068, sh, G],
        [s * 0.103, 0.29, -0.006, 0.069, 0.073, sh, G],
        [s * 0.103, 0.31, -0.006, 0.064, 0.068, melange(sh, '#ffffff', 0.25), G],
      ],
      14,
    );
  } else
    for (const z of [0.07, 0.1])
      add(
        gelule(0.0055, 0.04, 6)
          .rotateZ(PI / 2)
          .translate(s * 0.105, 0.118 - (z - 0.07) * 0.55, z),
        '#fffaf0',
        E,
      );
}
