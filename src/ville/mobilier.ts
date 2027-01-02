/**
 * Arbres, réverbères, bancs et parasols : un modèle de chaque, recopié partout.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, toon } from '../image/textures.js';
import { boiteArrondie } from '../commun/geo.js';
import type { Point } from '../commun/types.js';
import type { Ville } from './ville.js';

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const mobilier = {
  /** Dessine d'un coup toutes les copies d'un même objet. */
  inst(
    this: Ville,
    forme: any,
    matiere: any,
    liste: any[],
    ombre: boolean = true,
    pas: number = 125,
    plusLoin: any[] = null,
  ) {
    // plusLoin : formes plus simples à montrer avec la distance, de la plus proche à la plus lointaine
    // liste [x,y,z,rot,échelle]
    const groupes = new Map();
    for (const l of liste) {
      const k = Math.floor(l[0] / pas) + '_' + Math.floor(l[2] / pas);
      if (!groupes.has(k)) groupes.set(k, []);
      groupes.get(k).push(l);
    }
    const o = new THREE.Object3D();
    for (const groupe of groupes.values()) {
      const m = new THREE.InstancedMesh(forme, matiere, groupe.length);
      groupe.forEach((l: any[], i: number) => {
        o.position.set(l[0], l[1], l[2]);
        o.rotation.set(0, l[3], 0);
        o.scale.setScalar(l[4] || 1);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.castShadow = ombre;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      if (plusLoin) m.userData.arbre = [forme, ...plusLoin];
      if (forme.userData.ombre) ombreSimple(m, forme);
      this.mailles(m);
    }
  },

  // modèles partagés : arbres et mobilier
  modeles(this: Ville) {
    const feuillage = modeleFeuillage();
    const tr = mergeGeometries([
      new THREE.CylinderGeometry(0.14, 0.24, 4.4, 7, 1, true).translate(0, 2.2, 0),
      new THREE.CylinderGeometry(0.05, 0.1, 2.6, 5, 1, true)
        .translate(0, 1.3, 0)
        .rotateZ(0.6)
        .translate(0, 3.6, 0),
      new THREE.CylinderGeometry(0.05, 0.1, 2.6, 5, 1, true)
        .translate(0, 1.3, 0)
        .rotateZ(-0.6)
        .rotateY(1)
        .translate(0, 3.4, 0),
    ]);
    const poteau = new THREE.CylinderGeometry(0.15, 0.24, 4.4, 4, 1, true).translate(0, 2.2, 0);
    poteau.userData.portee = 400;
    this.arbre = {
      tronc: tr,
      poteau,
      crown: feuillage,
      h: [
        [5, 52, 2.3, 2.3, 2.4, 2.4],
        [9, 46, 2.2, 2.4, 2.3, 2.5],
      ].map(([a, n, w, h, w2, h2]) => [
        feuillage(a, n, w, h),
        feuillage(a, n, w2, h2, 5.6, 1),
        feuillage(a, n, w2, h2, 5.6, 0),
      ]),
    };
    const S = modeleMeubles(this);
    const par = mergeGeometries([
      new THREE.ConeGeometry(1.6, 0.5, 8, 1, true).translate(0, 2.6, 0),
      new THREE.CylinderGeometry(1.6, 1.6, 0.16, 8, 1, true).translate(0, 2.27, 0),
    ]);
    this.parasols = [0xa8322c, 0x20487a, 0xe6dcc4, 0x2f5c48, 0xd99a2b].map((c) => [
      par,
      S(c, { side: 2, roughness: 0.9 }),
    ]);
    this.pied = [new THREE.CylinderGeometry(0.03, 0.03, 2.7, 6).translate(0, 1.35, 0), S(0xd8d4c8)];
  },

  // pose le mobilier d'un carré
  /** Pose les arbres, réverbères, bancs et parasols d'un carré. */
  meubler(this: Ville, carre: any) {
    const { tronc, poteau, h } = this.arbre;
    this.inst(tronc, this.M.bark, carre.T, true, 80, [tronc, poteau]);
    h.forEach(([p, ...loin]: any, i: string) => this.inst(p, this.M['leaf' + i], carre.A[i], true, 80, loin));
    for (const k in this.meubles)
      for (const [g, m, o = true] of this.meubles[k]) this.inst(g, m, carre[k], o);
    carre.um.forEach((l: any[], i: any) => l.length && this.inst(...(this.parasols[i] as Point), l));
    this.inst(...(this.pied as Point), carre.um.flat());
  },
};

/** L'ombre d'un arbre proche se contente de la version simple, rangée à la suite de la version détaillée. */
function ombreSimple(m: THREE.InstancedMesh, forme: THREE.BufferGeometry) {
  const { detail, ombre } = forme.userData;
  m.onBeforeShadow = (_r, _o, _c, _l, g) => g == forme && g.setDrawRange(detail, ombre);
  m.onAfterShadow = (_r, _o, _c, _l, g) => g == forme && g.setDrawRange(0, detail);
}

/** Une boule de feuillage : centre, rayons, et bosses de sa surface selon la direction. */
interface Boule {
  C: number[];
  S: number[];
  bosse: (x: number, y: number, z: number) => number;
}

/** Vrai si le point est enfoui dans une autre boule : on ne le verra jamais. marge : part du rayon jugée sûre. */
const enfoui = (boules: Boule[], sauf: Boule, p: number[], marge: number) =>
  boules.some((b) => {
    if (b == sauf) return false;
    const [x, y, z] = p.map((v, k) => (v - b.C[k]) / b.S[k]),
      r = Math.hypot(x, y, z) || 1e-6;
    return r < marge * b.bosse(x / r, y / r, z / r);
  });

/** Le feuillage : des boules bosselées, hérissées de petites feuilles. */
function modeleFeuillage() {
  // feuillage : boules bosselées, hérissées de petites feuilles qui adoucissent la silhouette
  /**
   * graine : graine du hasard ; n : nombre de feuilles ; w, h : rayon et hauteur ; y0 : hauteur du centre ;
   * detail : 2 de près (avec les feuilles), 1 à mi-distance, 0 au loin.
   * Les boules se chevauchent : les facettes enfouies dans une voisine sont retirées, puisqu'on ne les voit pas.
   */
  const feuillage = (
    graine: number,
    n: number,
    w: number,
    h: number,
    y0: number = 5.6,
    detail: number = 2,
  ): THREE.BufferGeometry => {
    const R = rng(graine),
      small = y0 < 2,
      k = small ? 2 : 6,
      boules: Boule[] = [],
      // position, normale et couleur de chaque sommet
      F: Record<string, number[]> = { p: [], n: [], c: [], i: [] },
      feuilles: { b: Boule; pied: number[]; coins: number[][]; N: number[]; v: number }[] = [],
      teinte = (y: number): number => Math.min(1.12, Math.max(0.7, 0.92 + ((y - y0) / h) * 0.24)),
      // une boule à vingt faces paraît plus petite que la sphère qui l'entoure : on la gonfle
      gonfle = detail ? 1 : 1.12,
      marge = [0.8, 0.9, 0.94][detail];
    for (let i = 0; i < k; i++) {
      const a = i * 2.4 + R(),
        top = i == k - 1,
        d = top ? 0 : 0.55 + R() * 0.15,
        s = (top ? 0.8 : 0.62 + R() * 0.2) * (small ? 1.15 : 1),
        C = [Math.cos(a) * w * d, y0 + (top ? h * 0.45 : (R() - 0.6) * h * 0.5), Math.sin(a) * w * d],
        S = [w * s, h * s * 0.9, w * s],
        ph = R() * 9,
        bosse = (x: number, y: number, z: number): number =>
          1 +
          0.07 * Math.sin(x * 5 + ph) * Math.sin(y * 6 + ph * 2) * Math.sin(z * 5 + ph * 3) +
          0.04 * Math.sin(x * 11 + y * 9 + ph),
        b: Boule = { C, S, bosse };
      boules.push(b);
      for (let q = 0, m = small ? 46 : 62; q < m; q++) {
        const u = R() * 2 - 1,
          t = R() * 6.283,
          e = Math.sqrt(1 - u * u),
          N = new THREE.Vector3(Math.cos(t) * e, u, Math.sin(t) * e),
          r = bosse(N.x, N.y, N.z) * 0.97,
          O = new THREE.Vector3(C[0] + N.x * r * S[0], C[1] + N.y * r * S[1], C[2] + N.z * r * S[2]),
          T = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).cross(N).normalize(),
          B = N.clone().cross(T),
          l = (small ? 0.16 : 0.3) * (0.7 + R() * 0.6),
          D = T.clone().multiplyScalar(0.75).addScaledVector(N, 0.55).normalize(),
          v = teinte(O.y) * (0.92 + R() * 0.2);
        if (detail < 2) continue;
        const coins = [
          [0, 0, 0],
          [0.5, 0.34, 0.06],
          [1, 0, 0],
          [0.5, -0.34, 0.06],
        ].map(([f, s2, r]) =>
          O.clone()
            .addScaledVector(D, l * f)
            .addScaledVector(B, l * s2)
            .addScaledVector(N, r * l)
            .toArray(),
        );
        feuilles.push({ b, pied: O.toArray(), coins, N: N.toArray(), v });
      }
    }
    for (const b of boules) {
      const g = mergeVertices(
          new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'),
        ),
        p = g.attributes.position,
        debut = F.p.length / 3,
        cache: boolean[] = [];
      for (let q = 0; q < p.count; q++) {
        const [x, y, z] = [p.getX(q), p.getY(q), p.getZ(q)],
          r = b.bosse(x, y, z),
          P = [x, y, z].map((u, k) => b.C[k] + u * r * b.S[k] * gonfle),
          v = teinte(b.C[1] + y * b.S[1]) * (0.9 + (r - 1) * 2);
        F.p.push(...P);
        F.n.push(x, y, z);
        F.c.push(v, v, v * 0.95);
        cache.push(enfoui(boules, b, P, marge));
      }
      for (let q = 0; q < g.index.count; q += 3) {
        const T = [0, 1, 2].map((k) => g.index.getX(q + k));
        if (!T.every((k) => cache[k])) F.i.push(...T.map((k) => debut + k));
      }
    }
    for (const { b, pied, coins, N, v } of feuilles) {
      if (enfoui(boules, b, pied, 0.97) && enfoui(boules, b, coins[2], 0.97)) continue;
      const z = F.p.length / 3;
      for (const V of coins) {
        F.p.push(...V);
        F.n.push(...N);
        F.c.push(v, v, v * 0.95);
      }
      F.i.push(z, z + 1, z + 2, z, z + 2, z + 3);
    }
    const f = new THREE.BufferGeometry();
    for (const [nom, a] of [
      ['position', F.p],
      ['normal', F.n],
      ['color', F.c],
    ] as [string, number[]][])
      f.setAttribute(nom, new THREE.Float32BufferAttribute(a, 3));
    f.setIndex(F.i);
    if (detail < 2) return f;
    const simple = feuillage(graine, n, w, h, y0, 1),
      tout = mergeGeometries([f, simple]);
    tout.userData = { detail: F.i.length, ombre: simple.index.count };
    tout.setDrawRange(0, F.i.length);
    return tout;
  };
  return feuillage;
}

/** Réverbères, bancs et autre mobilier de rue. */
function modeleMeubles(ville: Ville) {
  const S = (c: THREE.ColorRepresentation, o = {}) => toon({ color: c, roughness: 0.6, ...o }),
    bx = (w: number, h: number, d: number, x: number, y: number, z: number) =>
      boiteArrondie(w, h, d).translate(x, y, z);
  ville.M.lamp = toon({ color: 0xfff2d8, emissive: 0xffc878, emissiveIntensity: 0, roughness: 0.3 });
  ville.meubles = {
    lampes: [
      [
        mergeGeometries([
          new THREE.CylinderGeometry(0.045, 0.07, 3.7, 8).translate(0, 1.85, 0),
          new THREE.CylinderGeometry(0.13, 0.17, 0.7, 8).translate(0, 0.35, 0),
          new THREE.CylinderGeometry(0.3, 0.06, 0.1, 6).translate(0, 4.5, 0),
          new THREE.ConeGeometry(0.3, 0.28, 6).translate(0, 4.68, 0),
          new THREE.CylinderGeometry(0.1, 0.05, 0.2, 6).translate(0, 3.8, 0),
        ]),
        S(0x22302c, { metalness: 0.5 }),
      ],
      [new THREE.CylinderGeometry(0.22, 0.13, 0.6, 6).translate(0, 4.18, 0), ville.M.lamp, false],
    ],
    tb: [
      [
        mergeGeometries([
          new THREE.CylinderGeometry(0.38, 0.38, 0.04, 14).translate(0, 0.74, 0),
          new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6).translate(0, 0.37, 0),
          new THREE.CylinderGeometry(0.2, 0.24, 0.03, 10).translate(0, 0.02, 0),
        ]),
        S(0x3b3a38, { metalness: 0.4 }),
      ],
    ],
    chs: [
      [
        mergeGeometries([
          bx(0.42, 0.04, 0.42, 0, 0.45, 0),
          bx(0.42, 0.4, 0.04, 0, 0.72, -0.2),
          bx(0.03, 0.45, 0.03, 0.18, 0.22, 0.18),
          bx(0.03, 0.45, 0.03, -0.18, 0.22, 0.18),
          bx(0.03, 0.45, 0.03, 0.18, 0.22, -0.18),
          bx(0.03, 0.45, 0.03, -0.18, 0.22, -0.18),
        ]),
        S(0xa0703c),
      ],
    ],
    bn: [
      [
        mergeGeometries([
          bx(1.7, 0.06, 0.45, 0, 0.45, 0),
          bx(1.7, 0.35, 0.06, 0, 0.75, -0.24),
          bx(0.07, 0.45, 0.4, 0.7, 0.22, 0),
          bx(0.07, 0.45, 0.4, -0.7, 0.22, 0),
        ]),
        S(0x6f4a2c),
      ],
    ],
  };
  return S;
}

/** Type de ces méthodes, pour que Ville les connaisse. */
export type MobilierVille = typeof mobilier;
