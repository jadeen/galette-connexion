/**
 * Arbres, réverbères, bancs et parasols : un modèle de chaque, recopié partout.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
    loin: any = null,
  ) {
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
      if (loin) m.userData.arbre = [forme, loin];
      this.mailles(m);
    }
  },

  // modèles partagés : arbres et mobilier
  modeles(this: Ville) {
    const feuillage = modeleFeuillage();
    const tr = mergeGeometries([
      new THREE.CylinderGeometry(0.14, 0.24, 4.4, 7, 1).translate(0, 2.2, 0),
      new THREE.CylinderGeometry(0.05, 0.1, 2.6, 5).translate(0, 1.3, 0).rotateZ(0.6).translate(0, 3.6, 0),
      new THREE.CylinderGeometry(0.05, 0.1, 2.6, 5)
        .translate(0, 1.3, 0)
        .rotateZ(-0.6)
        .rotateY(1)
        .translate(0, 3.4, 0),
    ]);
    this.arbre = {
      tronc: tr,
      crown: feuillage,
      h: [
        [5, 52, 2.3, 2.3, 2.4, 2.4],
        [9, 46, 2.2, 2.4, 2.3, 2.5],
      ].map(([a, n, w, h, w2, h2]) => [feuillage(a, n, w, h), feuillage(a, n, w2, h2, 5.6, false)]),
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
    const { tronc, h } = this.arbre;
    this.inst(tronc, this.M.bark, carre.T, true, 80, tronc);
    h.forEach(([p, l]: any, i: string) => this.inst(p, this.M['leaf' + i], carre.A[i], true, 80, l));
    for (const k in this.meubles)
      for (const [g, m, o = true] of this.meubles[k]) this.inst(g, m, carre[k], o);
    carre.um.forEach((l: any[], i: any) => l.length && this.inst(...(this.parasols[i] as Point), l));
    this.inst(...(this.pied as Point), carre.um.flat());
  },
};

/** Le feuillage : des boules bosselées, hérissées de petites feuilles. */
function modeleFeuillage() {
  // feuillage : boules bosselées, hérissées de petites feuilles qui adoucissent la silhouette
  /**
   * graine : graine du hasard ; n : nombre de feuilles ; w, h : rayon et hauteur ; y0 : hauteur du centre ;
   * fin : faux pour la version simplifiée, vue de loin.
   */
  const feuillage = (
    graine: number,
    n: number,
    w: number,
    h: number,
    y0: number = 5.6,
    fin: boolean = true,
  ) => {
    const R = rng(graine),
      o = [],
      small = y0 < 2,
      k = small ? 2 : 6,
      F: Record<string, any[]> = { p: [], n: [], c: [], i: [] };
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
        teinte = (y: number): number => Math.min(1.12, Math.max(0.7, 0.92 + ((y - y0) / h) * 0.24));
      const g = new THREE.IcosahedronGeometry(1, fin ? 2 : 1).deleteAttribute('uv'),
        p = g.attributes.position,
        c = [];
      for (let q = 0; q < p.count; q++) {
        const [x, y, z] = [p.getX(q), p.getY(q), p.getZ(q)],
          b = bosse(x, y, z);
        p.setXYZ(q, C[0] + x * b * S[0], C[1] + y * b * S[1], C[2] + z * b * S[2]);
        const v = teinte(C[1] + y * S[1]) * (0.9 + (b - 1) * 2);
        c.push(v, v, v * 0.95);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      o.push(g);
      for (let q = 0, m = small ? 46 : 62; q < m; q++) {
        const u = R() * 2 - 1,
          t = R() * 6.283,
          e = Math.sqrt(1 - u * u),
          N = new THREE.Vector3(Math.cos(t) * e, u, Math.sin(t) * e),
          b = bosse(N.x, N.y, N.z),
          O = new THREE.Vector3(
            C[0] + N.x * b * S[0] * 0.97,
            C[1] + N.y * b * S[1] * 0.97,
            C[2] + N.z * b * S[2] * 0.97,
          ),
          T = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).cross(N).normalize(),
          B = N.clone().cross(T),
          l = (small ? 0.16 : 0.3) * (0.7 + R() * 0.6),
          D = T.clone().multiplyScalar(0.75).addScaledVector(N, 0.55).normalize(),
          v = teinte(O.y) * (0.92 + R() * 0.2),
          z = F.p.length / 3;
        if (!fin) continue;
        for (const [f, s2, r] of [
          [0, 0, 0],
          [0.5, 0.34, 0.06],
          [1, 0, 0],
          [0.5, -0.34, 0.06],
        ]) {
          const V = O.clone()
            .addScaledVector(D, l * f)
            .addScaledVector(B, l * s2)
            .addScaledVector(N, r * l);
          F.p.push(V.x, V.y, V.z);
          F.n.push(N.x, N.y, N.z);
          F.c.push(v, v, v * 0.95);
        }
        F.i.push(z, z + 1, z + 2, z, z + 2, z + 3);
      }
    }
    const f = new THREE.BufferGeometry();
    for (const [k, a] of [
      ['position', F.p],
      ['normal', F.n],
      ['color', F.c],
    ] as [string, any[]][])
      f.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    f.setIndex(F.i);
    return fin ? mergeGeometries([...o, f.toNonIndexed()]) : mergeGeometries(o);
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
