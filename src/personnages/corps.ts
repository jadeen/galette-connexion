/**
 * Le modelage du corps : buste, bras, tête, vêtements, cheveux et objets tenus.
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

/** Corps déjà modelés : deux passants identiques partagent le même maillage. */
const cache = new Map();

/** Modèle le corps décrit par le look o. loin : version légère, pour les gens éloignés. */
export function body(look: Look, loin: boolean = false): THREE.BufferGeometry {
  const cle = JSON.stringify(look) + loin,
    detail = (n: number, m = 3) => (loin ? Math.max(m, Math.round(n * 0.5)) : n);
  if (cache.has(cle)) return cache.get(cle);

  // Les six listes qui décriront le maillage : points, normales, couleurs, triangles, os et poids.
  const points: number[] = [],
    normales: number[] = [],
    couleurs: number[] = [],
    triangles: any = [],
    osDuPoint: any = [],
    poidsDuPoint: number[] = [];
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
      const w = borne((0.94 - y) / (0.94 - bas), 0, 1) * 0.66,
        l = 0.5 + 0.5 * borne(x / 0.09, -1, 1);
      osDuPoint.splice(i * 4, 4, 0, NUMERO.thighL, NUMERO.thighR, 0);
      poidsDuPoint.splice(i * 4, 4, 1 - w, w * l, w * (1 - l), 0);
    }
  };
  /** Ajoute une forme d'une seule couleur, attachée à un seul os. */
  const add = (forme: THREE.BufferGeometry, couleur: Couleur, os: number) => {
    const s = points.length / 3,
      p = forme.attributes.position,
      n = forme.attributes.normal,
      c = rvb(couleur);
    for (let i = 0; i < p.count; i++) {
      points.push(p.getX(i), p.getY(i), p.getZ(i));
      normales.push(n.getX(i), n.getY(i), n.getZ(i));
      couleurs.push(...c);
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
  const carrure = (look.fat || 1) * 1.1,
    { top, pants: pt, skin: sk, fem, hair } = look,
    DOS = NUMERO.spine,
    TETE = NUMERO.head;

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
  const belt = look.belt || '#4a3328';
  loft(
    [
      [0, 0.82, 0, 0.1, 0.1, pt, 0],
      [0, 0.86, 0, 0.15 * carrure, 0.118 * carrure, pt, 0],
      [0, 0.955, 0, 0.16 * carrure, 0.12 * carrure, pt, 0],
      [0, 0.956, 0, 0.163 * carrure, 0.122 * carrure, belt, 0],
      [0, 0.985, 0, 0.158 * carrure, 0.118 * carrure, belt, 0],
      [0, 0.986, 0, 0.14 * carrure, 0.1 * carrure, top, 0],
    ],
    18,
  );
  if (look.pois)
    for (let i = 0; i < 26; i++) {
      const y = 1.02 + ((i * 0.618) % 1) * 0.33,
        a = i * 2.4,
        [rx, rz] = rayons(y);
      add(
        boule(0.0145, Math.cos(a) * rx * carrure, y, Math.sin(a) * rz * carrure, 0.7, 1, 0.7, 8),
        look.pois,
        DOS,
      );
    }
  if (look.jupe) {
    const b = look.jupeL || 0.5,
      k = look.coat ? 0.19 : look.jupeL < 0.4 ? 0.235 : 0.225;
    souple(
      loft(
        [
          [0, b, 0, k * carrure, k * 0.9 * carrure, melange(look.jupe, '#ffffff', 0.22), 0],
          [0, b + 0.035, 0, k * carrure, k * 0.88 * carrure, melange(look.jupe, '#ffffff', 0.22), 0],
          [0, b + 0.036, 0, k * carrure, k * 0.88 * carrure, look.jupe, 0],
          [
            0,
            (b + 0.95) / 2,
            0,
            (look.coat ? 0.17 : 0.2) * carrure,
            (look.coat ? 0.14 : 0.165) * carrure,
            look.jupe,
            0,
          ],
          [0, 0.92, 0, 0.178 * carrure, 0.137 * carrure, look.jupe, 0],
          [0, 1, 0, 0.17 * carrure, 0.13 * carrure, look.jupe, 0],
          [0, 1.004, 0, 0.14 * carrure, 0.1 * carrure, look.jupe, 0],
        ],
        26,
      ),
      b,
    );
  }
  if (look.coat) {
    const c = look.coat,
      b = look.court ? 0.84 : 0.58;
    souple(
      loft(
        [
          [0, b, 0, 0.2 * carrure, 0.172 * carrure, c, 0],
          [0, 0.8 + (look.court ? 0.08 : 0), 0, 0.19 * carrure, 0.158 * carrure, c, 0],
          [0, 0.98, 0, 0.168 * carrure, 0.134 * carrure, c, 0],
          [0, 1.1, 0, 0.16 * carrure, 0.125 * carrure, c, 0, DOS, 0.7],
          [0, 1.25, 0, 0.176 * carrure, 0.14 * carrure, c, DOS],
          [0, 1.35, 0, 0.168 * carrure, 0.122 * carrure, c, DOS],
          [0, 1.41, 0, 0.125 * carrure, 0.098 * carrure, c, DOS],
          [0, 1.455, 0, 0.078, 0.074, c, DOS],
        ],
        22,
      ),
      b,
    );
    for (const s of [1, -1]) {
      add(
        boiteArrondie(0.05, 0.15, 0.02, 0.008)
          .rotateZ(s * 0.42)
          .rotateX(-0.18)
          .translate(s * 0.048, 1.365, 0.118 * carrure),
        melange(c, '#ffffff', 0.16),
        DOS,
      );
      add(
        boiteArrondie(0.075, 0.05, 0.02, 0.008).translate(s * 0.1, 0.9, 0.125 * carrure),
        melange(c, '#2a1a30', 0.16),
        0,
      );
    }
    for (let k = 0; k < 4; k++)
      add(
        boule(0.012, 0.022, 1.27 - k * 0.085, (k ? 0.13 : 0.136) * carrure + 0.004, 1, 1, 0.6, 10),
        look.boutons || '#fff3d6',
        k < 2 ? DOS : 0,
      );
  }
  if (look.apron) {
    add(
      new THREE.CylinderGeometry(0.158 * carrure, 0.19 * carrure, 0.62, 18, 1, true, -1.15, 2.3)
        .translate(0, 0.98, 0.006)
        .scale(1.03, 1, 0.87),
      look.apron,
      0,
    );
    add(
      boiteArrondie(0.15, 0.09, 0.02, 0.009).translate(0, 0.95, 0.158 * carrure),
      melange(look.apron, '#2a1a30', 0.12),
      0,
    );
  }
  if (look.robe) {
    const c = look.robe;
    souple(
      loft(
        [
          [0, 0.06, 0, 0.27 * carrure, 0.25 * carrure, c, 0],
          [0, 0.5, 0, 0.22 * carrure, 0.2 * carrure, c, 0],
          [0, 0.95, 0, 0.185 * carrure, 0.15 * carrure, c, 0],
          [0, 1.25, 0, 0.19 * carrure, 0.15 * carrure, c, DOS],
          [0, 1.36, 0, 0.17 * carrure, 0.12 * carrure, c, DOS],
          [0, 1.45, 0, 0.08, 0.08, c, DOS],
        ],
        22,
      ),
      0.06,
    );
    for (const s of [1, -1])
      add(
        boiteArrondie(0.052, 0.2, 0.02, 0.009)
          .rotateZ(s * 0.1)
          .translate(s * 0.022, 1.32, 0.142 * carrure),
        '#fffaf0',
        DOS,
      );
  }
  if (look.capuche) {
    const c = melange(look.capuche, '#ffffff', 0.1);
    add(tore(0.088, 0.034, 10, 22).scale(1.05, 0.9, 1).rotateX(1.9).translate(0, 1.435, -0.035), c, DOS);
    add(boule(0.075, 0, 1.4, -0.105, 1.15, 1.1, 0.6), c, DOS);
    if (!look.coat) {
      add(
        boiteArrondie(0.17, 0.1, 0.024, 0.012).translate(0, 1.04, devant(0, 1.04, 0.002)),
        melange(top, '#2a1a30', 0.1),
        DOS,
      );
      for (const s of [1, -1])
        add(gelule(0.0045, 0.075, 6).translate(s * 0.03, 1.355, devant(0.03, 1.355, 0.006)), '#fff8ea', DOS);
    }
  }
  if (look.salopette) {
    const c = look.salopette,
      z = devant(0, 1.15, 0.004);
    add(boiteArrondie(0.19, 0.2, 0.024, 0.011).translate(0, 1.12, z), c, DOS);
    add(
      boiteArrondie(0.09, 0.06, 0.014, 0.006).translate(0, 1.13, z + 0.014),
      melange(c, '#ffffff', 0.14),
      DOS,
    );
    for (const s of [1, -1]) {
      bretelle(s, 0.075, 1.17, c, 0.015);
      add(boule(0.013, s * 0.075, 1.2, z + 0.012, 1, 1, 0.5, 10), '#ffd36a', DOS);
    }
  }
  if (look.echarpe) {
    const c = look.echarpe;
    add(
      tore(0.074, 0.032, 10, 22)
        .scale(1.12, 1, 1.05)
        .rotateX(PI / 2)
        .translate(0, 1.452, 0.002),
      c,
      DOS,
    );
    add(
      boiteArrondie(0.066, 0.23, 0.03, 0.013)
        .rotateZ(0.08)
        .translate(0.055, 1.3, devant(0.055, 1.3, 0.026)),
      c,
      DOS,
    );
    add(
      boiteArrondie(0.068, 0.03, 0.032, 0.012)
        .rotateZ(0.08)
        .translate(0.064, 1.2, devant(0.06, 1.2, 0.034)),
      melange(c, '#ffffff', 0.4),
      DOS,
    );
  }
  if (look.cravate) {
    for (const s of [1, -1])
      add(
        boiteArrondie(0.06, 0.034, 0.02, 0.008)
          .rotateZ(s * -0.55)
          .translate(s * 0.034, 1.425, 0.078),
        '#fffaf0',
        DOS,
      );
    add(boule(0.017, 0, 1.408, 0.088), look.cravate, DOS);
    add(
      boiteArrondie(0.04, 0.23, 0.012, 0.005).translate(0, 1.28, devant(0, 1.28, 0.008)),
      look.cravate,
      DOS,
    );
  }
  if (look.noeud)
    for (const s of [1, -1]) add(boule(0.028, s * 0.027, 1.418, 0.088, 1.1, 0.8, 0.5, 10), look.noeud, DOS);
  if (look.collier)
    for (let k = 0; k < 11; k++) {
      const a = (k / 10 - 0.5) * 2;
      add(
        boule(
          0.0105,
          a * 0.078,
          1.4 - (1 - a * a) * 0.05,
          devant(a * 0.078, 1.4 - (1 - a * a) * 0.05, 0.006),
          1,
          1,
          1,
          8,
        ),
        look.collier,
        DOS,
      );
    }
  if (look.sac) {
    add(boiteArrondie(0.2, 0.19, 0.07, 0.022).translate(-0.235 * carrure, 0.93, 0.0), look.sac, 0);
    ruban(
      [
        [-0.2 * carrure, 1, devant(0.15, 1, 0.0)],
        ...[
          [-0.12, 1.1],
          [-0.04, 1.2],
          [0.03, 1.29],
          [0.075, 1.365],
        ].map(([x, y]) => [x * carrure, y, devant(x * carrure, y, 0.004)]),
        [0.095, 1.43, 0],
        [0.05, 1.36, -0.11 * carrure],
        [-0.08, 1.2, -0.135 * carrure],
        [-0.2 * carrure, 1, -0.06],
      ],
      melange(look.sac, '#2a1a30', 0.2),
      0.011,
    );
  }
  if (look.bag) {
    add(boiteArrondie(0.3, 0.36, 0.19, 0.07).translate(0, 1.22, -0.18), look.bag, DOS);
    add(
      boiteArrondie(0.2, 0.13, 0.05, 0.022).translate(0, 1.13, -0.285),
      melange(look.bag, '#ffffff', 0.22),
      DOS,
    );
    for (const s of [1, -1]) bretelle(s, 0.098, 1.1, melange(look.bag, '#2a1a30', 0.18), 0.015);
  }

  // ---------- bras, mains, jambes ----------
  const sl = look.robe || look.coat || (look.bicolore ?? top),
    manche = look.gilet ? top : sl;
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R',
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
      const nu = (look.shorts || look.jupe) && y < 0.51,
        ch = look.socks && y < 0.268,
        l = look.large && !nu ? 1 + borne((0.6 - y) * 0.75, 0, 0.3) : 1;
      return [
        s * x,
        y,
        y > 0.4 || y < 0.2 ? 0 : -0.008,
        r * (0.7 + carrure * 0.3) * l * (nu ? 0.82 : 1),
        r * 1.08 * l * (nu ? 0.82 : 1),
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

  // ---------- tête ronde, joues pleines, grands yeux ----------
  const Y = CENTRE_TETE,
    rouge = melange(sk, '#ff5a62', 0.34),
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
  loft(
    [
      [0, 1.42, -0.005, 0.052, 0.052, sk, DOS],
      [0, 1.47, 0, 0.034, 0.036, sk, DOS, TETE, 0.5],
      [0, 1.53, 0, 0.034, 0.036, sk, TETE],
    ],
    14,
  );
  add(boule(0.104, 0, Y + 0.006, 0, 1.04, 1, 0.98, 30), sk, TETE);
  add(boule(0.082, 0, Y - 0.042, 0.012, 1.16, 0.78, 1, 26), sk, TETE);
  const nz = look.nez || 1;
  add(boule(0.0145 * nz, 0, Y - 0.014, 0.1075, 1.15, 0.95, 0.9 * nz, 14), melange(sk, '#ff6a5a', 0.22), TETE);
  for (const s of [1, -1]) {
    add(boule(0.025, s * 0.108, Y - 0.006, -0.004, 0.5, 1.1, 0.85, 12), melange(sk, '#ff6a5a', 0.15), TETE);
    add(boule(0.021, s * 0.066, Y - 0.036, 0.0662, 1.05, 0.74, 0.3, 16), rouge, TETE);
    if (look.boucles) add(boule(0.0085, s * 0.114, Y - 0.04, 0.002, 1, 1.3, 1, 8), look.boucles, TETE);
    if (look.rousseurs)
      for (const [x, y] of [
        [0.05, -0.026],
        [0.062, -0.019],
        [0.041, -0.019],
        [0.074, -0.027],
      ])
        add(
          boule(
            0.0026,
            s * x,
            Y + y,
            Math.sqrt(Math.max(0, 1 - (x / 0.108) ** 2 - ((y - 0.006) / 0.104) ** 2)) * 0.102 + 0.0005,
            1,
            1,
            0.6,
            6,
          ),
          melange(sk, '#a8481e', 0.5),
          TETE,
        );
    const e = s * 0.04;
    add(boule(0.031, e, Y + 0.014, 0.087, 0.92, 1.14, 0.5, 20), '#ffffff', NUMERO.yeux);
    add(
      arc(0.0305, fem ? 0.0042 : 0.0028, 0.25, PI - 0.25, e, Y + 0.015, 0.0935, 0.94, 1.14),
      cil,
      NUMERO.yeux,
    );
    if (fem)
      add(
        gelule(0.0032, 0.013, 6)
          .rotateZ(-s * 0.95)
          .translate(s * 0.073, Y + 0.032, 0.083),
        cil,
        NUMERO.yeux,
      );
    const x = s * 0.0375,
      r = NUMERO.regard;
    add(boule(0.0205, x, Y + 0.013, 0.0963, 1, 1.12, 0.4, 18), look.eyes || '#6a4326', r);
    add(boule(0.0125, x, Y + 0.013, 0.0999, 1, 1.12, 0.5, 14), '#140c12', r);
    add(boule(0.0056, x + 0.007, Y + 0.023, 0.1053, 1, 1, 0.5, 8), '#ffffff', r);
    add(boule(0.0028, x - 0.006, Y + 0.005, 0.1056, 1, 1, 0.5, 6), '#ffffff', r);
    add(
      boule(0.0325, e, Y + 0.015, 0.0868, 0.98, 1.17, 0.73, 18),
      melange(sk, '#c86a5a', 0.1),
      NUMERO.paupiere,
    );
    add(boule(0.0325, e, Y + 0.013, 0.0868, 0.98, 1.17, 0.7, 18), sk, NUMERO.joue); // paupière du haut, joue qui remonte
    add(
      gelule(fem ? 0.0048 : look.vieux ? 0.0082 : 0.0068, 0.028)
        .rotateZ(PI / 2 - s * 0.16)
        .rotateY(s * 0.5)
        .translate(s * 0.043, Y + 0.062, 0.0965),
      sb,
      NUMERO[s > 0 ? 'sourcilL' : 'sourcilR'],
    );
    if (look.vieux)
      add(
        arc(0.02, 0.0016, PI * 1.15, PI * 1.85, s * 0.043, Y - 0.008, 0.0915, 1.2, 0.5),
        melange(sk, '#8a4a3a', 0.4),
        TETE,
      );
  }
  const levre = melange(sk, '#8a2f3a', 0.55);
  add(demi(0.028, PI, 0, Y - 0.046, 0.0972), '#7d2233', NUMERO.bouche);
  add(demi(0.016, PI, 0, Y - 0.0615, 0.098, 0.65), '#f4808c', NUMERO.bouche);
  add(boiteArrondie(0.038, 0.0065, 0.003, 0.001).translate(0, Y - 0.0495, 0.0978), '#fffaf0', NUMERO.bouche);
  add(
    arc(0.028, 0.0028, PI, PI * 2, 0, Y - 0.046, 0.0968),
    fem ? melange(levre, '#e0405a', 0.3) : levre,
    NUMERO.bouche,
  );
  add(arc(0.0225, 0.0042, 0.25, PI - 0.25, 0, Y - 0.071, 0.0945, 1, 0.62), levre, NUMERO.moue);
  add(
    new THREE.CircleGeometry(0.0165, 20).scale(0.82, 1.1, 1).translate(0, Y - 0.06, 0.0962),
    '#7d2233',
    NUMERO.rond,
  );
  add(
    tore(0.0165, 0.003, 6, 20)
      .scale(0.82, 1.1, 1)
      .translate(0, Y - 0.06, 0.0958),
    levre,
    NUMERO.rond,
  );
  add(boule(0.0125, 0.09, Y + 0.025, 0.072, 1, 1.2, 0.8, 12), '#8fdcff', NUMERO.goutte);
  add(new THREE.ConeGeometry(0.0095, 0.022, 12).translate(0.09, Y + 0.046, 0.072), '#8fdcff', NUMERO.goutte);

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
    st = look.style,
    chap = look.hat || look.foulard;
  if (st != 'bald' && !look.foulard) {
    if (st == 'frise') {
      calotte(0.114, hair, 1.72, 0.55, Y + 0.02);
      for (let i = 0; i < 34; i++) {
        const u = 1 - (i / 33) * 1.25,
          a = i * 2.4,
          q = Math.sqrt(Math.max(0, 1 - u * u)),
          z = Math.sin(a) * q;
        if ((z > 0.55 && u < 0.62) || (look.hat && u > 0.45)) continue;
        add(
          boule(
            0.038 + (i % 3) * 0.004,
            Math.cos(a) * q * 0.115,
            Y + 0.035 + u * 0.105,
            z * 0.108 - 0.016,
            1,
            1,
            1,
            10,
          ),
          hair,
          TETE,
        );
      }
    } else {
      calotte(0.114, hair, 1.72, look.hat ? 0.84 : 0.66, Y + 0.018);
      if (!look.hat && st != 'meche')
        for (const a of [-1, -0.5, 0, 0.5, 1])
          add(
            boule(0.033, a * 0.078, Y + 0.094 - a * a * 0.03, 0.066 - a * a * 0.034, 1.05, 0.8, 0.85, 12),
            hair,
            TETE,
          );
      if (st == 'long') {
        add(boule(0.1, 0, Y - 0.05, -0.052, 1.14, 1.45, 0.62, 20), hair, TETE);
        for (const s of [1, -1]) add(boule(0.036, s * 0.102, Y - 0.045, -0.016, 0.72, 2.3, 1), hair, TETE);
      }
      if (st == 'carre') {
        add(boule(0.108, 0, Y - 0.012, -0.034, 1.12, 0.88, 0.8, 20), hair, TETE);
        for (const s of [1, -1]) add(boule(0.04, s * 0.1, Y - 0.03, 0.008, 0.75, 1.55, 1.1), hair, TETE);
      }
      if (st == 'bun') {
        add(boule(0.056, 0, Y + 0.135, -0.045, 1, 0.95, 1, 16), hair, TETE);
        add(
          tore(0.034, 0.01)
            .rotateX(1.35)
            .translate(0, Y + 0.098, -0.035),
          look.ruban || '#ff8a8a',
          TETE,
        );
      }
      if (st == 'tail') {
        add(boule(0.044, 0, Y + 0.04, -0.13), hair, TETE);
        add(tore(0.026, 0.009, 8, 14).translate(0, Y + 0.035, -0.112), look.ruban || '#ff8a8a', TETE);
        add(boule(0.052, 0, Y - 0.06, -0.15, 0.85, 1.8, 0.85, 16), hair, TETE);
      }
      if (st == 'couettes')
        for (const s of [1, -1]) {
          add(
            tore(0.02, 0.0085, 8, 14)
              .rotateY(PI / 2)
              .translate(s * 0.112, Y + 0.036, -0.02),
            look.ruban || '#ffd36a',
            TETE,
          );
          add(boule(0.043, s * 0.15, Y + 0.012, -0.022, 0.9, 1.25, 0.9), hair, TETE);
          add(boule(0.032, s * 0.158, Y - 0.048, -0.022, 0.85, 1.2, 0.85), hair, TETE);
        }
      if (st == 'tresse') {
        for (let k = 0; k < 5; k++)
          add(
            boule(
              0.036 - k * 0.003,
              ((k % 2) - 0.5) * 0.012,
              Y - 0.01 - k * 0.045,
              -0.108 - k * 0.004,
              1.05,
              0.85,
              0.9,
              12,
            ),
            hair,
            TETE,
          );
        add(
          tore(0.017, 0.008, 8, 12)
            .rotateX(PI / 2)
            .translate(0, Y - 0.215, -0.122),
          look.ruban || '#7fd0c4',
          TETE,
        );
      }
      if (st == 'meche' && !look.hat) {
        for (const [x, y, z, r] of [
          [-0.05, 0.09, 0.04, 0.04],
          [-0.01, 0.108, 0.05, 0.046],
          [0.035, 0.1, 0.046, 0.042],
          [0.068, 0.075, 0.03, 0.034],
          [0, 0.1, 0, 0.055],
          [0, 0.085, -0.05, 0.055],
        ])
          add(boule(r, x, Y + y, z, 1.1, 0.85, 1, 12), hair, TETE);
      }
      if (st == 'short' && !look.hat)
        for (const [x, z, r] of [
          [-0.04, 0, 0.046],
          [0.035, 0.02, 0.05],
          [0, -0.05, 0.052],
          [0.01, 0.045, 0.036],
        ])
          add(boule(r, x, Y + 0.1, z, 1, 0.75, 1, 12), hair, TETE);
    }
  }
  if (st == 'bald')
    for (const s of [1, -1]) add(boule(0.034, s * 0.098, Y + 0.012, -0.03, 0.5, 1.1, 1.5, 12), hair, TETE);
  if (look.beard) add(boule(0.09, 0, Y - 0.07, 0.0035, 1.1, 0.7, 0.98, 20), hair, TETE);
  if (look.beard || look.moustache)
    for (const s of [1, -1]) add(boule(0.021, s * 0.019, Y - 0.034, 0.0965, 1.4, 0.55, 0.5, 12), hair, TETE);
  const hc = look.hatc,
    cl = hc && melange(hc, '#ffffff', 0.2);
  if (look.hat == 'beanie') {
    calotte(0.121, hc, 1.4, 0.46, Y + 0.036);
    add(
      tore(0.116, 0.016, 10, 28)
        .rotateX(PI / 2 - 0.46)
        .scale(1.03, 1, 1)
        .translate(0, Y + 0.056, -0.018),
      cl,
      TETE,
    );
    add(boule(0.036, 0, Y + 0.155, -0.055, 1, 1, 1, 14), melange(hc, '#ffffff', 0.75), TETE);
  }
  if (look.hat == 'cap') {
    calotte(0.12, hc, 1.42, 0.5, Y + 0.036);
    add(
      new THREE.CylinderGeometry(0.085, 0.09, 0.012, 22, 1, false, -1.57, 3.14)
        .rotateX(0.12)
        .translate(0, Y + 0.1, 0.07),
      cl,
      TETE,
    );
  }
  if (look.hat == 'beret') {
    add(
      boule(0.118, 0, 0, 0, 1.12, 0.44, 1.08, 24)
        .rotateZ(-0.14)
        .rotateX(-0.16)
        .translate(0.022, Y + 0.102, -0.026),
      hc,
      TETE,
    );
    add(gelule(0.006, 0.016, 6).translate(0.03, Y + 0.158, -0.032), hc, TETE);
  }
  if (look.hat == 'paille') {
    calotte(0.12, hc, 1.42, 0.12, Y + 0.036);
    add(
      new THREE.CylinderGeometry(0.2, 0.208, 0.012, 30).rotateX(-0.12).translate(0, Y + 0.054, -0.012),
      hc,
      TETE,
    );
    add(
      tore(0.12, 0.011, 8, 28)
        .rotateX(PI / 2 - 0.12)
        .translate(0, Y + 0.066, -0.012),
      look.ruban || '#e8443a',
      TETE,
    );
  }
  if (look.hat == 'suroit') {
    calotte(0.12, hc, 1.42, 0.22, Y + 0.034);
    add(
      new THREE.CylinderGeometry(0.13, 0.178, 0.05, 28, 1, true)
        .rotateX(-0.22)
        .translate(0, Y + 0.036, -0.02),
      hc,
      TETE,
    );
  }
  if (look.foulard) {
    calotte(0.119, look.foulard, 2.05, 0.62, Y + 0.012, -0.014);
    add(boule(0.098, 0, Y - 0.085, -0.004, 1.1, 0.62, 1, 20), look.foulard, TETE);
    loft(
      [
        [0, 1.36, 0, 0.15, 0.118, look.foulard, DOS],
        [0, 1.42, 0, 0.11, 0.1, look.foulard, DOS],
        [0, 1.5, 0, 0.07, 0.07, look.foulard, DOS, TETE, 0.6],
      ],
      18,
    );
  }
  if (look.lunettes) {
    for (const s of [1, -1]) {
      add(
        (look.lunettes[1]
          ? tore(0.037, 0.0042, 8, 24)
          : new THREE.TorusGeometry(0.04, 0.0042, 8, 4).rotateZ(PI / 4)
        ).translate(s * 0.041, Y + 0.013, 0.1085),
        look.lunettes[0],
        TETE,
      );
      add(
        gelule(0.0032, 0.1, 6)
          .rotateX(PI / 2)
          .rotateY(-s * 0.23)
          .translate(s * 0.1, Y + 0.02, 0.05),
        look.lunettes[0],
        TETE,
      );
    }
    add(
      gelule(0.0038, 0.012, 6)
        .rotateZ(PI / 2)
        .translate(0, Y + 0.018, 0.112),
      look.lunettes[0],
      TETE,
    );
  }
  if (look.casque) {
    add(new THREE.TorusGeometry(0.124, 0.0105, 8, 24, PI).translate(0, Y + 0.012, -0.012), look.casque, TETE);
    for (const s of [1, -1]) add(boule(0.036, s * 0.12, Y - 0.004, -0.008, 0.55, 1, 0.95), look.casque, TETE);
  }
  // objets tenus
  if (look.tient == 'telephone') {
    add(boiteArrondie(0.012, 0.1, 0.056, 0.006).translate(-0.208, 0.82, 0.012), '#2f3350', NUMERO.mainR);
    add(boiteArrondie(0.004, 0.086, 0.046, 0.001).translate(-0.2015, 0.82, 0.012), '#a8e4ff', NUMERO.mainR);
  }
  if (look.tient == 'cafe') {
    add(
      new THREE.CylinderGeometry(0.028, 0.023, 0.085, 16).rotateX(PI / 2).translate(-0.196, 0.84, 0.03),
      '#fff6e6',
      NUMERO.mainR,
    );
    add(
      new THREE.CylinderGeometry(0.029, 0.029, 0.034, 16).rotateX(PI / 2).translate(-0.196, 0.84, 0.03),
      '#c98a5a',
      NUMERO.mainR,
    );
    add(
      new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16).rotateX(PI / 2).translate(-0.196, 0.84, 0.075),
      '#6a4436',
      NUMERO.mainR,
    );
  }
  if (look.tient == 'canne') {
    add(gelule(0.0125, 0.6).translate(-0.23, 0.47, 0.05), '#9a5f38', NUMERO.mainR);
    add(
      new THREE.TorusGeometry(0.032, 0.0125, 8, 14, PI).rotateY(PI / 2).translate(-0.23, 0.775, 0.018),
      '#9a5f38',
      NUMERO.mainR,
    );
  }
  if (look.tient == 'baguette') {
    add(
      gelule(0.031, 0.46, 10)
        .rotateX(PI / 2 - 0.35)
        .translate(0.2, 1.02, 0.08),
      '#e0a258',
      DOS,
    );
    add(boiteArrondie(0.075, 0.075, 0.24, 0.02).rotateX(-0.35).translate(0.2, 0.985, 0.0), '#fff6e6', DOS);
  }
  if (look.tient == 'cabas') {
    add(
      boiteArrondie(0.07, 0.24, 0.25, 0.025).translate(-0.232, 0.63, 0),
      look.cabas || '#7fd0c4',
      NUMERO.mainR,
    );
    add(
      new THREE.TorusGeometry(0.055, 0.008, 6, 14, PI).rotateY(PI / 2).translate(-0.232, 0.745, 0),
      melange(look.cabas || '#7fd0c4', '#2a1a30', 0.25),
      NUMERO.mainR,
    );
    for (const [z, c] of [
      [-0.05, '#5dbb46'],
      [0.05, '#ff8a4a'],
      [0.0, '#ffd36a'],
    ] as [number, string][])
      add(boule(0.045, -0.232, 0.755, z, 0.7, 1, 0.9, 10), c, NUMERO.mainR);
  }

  // Tout est modelé : on tasse les hauteurs, puis on assemble le maillage.
  for (let i = 1; i < points.length; i += 3) points[i] = tasse(points[i]);
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [
    ['position', points, 3],
    ['normal', normales, 3],
    ['color', couleurs, 3],
    ['skinWeight', poidsDuPoint, 4],
  ] as [string, number[], number][])
    g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(osDuPoint, 4));
  g.setIndex(triangles);
  g.computeBoundingSphere();
  cache.set(cle, g);
  return g;
}
