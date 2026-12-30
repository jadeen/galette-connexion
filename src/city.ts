/**
 * Construit Rennes en 3D à partir du plan OpenStreetMap.
 *
 * Le principe : le plan donne, pour chaque bâtiment, son contour au sol, sa famille et son nombre
 * d'étages. Ce fichier en déduit des murs, une corniche, un toit, puis dessine rues, parcs et quais.
 *
 * Trois idées reviennent partout :
 * - on n'envoie jamais un objet à la fois à la carte graphique : tous les triangles d'une même matière
 *   et d'un même secteur sont versés dans un seul grand sac (Sac), ce qui divise le travail par cent ;
 * - les murs, rues et contours sont rangés dans des grilles, pour ne regarder que ce qui est proche ;
 * - la ville arrive par secteurs, au fil de la marche : cette partie est dans quartiers.ts.
 *
 * Repère : x vers l'est, z vers le sud, en mètres.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, SHOPS, ROOF, mk, tex, toon } from './textures.js';
import { Relief } from './relief.js';
import { boiteArrondie } from './geo.js';
import { niveau, PETIT } from './qualite.js';
import { prepare, berge, parapet, chezyBuild, chezyLife } from './chezy.js';
import { FOSSES, fosse, perce, degage } from './tranchee.js';
import { prepareRepublique, republique, republiqueLife } from './republique.js';
import { customOf, monuments, placesLife, hallAt } from './places.js';
import { Quartiers, TQ, delta } from './quartiers.js';
import { marque, gareEtStade } from './gare.js';
import type {
  Batiment,
  Couleur,
  Graphe,
  Hasard,
  Matiere,
  Matieres,
  Noeud,
  Pinceau,
  Plan,
  Point,
  Point3,
  Rue,
  Segment,
  Teinte,
  Toile,
} from './types.js';

/** Côté d'un sac de triangles, en mètres. Plus petit sur téléphone, où la mémoire est comptée. */
const SECTEUR = PETIT ? TQ / 2 : TQ,
  /** Côté d'une case des grilles de collision, en mètres. */
  CASE = 12;
const BLANC = [1, 1, 1],
  vec2 = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y);
/** Transforme une suite x, z, x, z… en liste de points [x, z]. */
export const pair = (plat: number[]): Point[] => {
  const points: Point[] = [];
  for (let i = 0; i < plat.length; i += 2) points.push([plat[i], plat[i + 1]]);
  return points;
};
/**
 * Le point (x, z) est-il à l'intérieur du contour ?
 * On tire un trait vers l'infini : s'il traverse le contour un nombre impair de fois, le point est dedans.
 */
export const inside = (x: number, z: number, contour: Point[]): boolean => {
  let dedans = false;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const a = contour[i],
      b = contour[j];
    if (a[1] > z != b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) dedans = !dedans;
  }
  return dedans;
};

/** Sac de triangles : tout ce qui partage une matière et un secteur est dessiné en une seule fois. */
class Sac {
  /** Positions : x, y, z de chaque sommet. */
  p: number[];
  /** Normales : la direction vers laquelle regarde la surface, pour la lumière. */
  n: number[];
  /** Place de chaque sommet dans l'image de la texture. */
  u: number[];
  /** Teinte de chaque sommet. */
  c: number[];
  /** Triangles : trois numéros de sommets à la fois. */
  i: number[];

  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  /** Ajoute un sommet et renvoie son numéro. */
  v(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    c: Teinte,
  ): number {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.u.push(u, v);
    this.c.push(c[0], c[1], c[2]);
    return this.p.length / 3 - 1;
  }
  /** Transforme le sac en forme que Three.js sait dessiner. */
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}
/** Couleur CSS → teinte, éclaircie ou assombrie par k. */
const lin = (couleur: Couleur, force: number = 1): Teinte => {
  const c = new THREE.Color(couleur);
  return [c.r * force, c.g * force, c.b * force];
};
/** Teintes possibles des façades, par famille de bâtiment. */
const PALETTES: Record<string, Couleur[]> = {
  timber: ['#ffffff', '#fff2e0', '#ffe9cf'],
  stone: ['#ffffff', '#fff0d0', '#ffe3c4', '#f2ecff'],
  plaster: ['#ffffff', '#ffd08a', '#ffb8a0', '#c8ecd2', '#ffe98f', '#bfe0ff', '#ffc4d4', '#e2d0ff'],
  brick: ['#ffffff', '#ffd9c4', '#ffc0b0'],
  modern: ['#ffffff', '#ffe9c4', '#cfeef4', '#ffd9d0'],
  grand: ['#ffffff'],
  church: ['#ffffff', '#fff0dc'],
};

/** Ce que quartiers.ts ajoute à la ville, et dont la construction a besoin. */
export interface Ville {
  tuile(x: number, z: number): any;
  ici(x: number, z: number): any;
  decouper(): void;
  secteurs(plan: any): void;
  installe(secteur: any, contenu: any): any;
  dispo(carre: any): any;
  autour(x: number, z: number): void;
  avance(x: number, z: number, ms?: number): void;
  mailles(objet: any): void;
  blocsVus(): any;
  poser(carre: any): void;
  auParc(x: number, z: number): any;
  /** Carrés à construire, dans l'ordre ; et nombre de carrés déjà changés. */
  file: any[];
  neufs: number;
  sect: Map<string, any>;
}

/** La ville : ce qui est construit, et tout ce qu'on peut lui demander (mur ? eau ? quelle rue ?). */
export class Ville {
  /** Plan de la ville, tel que lu dans les données. */
  D: Plan;
  M: Matieres;
  scene: THREE.Scene;
  group: THREE.Group;
  /** Sacs de triangles du décor permanent, par « secteur|matière ». */
  chunks: Map<string, Sac>;
  segs: Segment[];
  /** Obstacles droits, obstacles ronds, bâtiments et rues, rangés par case pour les retrouver vite. */
  grid: Map<number, Segment[]> & { pas?: number };
  circ: Map<number, any[]>;
  bgrid: Map<number, any[]>;
  rgrid: Map<number, Segment[]> & { pas?: number };
  R: Hasard;
  relief: Relief;
  /** Plans d'eau, avec leur boîte englobante, et cases où il y en a. */
  waterP: any[];
  eau: Set<number>;
  /** Matières qui s'allument la nuit (fenêtres, vitrines). */
  nightMats: Matiere[];
  /** Carrés de la ville et carrés construits en ce moment. */
  tuiles: Map<number, any>;
  actifs: Set<any>;
  /** Objets toujours affichés, et carré en cours de construction. */
  fixes: any[];
  cur: any;
  /** Réverbères, et leur grille. */
  lamps: any[];
  lgrid: Map<number, any[]>;
  dans: typeof inside;
  /** Voies ferrées. */
  voies: Point[][];
  /** Secteur auquel appartiennent les obstacles que l'on ajoute. */
  qs: string | null;
  /** Murs qui portent une vitrine, repérés par leur premier point. */
  shopEdges: Set<string>;
  terr: any[];
  restes: any[];
  /** Dernière position prise en compte pour l'affichage. */
  vu: any;
  /** Réseaux de rues des voitures et des piétons. */
  car: Graphe;
  ped: Graphe;
  /** Repères utiles à l'histoire. */
  cath: { x: number; z: number };
  parl: { x: number; z: number };
  /** Hauteur de chaque couche du sol. */
  ly: Record<string, number>;
  /** Espaces verts : sans jardin possible, très grands, parcs. */
  sansJardin: any[];
  grands: any[];
  parks: any[];
  /** Modèles partagés par toutes les copies : arbres, mobilier, parasols. */
  ombre: any;
  arbre: any;
  meubles: Record<string, any[]>;
  parasols: any[];
  pied: any[];
  /** Carte de toute la ville, et son échelle. */
  mk: number;
  mapc: Toile;
  /** Halles, marché, galeries couvertes et arbres en boule, remplis par places.ts et republique.ts. */
  halls: any[];
  folk: any[];
  abris: number[][];
  boules: any[];
  near2water: (ou: any) => boolean;

  /** D : plan de la ville (data) ; M : matières ; scene : monde Three.js. */
  constructor(D: any, M: Matieres, scene: THREE.Scene) {
    this.D = D;
    this.M = M;
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.chunks = new Map();
    this.segs = [];
    this.grid = new Map();
    this.circ = new Map();
    this.bgrid = new Map();
    this.R = rng(29);
    this.relief = new Relief(this.group);
    this.waterP = D.water.map((p: any[]) => p.map(delta));
    for (const p of this.waterP) {
      const X = p[0].map((q: any[]) => q[0]),
        Z = p[0].map((q: any[]) => q[1]);
      p.bb = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
    }
    this.nightMats = [];
    this.tuiles = new Map();
    this.actifs = new Set();
    this.fixes = [];
    this.cur = null;
    this.lamps = [];
    this.lgrid = new Map();
    this.dans = inside;
    this.voies = D.rails.map(delta);
    D.b = [];
    this.qs = null;
    this.shopEdges = new Set();
    this.terr = [];
    this.secteurs(D);
  }
  /** Sac de triangles du secteur contenant (x, z), pour la matière m. */
  buf(x: number, z: number, matiere: string): Sac {
    const cle = Math.floor(x / SECTEUR) + '_' + Math.floor(z / SECTEUR) + '|' + matiere,
      sacs = this.cur?.chunks || this.chunks;
    let sac = sacs.get(cle);
    if (!sac) sacs.set(cle, (sac = new Sac()));
    return sac;
  }
  /** Ajoute un obstacle droit de A vers B, rangé dans toutes les cases qu'il traverse. */
  addSeg(ax: number, az: number, bx: number, bz: number, h?: number, kind: number = 0): Segment {
    const obstacle = { ax, az, bx, bz, h, kind, q: this.qs },
      longueur = Math.hypot(bx - ax, bz - az),
      pas = this.grid.pas || 12,
      etapes = Math.ceil(longueur / 0.5) || 1;
    let derniere = null;
    for (let i = 0; i <= etapes; i++) {
      const x = ax + ((bx - ax) * i) / etapes,
        z = az + ((bz - az) * i) / etapes,
        numeroCase = Math.floor(x / pas) * 10007 + Math.floor(z / pas);
      if (numeroCase != derniere) {
        derniere = numeroCase;
        if (!this.grid.has(numeroCase)) this.grid.set(numeroCase, []);
        this.grid.get(numeroCase).push(obstacle);
      }
    }
    return obstacle;
  }
  /** Ajoute un obstacle rond (tronc, poteau, colonne). */
  addCirc(x: number, z: number, r: number): void {
    const k = Math.floor(x / CASE) * 10007 + Math.floor(z / CASE);
    if (!this.circ.has(k)) this.circ.set(k, []);
    this.circ.get(k).push([x, z, r, this.qs]);
  }
  /** Appelle fn pour chaque élément d'une grille situé à moins de r du point. */
  near(
    grille: Map<number, any[]> & { pas?: number },
    x: number,
    z: number,
    rayon: number,
    action: (s: any) => void,
  ): void {
    const G = grille.pas || 12;
    for (let i = Math.floor((x - rayon) / G); i <= Math.floor((x + rayon) / G); i++)
      for (let j = Math.floor((z - rayon) / G); j <= Math.floor((z + rayon) / G); j++) {
        const contenu = grille.get(i * 10007 + j);
        if (contenu) for (const element of contenu) action(element);
      }
  }
  // repousse un cercle hors des murs ; renvoie le vecteur normal du choc
  /**
   * Repousse hors des murs un cercle de rayon r, posé en o. Modifie o, et dit s'il a touché quelque chose.
   * y : hauteur des pieds, pour passer au-dessus des obstacles bas.
   */
  push(o: any, r: number, y: number = 0): any {
    let hit = null;
    for (let it = 0; it < 2; it++) {
      this.near(this.grid, o.x, o.z, r + 1, (s) => {
        if (y > s.h || (s.seuil && o.trou)) return;
        const dx = s.bx - s.ax,
          dz = s.bz - s.az,
          l = dx * dx + dz * dz;
        let t = l ? ((o.x - s.ax) * dx + (o.z - s.az) * dz) / l : 0;
        t = Math.max(0, Math.min(1, t));
        const px = o.x - s.ax - t * dx,
          pz = o.z - s.az - t * dz,
          d = Math.hypot(px, pz);
        if (d < r && d > 1e-5) {
          o.x += (px / d) * (r - d);
          o.z += (pz / d) * (r - d);
          hit = [px / d, pz / d];
        }
      });
      this.near(this.circ, o.x, o.z, r + 2, (c) => {
        const px = o.x - c[0],
          pz = o.z - c[1],
          d = Math.hypot(px, pz),
          q = r + c[2];
        if (d < q && d > 1e-5) {
          o.x += (px / d) * (q - d);
          o.z += (pz / d) * (q - d);
          hit = [px / d, pz / d];
        }
      });
    }
    return hit;
  }
  // distance libre le long d'un rayon horizontal
  /**
   * Distance libre depuis (x, z) dans la direction (dx, dz), au plus max.
   * Sert à rapprocher la caméra quand un mur la gêne. y0 : hauteur de départ ; dy : pente du regard.
   */
  ray(x: number, z: number, dx: number, dz: number, max: number, y0: number = 1.6, dy: number = 0): number {
    let best = max;
    const seen = new Set();
    for (let t = 0; t <= max + CASE; t += CASE / 2)
      this.near(this.grid, x + dx * t, z + dz * t, CASE / 4, (s) => {
        if (seen.has(s) || s.kind) return;
        seen.add(s);
        const ex = s.bx - s.ax,
          ez = s.bz - s.az,
          den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-6) return;
        const qx = s.ax - x,
          qz = s.az - z,
          u = (qx * ez - qz * ex) / den,
          w = (qx * dz - qz * dx) / den;
        if (u > 0 && u < best && w >= 0 && w <= 1 && y0 + dy * u < s.h) best = u;
      });
    return best;
  }
  /** Le point est-il dans un bâtiment (cours intérieures exclues) ? */
  inBuilding(x: number, z: number): boolean {
    const l = this.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40));
    return !!l && l.some((b) => inside(x, z, b.r) && !b.h.some((h: Point[]) => inside(x, z, h)));
  }
  /** Le point est-il dans l'eau, ailleurs que sur un pont ? */
  inWater(x: number, z: number): boolean {
    if (!this.eau.has(Math.floor(x / TQ) * 1000 + Math.floor(z / TQ))) return false;
    for (const p of this.waterP)
      if (
        x > p.bb[0] &&
        x < p.bb[2] &&
        z > p.bb[1] &&
        z < p.bb[3] &&
        inside(x, z, p[0]) &&
        !p.slice(1).some((h: Point[]) => inside(x, z, h))
      )
        return !this.onRoad(x, z, 1.4, 1);
    return false;
  }
  /** Le point est-il sur une rue, à pad mètres près ? Avec br, ne regarde que les ponts. */
  onRoad(x: number, z: number, marge: number, pont?: any): boolean {
    let oui = false;
    this.near(this.rgrid, x, z, 12, (s) => {
      if (!oui && (!pont || s.b) && this.sd(x, z, s) < s.w / 2 + marge) oui = true;
    });
    return oui;
  }
  /** Distance du point (x, z) au segment s. */
  sd(x: number, z: number, s: { ax: number; az: number; bx: number; bz: number }): number {
    const dx = s.bx - s.ax,
      dz = s.bz - s.az,
      carre = dx * dx + dz * dz;
    let t = carre ? ((x - s.ax) * dx + (z - s.az) * dz) / carre : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(x - s.ax - t * dx, z - s.az - t * dz);
  }
  /** Nom de la rue la plus proche, ou null. */
  street(x: number, z: number): string | null {
    if (hallAt(this as any as City, x, z)) return 'Halles Martenot';
    let meilleure = 40,
      nom = null;
    this.near(this.rgrid, x, z, 30, (s) => {
      if (!s.n) return;
      const d = this.sd(x, z, s);
      if (d < meilleure) {
        meilleure = d;
        nom = s.n;
      }
    });
    return nom;
  }
  /** Cherche en spirale, autour de (x, z), un endroit où l'on peut poser quelqu'un. */
  free(x: number, z: number, rayon: number = 1.2): any {
    this.autour(x, z);
    for (let k = 0; k < 400; k++) {
      const angle = k * 2.4,
        ecart = Math.sqrt(k) * 1.6,
        X = x + Math.cos(angle) * ecart,
        Z = z + Math.sin(angle) * ecart;
      if (this.inBuilding(X, Z) || this.inWater(X, Z) || fosse(X, Z, 0.6)) continue;
      const essai = { x: X, z: Z };
      if (!this.push(essai, rayon)) return essai;
    }
    return { x, z };
  }

  /**
   * Construit la ville au démarrage, en rendant la main au navigateur entre deux étapes.
   * avancement : fonction qui avance la barre (0 à 1) ; x0, z0 : point de départ ; depart : premiers secteurs.
   */
  async build(avancement: (part: number) => void, x0: number, z0: number, depart: any) {
    const D = this.D,
      canal = new MessageChannel(),
      souffle = () =>
        new Promise((r) => {
          canal.port1.onmessage = r;
          canal.port2.postMessage(0);
        }); // pas de minuterie : un onglet caché les ralentit
    for (const k in depart) D.b.push(...depart[k].b);
    this.index();
    this.graphs();
    avancement(0.1);
    await souffle();
    this.decouper();
    for (const k in depart)
      for (const _ of this.installe(Object.assign(this.sect.get(k), { fixe: 1 }), depart[k]));
    this.devantures(this.restes, {});
    this.couches();
    this.modeles();
    this.socle();
    avancement(0.2);
    await souffle();
    for (const g of D.green) g.p = null;
    D.water = D.ground = D.rails = null;

    // Le plan brut ne sert plus : la mémoire est rendue. Puis viennent les bâtiments remarquables.
    this.landmarks();
    gareEtStade(this as any as City);
    chezyBuild(this as any as City);
    avancement(0.3);
    await souffle();

    // Les carrés du centre historique restent toujours en place.
    for (const t of this.tuiles.values())
      if (Math.hypot(t.x + TQ / 2 + 180, t.z + TQ / 2 + 120) < 420) {
        this.autour(t.x, t.z);
        this.poser(t);
      }
    placesLife(this as any as City);
    chezyLife(this as any as City);
    republiqueLife(this as any as City);
    for (const [k, b] of this.chunks) this.maille(k, b);
    this.chunks.clear();
    avancement(0.4);
    await souffle();
    this.nightMats = Object.values(this.M).filter((m) => m.emissiveMap);
    this.map();

    // Autour du joueur, tout doit être construit avant de lui donner la main.
    let n = 0;
    do {
      this.avance(x0, z0, 40);
      n ||= this.file.length;
      avancement(1 - (0.6 * this.file.length) / (n || 1));
      await souffle();
    } while (this.file.some((e) => this.dispo(e[1])));
  }
  /** Hauteur des murs d'un bâtiment, d'après sa famille et ses étages. */
  haut(batiment: Batiment): number {
    const famille = batiment.k,
      grand = famille == 'grand',
      eglise = famille == 'church',
      surMesure = customOf(batiment);
    return surMesure
      ? surMesure.H
      : eglise
        ? 5 + batiment.l * 2.4
        : (grand ? 0 : 3.7) + (grand ? Math.max(2, Math.min(batiment.l, 3)) * 5 : (batiment.l - 1) * 3) + 0.3;
  }
  /** Transforme un sac de triangles en objet de la scène. cle : « secteur|matière ». */
  maille(cle: string, sac: Sac) {
    const matiere = cle.split('|')[1],
      objet = new THREE.Mesh(sac.geo(), this.M[matiere]),
      auSol = matiere[0] == '_';
    objet.receiveShadow = true;
    objet.castShadow = !auSol && matiere != 'rail' && matiere != 'verriere';
    objet.matrixAutoUpdate = false;
    objet.geometry.computeBoundingSphere();

    // Une fois la forme copiée dans la carte graphique, on libère la mémoire de l'ordinateur.
    for (const a of [...Object.values(objet.geometry.attributes), objet.geometry.index])
      (a as THREE.BufferAttribute).onUpload(function (this: any) {
        this.array = null;
      });
    this.mailles(objet);
  }
  // ne montre que ce qui porte jusqu'à l'œil, et simplifie les arbres lointains
  cadre(x: number, z: number) {
    const reglage = niveau(),
      avant = this.vu;
    if (avant && avant[2] == reglage && Math.hypot(avant[0] - x, avant[1] - z) < 6) return;
    this.vu = [x, z, reglage];
    for (const b of this.blocsVus()) {
      const distance = Math.hypot(b.x - x, b.z - z) - b.r;
      b.m.visible = distance < (b.objet ? reglage.objets : reglage.vue);
      const l = b.m.userData.arbre;
      if (l) b.m.geometry = l[distance < reglage.arbres && reglage.arbres ? 0 : 1];
    }
  }
  /** Prépare le plan : contours, rues, puis grille des rues pour retrouver vite la plus proche. */
  index() {
    for (const b of this.D.b) b.r = pair(b.o);
    for (const r of this.D.roads) {
      r.pts = delta(r.p);
      r.p = r.pts.flat();
    }
    degage(this.D.roads);
    for (const r of this.D.roads) r.p = r.pts.flat();
    prepare(this as any as City);
    prepareRepublique(this as any as City);
    for (const r of this.D.roads) r.p = null;
    this.restes = [];
    this.rgrid = new Map();
    this.rgrid.pas = 40;
    const sv = this.grid;
    this.grid = this.rgrid;
    for (const r of this.D.roads)
      for (let i = 1; i < r.pts.length; i++) {
        const s = this.addSeg(...r.pts[i - 1], ...r.pts[i], 0);
        s.w = r.w;
        s.n = r.n;
        s.b = r.b;
      }
    this.grid = sv;
  }
  // un bâtiment arrive : contour, hauteur, place dans la grille et dans son carré
  /** Un bâtiment arrive : calcule sa boîte, sa hauteur, et l'inscrit dans la grille des bâtiments. */
  contour(batiment: Batiment, secteur: any) {
    batiment.r ||= pair(batiment.o);
    batiment.hr = (batiment.h || []).map(pair);
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (const p of batiment.r) {
      x0 = Math.min(x0, p[0]);
      x1 = Math.max(x1, p[0]);
      z0 = Math.min(z0, p[1]);
      z1 = Math.max(z1, p[1]);
    }
    batiment.bb = [x0, z0, x1, z1];
    marque(batiment);
    batiment.o = batiment.h = null;
    batiment.H = this.haut(batiment);
    this.tuile((x0 + x1) / 2, (z0 + z1) / 2).b.push(batiment);
    if (customOf(batiment)?.open) return;
    const entree = { r: batiment.r, h: batiment.hr, q: secteur };
    for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++)
      for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) {
        const numeroCase = i * 10007 + j;
        if (!this.bgrid.has(numeroCase)) this.bgrid.set(numeroCase, []);
        this.bgrid.get(numeroCase).push(entree);
      }
  }
  /**
   * Fabrique les deux réseaux où l'on cherche un chemin : celui des voitures et celui des piétons.
   * Deux rues qui partagent un point y partagent un croisement ; on ne garde que la partie reliée au centre.
   */
  graphs() {
    const id = (p: number[]) => Math.round(p[0] * 10) * 262144 + Math.round(p[1] * 10),
      drive = /ary|resid|living|unclass/,
      mkG = () => ({ n: new Map() });
    this.car = mkG();
    this.ped = mkG();
    const add = (g: Graphe, i: any, p: Point): Noeud => {
      if (!g.n.has(i)) g.n.set(i, { x: p[0], z: p[1], e: [] });
      return g.n.get(i);
    };
    for (const r of this.D.roads) {
      const D = drive.test(r.k) && !r.x,
        W = !/ary$|_link|cycle|busway/.test(r.k) && !r.x;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1],
          b = r.pts[i],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 0.01) continue;
        if (D) {
          const A = add(this.car, id(a), a),
            B = add(this.car, id(b), b);
          const o = r.o || 0;
          A.e.push({ t: B, l, r, ok: o >= 0 });
          B.e.push({ t: A, l, r, ok: o <= 0 });
        }
        if (W) {
          const A = add(this.ped, id(a), a),
            B = add(this.ped, id(b), b);
          A.e.push({ t: B, l, r, ok: true });
          B.e.push({ t: A, l, r, ok: true });
        }
      }
    }
    for (const g of [this.car, this.ped]) {
      // garde la plus grande composante
      let best: any[] = [];
      const seen = new Set();
      for (const s of g.n.values()) {
        if (seen.has(s)) continue;
        const c = [s];
        seen.add(s);
        for (let i = 0; i < c.length; i++)
          for (const e of c[i].e)
            if (!seen.has(e.t)) {
              seen.add(e.t);
              c.push(e.t);
            }
        if (c.length > best.length) best = c;
      }
      g.list = best;
      g.n = null;
    }
  }
  // carrefours à une distance donnée, tirés au sort
  /**
   * Tire au sort un croisement situé entre a et b mètres du point. Sert à faire naître voitures et passants.
   */
  carrefour(graphe: Graphe, x: number, z: number, mini: number, maxi: number): Noeud {
    const S = 64;
    if (!graphe.cases) {
      graphe.cases = new Map();
      for (const n of graphe.list) {
        const k = Math.floor(n.x / S) * 10007 + Math.floor(n.z / S);
        if (!graphe.cases.has(k)) graphe.cases.set(k, []);
        graphe.cases.get(k).push(n);
      }
    }
    for (let i = 0; i < 30; i++) {
      const t = Math.random() * 6.2832,
        d = Math.sqrt(mini * mini + Math.random() * (maxi * maxi - mini * mini)),
        l = graphe.cases.get(
          Math.floor((x + Math.cos(t) * d) / S) * 10007 + Math.floor((z + Math.sin(t) * d) / S),
        );
      if (!l) continue;
      const n = l[(Math.random() * l.length) | 0],
        e = Math.hypot(n.x - x, n.z - z);
      if (e > mini && e < maxi && n.e.some((e) => e.ok)) return n;
    }
    return null;
  }
  /** Croisement le plus proche du point. */
  nearest(graphe: Graphe, x: number, z: number): Noeud {
    let b = null,
      d = 1e9;
    for (const n of graphe.list) {
      const q = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (q < d) {
        d = q;
        b = n;
      }
    }
    return b;
  }
  /**
   * Plus court chemin entre deux points, par la méthode A* (« A étoile ») : on explore d'abord les
   * croisements dont la distance déjà faite, plus la distance à vol d'oiseau restante, est la plus petite.
   * Renvoie la liste des points à suivre, ou null.
   */
  route(graphe: Graphe, x0: number, z0: number, x1: number, z1: number, sensUnique: boolean = false): any {
    const a = this.nearest(graphe, x1, z1),
      t = this.nearest(graphe, x0, z0),
      dist = new Map([[a, 0]]),
      prev = new Map(),
      heap = [[0, a]]; // recherche A* depuis l'arrivée
    /** Tas : range un croisement de sorte que le plus prometteur soit toujours en tête. */
    const pushH = (v: any) => {
        heap.push(v);
        let i = heap.length - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      /** Tas : retire le croisement le plus prometteur. */
      pop = () => {
        const r = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          let i = 0;
          for (;;) {
            let c = 2 * i + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[i][0] <= heap[c][0]) break;
            [heap[c], heap[i]] = [heap[i], heap[c]];
            i = c;
          }
        }
        return r;
      };
    const done = new Set();
    while (heap.length) {
      const [, n] = pop() as [number, Noeud];
      if (done.has(n)) continue;
      done.add(n);
      if (n == t) break;
      for (const e of n.e) {
        const d = dist.get(n) + e.l;
        if (d < (dist.get(e.t) ?? 1e9)) {
          dist.set(e.t, d);
          prev.set(e.t, n);
          pushH([d + Math.hypot(e.t.x - t.x, e.t.z - t.z), e.t]);
        }
      }
    }
    const o = [];
    let n = t;
    while (n) {
      o.push([n.x, n.z]);
      n = prev.get(n);
    }
    return o;
  }
  /**
   * Pour chaque commerce du plan, trouve le mur donnant sur la rue le plus proche et en fait une vitrine.
   * commerces : [x, z, est un bar ?] ; secteur : secteur.
   */
  devantures(commerces: any[], secteur: any) {
    secteur.vitrines = [];
    for (const [x, z, bar] of commerces) {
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
      if (mur) {
        const e = mur[0].join();
        if (!this.shopEdges.has(e)) secteur.vitrines.push(e);
        this.shopEdges.add(e);
        if (bar) this.tuile(...(mur[0] as Point)).terr.push(mur);
      }
    }
  }
  /**
   * Construit un bâtiment entier : murs, corniche, toit, lucarnes, cheminées.
   * Le hasard part de la position du bâtiment : la ville est donc la même à chaque partie.
   */
  building(batiment: Batiment) {
    const R = rng((batiment.bb[0] * 73 + batiment.bb[1] * 131) | 0),
      famille = batiment.k,
      cx = (batiment.bb[0] + batiment.bb[2]) / 2,
      cz = (batiment.bb[1] + batiment.bb[3]) / 2;
    const palette = PALETTES[famille],
      teinte = lin(palette[(R() * palette.length) | 0], 0.93 + R() * 0.12),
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
        famille == 'timber'
          ? 'timber' + ((R() * 4) | 0)
          : famille == 'plaster'
            ? 'plaster' + ((R() * 2) | 0)
            : famille,
      matiereRez = famille == 'modern' ? 'g_modern' : R() < 0.5 ? 'g_stone0' : 'g_stone1';
    const seed = (R() * 4) | 0;
    /** Monte les murs d'un contour. cour : vrai pour une cour intérieure. */
    const murs = (contour: Point[], cour: boolean) => {
      const n = contour.length,
        cotes = contour.map((a, i) => {
          const c = contour[(i + 1) % n],
            dx = c[0] - a[0],
            dz = c[1] - a[1],
            L = Math.hypot(dx, dz) || 1e-6,
            nx = dz / L,
            nz = -dx / L;
          return {
            a,
            c,
            L,
            nx,
            nz,
            free: cour || !this.inBuilding((a[0] + c[0]) / 2 + nx * 0.9, (a[1] + c[1]) / 2 + nz * 0.9),
          };
        });
      // contour décalé vers la rue, sauf du côté des murs mitoyens
      const ring = (avancee: number): Point[] =>
        contour.map((p, i): Point => {
          const e = cotes[(i + n - 1) % n],
            f = cotes[i],
            q = e.free ? avancee : 0,
            s = f.free ? avancee : 0,
            D = e.nx * f.nz - e.nz * f.nx;
          if (Math.abs(D) < 0.35) {
            const m = Math.max(q, s);
            return [p[0] + f.nx * m, p[1] + f.nz * m];
          }
          return [p[0] + (q * f.nz - s * e.nz) / D, p[1] + (s * e.nx - q * f.nx) / D];
        });

      // Les maisons à pans de bois avancent un peu plus à chaque étage : c'est l'encorbellement.
      const encorbellement = famille == 'timber' && !cour,
        hautNiveau = etages ? (hauteur - hautRez) / etages : 0,
        niveaux = encorbellement ? Array.from({ length: etages }, (_, f) => ring(0.2 + 0.17 * f)) : null;
      /** Quadrilatère : quatre coins p, une normale nn, quatre points de texture uv, une teinte c. */
      const quad = (sac: Sac, coins: Point3[], normale: Point3, uv: Point[], teinteCoin: Teinte) => {
        const s = sac.v(...coins[0], ...normale, ...uv[0], teinteCoin);
        for (let q = 1; q < 4; q++) sac.v(...coins[q], ...normale, ...uv[q], teinteCoin);
        sac.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
      };

      // Un passage par côté du contour.
      for (let i = 0; i < n; i++) {
        const { a, c, L, nx, nz, free } = cotes[i];
        if (L < 0.05 || surMesure) continue;
        const N: Point3 = [nx, 0, nz],
          rel = free && !cour;
        /**
         * Pan de mur vertical entre A et C, de y0 à y1. Les u et v disent quelle partie de la texture montrer.
         */
        const pan = (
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
        ) =>
          quad(
            this.buf(cx, cz, matiere),
            [
              [C[0], y0, C[1]],
              [A[0], y0, A[1]],
              [A[0], y1, A[1]],
              [C[0], y1, C[1]],
            ],
            N,
            [
              [u0, v0],
              [u1, v0],
              [u1, v1],
              [u0, v1],
            ],
            c1,
          );
        // volumes : la travée t part de c (à gauche vu de la rue)
        const travees = (
          matiere: string,
          A: Point,
          C: Point,
          nombre: number,
          y: number,
          haut: number,
          modele: (t: number) => number,
          rangee: number,
        ) => {
          if (!rel) return;
          for (let t = 0; t < nombre; t++) {
            const part = (t + 0.5) / nombre;
            this.relief.bay(
              matiere,
              modele(t),
              rangee,
              C[0] + (A[0] - C[0]) * part,
              y,
              C[1] + (A[1] - C[1]) * part,
              nx,
              nz,
              Math.hypot(A[0] - C[0], A[1] - C[1]) / nombre,
              haut,
              teinte,
            );
          }
        };

        // Chaînes d'angle en pierre, là où deux façades libres se rencontrent.
        const nx2 = cotes[(i + 1) % n];
        if (
          rel &&
          nx2.free &&
          L > 1.5 &&
          nx2.L > 1.5 &&
          /stone|plaster|brick/.test(famille) &&
          Math.abs(nx * nx2.nx + nz * nx2.nz) < 0.35 &&
          nx * nx2.nz - nz * nx2.nx > 0
        ) {
          this.relief.corner(c[0], 0, c[1], [nx, nz], [nx2.nx, nx2.nz], hautRez, teinte);
          for (let f = 0; f < etages; f++)
            this.relief.corner(
              c[0],
              hautRez + f * hautNiveau,
              c[1],
              [nx, nz],
              [nx2.nx, nx2.nz],
              hautNiveau,
              teinte,
            );
        }
        if (eglise) {
          const nb = L < 3.5 ? 0 : Math.max(1, Math.round(L / 6));
          pan('church', a, c, 0, hauteur, 0, nb ? nb / 2 : 0.06, 0, 1, teinteBas, teinte);
          travees('church', a, c, nb, 0, hauteur, () => 0, 0);
          continue;
        }
        const nb = L < 1.5 ? 0 : Math.max(1, Math.round(L / (grand ? 3.6 : 2.7))),
          s0 = (seed + i) % 4,
          u0 = nb ? s0 / 4 : 0,
          u1 = nb ? u0 + nb / 4 : 0.02,
          col4 = (t: number) => (s0 + t) % 4;

        // Grands édifices : une seule matière du sol au toit.
        if (grand) {
          pan('grand', a, c, 0, hauteur, u0, u1, 0, hauteur / 10, teinteBas, teinte);
          for (let f = 0; f < etages; f++) travees('grand', a, c, nb, f * 5, 5, col4, 0);
          continue;
        }

        // Rez-de-chaussée : vitrine si un commerce est là, sinon mur ordinaire.
        if (!cour && this.shopEdges.has(a.join())) {
          const ns = Math.max(1, Math.round(L / 5.4)),
            s = (R() * 8) | 0;
          pan('g_shop', a, c, 0, hautRez, s / 8, (s + ns) / 8, 0, 1, BLANC, BLANC);
          if (rel)
            for (let e = 0; e < ns; e++) {
              const w = (e + 0.5) / ns;
              this.relief.bay(
                'g_shop',
                (s + e) % 8,
                0,
                c[0] + (a[0] - c[0]) * w,
                0,
                c[1] + (a[1] - c[1]) * w,
                nx,
                nz,
                L / ns,
                hautRez,
                BLANC,
              );
            }
        } else {
          pan(matiereRez, a, c, 0, hautRez, u0, u1, 0, 1, teinteBas, teinte);
          travees(matiereRez, a, c, nb, 0, hautRez, col4, 0);
        }
        const r0 = seed % 3;

        // Étages, un par un.
        for (let f = 0; f < etages; f++) {
          const P = niveaux?.[f],
            A = P ? P[i] : a,
            C = P ? P[(i + 1) % n] : c,
            y = hautRez + f * hautNiveau,
            v = (r0 + f) / 3;
          pan(matiereEtage, A, C, y, y + hautNiveau, u0, u1, v, v + 1 / 3, teinte, teinte);
          travees(matiereEtage, A, C, nb, y, hautNiveau, col4, 2 - ((r0 + f) % 3));
          if (P && free) {
            const O = f ? niveaux[f - 1] : contour,
              A0 = O[i],
              C0 = O[(i + 1) % n];
            quad(
              this.buf(cx, cz, 'trim'),
              [
                [C0[0], y, C0[1]],
                [A0[0], y, A0[1]],
                [A[0], y, A[1]],
                [C[0], y, C[1]],
              ],
              [0, -1, 0],
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
              ],
              lin('#8a4a2c'),
            );
          }
        }
      }
      if (surMesure) return;
      // corniche et avant-toit
      const off = encorbellement
          ? 0.2 + 0.17 * (etages - 1) + 0.42
          : grand
            ? 0.85
            : famille == 'modern'
              ? 0.2
              : 0.55,
        hh = grand ? 0.8 : 0.34,
        B = this.buf(cx, cz, 'trim'),
        P = ring(off),
        TT = famille == 'timber' ? lin('#a5522e') : teinte,
        y1 = hauteur + 0.04,
        y0 = y1 - hh,
        S = this.buf(cx, cz, batiment.rv ? 'slate' : 'trim'),
        drop = batiment.rv ? 0.22 : 0;
      for (let i = 0; i < n; i++) {
        const { a: ai, c: ci, nx, nz, free } = cotes[i],
          a = P[i],
          c = P[(i + 1) % n],
          L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (L < 0.05) continue;
        quad(
          B,
          [
            [c[0], y0 - drop, c[1]],
            [a[0], y0 - drop, a[1]],
            [a[0], y1 - drop, a[1]],
            [c[0], y1 - drop, c[1]],
          ],
          [nx, 0, nz],
          [
            [0, 0],
            [L / 2, 0],
            [L / 2, 0.3],
            [0, 0.3],
          ],
          TT,
        );
        quad(
          B,
          [
            [ci[0], y0 - 0.15, ci[1]],
            [ai[0], y0 - 0.15, ai[1]],
            [a[0], y0 - drop, a[1]],
            [c[0], y0 - drop, c[1]],
          ],
          [0, -1, 0],
          [
            [0, 0],
            [L / 2, 0],
            [L / 2, 0.2],
            [0, 0.2],
          ],
          TT,
        );
        quad(
          S,
          [
            [c[0], y1 - drop, c[1]],
            [a[0], y1 - drop, a[1]],
            [ai[0], y1 + 0.06, ai[1]],
            [ci[0], y1 + 0.06, ci[1]],
          ],
          [nx * 0.3, 0.95, nz * 0.3],
          [
            [0, 0],
            [L / 4, 0],
            [L / 4, 0.2],
            [0, 0.2],
          ],
          batiment.rv ? BLANC : TT,
        );
      }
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
        let q = f.map((i) => v[i]);
        if (q.length < 3) continue;

        // Bas du pan : les sommets posés sur le mur. Il donne la direction de l'égout.
        const base = q.filter((p) => p[2] < 0.02);
        const y = (p: number[]) => hauteur + p[2] * pente;
        const e = base.length > 1 ? [base[0], base[base.length - 1]] : [q[0], q[1]];
        let ex = e[1][0] - e[0][0],
          ez = e[1][1] - e[0][1];
        const el = Math.hypot(ex, ez) || 1;
        ex /= el;
        ez /= el;
        const P = q.map((p) => new THREE.Vector3(p[0], y(p), p[1]));
        const nn = new THREE.Vector3();
        for (let i = 0; i < P.length; i++) {
          const a = P[i],
            c = P[(i + 1) % P.length];
          nn.x += (a.y - c.y) * (a.z + c.z);
          nn.y += (a.z - c.z) * (a.x + c.x);
          nn.z += (a.x - c.x) * (a.y + c.y);
        }

        // La normale est la somme des produits en croix des côtés (méthode de Newell).
        nn.normalize();
        if (nn.y < 0) nn.negate();
        if (nn.y < 0.06) {
          // pignon vertical
          const W = this.buf(cx, cz, 'trim'),
            gx = nn.x,
            gz = nn.z;
          const s = q.map((p) => W.v(p[0], y(p), p[1], gx, 0, gz, p[0] / 4, p[2] / 4, teinte));
          for (const o of [
            [0, 1, 2],
            [0, 2, 1],
          ])
            W.i.push(...o.map((i) => s[i]));
          continue;
        }
        const tri = THREE.ShapeUtils.triangulateShape(
            q.map((p) => vec2(p[0], p[1])),
            [],
          ),
          s0 = Math.hypot(1, pente);
        const s = q.map((p) =>
          B.v(p[0], y(p), p[1], nn.x, nn.y, nn.z, (p[0] * ex + p[1] * ez) / 4, (p[2] * s0) / 4, teinteToit),
        );
        for (const t of tri) {
          const [a, c, d] = t.map((i) => q[i]);
          // Signe de l'aire : tourne chaque triangle vers le ciel, sinon il serait invisible.
          const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
          const o = cr < 0 ? t : [t[0], t[2], t[1]];
          B.i.push(...o.map((i) => s[i]));
        }
        // lucarnes
        if (!eglise && base.length > 1 && el > 5 && recul > 2.6 && batiment.l > 2 && R() < 0.8) {
          const nd = Math.min(5, Math.floor(el / 4.2));
          const hx = -ez,
            hz = ex;
          const mid = q.reduce((a, p): Point => [a[0] + p[0] / q.length, a[1] + p[1] / q.length], [0, 0]);
          const sgn = (mid[0] - e[0][0]) * hx + (mid[1] - e[0][1]) * hz > 0 ? 1 : -1;
          for (let i = 0; i < nd; i++) {
            const t = ((i + 0.5) / nd) * el,
              x = e[0][0] + ex * t + hx * sgn * 0.55,
              z = e[0][1] + ez * t + hz * sgn * 0.55;
            this.dormer(
              cx,
              cz,
              x,
              z,
              hx * sgn,
              hz * sgn,
              hauteur + 0.5 * pente,
              surMesure ? surMesure.dorm : 1.05 + (grand ? 0.5 : 0),
              teinte,
            );
          }
        }
      }
      // cheminées
      const sommets = v.filter((p) => p[2] > recul * 0.7);
      if (!eglise && sommets.length)
        for (let i = 0; i < (batiment.l > 2 ? 2 : 1); i++) {
          const p = sommets[(R() * sommets.length) | 0];
          this.box(
            cx,
            cz,
            'trim',
            p[0],
            hauteur + p[2] * pente + 0.7,
            p[1],
            0.9 + R() * 0.5,
            2.3,
            0.8,
            R() * 3,
            lin('#e2734a'),
          );
          this.box(
            cx,
            cz,
            'trim',
            p[0],
            hauteur + p[2] * pente + 1.9,
            p[1],
            1.35,
            0.3,
            1.15,
            0,
            lin('#ffe6b8'),
          );
        }
    } else {
      const B = this.buf(cx, cz, 'flatroof'),
        pts = [...batiment.r, ...batiment.hr.flat()],
        tri = THREE.ShapeUtils.triangulateShape(
          batiment.r.map((p) => vec2(...p)),
          batiment.hr.map((h) => h.map((p) => vec2(...p))),
        );
      const s = pts.map((p) => B.v(p[0], hauteur - 0.25, p[1], 0, 1, 0, p[0] / 3, p[1] / 3, [1, 1, 1]));
      for (const t of tri) {
        const [a, c, d] = t.map((i) => pts[i]);
        const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
        B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => s[i]));
      }
      batiment.top = hauteur;
      if (batiment.l > 3)
        this.box(
          cx,
          cz,
          'trim',
          batiment.r[0][0] * 0.3 + cx * 0.7,
          hauteur + 0.9,
          batiment.r[0][1] * 0.3 + cz * 0.7,
          3,
          2.4,
          3,
          0,
          teinte,
        );
    }
  }
  /** Pose une lucarne (petite fenêtre de toit) tournée vers (hx, hz). */
  dormer(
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
  }
  /** Ajoute une boîte de w × h × d mètres, tournée de a radians. */
  box(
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
  }
  /** Verse une forme Three.js dans le sac du secteur (cx, cz). */
  geo(cx: number, cz: number, matiere: string, forme: THREE.BufferGeometry, teinte: Teinte) {
    const B = this.buf(cx, cz, matiere),
      p = forme.attributes.position,
      n = forme.attributes.normal,
      u = forme.attributes.uv,
      s = B.p.length / 3;
    for (let i = 0; i < p.count; i++)
      B.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u.getX(i), u.getY(i), teinte);
    if (forme.index) for (const i of forme.index.array) B.i.push(s + i);
    else for (let i = 0; i < p.count; i++) B.i.push(s + i);
  }
  /** Ajoute à la main ce que le plan ne dit pas : clochers, portes, colonnes, statues, fontaines. */
  landmarks() {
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
      this.cath = { x: b.bb[0] - 14, z: zc };
    }
    // Portes Mordelaises
    b = cherche(/Mordelaise/);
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
        this.addCirc(x, z, r + 0.4);
      }
    }
    // Notre-Dame-de-Bonne-Nouvelle : clocher côté place Sainte-Anne
    b = cherche(/Bonne-Nouvelle/);
    if (b) {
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
    for (const re of [
      /Saint-Sauveur/,
      /Saint-Germain/,
      /glise Saint-.tienne/,
      /Toussaints/,
      /Saint-Melaine$/,
    ]) {
      b = cherche(re);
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
  /**
   * Déclare une couche du sol. Les couches sont superposées à quelques centimètres ;
   * off leur donne une priorité, pour que la carte graphique ne les mélange pas.
   */
  layer(nom: string, matiere: string, rang: number, y: number) {
    this.M[nom] = this.M[matiere].clone();
    this.M[nom].polygonOffset = true;
    this.M[nom].polygonOffsetFactor = -rang * 0.5;
    this.M[nom].polygonOffsetUnits = -rang * 2;
    this.M[nom].vertexColors = false;
    this.ly = this.ly || {};
    this.ly[nom] = y;
  }
  /** Remplit un contour au sol, troué par holes. motif : taille du motif en mètres. */
  poly(nom: string, contour: Point[], trous: Point[][], motif: number) {
    const y = this.ly[nom],
      pts = [...contour, ...trous.flat()];
    let tri;
    try {
      tri = THREE.ShapeUtils.triangulateShape(
        contour.map((p) => vec2(...p)),
        trous.map((h) => h.map((p) => vec2(...p))),
      );
    } catch (e) {
      return;
    }
    const c = contour[0],
      B = this.buf(c[0], c[1], nom),
      k = pts.map((p) => B.v(p[0], y, p[1], 0, 1, 0, p[0] / motif, p[1] / motif, [1, 1, 1]));
    for (const t of tri) {
      const [a, b, d] = t.map((i) => pts[i]),
        cr = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
      B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => k[i]));
    }
  }
  /**
   * Ruban le long d'une ligne : une rue, un rail, un trait. largeur : largeur ; arrondi : arrondit les bouts.
   */
  ribbon(nom: string, ligne: Point[], largeur: number, motif: number, arrondi: boolean = true) {
    const y = this.ly[nom];
    for (let i = 0; i < ligne.length; i++) {
      const a = ligne[i],
        b = ligne[i + 1];
      if (!this.ici(a[0], a[1])) continue;
      const B = this.buf(a[0], a[1], nom),
        q = (x: number, z: number) => B.v(x, y, z, 0, 1, 0, x / motif, z / motif, [1, 1, 1]);
      if (arrondi || (i && b)) {
        const c = q(a[0], a[1]),
          n = largeur > 3 ? 12 : 7,
          r = [];
        for (let k = 0; k < n; k++)
          r.push(
            q(
              a[0] + (Math.cos((k / n) * 6.2832) * largeur) / 2,
              a[1] + (Math.sin((k / n) * 6.2832) * largeur) / 2,
            ),
          );
        for (let k = 0; k < n; k++) B.i.push(c, r[(k + 1) % n], r[k]);
      }
      if (b) {
        const dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1,
          nx = ((-dz / l) * largeur) / 2,
          nz = ((dx / l) * largeur) / 2;
        const k = q(a[0] + nx, a[1] + nz);
        q(b[0] + nx, b[1] + nz);
        q(b[0] - nx, b[1] - nz);
        q(a[0] - nx, a[1] - nz);
        B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
  }
  /** Liste des couches du sol, de la plus basse (terre) à la plus haute (marquage). */
  couches() {
    const couche = (n: string, m: string, o: number, y: number) => this.layer(n, m, o, y);
    couche('_g', 'ground', 0, 0);
    couche('_grass', 'grass', 1, 0.02);
    couche('_plaza', 'plaza', 2, 0.025);
    couche('_pitch', 'pitch', 2, 0.03);
    couche('_sand', 'sand', 3, 0.035);
    couche('_ped', 'cobble', 3, 0.04);
    couche('_kerb', 'kerb', 4, 0.05);
    couche('_road', 'asphalt', 5, 0.06);
    couche('_mark', 'kerb', 7, 0.075);
    this.M._mark.color.set(0xffffff);
    this.M._mark.map = null;
    couche('_ballast', 'asphalt', 3, 0.04);
    this.M._ballast.color.set('#d8b79c');
    couche('_acier', 'kerb', 6, 0.1);
    this.M._acier.color.set('#b9c4d6');
    for (const n in this.ly) perce(this.M[n]);
  }
  // sol de toute la ville : terre, eau et grands parcs
  socle() {
    for (const piece of this.D.ground) {
      const r = delta(piece[0]);
      this.poly(
        '_g',
        r,
        [
          ...piece.slice(1).map(delta),
          ...FOSSES.filter((f) => inside(f[0], f[1], r)).map(([a, b, c, d]) => [
            [a, b],
            [c, b],
            [c, d],
            [a, d],
          ]),
        ] as Point[][],
        4.6,
      );
    } // sol percé aux accès du métro République
    this.sansJardin = [];
    this.grands = [];
    const parks: any[] = (this.parks = []);
    for (const g of this.D.green) {
      const piece = delta(g.p) as Point[] & { x0: number; x1: number; z0: number; z1: number },
        X = piece.map((q) => q[0]),
        Z = piece.map((q) => q[1]);
      Object.assign(piece, {
        x0: Math.min(...X),
        x1: Math.max(...X),
        z0: Math.min(...Z),
        z1: Math.max(...Z),
      });
      if (g.k == 'park') parks.push(piece);
      if (g.k != 'park' && g.k != 'grass') this.sansJardin.push(piece);
      g.pts = piece;
      if (Math.max(piece.x1 - piece.x0, piece.z1 - piece.z0) > 200) {
        this.vert(g);
        this.grands.push(g);
      } else this.tuile((piece.x0 + piece.x1) / 2, (piece.z0 + piece.z1) / 2).green.push(g);
    }
    this.ly._w = -2.4;
    this.M._w = this.M.water;
    for (const piece of this.waterP) this.poly('_w', piece[0], piece.slice(1), 14);
    this.poly(
      '_sand',
      [
        [141, -110],
        [182, -110],
        [182, -63],
        [141, -63],
      ],
      [],
      5,
    ); // allée sablée devant le Parlement
  }
  /** Dessine un espace vert, un terrain de sport ou une place, selon sa nature. */
  vert(espace: any) {
    this.poly(
      { park: '_grass', grass: '_grass', pitch: '_pitch', plaza: '_plaza', rail: '_ballast' }[
        espace.k as string
      ],
      espace.pts,
      [],
      espace.k == 'plaza' ? 6 : espace.k == 'pitch' ? 4 : 5,
    );
  }
  // sol d'un carré : rues, voies ferrées, passages piétons, ombres au pied des murs
  /** Les « yield » permettent d'étaler le travail sur plusieurs images. */
  *sol(carre: any): Generator<any> {
    let n = 0;
    for (const g of carre.green) this.vert(g);
    for (const [x, z, r] of carre.jardins)
      this.poly(
        '_grass',
        Array.from({ length: 14 }, (_, i): Point => {
          const a = (i / 14) * 6.2832,
            d = r * (1 + 0.16 * Math.sin(a * 3 + x));
          return [x + Math.cos(a) * d, z + Math.sin(a) * d];
        }),
        [],
        5,
      );
    yield;
    for (const r of carre.rails) {
      this.ribbon('_ballast', r, 3.6, 4);
      for (const s of [-0.72, 0.72])
        this.ribbon(
          '_acier',
          r.map((p: number[], i: number): Point => {
            const a = r[Math.max(0, i - 1)],
              b = r[Math.min(r.length - 1, i + 1)],
              l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            return [p[0] - ((b[1] - a[1]) / l) * s, p[1] + ((b[0] - a[0]) / l) * s];
          }),
          0.11,
          4,
          false,
        );
    }
    yield;
    const drive = /ary|resid|living|service|busway/;
    for (const r of carre.roads) {
      if (r.t && !drive.test(r.k)) continue;
      if (r.k == 'pedestrian') this.ribbon('_ped', r.pts, r.w + 1, 3.6);
      else if (r.k == 'living_street') this.ribbon('_ped', r.pts, r.w + 1, 3.6);
      else if (drive.test(r.k)) {
        this.ribbon('_kerb', r.pts, r.w + 0.5, 2);
        this.ribbon('_road', r.pts, r.w, 5);
        if (/prim|second|tert/.test(r.k) && !r.o)
          for (let i = 1; i < r.pts.length; i++) {
            const a = r.pts[i - 1],
              b = r.pts[i],
              l = Math.hypot(b[0] - a[0], b[1] - a[1]);
            for (let d = 2; d + 3 < l; d += 7) {
              const f = (t: number): Point => [
                a[0] + ((b[0] - a[0]) * t) / l,
                a[1] + ((b[1] - a[1]) * t) / l,
              ];
              this.ribbon('_mark', [f(d), f(d + 3)], 0.14, 1, false);
            }
          }
      } else if (/footway|path|cycle/.test(r.k)) {
        const m = r.pts[r.pts.length >> 1];
        if ((r.parc ??= this.auParc(m[0], m[1]))) this.ribbon('_sand', r.pts, Math.max(2.4, r.w), 5);
      }
      if (r.b && this.ici(...(r.pts[0] as Point)))
        for (const s of [-1, 1])
          for (let i = 1; i < r.pts.length; i++) {
            const a = r.pts[i - 1],
              b = r.pts[i],
              l = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (l < 0.5) continue;
            this.box(
              a[0],
              a[1],
              'quay',
              (a[0] + b[0]) / 2,
              -0.45,
              (a[1] + b[1]) / 2,
              l,
              0.85,
              r.w + 2,
              -Math.atan2(b[1] - a[1], b[0] - a[0]),
              lin('#fff'),
            );
            break;
          }
      if (++n % 12 == 0) yield;
    }
    for (const [x, z, a, w] of carre.cross) {
      const n = Math.floor(w / 1);
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * 1,
          px = x + Math.cos(a) * o,
          pz = z - Math.sin(a) * o;
        this.ribbon(
          '_mark',
          [
            [px - Math.sin(a) * 1.4, pz - Math.cos(a) * 1.4],
            [px + Math.sin(a) * 1.4, pz + Math.cos(a) * 1.4],
          ],
          0.5,
          1,
          false,
        );
      }
    }
    yield;
    const P = [],
      C = [],
      I = [];
    for (const b of carre.b)
      if (!b.cu?.nu)
        for (const r of [b.r, ...b.hr])
          for (let i = 0; i < r.length; i++) {
            const a = r[i],
              c = r[(i + 1) % r.length],
              l = Math.hypot(c[0] - a[0], c[1] - a[1]);
            if (l < 0.6) continue;
            const nx = ((c[1] - a[1]) / l) * 1.5,
              nz = (-(c[0] - a[0]) / l) * 1.5,
              s = P.length / 3;
            P.push(
              c[0],
              0.09,
              c[1],
              a[0],
              0.09,
              a[1],
              a[0] + nx,
              0.09,
              a[1] + nz,
              c[0] + nx,
              0.09,
              c[1] + nz,
            );
            C.push(0.12, 0.06, 0.25, 0.3, 0.12, 0.06, 0.25, 0.3, 0, 0, 0, 0, 0, 0, 0, 0);
            I.push(s, s + 1, s + 2, s, s + 2, s + 3);
          }
    if (!I.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
    g.setIndex(I);
    const m = new THREE.Mesh(
      g,
      (this.ombre ||= perce(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          side: 2,
          polygonOffset: true,
          polygonOffsetFactor: -5,
          polygonOffsetUnits: -20,
        }),
      )),
    );
    m.renderOrder = 1;
    this.mailles(m);
  }
  // quais et garde-corps d'un carré
  /** Quais d'un carré : le mur qui descend vers l'eau, et le parapet là où l'on peut marcher. */
  rive(carre: any) {
    const neuf = !carre.rive;
    carre.rive = 1;
    for (const [a, c] of carre.rives) {
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const B = this.buf(a[0], a[1], 'quay'),
        nx = (c[1] - a[1]) / l,
        nz = -(c[0] - a[0]) / l;
      for (const s of [1, -1]) {
        const k = B.v(a[0], -3.5, a[1], nx * s, 0, nz * s, 0, 0, [0.8, 0.85, 0.75]);
        B.v(c[0], -3.5, c[1], nx * s, 0, nz * s, l / 4, 0, [0.8, 0.85, 0.75]);
        B.v(c[0], 0, c[1], nx * s, 0, nz * s, l / 4, 0.9, [1, 1, 1]);
        B.v(a[0], 0, a[1], nx * s, 0, nz * s, 0, 0.9, [1, 1, 1]);
        B.i.push(...(s < 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k + 2, k + 1, k, k + 3, k + 2, k]));
      }
      const n = Math.max(1, Math.round(l / 2));
      for (let j = 0; j < n; j++) {
        const f = (t: number): Point => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t],
          u = f(j / n),
          v = f((j + 1) / n),
          m = f((j + 0.5) / n);
        if (this.onRoad(m[0], m[1], 1.1, 1)) continue;
        const be = berge(this as any as City, m[0], m[1]);
        if (be) {
          if (be == 'mur') parapet(this as any as City, u, v);
          if (neuf) this.addSeg(u[0], u[1], v[0], v[1], be == 'mur' ? 0.9 : 1.5, 1);
          continue;
        }
        const Q = this.buf(a[0], a[1], 'rail'),
          k = Q.v(u[0], 0, u[1], nx, 0, nz, 0, 0, [1, 1, 1]);
        Q.v(v[0], 0, v[1], nx, 0, nz, 1, 0, [1, 1, 1]);
        Q.v(v[0], 1.05, v[1], nx, 0, nz, 1, 1, [1, 1, 1]);
        Q.v(u[0], 1.05, u[1], nx, 0, nz, 0, 1, [1, 1, 1]);
        Q.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
        if (neuf) this.addSeg(u[0], u[1], v[0], v[1], 0.8, 1);
      }
    }
  }
  /** Dessine d'un coup toutes les copies d'un même objet. */
  inst(forme: any, matiere: any, liste: any[], ombre: boolean = true, pas: number = 125, loin: any = null) {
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
  }
  // modèles partagés : arbres et mobilier
  modeles() {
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
    const S = (c: THREE.ColorRepresentation, o = {}) => toon({ color: c, roughness: 0.6, ...o }),
      bx = (w: number, h: number, d: number, x: number, y: number, z: number) =>
        boiteArrondie(w, h, d).translate(x, y, z);
    this.M.lamp = toon({ color: 0xfff2d8, emissive: 0xffc878, emissiveIntensity: 0, roughness: 0.3 });
    this.meubles = {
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
        [new THREE.CylinderGeometry(0.22, 0.13, 0.6, 6).translate(0, 4.18, 0), this.M.lamp, false],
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
    const par = mergeGeometries([
      new THREE.ConeGeometry(1.6, 0.5, 8, 1, true).translate(0, 2.6, 0),
      new THREE.CylinderGeometry(1.6, 1.6, 0.16, 8, 1, true).translate(0, 2.27, 0),
    ]);
    this.parasols = [0xa8322c, 0x20487a, 0xe6dcc4, 0x2f5c48, 0xd99a2b].map((c) => [
      par,
      S(c, { side: 2, roughness: 0.9 }),
    ]);
    this.pied = [new THREE.CylinderGeometry(0.03, 0.03, 2.7, 6).translate(0, 1.35, 0), S(0xd8d4c8)];
  }
  // pose le mobilier d'un carré
  /** Pose les arbres, réverbères, bancs et parasols d'un carré. */
  meubler(carre: any) {
    const { tronc, h } = this.arbre;
    this.inst(tronc, this.M.bark, carre.T, true, 80, tronc);
    h.forEach(([p, l]: any, i: string) => this.inst(p, this.M['leaf' + i], carre.A[i], true, 80, l));
    for (const k in this.meubles)
      for (const [g, m, o = true] of this.meubles[k]) this.inst(g, m, carre[k], o);
    carre.um.forEach((l: any[], i: any) => l.length && this.inst(...(this.parasols[i] as Point), l));
    this.inst(...(this.pied as Point), carre.um.flat());
  }
  /** Le point est-il sur une rue assez large pour que des voitures y passent ? */
  carNear(x: number, z: number): boolean {
    let oui = false;
    this.near(this.rgrid, x, z, 8, (s) => {
      if (s.w > 6.4 && this.sd(x, z, s) < s.w / 2 + 0.8) oui = true;
    });
    return oui;
  }
  // carte de toute la ville, sans les bâtiments
  map() {
    const bornes = this.D.B,
      echelle = (this.mk = PETIT ? 0.3 : 0.4),
      toile = (this.mapc = mk((bornes[2] - bornes[0]) * echelle, (bornes[3] - bornes[1]) * echelle)),
      pinceau = toile.getContext('2d');
    pinceau.scale(echelle, echelle);
    pinceau.translate(-bornes[0], -bornes[1]);
    const limite = pair(this.D.lim);
    pinceau.fillStyle = '#c4c3b4';
    pinceau.fillRect(bornes[0], bornes[1], 2e4, 2e4);
    pinceau.fillStyle = '#d9d3c5';
    pinceau.beginPath();
    limite.forEach((p, i) => (i ? pinceau.lineTo(...p) : pinceau.moveTo(...p)));
    pinceau.closePath();
    pinceau.fill();
    this.trace(pinceau, this.D.green, this.waterP, this.D.roads, this.voies, [], 1.6);
    pinceau.strokeStyle = '#a3485a';
    pinceau.lineWidth = 14;
    pinceau.setLineDash([60, 34]);
    pinceau.beginPath();
    limite.forEach((p, i) => (i ? pinceau.lineTo(...p) : pinceau.moveTo(...p)));
    pinceau.closePath();
    pinceau.stroke();
  }
  // carte détaillée autour du joueur, redessinée quand il s'éloigne
  /**
   * cote : côté du carré montré, en mètres ; px : taille de l'image ; nom : où la garder d'une fois sur l'autre.
   */
  plan(
    x: number,
    z: number,
    cote: number = 760,
    px: number = cote * (PETIT ? 1.25 : 2),
    nom: string = 'pl',
  ): any {
    const carte = ((this as any)[nom] ||= { c: mk(px, px), n: -1 });
    if (carte.n == this.neufs && carte.d == cote && Math.hypot(carte.cx - x, carte.cz - z) < cote * 0.22)
      return carte;
    const echelle = carte.c.width / cote,
      pinceau = carte.c.getContext('2d'),
      x0 = x - cote / 2,
      z0 = z - cote / 2,
      carres: any[] = [];
    Object.assign(carte, { cx: x, cz: z, x: x0, z: z0, d: cote, n: this.neufs });
    pinceau.setTransform(echelle, 0, 0, echelle, -x0 * echelle, -z0 * echelle);
    pinceau.fillStyle = '#d9d3c5';
    pinceau.fillRect(x0, z0, cote, cote);
    for (let i = Math.floor(x0 / TQ); i <= (x0 + cote) / TQ; i++)
      for (let j = Math.floor(z0 / TQ); j <= (z0 + cote) / TQ; j++) {
        const t = this.tuiles.get(i * 1000 + j);
        if (t) carres.push(t);
      }
    const tous = (k: string): any[] => [...new Set(carres.flatMap((t) => [...t[k]]))],
      vu = (b: number[]): boolean => b[0] < x0 + cote && b[2] > x0 && b[1] < z0 + cote && b[3] > z0;
    this.trace(
      pinceau,
      [...this.grands.filter((q) => vu([q.pts.x0, q.pts.z0, q.pts.x1, q.pts.z1])), ...tous('green')],
      this.waterP.filter((q) => vu(q.bb)),
      tous('roads'),
      tous('rails'),
      tous('b'),
      1,
    );
    return carte;
  }
  /** Dessine une carte avec le pinceau g. gros : épaissit les traits quand la carte est petite. */
  trace(
    pinceau: Pinceau,
    vert: any[],
    eau: any[],
    rues: Rue[],
    rails: any[],
    batiments: Batiment[],
    gros: number,
  ) {
    const remplit = (contours: Point[][]) => {
        pinceau.beginPath();
        for (const q of contours) {
          q.forEach((p, i) => (i ? pinceau.lineTo(...p) : pinceau.moveTo(...p)));
          pinceau.closePath();
        }
        pinceau.fill('evenodd');
      },
      trait = (ligne: Point[]) => ligne.forEach((q, i) => (i ? pinceau.lineTo(...q) : pinceau.moveTo(...q)));
    for (const q of vert) {
      pinceau.fillStyle = q.k == 'plaza' ? '#eadfc6' : q.k == 'rail' ? '#c9c2b8' : '#a9c98a';
      remplit([q.pts]);
    }
    pinceau.fillStyle = '#6fa3c4';
    for (const p of eau) remplit(p);
    pinceau.lineCap = pinceau.lineJoin = 'round';
    for (const [re, col, x] of [
      [/foot|path|steps/, '#efe9da', 0],
      [/ped|living/, '#fdf6e2', 2],
      [/resid|service/, '#fff', 1.5],
      [/ary/, '#f6cf6a', 2],
    ] as [RegExp, string, number][]) {
      if (gros > 1 && x == 0) continue;
      pinceau.strokeStyle = col;
      const w = new Map();
      for (const r of rues)
        if (re.test(r.k) && !(gros > 1 && r.k == 'service')) {
          if (!w.has(r.w)) w.set(r.w, []);
          w.get(r.w).push(r);
        }
      for (const [l, L] of w) {
        pinceau.lineWidth = (l * 0.8 + x) * (col == '#f6cf6a' ? gros * 1.3 : gros);
        pinceau.beginPath();
        for (const r of L) trait(r.pts);
        pinceau.stroke();
      }
    }
    pinceau.strokeStyle = '#8d8a92';
    pinceau.lineWidth = 1.2 * gros;
    pinceau.beginPath();
    for (const r of rails) trait(r);
    pinceau.stroke();
    for (const b of batiments) {
      if (b.cu?.nu) continue;
      pinceau.fillStyle = customOf(b)?.open
        ? '#e6c79a'
        : b.n && /grand|church/.test(b.k)
          ? '#a88f78'
          : '#bdb3a3';
      remplit([b.r, ...b.hr]);
    }
  }
}
/** La ville complète : la construction (ci-dessus) et le chargement par secteurs (quartiers.ts). */
export class City extends Quartiers(Ville) {}
