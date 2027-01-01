/**
 * Vocabulaire commun : les types partagés par plusieurs fichiers.
 *
 * Repère du monde : x vers l'est, z vers le sud, y vers le haut, en mètres.
 * L'origine est la place de la Mairie. Un « cap » (yaw) est un angle en radians :
 * 0 regarde vers le sud (+z) et la direction vaut (sin cap, cos cap).
 *
 * Les propriétés ont souvent un nom d'une ou deux lettres, parce qu'elles sont écrites
 * des milliers de fois dans les formules et les fichiers de données. C'est ici qu'on lit leur sens.
 */
import type * as THREE from 'three';

/** Point ou vecteur vu du ciel : [x, z]. */
export type Point = [number, number];

/** Point ou vecteur dans l'espace : [x, y, z]. */
export type Point3 = [number, number, number];

/** Suite de points formant une ligne. Quand elle est fermée, le dernier point rejoint le premier. */
export type Ligne = Point[];

/** Couleur écrite comme en CSS : « #ff8800 ». */
export type Couleur = string;

/** Toile de dessin 2D du navigateur. */
export type Toile = HTMLCanvasElement;

/** Pinceau d'une toile 2D. */
export type Pinceau = CanvasRenderingContext2D;

/** Générateur de hasard reproductible : renvoie un nombre entre 0 et 1. */
export type Hasard = () => number;

/** Matière d'un objet 3D, avec les propriétés que le jeu modifie en cours de route. */
export type Matiere = THREE.MeshStandardMaterial;

/** Recueil de toutes les matières de la ville, rangées par nom. */
export type Matieres = Record<string, Matiere>;

/** Une rue du plan. */
export interface Rue {
  /** Nature de la rue, avec le vocabulaire d'OpenStreetMap : « residential », « footway », « primary »… */
  k: string;
  /** Nom affiché (peut manquer). */
  n?: string;
  /** Largeur en mètres. */
  w: number;
  /** Points de l'axe. */
  pts: Point[];
  /** Mêmes points, écrits à la suite (x, z, x, z…) ; n'existe que pendant la préparation. */
  p?: number[] | null;
  /** Sens unique : 1 dans le sens des points, −1 à l'envers, 0 ou absent si double sens. */
  o?: number;
  /** Vrai si la rue passe sur un pont. */
  b?: number;
  /** Vrai si la rue passe en tunnel. */
  t?: number;
  /** Vrai si personne ne doit l'emprunter (rue dessinée autrement ou coupée). */
  x?: number;
  /** Vrai si ses réverbères sont posés à la main. */
  lampes?: number;
}

/** Un mur ou un obstacle droit, de A vers B. */
export interface Segment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Hauteur de l'obstacle. */
  h?: number;
  /** Secteur auquel il appartient, pour l'effacer avec lui. */
  q?: string | null;
  /** Largeur et nom de la rue, quand le segment décrit une rue. */
  w?: number;
  n?: string;
  b?: number;
  /** Nature de la rue (voir Rue). */
  k?: string;
  /** Vrai s'il borde une bouche de métro : la caméra passe au travers. */
  seuil?: any;
  /** Sorte d'obstacle : 0 pour un mur, 1 pour un muret bas. */
  kind?: number;
}

/** Ce que les commandes du jeu savent du voyageur ou d'un véhicule : une position et un cap. */
export interface Mobile {
  x: number;
  z: number;
  y?: number;
  yaw?: number;
}

/** Morceau d'un accès de métro, vu du ciel : un rectangle ou un rond (couloirs.ts). */
export interface Forme {
  /** Vrai pour un rond, faux pour un rectangle. */
  t: number;
  /** Origine du rectangle, ou centre du rond. */
  o: Point;
  /** Axe du rectangle. */
  d?: Point;
  /** Rayon du rond. */
  R?: number;
  /** Étendue du rectangle : longueur, puis largeur. */
  l0?: number;
  l1?: number;
  w0?: number;
  w1?: number;
  /** Hauteur du sol à la distance l. */
  y: (l?: number) => number;
  /** Hauteur du plafond au-dessus du sol. */
  plaf: number;
  /** Partie à dessiner, quand elle est plus courte que la partie où l'on marche. */
  court?: number[];
}

/** Colorie une forme d'une teinte unie et la renvoie. */
export type Coloriage = (forme: THREE.BufferGeometry, couleur: Couleur) => THREE.BufferGeometry;

/**
 * Pièce d'une travée de façade (ville/travees.ts). C'est, selon les propriétés présentes :
 * une plaque (w, h), une poutre en biais (x2, y2), une boule (r), une vitre (g) ou un auvent (awn).
 */
export interface Piece {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  x2?: number;
  y2?: number;
  /** Rayon de la boule. */
  r?: number;
  /** Épaisseur, et recul par rapport au mur. */
  d?: number;
  z?: number;
  /** Couleur. */
  c?: Couleur;
  /** Vitre : place, taille et nombre de carreaux. */
  g?: any;
  /** Vitre : chance d'être allumée la nuit, couleur du cadre, hauteur du cintre. */
  lit?: number;
  f?: Couleur;
  arc?: number;
  /** Auvent : place, largeur et avancée. */
  awn?: number[];
  /** Auvent d'une seule couleur, sans rayures. */
  uni?: boolean;
}

/** Teinte multipliée à une texture : [rouge, vert, bleu], 1 = inchangé. */
export type Teinte = number[];

/** Un bâtiment du plan. Les lettres viennent des fichiers de données, où chaque octet compte. */
export interface Batiment {
  /** Contour extérieur écrit à la suite (x, z, x, z…) ; effacé une fois transformé en `r`. */
  o?: number[] | null;
  /** Contours des cours intérieures, écrits de la même façon ; transformés en `hr`. */
  h?: number[][] | null;
  /** Famille de façade : timber (pans de bois), stone, plaster, brick, modern, grand, church. */
  k: string;
  /** Nombre de niveaux, rez-de-chaussée compris. */
  l: number;
  /** Nom, pour les monuments. */
  n?: string;
  /** Toit en pente : sommets écrits à la suite (x, z, distance au bord). */
  rv?: number[];
  /** Pans du toit : numéros des sommets de `rv`. */
  rf?: number[][];
  /** Contour extérieur, point par point. */
  r?: Point[];
  /** Contours des cours intérieures. */
  hr?: Point[][];
  /** Boîte englobante : [x min, x max, z min, z max]. */
  bb?: number[];
  /** Hauteur des murs. */
  H?: number;
  /** Hauteur du faîtage. */
  top?: number;
  /** Allure relevée sur photo : matière des étages et teinte du mur (voir lieux/rues/). */
  habit?: { matiere: string; teinte: Couleur | Teinte; fond?: Teinte };
  /** Réglages d'une façade faite sur mesure (voir lieux/). */
  cu?: any;
}

/** Un croisement du réseau de rues. */
export interface Noeud {
  x: number;
  z: number;
  /** Tronçons qui en partent. */
  e: any[];
}

/** Réseau de croisements sur lequel on cherche un chemin. */
export interface Graphe {
  /** Croisements, rangés par numéro. */
  n: Map<any, Noeud>;
  /** Les mêmes, en liste, limités à la partie reliée au centre. */
  list?: Noeud[];
  /** Les mêmes, rangés par case de 64 m, pour en trouver un vite autour d'un point. */
  cases?: Map<number, Noeud[]>;
}

/** Une ouverture dans une façade : fenêtre, porte ou arcade (Kit.panel, dans lieux/kit.ts). */
export interface Ouverture {
  /** Largeur, hauteur, et distance entre le bas de l'étage et l'appui. */
  w: number;
  h: number;
  y: number;
  /** Flèche de l'arc ; sans elle, le haut est droit. */
  r?: number;
  /** Matière du vitrage (« vide » pour un simple trou) et sa teinte. */
  g?: string;
  gc?: Teinte;
  /** Profondeur de l'embrasure. */
  d?: number;
  /** Encadrement : largeur, matière et teinte. */
  f?: number;
  fm?: string;
  fc?: Teinte;
  /** Appui de fenêtre (0 pour l'enlever), clé d'arc, garde-corps (sa hauteur) et fronton. */
  sill?: number;
  key?: any;
  rail?: number;
  ped?: any;
}

/** Un étage d'une façade décrite à la main (Kit.facade, dans lieux/kit.ts). */
export interface Etage {
  /** Hauteur, matière et teinte du mur. */
  h: number;
  m: string;
  c?: Teinte;
  /** Ouverture de la travée i sur n ; rien si le mur est plein. */
  op?: (i: number, n: number) => Ouverture | null | undefined | false;
}

/** Un point d'une façade, sa direction (t) et celle de la rue (n). */
export interface Repere {
  o: Point;
  t: Point;
  n: Point;
}

/** Le plan de la ville, construit par tools/map.mjs à partir d'OpenStreetMap. */
export interface Plan {
  /** Limites du plan : [x min, z min, x max, z max]. */
  B: number[];
  /** Contour de la commune, écrit à la suite. */
  lim: number[];
  /** Noms des secteurs de bâtiments, téléchargés au fil de la marche. */
  sect: string[];
  /** Bâtiments arrivés jusqu'ici. */
  b: Batiment[];
  roads: Rue[];
  /** Voies ferrées, plans d'eau et terre ferme. */
  rails: number[][] | null;
  water: number[][][] | null;
  ground: number[][][] | null;
  /** Espaces verts, places et terrains de sport. */
  green: any[];
  /** Passages piétons : [x, z, cap, largeur]. */
  cross: number[][];
  [autre: string]: any;
}

/** L'état de la partie en cours (jeu/etat.ts). */
export interface Partie {
  /** Vrai une fois le menu passé, faux en pause. */
  on: boolean;
  /** Dialogue ouvert, ou null. */
  talk: any;
  /** Numéro de l'étape de l'histoire. */
  step: number;
  /** Argent, en euros. */
  money: number;
  /** Numéros des galettes dorées trouvées. */
  gold: Set<any>;
  /** Temps de jeu, en secondes. */
  t: number;
  /** Fraîcheur des saucisses, de 0 à 100. */
  fresh: number;
  /** Recul actuel de la caméra, en mètres. */
  cr: number;
  /** Compte à rebours de l'étape. */
  timer: number;
  /** Vrai quand la grande carte est ouverte. */
  map: boolean;
  /** Phrase d'aide affichée en bas de l'écran. */
  hint?: string;
  /** Lieux de l'histoire. */
  places?: Record<string, any>;
  /** Itinéraire affiché : suite de points. */
  route?: any;
  /** Camionnette de Mado. */
  van?: any;
  /** Passants bousculés. */
  knock?: number;
  /** Vrai dès que la partie a commencé une fois. */
  begun?: any;
  /** Images par seconde mesurées. */
  fps?: number;
  /** Moments des derniers messages, pour ne pas les répéter. */
  bord?: number;
  att?: number;
  [autre: string]: any;
}

/** Deux nombres qui vont ensemble : les bornes d'un intervalle, par exemple. */
export type Paire = [number, number];

/**
 * L'apparence d'une personne (personnages/). Seuls les six premiers réglages sont nécessaires ;
 * chacun des autres ajoute un vêtement, un accessoire ou un trait. Souvent, la valeur est sa couleur.
 */
export interface Look {
  skin: Couleur;
  hair: Couleur;
  eyes?: Couleur;
  top: Couleur;
  pants: Couleur;
  shoes?: Couleur;
  fem?: boolean;
  /** Corpulence, taille, grosseur de la tête et du nez (1 = moyenne). */
  fat?: number;
  scale?: number;
  tete?: number;
  nez?: number;
  /** Coiffure : short, long, bun, tail, couettes, frise, meche, bald… */
  style?: string;
  /** Démarche et humeur habituelle : noms des lignes de DEMARCHES et de EMO. */
  dem?: string;
  hum?: string;
  /** Pose prise à l'arrêt. */
  attente?: string;
  /** Objet tenu : baguette, cabas, canne… */
  tient?: string;
  /** Chapeau (sa forme) et sa couleur. */
  hat?: string;
  hatc?: Couleur;
  /** Longueur du bas de la jupe, en mètres au-dessus du sol. */
  jupeL?: number;
  /** Tous les autres vêtements et accessoires : jupe, coat, robe, echarpe, bag, lunettes… */
  [vetement: string]: any;
}

/** Une ligne de métro (transports/metro/lignes.ts). */
export interface LigneMetro {
  /** Nom (« a » ou « b »), couleur et longueur en mètres. */
  n: string;
  c: Couleur;
  S: number;
  /** Stations, dans l'ordre. */
  st: ArretMetro[];
  /** Point de la ligne à s mètres du départ, et direction de la voie : [x, z, dx, dz]. */
  axe: (s: number) => number[];
  /** Altitude de la voie, altitude si elle était souterraine, et vrai si elle est à l'air libre. */
  h?: (s: number) => number;
  fond?: (s: number) => number;
  dehors?: (s: number) => boolean;
  /** Parties en viaduc : [début, fin]. */
  air: number[][];
  /** Caractéristiques des rames. */
  T: any;
  /** Début et fin de la voie, tunnels d'arrière-gare compris. */
  S0: number;
  S1: number;
  [autre: string]: any;
}

/** Une station, telle que la voit la ligne. */
export interface ArretMetro {
  /** Nom, distance depuis le départ de la ligne et rang. */
  n: string;
  s: number;
  i: number;
  /** Vrai si elle est aérienne. */
  air: number;
  /** Sa ligne. */
  l: LigneMetro;
  /** Centre, direction des quais et altitude. */
  x: number;
  z: number;
  tx: number;
  tz: number;
  y0?: number;
  /** Décor, écrit dans transports/metro/catalogue.ts. */
  D: any;
  [autre: string]: any;
}

/** Ajouts à ce que TypeScript connaît du navigateur. */
declare global {
  /** Numéro de fabrication, écrit par tools/build.mjs. */
  const VERSION: string;
  interface Window {
    /** Ancien nom du moteur audio, sur de vieux iPhone. */
    webkitAudioContext: typeof AudioContext;
    /** Affiche un message quand la carte graphique décroche (page.html). */
    panne?: (message: string) => void;
    /** Poignée des scripts d'essai (tools/). */
    __g: any;
  }
  interface Navigator {
    /** Mémoire de l'appareil, en gigaoctets ; absent de certains navigateurs. */
    deviceMemory?: number;
  }
}
