/**
 * Les personnages : un seul maillage par personne, animé par un squelette.
 *
 * Trois étages, à lire dans cet ordre :
 * 1. body() modèle le corps une fois pour toutes : buste, bras, tête, vêtements, cheveux, objets tenus.
 *    Chaque point du corps est « attaché » à un ou deux os.
 * 2. Person bouge les os à chaque image (pose) : la carte graphique déforme alors le maillage toute seule.
 * 3. EMO, GESTE et DEMARCHES sont de simples tableaux de réglages : émotions, gestes et démarches.
 *    Pour inventer une émotion ou une façon de marcher, il suffit d'y ajouter une ligne.
 *
 * Le corps est modelé avec des proportions réalistes, puis tassé par tasse() pour lui donner
 * celles d'un film d'animation.
 */
import * as THREE from 'three';
import { toon, rng } from './textures.js';
import { boiteArrondie } from './geo.js';
import { niveau } from './qualite.js';
import type { Couleur, Look } from './types.js';
const rvb = (couleur: Couleur): number[] => {
    const c = new THREE.Color(couleur);
    return [c.r, c.g, c.b];
  },
  /** Mélange deux couleurs : t = 0 donne a, t = 1 donne b. */
  melange = (a: Couleur, b: Couleur, t: number): Couleur =>
    '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const borne = (valeur: number, mini: number, maxi: number): number => Math.max(mini, Math.min(maxi, valeur)),
  /** Ramène un angle entre −π et π, pour tourner du côté le plus court. */
  tourMin = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle)),
  PI = Math.PI;

// proportions de film d'animation : jambes courtes, buste ramassé, grosse tête (HC : centre de la tête)
const tasse = (y: number): number => (y < 0.93 ? y * 0.74 : y < 1.47 ? 0.688 + (y - 0.93) * 0.92 : y - 0.285),
  CENTRE_TETE = 1.585;
// ---------- squelette : [nom, parent, x, y, z] ----------
/**
 * Les 35 os. Un os suit son parent : lever le bras (arm) emporte l'avant-bras (fore) et la main.
 * Le visage a aussi les siens : sourcils, paupières, joues et trois bouches qu'on montre ou qu'on aplatit.
 */
const OS: any[] = [
  ['hips', '', 0, 0.93, 0],
  ['spine', 'hips', 0, 1.06, 0],
  ['head', 'spine', 0, 1.47, 0],
  ['armL', 'spine', 0.185, 1.39, 0],
  ['foreL', 'armL', 0.215, 1.12, 0],
  ['armR', 'spine', -0.185, 1.39, 0],
  ['foreR', 'armR', -0.215, 1.12, 0],
  ['thighL', 'hips', 0.092, 0.9, 0],
  ['shinL', 'thighL', 0.1, 0.49, 0],
  ['footL', 'shinL', 0.105, 0.08, -0.01],
  ['thighR', 'hips', -0.092, 0.9, 0],
  ['shinR', 'thighR', -0.1, 0.49, 0],
  ['footR', 'shinR', -0.105, 0.08, -0.01],
  ['yeux', 'head', 0, CENTRE_TETE + 0.014, 0],
  ['regard', 'yeux', 0, CENTRE_TETE + 0.013, 0],
  ['paupiere', 'head', 0, CENTRE_TETE + 0.053, 0],
  ['joue', 'head', 0, CENTRE_TETE - 0.024, 0],
  ['sourcilL', 'head', 0.044, CENTRE_TETE + 0.062, 0.0965],
  ['sourcilR', 'head', -0.044, CENTRE_TETE + 0.062, 0.0965],
  ['bouche', 'head', 0, CENTRE_TETE - 0.046, 0],
  ['moue', 'head', 0, CENTRE_TETE - 0.058, 0],
  ['rond', 'head', 0, CENTRE_TETE - 0.06, 0],
  ['goutte', 'head', 0.09, CENTRE_TETE + 0.03, 0.072],
  ...(
    [
      ['L', 1],
      ['R', -1],
    ] as [string, number][]
  ).flatMap(([n, s]) => [
    ['main' + n, 'fore' + n, s * 0.23, 0.9, 0],
    ['doigts' + n, 'main' + n, s * 0.232, 0.822, 0],
    ['bouts' + n, 'doigts' + n, s * 0.232, 0.788, 0],
    ['index' + n, 'main' + n, s * 0.232, 0.824, 0.026],
    ['indexb' + n, 'index' + n, s * 0.232, 0.786, 0.026],
    ['pouce' + n, 'main' + n, s * 0.226, 0.875, 0.03],
  ]),
];
const NUMERO = Object.fromEntries(OS.map((o, i) => [o[0], i])),
  POSITIONS = OS.map(([, , x, y, z]) => [x, tasse(y), z]),
  PARENTS = OS.map((o) => (o[1] ? NUMERO[o[1]] : -1));

/** Corps déjà modelés : deux passants identiques partagent le même maillage. */
const cache = new Map();
/** Modèle le corps décrit par le look o. loin : version légère, pour les gens éloignés. */
function body(look: Look, loin: boolean = false): THREE.BufferGeometry {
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

// ---------- émotions : sourcils (hauteur, inclinaison), paupière, joue, œil, bouche (forme, ouverture), tête, regard, goutte ----------
/**
 * Les émotions. sy, si : hauteur et inclinaison des sourcils ; d : écart entre les deux ; p : paupière fermée ;
 * j : joue ; e : œil agrandi ; rx, ry : regard ; b, o, w : forme, ouverture et largeur de la bouche ;
 * t, r : tête penchée ; g : goutte de sueur.
 */
export const EMO: Record<string, any> = {
  neutre: { b: 'sourire', o: 0.34, p: 0 },
  joie: { sy: 0.008, p: 0, j: 0.24, b: 'sourire', o: 1, w: 1.12, t: -0.05, r: 1.08 },
  rire: { sy: 0.007, p: 0.72, j: 0.42, b: 'sourire', o: 1.5, w: 1.18, t: -0.16 },
  tendre: { sy: 0.006, si: 0.16, p: 0.24, j: 0.14, b: 'sourire', o: 0.5, w: 1.08, z: 0.13, r: 1.1 },
  triste: { sy: 0.004, si: 0.5, p: 0.34, b: 'moue', o: 1, t: 0.17, ry: -0.005 },
  colere: { sy: -0.013, si: -0.55, p: 0.26, j: 0.16, b: 'moue', o: 1.25, t: 0.08, r: 0.9 },
  surprise: { sy: 0.016, p: 0, e: 1.16, b: 'rond', o: 1.15, t: -0.09, r: 0.84 },
  peur: { sy: 0.013, si: 0.48, p: 0, e: 1.14, b: 'rond', o: 0.75, w: 1.5, t: 0.03, r: 0.7, g: 1 },
  gene: { sy: 0.008, si: 0.34, p: 0.22, j: 0.1, b: 'moue', o: 0.55, z: -0.12, t: 0.08, rx: -0.007, g: 1 },
  fier: { sy: 0.006, si: -0.1, p: 0.42, j: 0.08, b: 'sourire', o: 0.55, w: 1.1, t: -0.15 },
  malice: { sy: 0, si: -0.3, d: 0.02, p: 0.34, j: 0.18, b: 'sourire', o: 0.62, w: 0.92, z: 0.1, rx: 0.007 },
  reflexion: { sy: 0.004, d: 0.018, si: -0.06, p: 0.2, b: 'moue', o: 0.4, z: 0.12, rx: 0.007, ry: 0.008 },
  fatigue: { sy: -0.002, si: 0.22, p: 0.5, b: 'moue', o: 0.35, t: 0.14 },
};
// ---------- gestes : bras [avant, écart, coude, coude vers l'intérieur, doigts pliés, index plié], gauche puis droite ----------
const REPOS = [0.0, 0.07, -0.2, 0, 0.42, 0.3],
  OUV = [-0.5, 0.26, -1.2, 0.3, 0.08, 0.05],
  HAN = [0.12, 0.78, -0.25, -1.55, 0.7, 0.5],
  POING = [0.1, 0.42, -1.35, -0.15, 1.5, 1.45],
  COEUR = [-0.42, 0.12, -1.45, -0.85, 0.25, 0.2],
  CROIS = [-0.62, 0.12, -1.35, -1.15, 0.5, 0.4];
/** Les gestes, par nom. Pour chacun : bras gauche, bras droit. */
const GESTE: Record<string, number[][]> = {
  repos: [REPOS, REPOS],
  ouvert: [OUV, OUV],
  explique: [[-0.35, 0.15, -1.35, -0.35, 0.3, 0.1], OUV],
  hanches: [HAN, HAN],
  poings: [POING, POING],
  coeur: [COEUR, COEUR],
  croises: [CROIS, [-0.72, 0.12, -1.25, -1.2, 0.5, 0.4]],
  joues: [
    [-1.05, 0.42, -2.05, -0.42, 0.3, 0.25],
    [-1.05, 0.42, -2.05, -0.42, 0.3, 0.25],
  ],
  pointe: [HAN, [-0.75, 0.2, -1.65, -0.1, 1.5, 0]],
  menace: [HAN, [-1.75, 0.35, -1.25, 0, 1.5, 1.45]],
  epaules: [
    [-0.12, 0.42, -1.45, 0.75, 0.05, 0.05],
    [-0.12, 0.42, -1.45, 0.75, 0.05, 0.05],
  ],
  nuque: [REPOS, [-2.2, 0.75, -2.1, -0.55, 0.35, 0.3]],
  menton: [
    [-0.38, 0.05, -1.1, -1.25, 0.5, 0.4],
    [-0.62, 0.12, -2.15, -0.5, 1.2, 0.25],
  ],
  salut: [REPOS, [-0.25, 1.35, -0.2, 1.15, 0, 0]],
  victoire: [
    [-2.75, 0.3, -0.25, 0, 1.5, 1.45],
    [-2.75, 0.3, -0.25, 0, 1.5, 1.45],
  ],
  telephone: [REPOS, [-0.62, 0.1, -1.55, -0.38, 0.75, 0.6]],
  cafe: [REPOS, [-0.5, 0.16, -1.5, -0.2, 0.7, 0.6]],
  canne: [REPOS, [-0.2, 0.1, -0.28, 0, 1.15, 1.05]],
  baguette: [[-0.12, 0.22, -1.2, -0.35, 0.9, 0.8], REPOS],
  cabas: [REPOS, [0.02, 0.16, -0.12, 0, 1.4, 1.3]],
};
/** Gestes que l'on fait en parlant, selon l'émotion. */
const PARLE: Record<string, string[]> = {
  neutre: ['ouvert', 'explique'],
  joie: ['ouvert', 'coeur', 'explique'],
  rire: ['coeur', 'ouvert'],
  tendre: ['coeur', 'explique'],
  triste: ['coeur', 'epaules'],
  colere: ['poings', 'menace', 'pointe'],
  surprise: ['joues', 'ouvert'],
  peur: ['joues', 'epaules'],
  gene: ['nuque', 'epaules'],
  fier: ['hanches', 'pointe'],
  malice: ['hanches', 'pointe', 'croises'],
  reflexion: ['menton', 'explique'],
  fatigue: ['epaules', 'ouvert'],
};
// ---------- démarches ----------
/**
 * Les démarches. cad : cadence ; amp : longueur du pas ; v : vitesse ; le reste règle rebond, hanches, épaules,
 * bras, buste, tête, genoux et pieds. Seules les différences avec la marche normale sont écrites.
 */
const DEMARCHES: Record<string, any> = {
  normale: {},
  pressee: { cad: 1.12, amp: 1.12, coude: -1.15, buste: 0.13, bras: 0.95, v: 1.35 },
  trainante: { cad: 0.86, amp: 0.74, bras: 0.3, buste: 0.17, tete: 0.2, genou: 0.6, v: 0.74 },
  fiere: { amp: 1.08, buste: -0.11, tete: -0.07, bras: 1.25, coude: -0.45, genou: 1.25 },
  dansante: {
    cad: 1.05,
    rebond: 2.7,
    hanche: 1.9,
    buste: -0.03,
    epaule: 1.9,
    roulis: 0.07,
    bras: 1.2,
    coude: -0.8,
  },
  chaloupee: { hanche: 3, epaule: 1.5, roulis: 0.05, bras: 0.85, serre: 0.05, v: 0.92 },
  menue: { cad: 1.3, amp: 0.5, buste: 0.27, tete: -0.2, bras: 0.3, coude: -0.5, genou: 0.7, v: 0.56 },
  sautillante: { cad: 1.12, rebond: 3.6, genou: 1.65, bras: 1.7, coude: -0.7, v: 1.1 },
  canard: { amp: 0.85, roulis: 0.13, pieds: 0.42, bras: 0.6, ecart: 0.22, buste: -0.05, v: 0.86 },
};
const MARCHE_NORMALE = {
  cad: 1,
  amp: 1,
  rebond: 1,
  hanche: 1,
  epaule: 1,
  bras: 1,
  coude: -0.18,
  buste: 0,
  tete: 0,
  roulis: 0,
  serre: 0,
  genou: 1,
  pieds: 0,
  ecart: 0,
  v: 1,
};

const peau = toon({ vertexColors: true, roughness: 0.78, side: 2 });
let dernierAffinage = 0;
/** Une personne : le joueur, un passant ou un personnage de l'histoire. */
export class Person {
  /** Look : vêtements, taille, coiffure, objets tenus. */
  o: Look;
  /** Os, dans l'ordre de OS. */
  b: THREE.Bone[];
  /** Maillage affiché. */
  m: THREE.SkinnedMesh;
  /** Vrai quand la version détaillée est affichée. */
  fin: boolean;
  x: number;
  y: number;
  z: number;
  /** Cap, en radians. */
  yaw: number;
  /** Vitesse, en m/s. */
  v: number;
  /** Ce que la personne fait : walk, talk, cheer, fall, sit, drive… */
  mode: string;
  /** Horloge personnelle, pour que personne ne bouge en même temps. */
  t: number;
  /** Avancement du pas. */
  ph: number;
  /** Temps avant le prochain clignement des yeux. */
  cl: number;
  /** Décalage propre à chacun. */
  cl0: number;
  /** Démarche. */
  d: any;
  /** Humeur habituelle. */
  hum: string;
  /** Émotion passagère. */
  emo: string | null;
  /** Temps restant pour l'émotion. */
  et: number;
  /** Geste en cours. */
  geste: string | null;
  /** Temps restant pour le geste. */
  gt: number;
  /** Personne regardée. */
  vise: any;
  /** Temps passé immobile. */
  im: number;
  /** Vitesse verticale pendant un saut, et vélo emprunté. */
  vy: number;
  velo: any;
  sol: any;
  trou: boolean;
  home: string;
  /** Place des pupilles au repos. */
  r0: { x: number; y: number };
  /** Hauteur des sourcils au repos. */
  s0: number;

  constructor(look: Look, scene: THREE.Scene) {
    this.o = look;
    this.b = POSITIONS.map((p, i) => {
      const b = new THREE.Bone(),
        q = PARENTS[i] < 0 ? [0, 0, 0] : POSITIONS[PARENTS[i]];
      b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      return b;
    });
    PARENTS.forEach((p, i) => p >= 0 && this.b[p].add(this.b[i]));
    this.m = new THREE.SkinnedMesh(body(look, true), peau);
    this.m.add(this.b[0]);
    this.m.updateMatrixWorld(true);
    this.m.bind(new THREE.Skeleton(this.b));
    this.b[2].scale.setScalar(look.tete || 1.95);
    this.m.castShadow = true;
    this.m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.7);
    this.m.scale.setScalar(look.scale || 1);
    scene.add(this.m);
    this.fin = false;
    Object.assign(this, {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      v: 0,
      mode: 'walk',
      t: Math.random() * 40,
      ph: Math.random() * 6,
      cl: 1 + Math.random() * 4,
      d: { ...MARCHE_NORMALE, ...DEMARCHES[look.dem] },
      hum: look.hum || 'neutre',
      emo: null,
      et: 0,
      geste: null,
      gt: 0,
      vise: null,
      im: 0,
    });
    this.r0 = { x: this.b[NUMERO.regard].position.x, y: this.b[NUMERO.regard].position.y };
    this.s0 = this.b[NUMERO.sourcilL].position.y;
    for (const k of ['moue', 'rond', 'goutte', 'joue', 'paupiere']) this.b[NUMERO[k]].scale.setScalar(0.001);
  }
  // netteté selon la distance à l'œil
  net(distance: number) {
    const reglage = niveau(),
      proche = distance < reglage.gens;
    if (proche != this.fin && (!proche || distance < 4 || performance.now() - dernierAffinage > 40)) {
      if (proche) dernierAffinage = performance.now(); // un personnage détaillé à la fois : sinon l'image accroche
      this.fin = proche;
      this.m.geometry = body(this.o, !proche);
    }
    this.m.castShadow = distance < reglage.champ * 0.7;
    this.m.layers.mask = distance < Math.max(70, reglage.relief * 1.2) ? 1 : 0;
  }
  /** Vitesse de marche propre à cette personne. */
  get allure() {
    return this.d.v;
  }
  // émotion passagère, avec un geste éventuel, pendant « s » secondes
  sent(emotion: string, secondes: number = 2, geste: string | null = null) {
    this.emo = emotion;
    this.et = secondes;
    this.geste = geste;
    this.gt = geste ? secondes : 0;
  }
  /**
   * Fait avancer l'animation de dt secondes.
   * Rien n'est enregistré à l'avance : la marche est une suite de sinus, et chaque os glisse
   * vers la position voulue au lieu d'y sauter, ce qui enchaîne naturellement deux attitudes.
   */
  pose(dt: number) {
    const b = this.b,
      v = this.v,
      o = this.o,
      d = this.d,
      m = this.mode;
    this.t += dt;
    if (this.et > 0 && (this.et -= dt) <= 0) this.emo = null;
    if (this.gt > 0 && (this.gt -= dt) <= 0) this.geste = null;
    this.im = v < 0.05 && m == 'walk' ? this.im + dt : 0;
    const t = this.t,
      course = borne((v - 2.4) / 3, 0, 1),
      marcheur = Math.min(1, v / 1.1),
      emotion = EMO[this.emo || (course > 0.5 ? 'joie' : this.hum)] || EMO.neutre;
    this.ph += dt * (v < 0.05 ? 0 : (3.6 + v * 1.28) * (1 + (d.cad - 1) * (1 - course)));
    const sinus = Math.sin(this.ph),
      cosinus = Math.cos(this.ph),
      nuance = (a: number): number => 1 + (a - 1) * (1 - course),
      amplitude = marcheur * (0.5 + course * 0.42) * nuance(d.amp),
      rapide = Math.min(1, dt * 16),
      doux = Math.min(1, dt * 9),
      tourne = (os: number, x: number, y: number = 0, z: number = 0, vitesse: number = rapide) => {
        const r = b[os].rotation;
        r.x += (x - r.x) * vitesse;
        r.y += (y - r.y) * vitesse;
        r.z += (z - r.z) * vitesse;
      };
    const souffle = Math.sin(t * 1.7) * 0.012,
      poids = this.im > 0.6 ? Math.sin(t * 0.55 + this.cl0) : 0;
    let bassin =
      0.688 -
      marcheur * 0.012 +
      Math.abs(cosinus) * marcheur * (0.02 * nuance(d.rebond) + course * 0.045) -
      (emotion == EMO.triste ? 0.008 : 0);
    // regard et tête : vers la personne visée, sinon petits coups d'œil
    let teteCote = 0,
      teteHaut = 0;
    if (this.vise) {
      const a = tourMin(Math.atan2(this.vise.x - this.x, this.vise.z - this.z) - this.yaw),
        D = Math.hypot(this.vise.x - this.x, this.vise.z - this.z);
      if (Math.abs(a) < 1.9) {
        teteCote = borne(a, -0.95, 0.95);
        teteHaut = borne(Math.atan2(((o.scale || 1) - (this.vise.o?.scale || 1)) * 1.35, D), -0.4, 0.4);
      }
    } else if (this.im > 1.5) {
      const g = Math.sin(t * 0.37 + this.cl0 * 3);
      teteCote = Math.abs(g) > 0.45 ? Math.sign(g) * 0.55 : 0;
    }
    if (this.cl0 === undefined) this.cl0 = Math.random() * 6;
    // bras : [avant, écart, coude, intérieur, doigts, index] ; s vaut 1 à gauche, -1 à droite
    const bras = (gestes: number[][], balancement: number = 0, vif: number = doux) => {
      for (const S of [1, -1]) {
        const a = gestes[S > 0 ? 0 : 1],
          n = S > 0 ? 'L' : 'R';
        tourne(NUMERO['arm' + n], a[0] + balancement * S + souffle, 0, S * a[1], vif);
        tourne(NUMERO['fore' + n], a[2], 0, S * a[3], vif);
        tourne(NUMERO['main' + n], 0, 0, 0, vif);
        tourne(NUMERO['doigts' + n], 0, 0, -S * a[4], vif);
        tourne(NUMERO['bouts' + n], 0, 0, -S * a[4] * 1.1, vif);
        tourne(NUMERO['index' + n], 0, 0, -S * a[5], vif);
        tourne(NUMERO['indexb' + n], 0, 0, -S * a[5] * 1.1, vif);
        tourne(NUMERO['pouce' + n], a[4] * 0.35, 0, -S * a[4] * 0.45, vif);
      }
    };
    if (m == 'velo') {
      const lissage = Math.sin(this.ph),
        g = Math.cos(this.ph);
      this.ph += dt * v * 0.9;
      tourne(0, 0.32);
      tourne(1, 0.1);
      tourne(2, -0.25 + teteHaut, teteCote);
      tourne(7, -1.05 + lissage * 0.42, 0, 0);
      tourne(8, 1.25 - g * 0.45);
      tourne(9, 0);
      tourne(10, -1.05 - lissage * 0.42, 0, 0);
      tourne(11, 1.25 + g * 0.45);
      tourne(12, 0);
      const b2 = [-1.15, -0.08, -0.1, 0, 0.35, 1];
      bras([b2, b2]);
      bassin = 0.93;
    }
    if (m == 'sit') {
      tourne(0, 0);
      tourne(1, 0.08);
      tourne(2, teteHaut, teteCote);
      for (const i of [7, 10]) {
        tourne(i, -1.45, 0, i == 7 ? -0.1 : 0.1);
        tourne(i + 1, 1.35);
        tourne(i + 2, 0);
      }
      const g = [-1.05, -0.12, -0.35, 0, 1.1, 1];
      bras([g, g]);
      bassin = 0.5;
    } else if (m == 'fall') {
      tourne(0, -1.5);
      tourne(1, 0.15);
      tourne(2, 0.1);
      bras([
        [-0.3, 1.1, -0.4, 0, 0.05, 0],
        [-0.6, 1.1, -0.4, 0, 0.05, 0],
      ]);
      tourne(7, -0.3);
      tourne(8, 0.6);
      tourne(10, 0.1);
      tourne(11, 0.3);
      bassin = 0.16;
    } else if (m == 'air') {
      tourne(0, 0.1);
      tourne(1, 0.1);
      tourne(2, -0.1, teteCote);
      bras([
        [-0.5, 1, -0.7, 0, 0.05, 0],
        [-0.5, 1, -0.7, 0, 0.05, 0],
      ]);
      tourne(7, -0.9);
      tourne(8, 1.1);
      tourne(10, 0.2);
      tourne(11, 0.7);
    } else {
      const ro = d.roulis * marcheur * (1 - course),
        g2 = 1 - course;
      tourne(
        0,
        course * 0.1 + d.buste * 0.25 * g2,
        sinus * 0.07 * marcheur * nuance(d.hanche),
        sinus * ro * 0.5 + poids * 0.035,
      );
      tourne(
        1,
        0.02 + course * 0.13 + souffle + d.buste * g2,
        -sinus * 0.13 * marcheur * nuance(d.epaule) + teteCote * 0.18,
        -sinus * ro - poids * 0.05,
      );
      tourne(
        2,
        -course * 0.15 +
          d.tete * g2 +
          (emotion.t || 0) +
          teteHaut +
          (o.tient == 'telephone' && !this.vise && m != 'talk' ? 0.26 : 0),
        teteCote * 0.75 + sinus * 0.06 * marcheur * nuance(d.epaule),
        (emotion.z || 0) + sinus * ro * 0.5,
        doux,
      );
      const ec = d.ecart * g2,
        se = d.serre * g2,
        ge = nuance(d.genou);
      for (const [S, i] of [
        [1, 7],
        [-1, 10],
      ]) {
        const ss = sinus * S,
          cc = cosinus * S;
        tourne(i, -ss * amplitude - course * 0.15, S * d.pieds * g2, S * (ec * 0.35 - se) + poids * 0.03);
        tourne(
          i + 1,
          marcheur * (0.12 + Math.max(0, cc) * (0.65 * ge + course * 0.95)) + (poids * S < -0.3 ? 0.12 : 0),
        );
        tourne(i + 2, -ss * 0.2 * marcheur - (poids * S < -0.3 ? 0.1 : 0));
      }
      let g = this.geste && GESTE[this.geste];
      if (m == 'talk') {
        const largeur = PARLE[this.emo || 'neutre'] || PARLE.neutre;
        g = GESTE[largeur[Math.floor(t / 2.3) % largeur.length]];
      } else if (m == 'cheer') {
        g = GESTE.victoire;
        bassin += Math.abs(Math.sin(t * 6)) * 0.1;
      } else if (m == 'carry') {
        const q = [-0.75, -0.05, -0.8, 0, 0.6, 0.5];
        g = [q, q];
      }
      const tenu = o.tient && GESTE[o.tient],
        att = this.im > 3.5 && !tenu && !g && o.attente ? GESTE[o.attente] : null,
        viv = m == 'talk' ? 1 : 0,
        bal = sinus * amplitude * 0.85 * d.bras;
      const marche = [
        bal * 0,
        0.06 + course * 0.06 + ec * 0.8,
        d.coude * g2 - course * 1.43,
        0,
        0.42 + course * 0.9,
        0.32 + course * 0.95,
      ];
      let L = g ? g[0] : att ? att[0] : marche,
        D = g ? g[1] : att ? att[1] : marche;
      if (tenu) {
        if (o.tient == 'baguette') L = tenu[0];
        else D = tenu[1];
      }
      const agite = (bras: number[], decalage: number): number[] =>
          viv
            ? [
                bras[0] + Math.sin(t * 3.1 + decalage) * 0.13,
                bras[1] + Math.sin(t * 2.3 + decalage) * 0.05,
                bras[2] + Math.sin(t * 4 + decalage) * 0.18,
                bras[3],
                bras[4],
                bras[5],
              ]
            : bras,
        balL = L == marche ? bal : 0,
        balD = D == marche ? -bal : 0;
      L = [...agite(L, 0)];
      D = [...agite(D, 2)];
      L[0] += balL;
      D[0] += balD;
      if (this.geste == 'salut') D[3] = 1.15 + Math.sin(t * 11) * 0.35;
      if (this.geste == 'menace') D[2] += Math.sin(t * 13) * 0.28;
      bras([L, D], 0, g || att ? doux : rapide);
      if (o.tient == 'canne' && D[0] < 0.5)
        b[NUMERO.mainR].rotation.x =
          -b[NUMERO.armR].rotation.x - b[NUMERO.foreR].rotation.x - b[1].rotation.x; // la canne reste d'aplomb
    }
    // ---------- visage ----------
    this.cl -= dt;
    if (this.cl < 0) this.cl = 1.5 + Math.random() * 4;
    const lissage = Math.min(1, dt * 13),
      vite = Math.min(1, dt * 34),
      etire = (os: number, axe: 'x' | 'y' | 'z', taille: number, vitesse: number = lissage) => {
        b[os].scale[axe] += (taille - b[os].scale[axe]) * vitesse;
      },
      plat = (os: number, x: number, y: number, vitesse: number = lissage) => {
        etire(os, 'x', x, vitesse);
        etire(os, 'y', y, vitesse);
        etire(os, 'z', Math.min(1, y > 0.02 ? 1 : 0.001), vitesse);
      };
    const ferme = this.cl < 0.13 ? 1 : (emotion.p ?? 0);
    const voile = (os: number, y: number, vitesse: number) => {
      etire(os, 'y', Math.max(0.001, y), vitesse);
      const n = b[os].scale.y > 0.045 ? 1 : 0.001;
      b[os].scale.x = b[os].scale.z = n;
    };
    voile(NUMERO.paupiere, ferme, vite);
    voile(NUMERO.joue, emotion.j || 0, lissage);
    const oeil = emotion.e || 1;
    b[NUMERO.yeux].scale.set(1, b[NUMERO.yeux].scale.y + (oeil - b[NUMERO.yeux].scale.y) * lissage, 1);
    const regard = b[NUMERO.regard];
    regard.position.x +=
      (this.r0.x +
        (emotion.rx || 0) +
        borne(teteCote - b[2].rotation.y, -0.6, 0.6) * 0.014 -
        regard.position.x) *
      lissage;
    regard.position.y += (this.r0.y + (emotion.ry || 0) - regard.position.y) * lissage;
    etire(NUMERO.regard, 'x', 1);
    for (const S of [1, -1]) {
      const i = NUMERO[S > 0 ? 'sourcilL' : 'sourcilR'],
        q = b[i];
      q.position.y +=
        (this.s0 +
          (emotion.sy || 0) +
          (S > 0 ? emotion.d || 0 : 0) +
          (m == 'talk' ? Math.max(0, Math.sin(t * 2.7)) * 0.005 : 0) -
          q.position.y) *
        lissage;
      q.rotation.z += (-S * (emotion.si || 0) - q.rotation.z) * lissage;
    }
    const parole =
      m == 'talk' ? borne(0.5 + 0.32 * Math.sin(t * 17) + 0.3 * Math.sin(t * 10.7 + 1), 0, 1) : 0;
    let forme = m == 'cheer' ? 'sourire' : m == 'fall' ? 'rond' : emotion.b,
      ouverture = m == 'cheer' ? 1.4 : m == 'fall' ? 1.4 : emotion.o,
      largeur = emotion.w || 1;
    if (forme == 'moue' && parole > 0.5) {
      forme = 'rond';
      ouverture = 0.45 + parole * 0.5;
      largeur = 1.25;
    } else if (parole)
      ouverture =
        forme == 'sourire' ? 0.3 + parole * Math.max(0.75, ouverture) : ouverture * (0.6 + parole * 0.6);
    const vitesseBouche = m == 'talk' ? vite : lissage;
    plat(
      NUMERO.bouche,
      forme == 'sourire' ? largeur : 0.001,
      forme == 'sourire' ? ouverture : 0.001,
      vitesseBouche,
    );
    plat(NUMERO.moue, forme == 'moue' ? 1 : 0.001, forme == 'moue' ? ouverture : 0.001, vitesseBouche);
    plat(
      NUMERO.rond,
      forme == 'rond' ? 0.75 * largeur + ouverture * 0.25 : 0.001,
      forme == 'rond' ? ouverture : 0.001,
      vitesseBouche,
    );
    const goutte = emotion.g ? 0.85 + Math.sin(t * 5) * 0.15 : 0.001;
    plat(NUMERO.goutte, goutte, goutte);
    b[0].position.y += (bassin - b[0].position.y) * Math.min(1, dt * 14);
    this.m.position.set(this.x, this.y, this.z);
    this.m.rotation.y = this.yaw;
  }
}

// ---------- passants : 48 silhouettes composées, toujours les mêmes ----------
const PEAUX = ['#f6cfae', '#e8b48c', '#cf9468', '#9a6644', '#6b4530', '#f8d9c0', '#b97f56'],
  CHEVEUX = ['#2f2018', '#5a3822', '#8a5428', '#d0a052', '#1e181c', '#c0562a', '#3a2a44'],
  GRIS = ['#d8d4d0', '#b9b2ac', '#f2eee6'],
  HAUTS = [
    '#ef5b50',
    '#3f8fd8',
    '#3fb47c',
    '#ffc94a',
    '#a98fdc',
    '#fff1d8',
    '#ff9a62',
    '#f48fb0',
    '#54b8b4',
    '#5a6fc0',
  ],
  BAS = ['#3f6cb0', '#4a4468', '#b98a5c', '#e2c08c', '#5a9478', '#8a4a58', '#2f3a5a'],
  YEUX = ['#6a4326', '#4a7a4a', '#3f78a8', '#3a2a22', '#7a5a2a'];
/** Nombre de silhouettes différentes. Au-delà, on les réutilise : la mémoire reste bornée. */
export const LOOKS = 48;
/**
 * Compose le look du passant numéro numero : âge, coiffure, vêtements, accessoires, démarche et humeur.
 */
export function randomLook(numero: number): Look {
  const hasard = rng(7001 + numero * 97),
    choix = (liste: any[]): any => liste[(hasard() * liste.length) | 0],
    chance = (probabilite: number): boolean => hasard() < probabilite,
    age = numero % 8 == 5 ? 'enfant' : numero % 6 == 2 ? 'vieux' : 'adulte',
    fem = numero % 2 == 0,
    o: Look = {
      skin: PEAUX[(numero * 3 + (numero >> 3)) % PEAUX.length],
      hair: age == 'vieux' ? choix(GRIS) : CHEVEUX[(numero * 5 + (numero >> 2)) % CHEVEUX.length],
      fem,
      eyes: choix(YEUX),
      top: HAUTS[(numero * 7) % HAUTS.length],
      pants: choix(BAS),
      shoes: choix(['#fff6ea', '#ef5b50', '#3a2f34', '#8a5a38', '#3f8fd8', '#ffc94a']),
      fat: +(0.94 + hasard() * 0.42).toFixed(2),
      scale: +(0.94 + hasard() * 0.15).toFixed(3),
    };
  if (chance(0.4)) o.nez = +(0.85 + hasard() * 0.7).toFixed(2);
  if (age == 'enfant') {
    Object.assign(o, {
      scale: +(0.64 + hasard() * 0.1).toFixed(3),
      tete: 2.3,
      fat: 1.05,
      dem: 'sautillante',
      hum: 'joie',
      attente: 'hanches',
      style: fem ? choix(['couettes', 'tail', 'frise']) : choix(['meche', 'short', 'frise']),
    });
    if (chance(0.5)) o.bag = choix(HAUTS);
    choix([
      () => (o.salopette = choix(BAS)),
      () => {
        o.shorts = 1;
        o.short = 1;
        o.socks = '#fff6ea';
      },
      () => {
        Object.assign(o, {
          coat: '#ffc94a',
          court: 1,
          bottes: 1,
          shoes: '#ef5b50',
          capuche: '#ffc94a',
          hat: 'suroit',
          hatc: '#ffc94a',
        });
      },
      () => {
        o.jupe = fem ? choix(HAUTS) : 0;
        if (!fem) {
          delete o.jupe;
          o.capuche = o.top;
        }
      },
    ])();
    if (chance(0.4)) o.rousseurs = 1;
  } else if (age == 'vieux') {
    Object.assign(o, {
      vieux: 1,
      scale: +(o.scale * 0.94).toFixed(3),
      dem: chance(0.6) ? 'menue' : 'canard',
      hum: choix(['tendre', 'neutre', 'fatigue']),
      attente: 'croises',
      style: fem ? choix(['bun', 'frise', 'carre']) : choix(['bald', 'short']),
      lunettes: [choix(['#8a4a58', '#4a4468', '#b98a5c']), 1],
    });
    if (fem) {
      o.jupe = choix(BAS);
      o.jupeL = 0.36;
      o.collant = '#8a7a84';
      o.collier = '#fffaf0';
      if (chance(0.5)) o.coat = choix(['#c98aa0', '#7f9ac0', '#a98fdc']);
    } else {
      o.moustache = 1;
      if (chance(0.6)) {
        o.hat = 'beret';
        o.hatc = choix(['#4a4468', '#8a4a58', '#2f3a5a']);
      }
      o.coat = choix(['#a8845c', '#7a8a6a', '#6a7090']);
    }
    o.tient = o.dem == 'menue' ? 'canne' : fem ? 'cabas' : undefined;
  } else {
    o.style = fem
      ? choix(['long', 'carre', 'tail', 'bun', 'frise', 'tresse'])
      : choix(['short', 'meche', 'frise', 'short', 'bald']);
    o.dem = choix(['normale', 'pressee', 'trainante', 'fiere', 'dansante', 'chaloupee', 'canard', 'normale']);
    o.hum =
      { pressee: 'reflexion', trainante: 'fatigue', fiere: 'fier', dansante: 'joie', chaloupee: 'malice' }[
        o.dem
      ] || choix(['neutre', 'joie', 'tendre']);
    o.attente = choix(['hanches', 'croises', 'menton', 'croises']);
    [
      () => {
        o.capuche = o.top;
        o.large = 1;
      },
      () => {
        o.top = '#fffaf0';
        o.cravate = choix(HAUTS);
        o.coat = choix(BAS);
        o.court = 1;
        o.montre = 1;
      },
      () => {
        o.stripe = '#2f4a90';
        o.top = '#fff6ea';
        o.revers = 1;
      },
      () => {
        o.doudoune = 1;
        o.echarpe = choix(HAUTS);
      },
      () => {
        o.coat = choix(HAUTS);
        o.echarpe = choix(HAUTS);
        o.bottes = chance(0.5) ? 1 : 0;
      },
      () => {
        o.salopette = choix(BAS);
        o.pants = o.salopette;
        o.stripe = chance(0.5) ? '#fff6ea' : undefined;
      },
      () => {
        o.coat = '#ffc94a';
        o.capuche = '#ffc94a';
        o.bottes = 1;
        o.shoes = '#3f8fd8';
        o.boutons = '#8a5a38';
      },
      () => {
        if (fem) {
          o.jupe = o.top;
          o.pois = '#fff6ea';
          o.short = 1;
        } else {
          o.short = 1;
          o.shorts = 1;
          o.socks = '#fff6ea';
        }
      },
      () => {
        o.bicolore = choix(HAUTS);
        o.capuche = o.bicolore;
      },
      () => {
        o.pois = '#fffaf0';
        if (fem) {
          o.jupe = choix(BAS);
          o.collant = choix(['#4a4468', '#8a4a58']);
        } else o.noeud = choix(HAUTS);
      },
    ][(numero * 3 + (numero >> 4)) % 10]();
    if (!fem && chance(0.35)) o.beard = 1;
    else if (!fem && chance(0.2)) o.moustache = 1;
    if (fem && chance(0.45)) o.boucles = choix(['#ffd36a', '#ff8a8a', '#7fd0c4']);
    if (chance(0.24)) {
      o.hat = choix(['beanie', 'cap', 'beret', 'paille']);
      o.hatc = o.hat == 'paille' ? '#f0d08a' : choix(HAUTS);
    } else if (fem && numero % 12 == 4) o.foulard = choix(['#5f8fc0', '#c86a8a', '#8a6ab8']);
    else if (chance(0.2)) o.casque = choix(HAUTS);
    if (chance(0.28)) o.lunettes = [choix(['#3a2a34', '#ef5b50', '#3f78a8']), chance(0.6) ? 1 : 0];
    if (chance(0.2)) o.bag = choix(HAUTS);
    else if (chance(0.25)) o.sac = choix(['#b9764a', '#4a4468', '#ef5b50']);
    if (chance(0.15)) o.rousseurs = 1;
    o.tient = chance(0.5) ? choix(['telephone', 'cafe', 'baguette', 'cabas']) : undefined;
    if (o.tient == 'cabas') o.cabas = choix(HAUTS);
  }
  for (const k in o) if (o[k] === undefined || o[k] === 0) delete o[k];
  return o;
}
