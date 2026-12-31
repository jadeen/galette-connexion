/**
 * Une station de métro.
 *
 * Repère : u le long du quai, v en travers des voies, y au-dessus du quai (loc et glo convertissent).
 * Les quais sont construits dans station-quais.ts, la salle des billets dans station-salle.ts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mk, rng, tex, toon } from '../../image/textures.js';
import { quais } from './station-quais.js';
import { salles } from './station-salle.js';
import { Lot, lisse, colorie, sousTerre } from './formes.js';
import { VOIE, LQ, HH, HV, entre, borne } from './lignes.js';
import { matiere, panneau, rond } from './catalogue.js';
import type { Couleur, ArretMetro, Paire, Point } from '../../commun/types.js';
import type { QuaisStation } from './station-quais.js';
import type { SallesStation } from './station-salle.js';
import type { LigneMetro } from '../../commun/types.js';

const SOLS = new Map();
export const carrelage = (couleur: Couleur) => {
  if (!SOLS.has(couleur)) {
    const q = mk(512, 512),
      g = q.getContext('2d'),
      R = rng(9);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        g.fillStyle = '#' + new THREE.Color(couleur).multiplyScalar(0.93 + R() * 0.12).getHexString();
        g.fillRect(i * 64, j * 64, 64, 64);
        g.strokeStyle = '#0000001c';
        g.lineWidth = 3;
        g.strokeRect(i * 64, j * 64, 64, 64);
      }
    const t = tex(q);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    SOLS.set(couleur, toon({ map: t, roughness: 0.45 }));
  }
  return SOLS.get(couleur);
};
const matGris = toon({ color: 0x5a554e });

/**
 * Une station : son décor, ses murs, ses portes et ses panneaux, d'après la fiche écrite dans catalogue.ts.
 */
export class Station {
  /** Fiche de la station : ligne, position, direction, altitude. */
  q: ArretMetro;
  /** Le métro. */
  M: any;
  B: Lot;
  /** Distance de l'axe au bord du quai. */
  E: number;
  /** Distance de l'axe au mur du fond. */
  V: number;
  /** Panneaux. */
  P: any[];
  g: THREE.Group;
  /** Obstacles : [u0, u1, v0, v1, y0, y1]. */
  box: number[][];
  /** Sols où l'on marche. */
  sols: any[];
  /** Ouverture des portes de chaque quai, de 0 à 1. */
  o: Record<number, number>;
  /** Quais existants : 1, −1 ou les deux. */
  cotes: number[];
  /** Bord gauche de la station. */
  vm: number;
  /** Hauteur du plafond. */
  HC: number;
  /** Escaliers et couloirs qui mènent ici. */
  acces: any[];
  /** Objets à envoyer un par un à la carte graphique. */
  file: THREE.Object3D[] | null;
  /** Objets à jeter quand on quitte la station. */
  jette: any[];
  /** Zones sans obstacle, et ouvertures vers les couloirs. */
  libres: any[];
  sorties: any[];
  /** Ajoute un obstacle. */
  plein: (...bornes: number[]) => any;
  /** Largeur occupée par les escaliers : [début, fin]. */
  escalier: number[];
  /** Portes palières mobiles, et écrans d'information. */
  vantaux: any[];
  ecrans: any[];
  /** Matières dont la couleur change : lumière du jour, ligne lumineuse qui annonce la rame. */
  jour: THREE.MeshBasicMaterial;
  ligneV: THREE.MeshBasicMaterial;
  piliers: any[];
  /** Vrai quand le voyageur est sur l'escalier mécanique. */
  mecanique: number;

  /**
   * Construit ce qui est commun à toutes : quais, portes palières, bancs, escaliers, noms et écrans.
   * Puis dessous(), salle() ou dessus() ajoute ce qui dépend du type de station.
   */
  constructor(fiche: ArretMetro, metro: any) {
    this.q = fiche;
    this.M = metro;
    const D = fiche.D,
      L = fiche.l,
      air = !!fiche.air,
      B = (this.B = new Lot()),
      E = (this.E = VOIE + L.T.W / 2 + 0.1),
      V = (this.V = E + 5.2),
      uni = D.uni;
    this.g = new THREE.Group();
    this.g.position.set(fiche.x, fiche.y0, fiche.z);
    this.g.rotation.y = Math.atan2(fiche.tx, fiche.tz);
    this.jette = [];
    this.box = [];
    this.sols = [];
    this.libres = [];
    this.o = { 1: 0, [-1]: 0 };
    this.cotes = uni ? [1] : [1, -1];
    this.vm = uni ? 0.1 : -V;
    this.sorties = [];
    const acc = L.c,
      P: number[] = (this.P = []);
    for (const k of [-1, 1]) for (const p of L.T.P) P.push(k * (L.T.Lc / 2 + p));
    const obstacle = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) =>
        this.box.push([u0, u1, v0, v1, y0, y1]),
      /** Sol horizontal. */
      plat = (u0: number, u1: number, v0: number, v1: number, y: number) =>
        this.sols.push([u0, u1, v0, v1, y, y]),
      /** Sol incliné, de ya (en u0) à yb (en u1). */
      pente = (u0: number, u1: number, v0: number, v1: number, ya: number, yb: number) =>
        this.sols.push([u0, u1, v0, v1, ya, yb]);
    this.plein = obstacle;
    const rep = D.tranchee,
      sol = carrelage(rep ? '#cdb594' : D.mur == 'grotte' ? '#b9aa98' : '#c9c7c2'),
      PH = 2.15;
    for (const s of this.cotes) {
      const r = (a: number, b: number): Paire => (s > 0 ? [a, b] : [-b, -a]),
        W0 = V - 2.2,
        W1 = V - 0.2;
      this.escalier = [W0, W1];
      poseQuai({ air, B, sol, r, E, W0, V, plat, rep, P });
      portesPalieres({ station: this, P, B, r, E, PH, rep, obstacle, acc, s });
      // bancs, corbeilles
      for (const u of [-23, 22, ...(air ? [-4, 4] : [])]) {
        B.b(u - 0.9, u + 0.9, ...r(V - 0.75, V - 0.25), 0.4, 0.5, '#b07a48', B.p, 1)
          .b(u - 0.7, u - 0.6, ...r(V - 0.7, V - 0.3), 0, 0.4, '#555b62')
          .b(u + 0.6, u + 0.7, ...r(V - 0.7, V - 0.3), 0, 0.4, '#555b62');
        obstacle(u - 0.9, u + 0.9, ...r(V - 0.8, V), 0, 0.5);
      }
      escaliers({ station: this, air, B, r, W0, W1, pente, V, s, obstacle });
      if (air) {
        obstacle(-LQ, LQ, ...r(V, V + 0.2), 0, 2.6);
        continue;
      }
      mursDuQuai({ station: this, D, B, s, V, r });
    }
    if (air) this.dessus(B, D, L, E, V);
    else this.dessous(B, D, L, E, V, rep ? carrelage('#e4e0d6') : sol, obstacle, plat, pente);
    nomsEtEcrans({ station: this, fiche, L, air, V, D, uni, E, B });
    B.monte(this.g, air, !air);
    if (!air) for (const [, , m] of this.vantaux || []) m.material = sousTerre(m.material);
    if (!air) {
      const o = new THREE.Mesh(
        new THREE.BoxGeometry(2 * V + 0.6, 0.1, 2 * LQ + 0.6).translate(0, this.HC + 0.26, 0),
        matGris,
      );
      o.castShadow = true;
      this.g.add(o);
    }
    this.g.updateMatrixWorld(true);
  }
  /** Ville → station : [u, v]. */
  loc(x: number, z: number): Point {
    const q = this.q,
      dx = x - q.x,
      dz = z - q.z;
    return [dx * q.tx + dz * q.tz, dx * -q.tz + dz * q.tx];
  }
  /** Station → ville : [x, z]. */
  glo(u: number, v: number): Point {
    const q = this.q;
    return [q.x + q.tx * u - q.tz * v, q.z + q.tz * u + q.tx * v];
  }
  // sol sous les pieds, au plus haut sans dépasser une marche
  sol(u: number, v: number, y: number) {
    let b = this.q.air ? -HV : null,
      R = 0;
    for (const s of this.sols) {
      if (u < s[0] - 0.02 || u > s[1] + 0.02 || v < s[2] - 0.02 || v > s[3] + 0.02) continue;
      const t =
          s[6] !== undefined ? (s[6] > 0 ? v - s[2] : s[3] - v) / (s[3] - s[2]) : (u - s[0]) / (s[1] - s[0]),
        h = entre(s[4], s[5], borne(t, 0, 1));
      if (h <= y + 0.62 && (b === null || h > b)) {
        b = h;
        R = s.roule || 0;
      }
    }
    this.mecanique = R;
    return b;
  }
  /** Est-on devant une porte ouverte du quai s ? */
  portes(cote: number, u: number) {
    return this.o[cote] > 0.6 && this.P.some((p) => Math.abs(u - p) < 0.52);
  }
  /** Écarte un voyageur des obstacles, et de la voie quand les portes sont fermées. */
  pousse(voyageur: any, y: number, rayon: number = 0.3) {
    for (const [u0, u1, v0, v1, y0, y1] of this.box) {
      if (y > y1 - 0.05 || y + 1.6 < y0) continue;
      const cu = borne(voyageur.u, u0, u1),
        cv = borne(voyageur.v, v0, v1),
        du = voyageur.u - cu,
        dv = voyageur.v - cv,
        d = Math.hypot(du, dv);
      if (d >= rayon) continue;
      if (d > 1e-4) {
        voyageur.u = cu + (du / d) * rayon;
        voyageur.v = cv + (dv / d) * rayon;
      } else {
        const a = [voyageur.u - u0, u1 - voyageur.u, voyageur.v - v0, v1 - voyageur.v],
          m = a.indexOf(Math.min(...a));
        if (m == 0) voyageur.u = u0 - rayon;
        else if (m == 1) voyageur.u = u1 + rayon;
        else if (m == 2) voyageur.v = v0 - rayon;
        else voyageur.v = v1 + rayon;
      }
    }
    for (const s of this.cotes)
      if (Math.abs(y) < 0.8 && !this.portes(s, voyageur.u)) {
        const a = s * voyageur.v;
        if (a < this.E + 0.38 && a > this.E - 0.6) voyageur.v = s * (this.E + 0.38);
      }
  }
  // distance libre pour la caméra
  /**
   * depart : départ [u, v, y] ; direction : direction. On coupe le trait par chaque boîte, axe après axe.
   */
  rayon(depart: number[], direction: number[], max: number): number {
    let libre = max;
    const B = this.box,
      k = Math.sign(depart[1]);
    if (
      this.cotes.includes(k) &&
      k * depart[1] > this.E &&
      depart[2] < 2.6 &&
      depart[2] > -0.5 &&
      k * direction[1] < -1e-4
    ) {
      const t = (this.E + 0.3 - k * depart[1]) / (k * direction[1]);
      if (depart[2] + direction[2] * t < 2.7) libre = Math.max(0.05, Math.min(libre, t));
    }
    for (const b of B) {
      let a = 0,
        z = libre;
      for (const [i, j] of [
        [0, 0],
        [1, 2],
        [2, 4],
      ]) {
        const k = [direction[0], direction[1], direction[2]][i],
          o = [depart[0], depart[1], depart[2]][i],
          lo = b[j] - 0.16,
          hi = b[j + 1] + 0.16;
        if (Math.abs(k) < 1e-6) {
          if (o < lo || o > hi) {
            a = 9e9;
            break;
          }
        } else {
          let t0 = (lo - o) / k,
            t1 = (hi - o) / k;
          if (t0 > t1) [t0, t1] = [t1, t0];
          a = Math.max(a, t0);
          z = Math.min(z, t1);
        }
      }
      if (a < z && a > 0.001) libre = Math.min(libre, a);
    }
    return libre;
  }
  /** Fait glisser les portes palières. */
  bouge(o?: any) {
    for (const [s, k, m] of this.vantaux) m.position.z = k * this.o[s] * 0.62;
    void o;
  }
  /** Rend la mémoire d'une station qu'on a quittée. */
  libere() {
    this.g.traverse((m: any) => m.isMesh && m.geometry.dispose());
    for (const j of this.jette) j.libere();
    this.jour?.dispose();
    this.ligneV?.dispose();
    this.g.removeFromParent();
  }
}

/** Ce que les étapes de Station se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageStation {
  air?: boolean;
  B?: Lot;
  sol?: any;
  r?: (a: number, b: number) => Paire;
  E?: number;
  W0?: number;
  V?: number;
  /** Sol horizontal. */
  plat?: (u0: number, u1: number, v0: number, v1: number, y: number) => number;
  rep?: any;
  P?: number[];
  station?: Station;
  PH?: 2.15;
  obstacle?: (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => number;
  acc?: string;
  s?: number;
  W1?: number;
  /** Sol incliné, de ya (en u0) à yb (en u1). */
  pente?: (u0: number, u1: number, v0: number, v1: number, ya: number, yb: number) => number;
  D?: any;
  fiche?: ArretMetro;
  L?: LigneMetro;
  uni?: any;
}

/** Le quai, son nez et la bande jaune. */
function poseQuai({ air, B, sol, r, E, W0, V, plat, rep, P }: PartageStation) {
  // quai, nez de quai et bande jaune
  if (air) {
    B.sol(sol, -LQ, LQ, ...r(E, W0), 0)
      .sol(sol, -10, 10, ...r(W0, V), 0)
      .sol(sol, -LQ, -18.6, ...r(W0, V), 0)
      .sol(sol, 18.6, LQ, ...r(W0, V), 0);
    plat(-LQ, LQ, ...r(E - 0.5, W0), 0);
    plat(-10, 10, ...r(W0, V), 0);
    plat(-LQ, -18.6, ...r(W0, V), 0);
    plat(18.6, LQ, ...r(W0, V), 0);
    B.b(-LQ, LQ, ...r(E, W0), -0.5, -0.02, '#a7a49e')
      .b(-10, 10, ...r(W0, V), -0.5, -0.02, '#a7a49e')
      .b(-LQ, -18.6, ...r(W0, V), -0.5, -0.02, '#a7a49e')
      .b(18.6, LQ, ...r(W0, V), -0.5, -0.02, '#a7a49e');
  } else {
    B.sol(sol, -LQ, LQ, ...r(E, V), 0);
    plat(-LQ, LQ, ...r(E - 0.5, V), 0);
  }
  B.b(-LQ, LQ, ...r(E - 0.04, E + 0.02), -1.05, 0, '#77736d');
  if (rep) for (const p of P) B.b(p - 0.95, p + 0.95, ...r(E + 0.16, E + 1.5), 0, 0.012, '#75695c');
  else B.b(-LQ, LQ, ...r(E + 0.22, E + 0.42), 0, 0.012, '#ffcf3a');
  if (!rep)
    for (const p of P)
      B.b(p - 0.7, p + 0.7, ...r(E + 0.5, E + 0.56), 0, 0.013, '#fff')
        .b(p - 0.72, p - 0.66, ...r(E + 0.5, E + 1.3), 0, 0.013, '#fff')
        .b(p + 0.66, p + 0.72, ...r(E + 0.5, E + 1.3), 0, 0.013, '#fff');
}

/** Les portes palières : vitrage fixe, linteau lumineux et vantaux mobiles. */
function portesPalieres({ station, P, B, r, E, PH, rep, obstacle, acc, s }: PartageStation) {
  // portes palières : vitrage fixe entre les portes, linteau lumineux, vantaux mobiles
  const T = [-LQ, ...[...P].sort((a, b) => a - b).flatMap((p): Point => [p - 0.7, p + 0.7]), LQ];
  for (let i = 0; i < T.length; i += 2) {
    const a = T[i],
      b = T[i + 1];
    B.b(a, b, ...r(E, E + 0.05), 0, 0.16, '#8d9399', B.l).b(
      a,
      b,
      ...r(E + 0.01, E + 0.03),
      0.16,
      PH,
      '#fff',
      B.v,
    );
    for (let u = a; u <= b + 0.01; u += (b - a) / Math.max(1, Math.round((b - a) / 1.6)))
      rep
        ? B.b(u - 0.09, u + 0.09, ...r(E - 0.02, E + 0.11), 0, PH, '#eeece6', B.l)
        : B.b(u - 0.03, u + 0.03, ...r(E - 0.01, E + 0.07), 0, PH, '#8d9399', B.l);
    obstacle(a, b, ...r(E - 0.05, E + 0.08), -1, PH + 0.3);
  }
  if (rep) B.b(-LQ, LQ, ...r(E - 0.06, E + 0.14), PH, HH - 0.36, '#f0eee8', B.l);
  else
    B.b(-LQ, LQ, ...r(E - 0.06, E + 0.14), PH, PH + 0.34, '#3a3e45', B.l).b(
      -LQ,
      LQ,
      ...r(E + 0.14, E + 0.15),
      PH + 0.04,
      PH + 0.09,
      acc,
      B.e,
    );
  const cadre = rep ? '#5a544c' : '#aeb4ba';
  station.vantaux ||= [];
  for (const k of [-1, 1]) {
    const X = new Lot();
    for (const p of P) {
      const a = k < 0 ? p - 0.7 : p,
        b = k < 0 ? p : p + 0.7;
      X.b(a, a + 0.06, ...r(E - 0.02, E + 0.03), 0, PH, cadre)
        .b(b - 0.06, b, ...r(E - 0.02, E + 0.03), 0, PH, cadre)
        .b(a, b, ...r(E - 0.02, E + 0.03), 0, 0.2, cadre)
        .b(a, b, ...r(E - 0.02, E + 0.03), PH - 0.12, PH, cadre)
        .b(a + 0.06, b - 0.06, ...r(E, E + 0.015), 0.2, PH - 0.12, '#7fa0ac');
    }
    const m = new THREE.Mesh(mergeGeometries(X.p), lisse);
    station.g.add(m);
    station.vantaux.push([s, k, m]);
  }
}

/** Les escaliers : fixe d'un côté, mécanique de l'autre. */
function escaliers({ station, air, B, r, W0, W1, pente, V, s, obstacle }: PartageStation) {
  // escaliers : fixe d'un côté, mécanique de l'autre
  const yh = air ? -HV : HH,
    n = 28;
  for (const k of [1, -1]) {
    const u = (t: number) => k * (10 + 8.6 * t),
      y = (t: number) => (air ? -HV * t : HH * (1 - t));
    for (let i = 0; i < n; i++) {
      const a = u(i / n),
        b = u((i + 1) / n),
        ys = y((i + (air ? 1 : 0)) / n) - (air ? 0 : HH / n) + (air ? HV / n : HH / n) * 0.0;
      B.b(
        Math.min(a, b),
        Math.max(a, b),
        ...r(W0 + 0.08, W1),
        Math.max(air ? -HV : 0, ys - 0.3),
        ys + (air ? 0 : HH / n) * 0.5,
        k > 0 ? (i % 2 ? '#cdc9c0' : '#c2beb5') : i % 2 ? '#5b6168' : '#4b5157',
      );
    }
    pente(Math.min(u(0), u(1)), Math.max(u(0), u(1)), ...r(W0, V), k > 0 ? y(0) : y(1), k > 0 ? y(1) : y(0));
    station.sols.at(-1).roule = k < 0 ? 1 : 0;
    for (const vv of [W0 + 0.03, W1])
      for (let i = 0; i < 7; i++) {
        const a = u(i / 7),
          b = u((i + 1) / 7),
          m = (i + 0.5) / 7,
          h = y(m);
        if (!(vv > W0 + 0.1 && !air))
          B.b(Math.min(a, b), Math.max(a, b), ...r(vv - 0.02, vv + 0.02), h - 0.35, h + 1, '#fff', B.v);
        const g = new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(8.6 / 7, HH / 7) + 0.02, 8)
          .rotateX(Math.PI / 2 + Math.atan2(y((i + 1) / 7) - y(i / 7), b - a) * -1 * 1)
          .translate(-(s * vv), h + 1.02, (a + b) / 2);
        B.l.push(colorie(g, k > 0 ? '#d8dadc' : '#1d1f22'));
      }
    const lo = Math.min(u(0), u(1)),
      hi = Math.max(u(0), u(1));
    if (air) {
      obstacle(lo, hi, ...r(W0 - 0.06, W0 + 0.04), -HV, 1.05);
      obstacle(k > 0 ? 18.55 : -18.65, k > 0 ? 18.65 : -18.55, ...r(W0, V), -0.6, 1.05);
      B.b(k > 0 ? 18.55 : -18.65, k > 0 ? 18.65 : -18.55, ...r(W0, V), 0, 1.05, '#fff', B.v);
      obstacle(lo, hi, ...r(V - 0.12, V + 0.1), -HV, 1.1);
    } else {
      obstacle(lo, hi, ...r(W0 - 0.06, W0 + 0.04), 0, HH + 1);
      obstacle(k > 0 ? 13.2 : -13.3, k > 0 ? 13.3 : -13.2, ...r(W0, V), 0, 2.4);
      B.b(k > 0 ? 13.2 : -13.3, k > 0 ? 13.3 : -13.2, ...r(W0, V), 0, 2.7, '#8e8a84');
    }
  }
}

/** Le mur derrière le quai, bas et haut. */
function mursDuQuai({ station, D, B, s, V, r }: PartageStation) {
  // murs, bas et haut
  const mb = matiere(D.mur, D.c),
    mh = matiere(D.haut, D.c),
    relief: Record<string, number> = { froisse: 0.28, or: 0.28, grotte: 0.75 },
    HC = (station.HC = D.haute ? 8.9 : 8.6);
  const zb = relief[D.mur] || 0,
    zh = relief[D.haut] || 0;
  B.mur(mb, -LQ, s * V, LQ, s * V, 0, HH - 0.4, zb * -s);
  if (zb > 0.3) B.b(-LQ, LQ, ...r(V, V + 0.2), 0, HH, '#7a614a');
}

/** Les panneaux au nom de la station et les écrans des prochains passages. */
function nomsEtEcrans({ station, fiche, L, air, V, D, uni, E, B }: PartageStation) {
  // noms et écrans
  const nom = panneau(
    1024,
    160,
    '#1d2430',
    [[fiche.n.replace(/ - /g, ' – '), 84, '#fff', 84, 560, 'center', 800, 820]],
    { apres: (g: any) => rond(g, 80, 80, 54, L.c, L.n) },
  );
  station.jette.push(nom);
  for (const s of station.cotes) {
    const y = air ? 2.35 : 2.6,
      v = s * (V - (air ? 0.12 : D.mur == 'grotte' ? 0.55 : 0.34));
    for (const u of air ? [-6, 6] : [-21.5, 0, 21.5])
      station.B.pan(nom.m, 4.2, 0.66, u, v, y, s > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  station.ecrans = [];
  const der = L.st.at(-1),
    pre = L.st[0];
  for (const s of station.cotes) {
    const e = panneau(768, 288, '#101418', [], { sombre: 1 });
    station.jette.push(e);
    const dir = s > 0 ? 1 : -1;
    station.ecrans.push({
      e,
      dir: uni ? (fiche.i ? -1 : 1) : dir,
      vers: uni || dir > 0 ? (fiche.i == L.st.length - 1 ? null : der.n) : fiche.i == 0 ? null : pre.n,
    });
    for (const u of [-14, 14])
      for (const f of [0, Math.PI])
        station.B.pan(e.m, 2.1, 0.79, u + (f ? -0.05 : 0.05), s * (E + 1.75), 2.72, f);
    for (const u of [-14, 14])
      B.b(u - 0.045, u + 0.045, s * (E + 1.75) - 1.08, s * (E + 1.75) + 1.08, 2.3, 3.14, '#23272d', B.l).b(
        u - 0.02,
        u + 0.02,
        s * (E + 1.75) - 0.02,
        s * (E + 1.75) + 0.02,
        3.14,
        air ? 3.6 : u && Math.abs(u) < 10 ? HH : 5.4,
        '#555',
      );
  }
}

/** Méthodes rangées dans les fichiers voisins. */
export interface Station extends QuaisStation, SallesStation {}

// Les méthodes rangées dans les fichiers voisins rejoignent la classe.
Object.assign(Station.prototype, quais, salles);
