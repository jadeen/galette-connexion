/**
 * Tout ce qui perce le sol de la ville pour le métro.
 *
 * - les deux accès de République : de grandes fosses à ciel ouvert, avec escalier et baie vitrée ;
 * - les quatre rampes où les rames passent du tunnel au viaduc ;
 * - le mécanisme qui « troue » le sol : la ville reste d'un seul tenant, et la carte graphique ne
 *   dessine simplement pas les points situés dans un trou.
 * Dans une fosse, l mesure l'écart sur le côté (positif vers le palais du Commerce),
 * d la distance à la baie vitrée du bas, et y la hauteur au-dessus du palier.
 */
import * as THREE from 'three';
import { ACCES } from './acces.js';
import type { Point, Rue, Coloriage, Couleur, Point3 } from '../../commun/types.js';

/**
 * Dimensions des fosses de République, en mètres.
 * x : position des deux baies vitrées ; z : axe ; hw : demi-largeur ; L : longueur ; bas : longueur du palier ;
 * H : profondeur ; l0 : bord de l'escalier ; ax : axe de marche.
 */
export const TR = { x: [46, 76.2], z: 182.9, hw: 4.2, L: 14.5, bas: 5, H: 4.47, l0: -1.5, ax: 0.3 };
const { hw, L, bas, H, l0 } = TR,
  borne = (valeur: number, mini: number, maxi: number): number => Math.max(mini, Math.min(maxi, valeur));

/** Emprise des fosses : [x min, z min, x max, z max]. */
export const FOSSES = [
  [TR.x[0] - L, TR.z - hw, TR.x[0], TR.z + hw],
  [TR.x[1], TR.z - hw, TR.x[1] + L, TR.z + hw],
];

/** Toutes les bouches de métro (acces.ts contient aussi les couloirs de correspondance, sans cap). */
const BOUCHES = Object.values(ACCES).filter((a) => a.yaw !== undefined);

// les quatre rampes entre tunnel et viaduc : point haut, direction, longueur (contrôlées par tools/trajet.js)
export const RAMPES = [
  [-776, -1088.3, 0.674, 0.739, 52.8],
  [-1582.2, -1105.1, -1, 0.008, 53],
  [2279, 2639.1, -1, -0.024, 53],
  [2748.2, -1235, -0.956, -0.292, 53],
];

/** Position d'un point dans une rampe : [distance le long, écart sur le côté]. */
const enRampe = (rampe: number[], x: number, z: number): Point => [
  (x - rampe[0]) * rampe[2] + (z - rampe[1]) * rampe[3],
  (x - rampe[0]) * rampe[3] - (z - rampe[1]) * rampe[2],
];

// écarte les rues qui longent une rampe et coupe les sentiers qui la traversent
/** Écarte les rues qui longent une rampe, et ferme les sentiers qui la traversent. */
export function degage(rues: Rue[]) {
  const adouci = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
  for (const q of rues)
    for (const R of RAMPES) {
      if (
        q.t ||
        q.b ||
        !q.pts.some((p, i) => {
          if (!i) return 0;
          const a = q.pts[i - 1],
            n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 2);
          for (let t = 0; t <= n; t++) {
            const [l, w] = enRampe(R, a[0] + ((p[0] - a[0]) * t) / n, a[1] + ((p[1] - a[1]) * t) / n);
            if (l > -2 && l < R[4] + 2 && Math.abs(w) < 5.4 + q.w / 2) return 1;
          }
          return 0;
        })
      )
        continue;
      if (/foot|path|steps|cycle/.test(q.k)) {
        if (q.pts.some((p, i) => i && enRampe(R, ...q.pts[i - 1])[1] * enRampe(R, ...p)[1] < 0)) {
          q.x = 1;
          continue;
        }
      }
      const points: any[] = [];
      q.pts.forEach((p, i) => {
        if (i) {
          const a = q.pts[i - 1],
            n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 6);
          for (let t = 1; t < n; t++)
            points.push([a[0] + ((p[0] - a[0]) * t) / n, a[1] + ((p[1] - a[1]) * t) / n]);
        }
        points.push(p);
      });
      q.pts = points.map((p, i) => {
        if (!i || i == points.length - 1) return p;
        const [l, w] = enRampe(R, ...(p as Point)),
          m = 5.6 + q.w / 2,
          k = adouci((l + 26) / 24) * adouci((R[4] + 26 - l) / 24);
        if (!k || Math.abs(w) >= m) return p;
        const d = (Math.sign(w) * m - w) * k;
        return [p[0] + R[3] * d, p[1] - R[2] * d];
      });
    }
}

// rien ne se pose sur une bouche de métro, juste devant, ni dans une rampe
/**
 * Ce point tombe-t-il dans une bouche, juste devant, dans une rampe ou dans une fosse ?
 * Utilisé pour n'y poser ni arbre, ni réverbère, ni oiseau. marge : marge en mètres.
 */
export const fosse = (x: number, z: number, marge: number = 0): boolean =>
  RAMPES.some((r) => {
    const [l, w] = enRampe(r, x, z);
    return l > -1 - marge && l < r[4] + 1 + marge && Math.abs(w) < 5 + marge;
  }) ||
  BOUCHES.some((b) => {
    const a = x - b.x,
      c = z - b.z;
    if (Math.abs(a) + Math.abs(c) > 12) return false;
    const s = Math.sin(b.yaw),
      k = Math.cos(b.yaw),
      l = a * s + c * k;
    return l > -3.2 - marge && l < 5 + marge && Math.abs(a * k - c * s) < 1.7 + marge;
  }) ||
  FOSSES.some((f) => x > f[0] - marge && x < f[2] + marge && z > f[1] - marge && z < f[3] + marge);
export const marche = (d: number): number => borne(((d - bas) * H) / (L - bas), 0, H); // hauteur des marches
/** Bords haut et bas du dallage incliné, du côté de la place. */
const dehors = (d: number): number => 2.9 + (1.45 * d) / L,
  dedans = (d: number): number => Math.min(marche(d) + 0.45, 4.35); // dallage incliné, du côté de la place
/** Hauteur du sol d'une fosse, dallage incliné compris. */
export const surface = (l: number, d: number): number =>
  l < l0 ? dedans(d) + (dehors(d) - dedans(d)) * borne((l0 - 0.12 - l) / (hw + l0 - 0.12), 0, 1) : marche(d);

// trous dans le sol de la ville (bouches de métro, rampes) : [x, z, sin, cos] et [demi-largeur, début, fin]
export const TROUS = {
  a: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
  b: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
};

/**
 * Rend une matière « perçable » : ses points situés dans un trou ne sont plus dessinés.
 * On modifie pour cela le programme de la carte graphique au moment où il est compilé.
 */
export function perce(matiere: any) {
  matiere.onBeforeCompile = (s: any) => {
    s.uniforms.trA = TROUS.a;
    s.uniforms.trB = TROUS.b;
    s.vertexShader =
      'varying vec2 vTrou;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvTrou=(modelMatrix*vec4(transformed,1.)).xz;',
      );
    s.fragmentShader =
      'varying vec2 vTrou;uniform vec4 trA[6],trB[6];\n' +
      s.fragmentShader.replace(
        'void main() {',
        'void main() {\nfor(int i=0;i<6;i++){vec2 d=vTrou-trA[i].xy;float l=dot(d,trA[i].zw),w=d.x*trA[i].w-d.y*trA[i].z;if(abs(w)<trB[i].x&&l>trB[i].y&&l<trB[i].z)discard;}',
      );
  };
  matiere.customProgramCacheKey = () => 'perce';
  return matiere;
}

/** Teintes des dalles et des équipements. */
const PAVE = ['#d3cec4', '#c9c4b9', '#dad5cb', '#c4beb3'],
  GRANIT = '#a3a09d',
  INOX = '#d9dde0',
  NOIR = '#22252a';

// B : lot de formes de formes.ts ; teint(g, c) : colore une géométrie ; s : côté ; v0, y0 : origine dans le repère du lot
/**
 * Construit une fosse de République et son vestibule.
 * jour : lot de formes éclairé par le soleil ; neons : lot éclairé par les néons ; colorie : colorie une forme ;
 * cote : côté ; v0 et y0 : origine dans le repère du lot ; vestibule : longueur du vestibule.
 */
export function tranchee(
  jour: any,
  neons: any,
  colorie: Coloriage,
  cote: number,
  v0: number,
  y0: number,
  vestibule: number,
) {
  // D : longueur du vestibule, de la baie à la salle
  const V = (d: number) => cote * (v0 + d),
    P = (l: number, d: number, y: number) => new THREE.Vector3(-V(d), y + y0, l);
  /** Une boîte, donnée par ses bornes dans le repère de la fosse. */
  const boite = (
    a: number,
    c: number,
    d0: number,
    d1: number,
    ya: number,
    yb: number,
    couleur: Couleur,
    lot?: any,
    r?: any,
  ) => jour.b(a, c, Math.min(V(d0), V(d1)), Math.max(V(d0), V(d1)), ya + y0, yb + y0, couleur, lot, r);
  /** Un panneau de quatre coins [l, d, y]. */
  const face = (coins: number[][], couleur: Couleur, lot: any = jour.p, recto?: number) => {
    const g = new THREE.BufferGeometry(),
      p = [],
      T = [
        [0, 1, 2],
        [0, 2, 3],
        ...(recto
          ? []
          : [
              [2, 1, 0],
              [3, 2, 0],
            ]),
      ];
    for (const t of T) for (const i of t) p.push(...P(...(coins[i] as Point3)).toArray());
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    lot.push(colorie(g, couleur));
  };
  /** Une barre ronde entre deux points : mains courantes et poteaux. */
  const tube = (de: number[], a_: number[], rayon: number, couleur: Couleur, lot: any = jour.l) => {
    const A = P(...(de as Point3)),
      D = P(...(a_ as Point3)).sub(A),
      g = new THREE.CylinderGeometry(rayon, rayon, D.length(), 8);
    g.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize()),
    );
    lot.push(colorie(g.translate(A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2), couleur));
  };
  grandEscalier(boite, jour, tube);
  escalierMecanique({ face, jour, tube, cote, P, colorie, boite });
  dallageEtMurs(face, boite);
  baieVitree(boite, jour);
  poseGardeCorps(boite, face, jour, tube);
  // vestibule, jusqu'au mur de la salle : lot W, éclairé comme la station
  jour = neons;
  vestibuleDuBas(vestibule, boite, jour);
}

/** Ce que les étapes de tranchee se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageTranchee {
  /** Un panneau de quatre coins [l, d, y]. */
  face?: (coins: number[][], couleur: Couleur, lot?: any, recto?: number) => void;
  jour?: any;
  /** Une barre ronde entre deux points : mains courantes et poteaux. */
  tube?: (de: number[], a_: number[], rayon: number, couleur: Couleur, lot?: any) => void;
  cote?: number;
  P?: (l: number, d: number, y: number) => THREE.Vector3;
  colorie?: Coloriage;
  /** Une boîte, donnée par ses bornes dans le repère de la fosse. */
  boite?: (
    a: number,
    c: number,
    d0: number,
    d1: number,
    ya: number,
    yb: number,
    couleur: Couleur,
    lot?: any,
    r?: any,
  ) => any;
}

/** Le palier et le grand escalier central. */
function grandEscalier(
  boite: (
    a: number,
    c: number,
    d0: number,
    d1: number,
    ya: number,
    yb: number,
    couleur: Couleur,
    lot?: any,
    r?: any,
  ) => any,
  jour: any,
  tube: (de: number[], a_: number[], rayon: number, couleur: Couleur, lot?: any) => void,
) {
  // palier, grand escalier central
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 7; j++)
      boite(l0 + j * 0.8143, l0 + (j + 1) * 0.8143, i, i + 1, -0.2, 0, PAVE[(i * 3 + j) % 4]);
  const n = 26,
    g = (L - bas) / n;
  for (let i = 0; i < n; i++) {
    const d = bas + i * g,
      y = ((i + 1) / n) * H;
    boite(l0, 1.95, d, d + g, y - 0.45, y, i % 2 ? '#cbc6bc' : '#bcb7ad');
    boite(l0, 1.95, d, d + 0.05, y - 0.012, y + 0.004, '#8d8983');
    boite(2.45, 3.45, d, d + g, y - 0.3, y - 0.02, i % 2 ? '#4a4f56' : '#3a3e45', jour.l);
  }
  for (const l of [-1.3, 1.8]) {
    tube([l, 4.7, 0.95], [l, bas, 0.95], 0.035, INOX);
    tube([l, bas, 0.95], [l, L, H + 0.95], 0.035, INOX);
    for (let i = 0; i <= 6; i++) {
      const d = bas + (i * (L - bas)) / 6;
      tube([l, d, marche(d)], [l, d, marche(d) + 0.95], 0.022, INOX);
    }
  }
}

/** L'escalier mécanique, contre le palais : joues d'inox, verre et marches. */
function escalierMecanique({ face, jour, tube, cote, P, colorie, boite }: PartageTranchee) {
  // escalier mécanique, contre le palais : joues d'inox, verre et main courante noire
  for (const l of [2.35, 3.55]) {
    const j = l < 3 ? [1.95, 2.45] : [3.45, hw];
    face(
      [
        [j[0], 0, 0],
        [j[1], 0, 0],
        [j[1], bas, 0.12],
        [j[0], bas, 0.12],
      ].map(([a, d, y]) => [a, d, y + 0.01]),
      '#b9bdc1',
      jour.l,
    );
    face(
      [
        [j[0], bas, 0.12],
        [j[1], bas, 0.12],
        [j[1], L, H + 0.1],
        [j[0], L, H + 0.1],
      ],
      '#b9bdc1',
      jour.l,
    );
    face(
      [
        [l, bas - 0.9, 0.1],
        [l, bas, 0.12],
        [l, bas, 0.92],
        [l, bas - 0.9, 0.9],
      ],
      '#fff',
      jour.v,
      1,
    );
    face(
      [
        [l, bas, 0.12],
        [l, L, H + 0.12],
        [l, L, H + 0.92],
        [l, bas, 0.92],
      ],
      '#fff',
      jour.v,
      1,
    );
    face(
      [
        [l, L, H + 0.05],
        [l, L + 0.8, H + 0.05],
        [l, L + 0.8, H + 0.85],
        [l, L, H + 0.92],
      ],
      '#fff',
      jour.v,
      1,
    );
    tube([l, bas - 0.9, 0.92], [l, bas, 0.95], 0.05, NOIR);
    tube([l, bas, 0.95], [l, L, H + 0.95], 0.05, NOIR);
    tube([l, L, H + 0.95], [l, L + 0.8, H + 0.92], 0.05, NOIR);
    for (const [d, y] of [
      [bas - 0.9, 0.5],
      [L + 0.8, H + 0.5],
    ]) {
      const q = new THREE.TorusGeometry(0.42, 0.05, 6, 14, Math.PI).rotateZ(
          ((d > bas ? 1 : -1) * cote * Math.PI) / 2,
        ),
        o = P(l, d, y);
      jour.l.push(colorie(q.translate(o.x, o.y, o.z), NOIR));
    }
  }
  boite(2.4, 3.5, L, L + 0.9, H, H + 0.03, '#8f959b', jour.l);
}

/** Le dallage de granit incliné côté place, puis les murs. */
function dallageEtMurs(
  face: (coins: number[][], couleur: Couleur, lot?: any, recto?: number) => void,
  boite: (
    a: number,
    c: number,
    d0: number,
    d1: number,
    ya: number,
    yb: number,
    couleur: Couleur,
    lot?: any,
    r?: any,
  ) => any,
) {
  // dallage de granit incliné côté place, puis murs
  const Dk = [0, 1.7, 3.35, bas, 7.1, 9.2, 11.3, 13.29, L];
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 3; j++) {
      const D = [Dk[i], Dk[i + 1]],
        A = [j, j + 1].map((k) => l0 - 0.12 - (k * (hw + l0 - 0.12)) / 3);
      face(
        [
          [A[0], D[0]],
          [A[0], D[1]],
          [A[1], D[1]],
          [A[1], D[0]],
        ].map(([l, d]) => [l, d, surface(l, d)]),
        PAVE[(i * 5 + j * 2 + (i >> 1)) % 4],
      );
    }
  for (let i = 0; i < 8; i++) {
    const a = Dk[i],
      c = Dk[i + 1];
    for (const l of [l0, l0 - 0.12])
      face(
        [
          [l, a, marche(a) - 0.3],
          [l, c, marche(c) - 0.3],
          [l, c, dedans(c) + 0.06],
          [l, a, dedans(a) + 0.06],
        ],
        '#b7b2a8',
      );
    face(
      [
        [l0, a, dedans(a) + 0.06],
        [l0, c, dedans(c) + 0.06],
        [l0 - 0.12, c, dedans(c) + 0.06],
        [l0 - 0.12, a, dedans(a) + 0.06],
      ],
      '#c9c4ba',
    );
    face(
      [
        [-hw, a, dehors(a) - 0.4],
        [-hw, c, dehors(c) - 0.4],
        [-hw, c, H],
        [-hw, a, H],
      ],
      PAVE[i % 4],
    );
    for (let k = 0; k < 4; k++)
      face(
        [
          [hw, a, (k * H) / 4 + 0.02],
          [hw, c, (k * H) / 4 + 0.02],
          [hw, c, ((k + 1) * H) / 4],
          [hw, a, ((k + 1) * H) / 4],
        ],
        PAVE[(i * 3 + k * 5 + (k % 2)) % 4],
      );
  }
  for (let k = 0; k < 4; k++)
    boite(hw - 0.012, hw + 0.02, 0, L, (k * H) / 4 - 0.015, (k * H) / 4 + 0.02, '#8f8a81');
}

/** La baie vitrée du bas, portes ouvertes. */
function baieVitree(
  boite: (
    a: number,
    c: number,
    d0: number,
    d1: number,
    ya: number,
    yb: number,
    couleur: Couleur,
    lot?: any,
    r?: any,
  ) => any,
  jour: any,
) {
  // baie vitrée du bas, portes ouvertes
  for (const l of [-hw + 0.05, -2.9, -1.6, 1.6, 2.9, hw - 0.05])
    boite(l - 0.05, l + 0.05, -0.06, 0.06, 0, 2.9, '#6f767d', jour.l);
  for (const [a, c] of [
    [-hw, -2.9],
    [-2.9, -1.6],
    [1.6, 2.9],
    [2.9, hw],
  ])
    boite(a + 0.05, c - 0.05, -0.012, 0.012, 0.08, 2.86, '#fff', jour.v);
  boite(-hw, hw, -0.06, 0.06, 2.32, 2.4, '#6f767d', jour.l);
  boite(-1.6, 1.6, -0.012, 0.012, 2.4, 2.86, '#fff', jour.v);
  for (const l of [-1.55, 1.55]) boite(l - 0.02, l + 0.02, 0.05, 1.35, 0.05, 2.3, '#fff', jour.v);
  boite(-hw, hw, -0.3, 0.12, 2.9, H, '#beb9ae');
  boite(-hw, hw, 0.12, 0.16, 3.55, 3.6, '#99948a');
}

/** Le garde-corps autour de la fosse. */
function poseGardeCorps(
  boite: (
    a: number,
    c: number,
    d0: number,
    d1: number,
    ya: number,
    yb: number,
    couleur: Couleur,
    lot?: any,
    r?: any,
  ) => any,
  face: (coins: number[][], couleur: Couleur, lot?: any, recto?: number) => void,
  jour: any,
  tube: (de: number[], a_: number[], rayon: number, couleur: Couleur, lot?: any) => void,
) {
  // garde-corps autour de la fosse : socle de granit, verre, lisse d'inox
  /** Un garde-corps : socle de granit, verre et lisse d'inox. */
  const gardeCorps = (de: number[], vers: number[]) => {
    const [la, da] = de,
      [lc, dc] = vers,
      long = Math.hypot(lc - la, dc - da),
      n = Math.max(1, Math.round(long / 1.7)),
      e = la == lc;
    boite(
      Math.min(la, lc) - (e ? 0.17 : 0),
      Math.max(la, lc) + (e ? 0.17 : 0),
      Math.min(da, dc) - (e ? 0 : 0.17),
      Math.max(da, dc) + (e ? 0 : 0.17),
      H - 0.1,
      H + 0.42,
      GRANIT,
    );
    face(
      [
        [la, da, H + 0.42],
        [lc, dc, H + 0.42],
        [lc, dc, H + 1.04],
        [la, da, H + 1.04],
      ],
      '#fff',
      jour.v,
      1,
    );
    tube([la, da, H + 1.1], [lc, dc, H + 1.1], 0.055, INOX);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        q = [la + (lc - la) * t, da + (dc - da) * t];
      tube([...q, H + 0.4], [...q, H + 1.08], 0.02, INOX);
    }
  };
  gardeCorps([hw + 0.17, -0.17], [hw + 0.17, L]);
  gardeCorps([-hw - 0.17, -0.17], [-hw - 0.17, L]);
  gardeCorps([-hw, -0.17], [hw, -0.17]);
  gardeCorps([-hw, L], [l0 - 0.1, L]);
}

/** Le vestibule, jusqu’au mur de la salle. */
function vestibuleDuBas(
  vestibule: number,
  boite: (
    a: number,
    c: number,
    d0: number,
    d1: number,
    ya: number,
    yb: number,
    couleur: Couleur,
    lot?: any,
    r?: any,
  ) => any,
  jour: any,
) {
  for (let i = 0, n = Math.round(vestibule); i < n; i++)
    for (let j = 0; j < 8; j++)
      boite(
        -hw + (j * hw) / 4,
        -hw + ((j + 1) * hw) / 4,
        -vestibule + (i * vestibule) / n,
        -vestibule + ((i + 1) * vestibule) / n,
        -0.2,
        0,
        ['#e6e2d8', '#dfdbd0', '#eae6dc'][(i * 2 + j) % 3],
      );
  boite(-hw - 0.3, hw + 0.3, -vestibule, -0.3, 3.3, 3.5, '#8b8478');
  for (const l of [-hw - 0.3, hw])
    for (let k = 0; k < 6; k++)
      boite(
        l,
        l + 0.3,
        -vestibule,
        -0.06,
        k * 0.55,
        (k + 1) * 0.55 - 0.02,
        ['#cfcabd', '#c6c1b4', '#d5d0c4'][k % 3],
      );
  for (const l of [-2.4, 2.4]) {
    boite(l - 0.1, l + 0.1, -vestibule + 0.3, -0.6, 3.12, 3.2, '#5d5a55', jour.l);
    for (let i = 0; i < 4; i++)
      boite(
        l - 0.075,
        l + 0.075,
        -vestibule + 0.7 + (i * vestibule) / 4,
        -vestibule + 1.9 + (i * vestibule) / 4,
        3.07,
        3.12,
        '#fff6e4',
        jour.e,
      );
  }
  for (const [l, c] of [
    [-hw + 0.01, '#e2593b'],
    [hw - 0.05, '#2f8fb8'],
  ] as [number, string][]) {
    boite(l, l + 0.04, -vestibule * 0.72, -vestibule * 0.3, 0.7, 2.5, '#22262c', jour.l);
    boite(
      l < 0 ? l + 0.04 : l - 0.01,
      l < 0 ? l + 0.05 : l,
      -vestibule * 0.7,
      -vestibule * 0.32,
      0.78,
      2.42,
      c,
      jour.e,
    );
  }
}
