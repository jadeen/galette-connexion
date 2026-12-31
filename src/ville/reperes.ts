/**
 * Les repères du centre que le plan ne sait pas décrire : clochers, Portes Mordelaises, colonnes, statues, fontaines.
 */
import * as THREE from 'three';
import { lin, vec2 } from './outils.js';
import { boiteArrondie } from '../commun/geo.js';
import { monuments } from '../lieux/monuments.js';
import { republique } from '../lieux/republique/place.js';
import type { Batiment, Teinte } from '../commun/types.js';
import type { City, Ville } from './ville.js';

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const reperes = {
  /** Ajoute à la main ce que le plan ne dit pas : clochers, portes, colonnes, statues, fontaines. */
  landmarks(this: Ville) {
    const cherche = (motif: RegExp): Batiment => this.D.b.find((b) => motif.test(b.n || '')),
      W = [1, 1, 1],
      st = lin('#fff6e4');
    /** Forme tournée comme sur un tour de potier : pts donne le profil [rayon, hauteur]. */
    const lathe = (
      b: any,
      m: string,
      x: number,
      z: number,
      profil: number[][],
      seg: number = 24,
      c: Teinte = W,
    ) => {
      const g = new THREE.LatheGeometry(
        profil.map((p) => vec2(p[0], p[1])),
        seg,
      );
      g.translate(x, 0, z);
      this.geo(x, z, m, g, c);
    };
    const put = (m: string, g: THREE.BufferGeometry, x: number, y: number, z: number, c: Teinte = W) => {
      g.translate(x, y, z);
      this.geo(x, z, m, g, c);
    };
    const column = (x: number, y: number, z: number, r: number, h: number) => {
      put('trim', new THREE.CylinderGeometry(r * 0.86, r, h, 10), x, y + h / 2, z, st);
      put('trim', boiteArrondie(r * 2.6, 0.3, r * 2.6), x, y + h, z, st);
    };
    const spin = (g: any, k = 1) => {
      const u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i));
      return g;
    };
    monuments(this as any as City);
    republique(this as any as City);
    let b: any;
    // Cathédrale : façade ouest à deux tours de granit
    b = cherche(/Cathédrale Saint-Pierre/);
    cathedrale({ ville: this, b, put, spin, W, column, st });
    // Portes Mordelaises
    b = cherche(/Mordelaise/);
    portesMordelaises(this, b, put);
    // Notre-Dame-de-Bonne-Nouvelle : clocher côté place Sainte-Anne
    b = cherche(/Bonne-Nouvelle/);
    if (b) {
      bonneNouvelle(b, put, spin, W, st);
    }
    autresClochers({ cherche, put, spin, W, st, lathe });
  },
};

/** Ce que les étapes de landmarks se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageLandmarks {
  ville?: Ville;
  b?: any;
  put?: (m: string, g: THREE.BufferGeometry, x: number, y: number, z: number, c?: Teinte) => void;
  spin?: (g: any, k?: number) => any;
  W?: number[];
  column?: (x: number, y: number, z: number, r: number, h: number) => void;
  st?: Teinte;
  cherche?: (motif: RegExp) => Batiment;
  /** Forme tournée comme sur un tour de potier : pts donne le profil [rayon, hauteur]. */
  lathe?: (b: any, m: string, x: number, z: number, profil: number[][], seg?: number, c?: Teinte) => void;
}

/** La façade ouest de la cathédrale, à deux tours de granit. */
function cathedrale({ ville, b, put, spin, W, column, st }: PartageLandmarks) {
  if (b) {
    const west = b.r.filter((p: number[]) => p[0] < b.bb[0] + 9),
      z0 = Math.min(...west.map((p: any[]) => p[1])),
      z1 = Math.max(...west.map((p: any[]) => p[1])),
      x = b.bb[0] + 5,
      w = 9;
    for (const z of [z0 + w / 2, z1 - w / 2]) {
      let y = 0;
      for (const [s, h] of [
        [w, 14],
        [w - 0.5, 11],
        [w - 1.2, 10],
        [w - 2.2, 8],
      ]) {
        put('church', spin(boiteArrondie(s, h, s), 0.5), x, y + h / 2, z, W);
        put('trim', boiteArrondie(s + 0.9, 0.6, s + 0.9), x, y + h, z, lin('#d5cbb8'));
        for (const [a, c] of [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ])
          column(x + a * (s / 2 + 0.1), y, z + c * (s / 2 + 0.1), 0.42, h - 0.5);
        y += h;
      }
      put('slate', new THREE.ConeGeometry(4.6, 3, 4, 1).rotateY(Math.PI / 4), x, y + 1.6, z);
    }
    const zc = (z0 + z1) / 2,
      W2 = z1 - z0 - 2 * w;
    if (W2 > 2) {
      put('church', boiteArrondie(7, 22, W2 + 1), x + 0.8, 11, zc, W);
      for (let i = 0; i < 4; i++) column(x - 3.1, 0, zc - W2 / 2 + ((i + 0.5) * W2) / 4, 0.45, 13);
      put('trim', boiteArrondie(1.4, 0.9, W2 + 1), x - 3, 13.6, zc, st);
      put(
        'trim',
        new THREE.CylinderGeometry(W2 * 0.62, W2 * 0.62, 1, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2),
        x - 2.6,
        22,
        zc,
        st,
      );
    }
    ville.cath = { x: b.bb[0] - 14, z: zc };
  }
}

/** Les Portes Mordelaises. */
function portesMordelaises(
  ville: Ville,
  b: any,
  put: (m: string, g: THREE.BufferGeometry, x: number, y: number, z: number, c?: Teinte) => void,
) {
  if (b) {
    const cx = (b.bb[0] + b.bb[2]) / 2,
      cz = (b.bb[1] + b.bb[3]) / 2;
    let far = b.r.slice().sort((p: number[], q: number[]) => p[0] - q[0]);
    const p1 = far[0],
      p2 = far.find((p: number[]) => Math.hypot(p[0] - p1[0], p[1] - p1[1]) > 9) || far[1];
    for (const p of [p1, p2]) {
      const x = p[0] * 0.8 + cx * 0.2,
        z = p[1] * 0.8 + cz * 0.2,
        r = 3.6;
      put(
        'quay',
        new THREE.CylinderGeometry(r, r + 0.4, 12, 20, 1).toNonIndexed(),
        x,
        6,
        z,
        lin('#fff', 1.3),
      );
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        put(
          'trim',
          boiteArrondie(0.35, 1, 0.6).rotateY(-a),
          x + Math.cos(a) * (r + 0.3),
          11.4,
          z + Math.sin(a) * (r + 0.3),
          lin('#cdbfa6'),
        );
      }
      put('quay', new THREE.CylinderGeometry(r + 0.7, r + 0.7, 2.2, 20), x, 13, z, lin('#fff', 1.3));
      put('slate', new THREE.ConeGeometry(r + 1.1, 6, 20), x, 17, z);
      ville.addCirc(x, z, r + 0.4);
    }
  }
}

/** Le clocher de Notre-Dame-de-Bonne-Nouvelle. */
function bonneNouvelle(
  b: any,
  put: (m: string, g: THREE.BufferGeometry, x: number, y: number, z: number, c?: Teinte) => void,
  spin: (g: any, k?: number) => any,
  W: number[],
  st: Teinte,
) {
  const s = b.r.slice().sort((p: number[], q: number[]) => q[1] - p[1])[0],
    x = (b.bb[0] + b.bb[2]) / 2,
    z = s[1] - 5;
  put('church', spin(boiteArrondie(8, 30, 8), 0.5), x, 15, z, W);
  put('trim', boiteArrondie(9, 0.7, 9), x, 30, z, st);
  put('slate', new THREE.ConeGeometry(5.2, 20, 8), x, 40, z);
  for (const [a, c] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ])
    put('trim', new THREE.ConeGeometry(0.9, 4.5, 6), x + a * 3.8, 32.4, z + c * 3.8, st);
}

/** Les clochers des autres églises. */
function autresClochers({ cherche, put, spin, W, st, lathe }: PartageLandmarks) {
  for (const re of [
    /Saint-Sauveur/,
    /Saint-Germain/,
    /glise Saint-.tienne/,
    /Toussaints/,
    /Saint-Melaine$/,
  ]) {
    const b = cherche(re);
    if (!b || b.k != 'church') continue;
    const x = b.bb[0] * 0.75 + b.bb[2] * 0.25,
      z = (b.bb[1] + b.bb[3]) / 2;
    put('church', spin(boiteArrondie(5.5, 10, 5.5), 0.5), x, b.H + 5, z, W);
    put('trim', boiteArrondie(6.2, 0.5, 6.2), x, b.H + 10, z, st);
    lathe(
      b,
      'slate',
      x,
      z,
      [
        [3.5, b.H + 10.2],
        [3, b.H + 12],
        [1.6, b.H + 13.4],
        [0.8, b.H + 14],
        [0.7, b.H + 16],
        [0, b.H + 19],
      ],
      12,
    );
  }
}

/** Type de ces méthodes, pour que Ville les connaisse. */
export type ReperesVille = typeof reperes;
