/**
 * La construction d'un bâtiment ordinaire. building() en donne l'ordre ; les murs sont montés dans
 * facades.ts et le toit dans toits.ts.
 */
import * as THREE from 'three';
import { rng } from '../image/textures.js';
import { PALETTES, lin, teinteDe } from './outils.js';
import { customOf } from '../lieux/surmesure.js';
import { ROOF } from './travees.js';
import { boiteArrondie } from '../commun/geo.js';
import type { Point, Batiment, Point3, Teinte, Hasard } from '../commun/types.js';
import type { Sac } from './sac.js';
import type { Ville } from './ville.js';
import { monteMurs } from './facades.js';
import { D_APRES_PHOTO, aTerrasse, partage } from './commerces.js';
import { ajoutsDans, devantureDe, enseigneDe, placesDe, terrasseDe } from '../lieux/rues/toutes.js';
import { SQ } from './quartiers.js';
import { cheminees, panDeToit, toitPlat } from './toits.js';

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const batiments = {
  /**
   * Accroche chaque commerce du plan au mur le plus proche qui donne sur la rue, et prépare les terrasses.
   * commerces : [x, z, métier, nom] ; secteur : secteur auquel ils appartiennent.
   */
  devantures(this: Ville, commerces: any[], secteur: any) {
    secteur.vitrines = [];
    const murs = new Map<string, any>();
    const ajouts = secteur.k ? ajoutsDans(secteur.x, secteur.z, SQ) : [];
    const places = [...commerces, ...ajouts].flatMap(([x, z, metier, nom]) => {
      const d = devantureDe(x, z, nom),
        style = d < 0 ? undefined : D_APRES_PHOTO + d,
        enseigne = enseigneDe(x, z, nom);
      return placesDe(x, z, nom).map(({ x, z, muet }) => ({
        x,
        z,
        metier,
        nom: muet ? '' : enseigne,
        style,
      }));
    });
    for (const { x, z, metier, nom, style } of places) {
      const voisins = [...(this.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40)) || [])];
      let mur = null,
        distance = 9;
      for (const e of voisins)
        for (let i = 0; i < e.r.length; i++) {
          const a = e.r[i],
            b = e.r[(i + 1) % e.r.length],
            longueur = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (longueur < 3.2) continue;
          const nx = (b[1] - a[1]) / longueur,
            nz = -(b[0] - a[0]) / longueur,
            devantX = (a[0] + b[0]) / 2 + nx * 2,
            devantZ = (a[1] + b[1]) / 2 + nz * 2;
          const d = this.sd(x, z, { ax: a[0], az: a[1], bx: b[0], bz: b[1] });
          if (d < distance && !this.inBuilding(devantX, devantZ)) {
            distance = d;
            mur = [a, b, nx, nz, longueur];
          }
        }
      if (!mur) continue;
      const cle = mur[0].join(),
        [a, b, , , longueur] = mur;
      if (!murs.has(cle)) {
        murs.set(cle, mur);
        this.shopEdges.set(cle, []);
        secteur.vitrines.push(cle);
      }
      this.shopEdges.get(cle).push({
        metier,
        nom,
        style,
        u: ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / longueur,
      });
    }

    // Les terrasses, chacune devant son café.
    for (const [cle, [a, b, nx, nz, longueur]] of murs)
      for (const { u0, u1, commerce } of partage(longueur, this.shopEdges.get(cle))) {
        if (!commerce || !terrasseDe(a[0], a[1], commerce.nom, aTerrasse(commerce.metier))) continue;
        const p = (u: number): Point => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        this.tuile(...p((u0 + u1) / 2)).terr.push([p(u0), p(u1), nx, nz, longueur * (u1 - u0)]);
      }
  },

  /**
   * Construit un bâtiment entier : murs, corniche, toit, lucarnes, cheminées.
   * Le hasard part de la position du bâtiment : la ville est donc la même à chaque partie.
   */
  building(this: Ville, batiment: Batiment) {
    const R = rng((batiment.bb[0] * 73 + batiment.bb[1] * 131) | 0),
      famille = batiment.k,
      cx = (batiment.bb[0] + batiment.bb[2]) / 2,
      cz = (batiment.bb[1] + batiment.bb[3]) / 2;
    const palette = PALETTES[famille],
      hasard = lin(palette[(R() * palette.length) | 0], 0.93 + R() * 0.12),
      teinte = batiment.habit ? teinteDe(batiment.habit.teinte, batiment.habit.fond) : hasard,
      teinteBas = teinte.map((v) => v * 0.86);
    const grand = famille == 'grand',
      eglise = famille == 'church',
      hautEtage = grand ? 5 : 3,
      hautRez = eglise || grand ? 0 : 3.7,
      etages = grand ? Math.max(2, Math.min(batiment.l, 3)) : eglise ? 0 : batiment.l - 1,
      surMesure = customOf(batiment),
      hauteur = (batiment.H = surMesure
        ? surMesure.H
        : eglise
          ? 5 + batiment.l * 2.4
          : hautRez + etages * hautEtage + 0.3);
    const matiereEtage =
        batiment.habit?.matiere ??
        (famille == 'timber'
          ? 'timber' + ((R() * 4) | 0)
          : famille == 'plaster'
            ? 'plaster' + ((R() * 2) | 0)
            : famille),
      matiereRez = famille == 'modern' ? 'g_modern' : R() < 0.5 ? 'g_stone0' : 'g_stone1';
    const seed = (R() * 4) | 0;
    /** Monte les murs d'un contour. cour : vrai pour une cour intérieure. */
    const murs = (contour: Point[], cour: boolean) => {
      monteMurs({
        ville: this,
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
      });
    };
    if (surMesure?.open) return;
    murs(batiment.r, false);
    batiment.hr.forEach((h) => murs(h, true));
    if (surMesure && surMesure.rise == null) {
      batiment.top = hauteur + 8;
      return;
    }

    // Toit en pente. rv donne les sommets et leur distance au bord : plus c'est loin du bord, plus c'est haut.
    if (batiment.rv) {
      const B = this.buf(cx, cz, 'slate'),
        v: any[] = [];
      let recul = 0;
      for (let i = 0; i < batiment.rv.length; i += 3) {
        v.push([batiment.rv[i], batiment.rv[i + 1], batiment.rv[i + 2]]);
        recul = Math.max(recul, batiment.rv[i + 2]);
      }
      const pente = surMesure
          ? surMesure.rise / recul
          : ROOF *
            Math.min(
              eglise ? 1.25 : grand ? 1.1 : famille == 'timber' ? 1.15 : 0.95,
              (grand || eglise ? 12 : 7) / Math.max(recul, 1),
            ),
        teinteToit = lin(['#ffffff', '#dfe6ff', '#ffe3e0', '#d8fff2'][(R() * 4) | 0]);
      batiment.top = hauteur + recul * pente;
      for (const f of batiment.rf) {
        panDeToit({
          ville: this,
          f,
          v,
          hauteur,
          pente,
          cx,
          cz,
          teinte,
          B,
          teinteToit,
          eglise,
          recul,
          batiment,
          R,
          surMesure,
          grand,
        });
      }
      cheminees({ ville: this, v, recul, eglise, batiment, R, cx, cz, hauteur, pente });
    } else {
      toitPlat({ ville: this, cx, cz, batiment, hauteur, teinte });
    }
  },

  /** Pose une lucarne (petite fenêtre de toit) tournée vers (hx, hz). */
  dormer(
    this: Ville,
    cx: number,
    cz: number,
    x: number,
    z: number,
    hx: number,
    hz: number,
    y: number,
    largeur: number,
    teinte: Teinte,
  ) {
    const B = this.buf(cx, cz, 'dormer'),
      S = this.buf(cx, cz, 'slate'),
      rx = -hz,
      rz = hx,
      h = 1.6,
      d = 2.2,
      h2 = largeur / 2;
    const P = (s: number, u: number, f: number) => [
      x + rx * s * h2 + hx * f,
      y + u,
      z + rz * s * h2 + hz * f,
    ];
    const quad = (b: any, a: any[], n: number[], uv: any[], c: number[]) => {
      const s = b.p.length / 3;
      a.forEach((p: any, i: any) => b.v(...p, ...n, ...uv[i], c));
      b.i.push(s, s + 1, s + 2, s, s + 2, s + 3, s + 2, s + 1, s, s + 3, s + 2, s);
    };
    quad(
      B,
      [P(-1, 0, 0), P(1, 0, 0), P(1, h, 0), P(-1, h, 0)],
      [-hx, 0, -hz],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      teinte,
    );
    for (const s of [-1, 1])
      quad(
        S,
        [P(s, 0, 0), P(s, 0, d), P(s, h, d), P(s, h, 0)],
        [rx * s, 0, rz * s],
        [
          [0, 0],
          [0.4, 0],
          [0.4, 0.4],
          [0, 0.4],
        ],
        [1, 1, 1],
      );
    for (const s of [-1, 1])
      quad(
        S,
        [P(s * 1.2, h - 0.1, -0.2), P(s * 1.2, h - 0.1, d), P(0, h + 0.65, d + 0.5), P(0, h + 0.65, -0.2)],
        [rx * s * 0.6, 0.8, rz * s * 0.6],
        [
          [0, 0],
          [0.5, 0],
          [0.5, 0.25],
          [0, 0.25],
        ],
        [1, 1, 1],
      );
    quad(
      B,
      [P(-1.1, h - 0.1, -0.02), P(1.1, h - 0.1, -0.02), P(0, h + 0.6, -0.02), P(0, h + 0.6, -0.02)],
      [-hx, 0, -hz],
      [
        [0.02, 0.02],
        [0.1, 0.02],
        [0.05, 0.08],
        [0.05, 0.08],
      ],
      teinte,
    );
  },

  /** Ajoute une boîte de w × h × d mètres, tournée de a radians. */
  box(
    this: Ville,
    cx: number,
    cz: number,
    matiere: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle: number,
    teinte: Teinte,
  ) {
    const g = boiteArrondie(w, h, d);
    g.rotateY(angle);
    g.translate(x, y, z);
    this.geo(cx, cz, matiere, g, teinte);
  },

  /** Verse une forme Three.js dans le sac du secteur (cx, cz). */
  geo(this: Ville, cx: number, cz: number, matiere: string, forme: THREE.BufferGeometry, teinte: Teinte) {
    const B = this.buf(cx, cz, matiere),
      p = forme.attributes.position,
      n = forme.attributes.normal,
      u = forme.attributes.uv,
      s = B.p.length / 3;
    for (let i = 0; i < p.count; i++)
      B.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u.getX(i), u.getY(i), teinte);
    if (forme.index) for (const i of forme.index.array) B.i.push(s + i);
    else for (let i = 0; i < p.count; i++) B.i.push(s + i);
  },
};

/** Ce que les étapes de murs se partagent. Chacune ne reçoit que ce dont elle a besoin. */
export interface PartageMurs {
  ville?: Ville;
  contour?: Point[];
  cour?: boolean;
  famille?: string;
  etages?: number;
  hauteur?: any;
  hautRez?: 0 | 3.7;
  surMesure?: any;
  cx?: number;
  cz?: number;
  teinte?: Teinte;
  eglise?: boolean;
  teinteBas?: number[];
  grand?: boolean;
  seed?: number;
  R?: Hasard;
  matiereRez?: 'g_modern' | 'g_stone0' | 'g_stone1';
  matiereEtage?: string;
  batiment?: Batiment;
  /** Quadrilatère : quatre coins p, une normale nn, quatre points de texture uv, une teinte c. */
  quad?: (sac: Sac, coins: Point3[], normale: Point3, uv: Point[], teinteCoin: Teinte) => void;
  N?: Point3;
  rel?: boolean;
  nx?: number;
  nz?: number;
  nx2?: { a: Point; c: Point; L: number; nx: number; nz: number; free: boolean };
  L?: number;
  c?: Point;
  hautNiveau?: number;
  a?: Point;
  /**
   * Pan de mur vertical entre A et C, de y0 à y1. Les u et v disent quelle partie de la texture montrer.
   */
  pan?: (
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
  ) => void;
  u0?: number;
  u1?: number;
  travees?: (
    matiere: string,
    A: Point,
    C: Point,
    nombre: number,
    y: number,
    haut: number,
    modele: (t: number) => number,
    rangee: number,
  ) => void;
  nb?: number;
  col4?: (t: number) => number;
  niveaux?: Point[][];
  i?: number;
  n?: number;
  r0?: number;
  free?: boolean;
  encorbellement?: boolean;
  ring?: (avancee: number) => Point[];
  cotes?: { a: Point; c: Point; L: number; nx: number; nz: number; free: boolean }[];
}

/** Ce que les étapes de building se partagent. Chacune ne reçoit que ce dont elle a besoin. */
export interface PartageBuilding {
  ville?: Ville;
  f?: number[];
  v?: any[];
  hauteur?: any;
  pente?: number;
  cx?: number;
  cz?: number;
  teinte?: Teinte;
  B?: Sac;
  teinteToit?: Teinte;
  eglise?: boolean;
  recul?: number;
  batiment?: Batiment;
  R?: Hasard;
  surMesure?: any;
  grand?: boolean;
}

/** Type de ces méthodes, pour que Ville les connaisse. */
export type BatimentsVille = typeof batiments;
