/**
 * Construit Rennes en 3D à partir du plan OpenStreetMap.
 *
 * Le principe : le plan donne, pour chaque bâtiment, son contour au sol, sa famille et son nombre
 * d'étages. Le code en déduit des murs, une corniche, un toit, puis dessine rues, parcs et quais.
 *
 * Ce fichier contient la classe et l'ordre de la construction (build). Ses méthodes sont rangées par thème
 * dans les fichiers voisins : obstacles, chemins, batiments, reperes, sols, trottoirs,
 * mobilier, cartes.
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
import { obstacles } from './obstacles.js';
import { chemins } from './chemins.js';
import { batiments } from './batiments.js';
import { reperes } from './reperes.js';
import { sols } from './sols.js';
import { mobilier } from './mobilier.js';
import { cartes } from './cartes.js';
import { Sac } from './sac.js';
import { Relief } from './relief.js';
import { inside, SECTEUR, pair } from './outils.js';
import { rng } from '../image/textures.js';
import { delta, TQ, Quartiers } from './quartiers.js';
import { gareEtStade, marque } from '../lieux/gare.js';
import { habille } from '../lieux/rues/toutes.js';
import { chezyBuild, chezyLife } from '../lieux/chezy/boulevard.js';
import { placesLife } from '../lieux/monuments.js';
import { republiqueLife, prepareRepublique } from '../lieux/republique/place.js';
import { customOf } from '../lieux/surmesure.js';
import { niveau } from '../image/qualite.js';
import { degage } from '../transports/metro/tranchee.js';
import { prepare } from '../lieux/chezy/plan.js';
import type { Commerce } from './commerces.js';
import type { ObstaclesVille } from './obstacles.js';
import type { CheminsVille } from './chemins.js';
import type { BatimentsVille } from './batiments.js';
import type { ReperesVille } from './reperes.js';
import type { SolsVille } from './sols.js';
import { trottoirs } from './trottoirs.js';
import type { TrottoirsVille } from './trottoirs.js';
import type { MobilierVille } from './mobilier.js';
import type { CartesVille } from './cartes.js';
import type {
  Plan,
  Matieres,
  Segment,
  Hasard,
  Matiere,
  Point,
  Graphe,
  Toile,
  Batiment,
} from '../commun/types.js';

/** Ce que quartiers.ts ajoute à la ville, et dont la construction a besoin. */
export interface Ville
  extends
    ObstaclesVille,
    CheminsVille,
    BatimentsVille,
    ReperesVille,
    SolsVille,
    TrottoirsVille,
    MobilierVille,
    CartesVille {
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
  /** Commerces de chaque mur qui en porte, repéré par son premier point. */
  shopEdges: Map<string, Commerce[]>;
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
  /** Halles, marché, galeries couvertes et arbres en boule, remplis par les fichiers de lieux/. */
  halls: any[];
  /** Autres salles où l'on entre : { contour, x0, x1, z0, z1, nom, plafond(x, z) }. */
  salles: any[];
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
    this.shopEdges = new Map();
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
    objet.castShadow = !auSol && matiere != 'rail' && matiere != 'verriere' && !matiere.startsWith('int_');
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
      // arbres : détaillés de près, simples à mi-distance, réduits à vingt faces par boule au loin
      const l = b.m.userData.arbre;
      if (l) {
        const rang = distance < reglage.arbres ? 0 : distance < reglage.bosquets ? 1 : 2;
        b.m.geometry = l[Math.min(l.length - 1, rang)];
      }
      // « portee » : une forme trop fine pour se voir de loin, comme un tronc
      b.m.visible =
        distance < Math.min(b.objet ? reglage.objets : reglage.vue, b.m.geometry.userData.portee || Infinity);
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
        s.k = r.k;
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
    habille(batiment);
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
}

// Les méthodes rangées dans les fichiers voisins rejoignent la classe.
Object.assign(Ville.prototype, obstacles, chemins, batiments, reperes, sols, trottoirs, mobilier, cartes);

/** La ville complète : la construction (ci-dessus) et le chargement par secteurs (quartiers.ts). */
export class City extends Quartiers(Ville) {}
