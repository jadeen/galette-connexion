/**
 * Le relief des façades proches du joueur : encadrements, volets, colombages, balcons, auvents.
 *
 * Donner du volume à toute la ville serait trop lourd. Seules les travées à moins d'une centaine de
 * mètres, et dans le champ de vision, reçoivent leur relief ; plus loin, la texture peinte suffit.
 * Une même travée revient des milliers de fois : sa forme n'est construite qu'une fois, puis la carte
 * graphique la répète à chaque place (c'est un « maillage instancié »).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { travee } from './travees.js';
import { boiteArrondie } from '../commun/geo.js';
import { toon } from '../image/textures.js';
import { niveau } from '../image/qualite.js';
import type { Couleur, Point } from '../commun/types.js';

/**
 * Côté des cases qui rangent les travées, et nombre de valeurs par travée (16 pour sa place, 3 pour sa teinte).
 */
const CASE = 32,
  V = 19; // portée du relief ; valeurs par travée (matrice et teinte)
// largeur et hauteur d'une travée, en mètres puis en pixels
/** Taille d'une travée selon son style : largeur et hauteur en mètres, puis en pixels. */
const dimensions = (style: string): number[] =>
  /^timber|^stone|^plaster|^brick|^modern/.test(style)
    ? [2.7, 3, 256, 1024 / 3]
    : style == 'g_shop'
      ? [5.4, 3.7, 512, 512]
      : style[0] == 'g' && style[1] == '_'
        ? [2.7, 3.7, 256, 512]
        : style == 'grand'
          ? [3.6, 5, 256, 512]
          : [6, 10, 512, 1024];

/** Donne une couleur unie à une forme. */
const peindre = (forme: THREE.BufferGeometry, couleur: Couleur): THREE.BufferGeometry => {
  forme = forme.index ? forme.toNonIndexed() : forme;
  const c = new THREE.Color(couleur),
    a = new Float32Array(forme.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i);
  forme.setAttribute('color', new THREE.BufferAttribute(a, 3));
  forme.deleteAttribute('uv');
  return forme;
};

// boîte sans face arrière ; doux : arêtes et angles arrondis
/** Arêtes arrondies (tout près) ou coupantes (plus loin, quatre fois moins de triangles). */
let doux = true;

/** Une boîte sans face arrière, puisqu'elle est collée au mur. */
function boite(
  largeur: number,
  hauteur: number,
  recul: number,
  epaisseur: number,
  x: number,
  y: number,
  rot: number = 0,
) {
  const positions: any = [],
    normales: any = [],
    triangles = [],
    arrondi = doux ? Math.min(0.05, Math.min(largeur, hauteur, epaisseur * 1.4) * 0.3) : 0,
    a = largeur / 2,
    b = hauteur / 2,
    v = (p: number[], n: number[]) => {
      positions.push(...p);
      normales.push(...n);
      return positions.length / 3 - 1;
    },
    quad = (i: number, j: number, k: number, l: number) => triangles.push(i, j, k, i, k, l);
  const E = [
      [
        [1, 0],
        [a, -b + arrondi],
        [a, b - arrondi],
      ],
      [
        [0, 1],
        [a - arrondi, b],
        [-a + arrondi, b],
      ],
      [
        [-1, 0],
        [-a, b - arrondi],
        [-a, -b + arrondi],
      ],
      [
        [0, -1],
        [-a + arrondi, -b],
        [a - arrondi, -b],
      ],
    ],
    S = E.map(([n, p, q]) =>
      [0, epaisseur - arrondi].map((z): Point => [v([...p, z], [...n, 0]), v([...q, z], [...n, 0])]),
    );
  const f = [
    [a - arrondi, -b + arrondi],
    [a - arrondi, b - arrondi],
    [-a + arrondi, b - arrondi],
    [-a + arrondi, -b + arrondi],
  ].map((p) => v([...p, epaisseur], [0, 0, 1]));
  quad(f[0], f[1], f[2], f[3]);
  for (let k = 0; k < 4; k++) {
    const [B, T] = S[k],
      [B2, T2] = S[(k + 1) % 4],
      g = f[k],
      h2 = f[(k + 1) % 4];
    quad(B[0], B[1], T[1], T[0]);
    if (!arrondi) continue;
    quad(T[0], T[1], h2, g);
    quad(B[1], B2[0], T2[0], T[1]);
    triangles.push(T[1], T2[0], h2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
  g.setIndex(triangles);
  return g.rotateZ(rot).translate(x, y, recul + epaisseur / 2 - epaisseur / 2);
}

/** Fabrique le relief d'une travée à partir de sa description. */
function construire(style: string, i: number, j: number): THREE.BufferGeometry {
  const [W, H, pw, ph] = dimensions(style),
    sx = W / pw,
    sy = H / ph,
    X = (x: number) => (x - pw / 2) * sx,
    Y = (y: number) => (ph - y) * sy,
    formes = [];
  for (const p of travee(style, i, j).parts) {
    if (p.g) continue;
    if (p.awn) {
      const [x, y, w, d] = p.awn,
        n = 8,
        a = 0.5,
        len = d / Math.cos(a);
      for (let k = 0; k < n; k++) {
        const c = k % 2 && !p.uni ? '#fff6e2' : p.c,
          x0 = X(x + ((k + 0.5) * w) / n),
          ww = (w / n) * sx;
        formes.push(
          peindre(
            boiteArrondie(ww, 0.06, len)
              .rotateX(a)
              .translate(x0, Y(y) - (Math.tan(a) * d) / 2, d / 2),
            c,
          ),
          peindre(
            new THREE.CylinderGeometry(ww / 2, ww / 2, 0.05, 10, 1, false, 0, Math.PI)
              .rotateX(Math.PI / 2)
              .rotateZ(-Math.PI / 2)
              .translate(x0, Y(y) - Math.tan(a) * d + 0.02, d),
            c,
          ),
        );
      }
      continue;
    }
    if (p.r) {
      formes.push(
        peindre(new THREE.IcosahedronGeometry(p.r * sx, doux ? 2 : 0).translate(X(p.x), Y(p.y), p.d), p.c),
      );
      continue;
    }
    if (p.x2 !== undefined) {
      const a = [X(p.x), Y(p.y)],
        b = [X(p.x2), Y(p.y2)];
      formes.push(
        peindre(
          boite(
            Math.hypot(b[0] - a[0], b[1] - a[1]),
            p.w * sx,
            0,
            p.d,
            (a[0] + b[0]) / 2,
            (a[1] + b[1]) / 2,
            Math.atan2(b[1] - a[1], b[0] - a[0]),
          ),
          p.c,
        ),
      );
      continue;
    }
    formes.push(peindre(boite(p.w * sx, p.h * sy, p.z, p.d, X(p.x + p.w / 2), Y(p.y + p.h / 2)), p.c));
  }
  return mergeGeometries(formes);
}

// chaîne d'angle : pierres alternées, l'angle à l'origine et l'intérieur vers -x -z
function chaineAngle() {
  const o = [];
  for (let k = 0; k < 6; k++) {
    const s = k % 2 ? 0.42 : 0.62;
    o.push(
      peindre(
        boiteArrondie(s, 0.47, s, 0.07).translate(0.09 - s / 2, k * 0.5 + 0.25, 0.09 - s / 2),
        k % 2 ? '#ffe9bb' : '#fff3d4',
      ),
    );
  }
  return mergeGeometries(o);
}

/** Range les travées par cases, et affiche celles qui entourent le joueur. */
export class Relief {
  /** groupe où le relief est affiché */
  group: THREE.Group;
  /** travées de chaque case */
  cells: Map<number, any[]>;
  /** carré de ville en cours de construction */
  tq: number;
  /** cases occupées par chaque carré de ville */
  par: Map<number, Set<number>>;
  /** modèles de travées, en version détaillée et simple */
  mods: Map<string, any>;
  mat: THREE.Material;
  /** dernière position calculée ; null force un nouveau calcul */
  at: number[] | null;
  o: THREE.Object3D;
  n: number;

  constructor(groupe: THREE.Group) {
    this.group = groupe;
    this.cells = new Map();
    this.tq = 0;
    this.par = new Map();
    this.mods = new Map();
    this.mat = toon({ vertexColors: true, roughness: 0.7 });
    this.at = null;
    this.o = new THREE.Object3D();
    this.n = 0;
  }
  /**
   * Enregistre un modèle à une place. fabrique : fabrique du modèle ; sx et sy : échelle ; teinte : teinte.
   */
  put(
    nom: string,
    fabrique: () => THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rot: number,
    sx: number,
    sy: number,
    teinte: number[],
  ) {
    const k = Math.floor(x / CASE) * 10007 + Math.floor(z / CASE);
    let l = this.cells.get(k);
    if (!l) this.cells.set(k, (l = []));
    let e = l.find((e) => e.q == this.tq);
    if (!e) {
      l.push((e = { q: this.tq, m: new Map(), ok: false }));
      if (!this.par.has(this.tq)) this.par.set(this.tq, new Set());
      this.par.get(this.tq).add(k);
    }
    const m = e.m;
    let a = m.get(nom);
    if (!a) m.set(nom, (a = []));
    if (!this.mods.has(nom))
      this.mods.set(nom, {
        v: [1500, 5000].map((max, i) => ({
          max,
          fin: !i,
          make: fabrique,
          q: null as any,
          cap: 0,
          k: 0,
          b: 0,
        })),
      });
    const o = this.o;
    o.position.set(x, y, z);
    o.rotation.set(0, rot, 0);
    o.scale.set(sx, sy, 1);
    o.updateMatrix();
    a.push(...o.matrix.elements, ...teinte);
  }
  // une travée : (x, z) milieu du bas, n = normale, w et h = taille réelle
  bay(
    style: string,
    i: number,
    j: number,
    x: number,
    y: number,
    z: number,
    nx: number,
    nz: number,
    largeur: number,
    hauteur: number,
    teinte: number[],
  ) {
    const D = dimensions(style);
    this.put(
      style + '|' + travee(style, i, j).id,
      () => construire(style, i, j),
      x,
      y,
      z,
      Math.atan2(nx, nz),
      largeur / D[0],
      hauteur / D[1],
      teinte,
    );
  }
  /** Une chaîne d'angle, là où deux façades de normales a et b se rejoignent. */
  corner(x: number, y: number, z: number, a: number[], b: number[], hauteur: number, teinte: number[]) {
    this.put(
      'chaine',
      chaineAngle,
      x,
      y,
      z,
      Math.atan2(a[0] + b[0], a[1] + b[1]) - Math.PI / 4,
      1,
      hauteur / 3,
      teinte,
    );
  }
  // un quartier est prêt, ou s'efface
  fin(carre: number) {
    for (const k of this.par.get(carre) || [])
      for (const e of this.cells.get(k))
        if (e.q == carre) {
          for (const [n, a] of e.m) e.m.set(n, new Float32Array(a));
          e.ok = true;
        }
    this.at = null;
  }
  oublie(carre: number) {
    for (const k of this.par.get(carre) || []) {
      const l = this.cells.get(k).filter((e) => e.q != carre);
      l.length ? this.cells.set(k, l) : this.cells.delete(k);
    }
    this.par.delete(carre);
    this.at = null;
  }
  /** Prévoit plus de place pour un modèle devenu trop fréquent. */
  agrandir(modele: any, places: number) {
    doux = modele.fin;
    const g = (modele.geo ||= modele.make()),
      q = new THREE.InstancedMesh(g, this.mat, places);
    if (modele.q) {
      this.group.remove(modele.q);
      modele.q.dispose();
    }
    q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(places * 3), 3);
    q.count = 0;
    q.visible = q.frustumCulled = false;
    q.castShadow = modele.fin;
    q.receiveShadow = true;
    this.group.add(q);
    modele.q = q;
    modele.cap = places;
  }
  /**
   * Choisit les travées à montrer, des plus proches aux plus lointaines.
   * Ne fait rien tant que le joueur n'a presque pas bougé.
   */
  update(x: number, z: number, a0: number, ouv: number) {
    // a0 : direction du regard, ouv : demi-angle montré
    const { relief: portee, fin: detail } = niveau(),
      avant = this.at;
    if (
      avant &&
      avant[3] == portee &&
      Math.hypot(avant[0] - x, avant[1] - z) < 8 &&
      Math.abs(Math.atan2(Math.sin(avant[2] - a0), Math.cos(avant[2] - a0))) < 0.3 &&
      Math.abs(avant[4] - ouv) < 0.1
    )
      return;
    this.at = [x, z, a0, portee, ouv];
    for (const m of this.mods.values()) for (const w of m.v) w.k = w.b = 0;
    const visibles = [],
      a = Math.ceil(portee / CASE),
      I = Math.floor(x / CASE),
      J = Math.floor(z / CASE);
    for (let i = -a; i <= a; i++)
      for (let j = -a; j <= a; j++) {
        const dx = (I + i + 0.5) * CASE - x,
          dz = (J + j + 0.5) * CASE - z,
          d = Math.hypot(dx, dz),
          c = d < portee && this.cells.get((I + i) * 10007 + J + j);
        if (!c) continue;
        if (d > 36) {
          const e = Math.atan2(dx, dz) - a0;
          if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) > ouv + 0.35 + 23 / d) continue;
        }
        for (const e of c) if (e.ok) visibles.push([d, e.m]);
      }
    visibles.sort((p, q) => p[0] - q[0]);
    for (const [d, c] of visibles)
      for (const [k, v] of c) this.mods.get(k).v[d < detail ? 0 : 1].b += v.length / V;
    for (const m of this.mods.values())
      for (const w of m.v) {
        w.b = Math.min(w.b, w.max);
        if (w.b > w.cap) this.agrandir(w, Math.min(w.max, Math.ceil(w.b * 1.4) + 16));
      }
    for (const [d, c] of visibles)
      for (const [k, v] of c) {
        const w = this.mods.get(k).v[d < detail ? 0 : 1],
          M = w.q?.instanceMatrix.array,
          C = w.q?.instanceColor.array;
        for (let q = 0; q < v.length && w.k < w.cap; q += V) {
          M.set(v.subarray(q, q + 16), w.k * 16);
          C.set(v.subarray(q + 16, q + V), w.k++ * 3);
        }
      }
    for (const m of this.mods.values())
      for (const w of m.v) {
        const q = w.q;
        if (!q) continue;
        q.count = w.k;
        q.visible = w.k > 0;
        if (w.k)
          for (const [b, s] of [
            [q.instanceMatrix, 16],
            [q.instanceColor, 3],
          ]) {
            b.clearUpdateRanges();
            b.addUpdateRange(0, w.k * s);
            b.needsUpdate = true;
          }
      }
  }
}
