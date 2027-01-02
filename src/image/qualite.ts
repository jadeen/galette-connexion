/**
 * Qualité d'image : trois niveaux (légère, moyenne, belle).
 *
 * Au premier lancement, le jeu devine le niveau d'après la machine. S'il rame ensuite, il réduit
 * d'abord la définition de l'image, puis descend d'un niveau. Le joueur peut aussi fixer son choix,
 * qui est retenu dans le navigateur. L'adresse accepte ?image=0, 1 ou 2 pour essayer un niveau.
 */
/**
 * Qualité d'image : trois niveaux (légère, moyenne, belle).
 *
 * Au premier lancement, le jeu devine le niveau d'après la machine. S'il rame ensuite, il réduit
 * d'abord la définition de l'image, puis descend d'un niveau. Le joueur peut aussi fixer son choix,
 * qui est retenu dans le navigateur. L'adresse accepte ?image=0, 1 ou 2 pour essayer un niveau.
 */
/** Un niveau de qualité : tous ses réglages sont des nombres, expliqués ci-dessous. */
export interface Niveau {
  nom: string;
  /** Lu par jeu/reglages.ts et transports/reseau.ts, mais jamais rempli : ils prennent alors leur valeur par défaut. */
  n?: number;
  [reglage: string]: any;
}

/**
 * Réglages de chaque niveau.
 * - px : nombre de points à l'écran au maximum ; pr : finesse maximale sur les écrans à haute densité
 * - ms : lissage des bords (nombre d'échantillons) ; ao : échantillons des ombres de contact ; halo : lueurs
 * - ombre : taille de l'image d'ombre ; champ : étendue des ombres en mètres ; saute : une ombre calculée toutes les n images
 * - vue : distance d'affichage ; relief et fin : portée du relief des façades, simple puis détaillé
 * - arbres, objets, gens : distance du dessin détaillé de chacun ; foule : nombre de passants
 * - bosquets : distance au-delà de laquelle les arbres prennent leur forme la plus simple
 * - lampes : nombre de réverbères qui éclairent vraiment ; grain : 1 si les matières ont un léger relief
 */
export const NIVEAUX: Niveau[] = [
  {
    nom: 'légère',
    px: 0.8e6,
    pr: 2,
    ms: 2,
    ombre: 1024,
    champ: 42,
    saute: 2,
    ao: 0,
    halo: 0,
    relief: 48,
    fin: 0,
    vue: 360,
    arbres: -Infinity,
    bosquets: 90,
    objets: 90,
    gens: 3,
    foule: 14,
    lampes: 2,
    grain: 0,
  },
  {
    nom: 'moyenne',
    px: 1.7e6,
    pr: 1.5,
    ms: 4,
    ombre: 2048,
    champ: 65,
    saute: 1,
    ao: 8,
    halo: 1,
    relief: 80,
    fin: 24,
    vue: 560,
    arbres: 30,
    bosquets: 130,
    objets: 170,
    gens: 8,
    foule: 24,
    lampes: 4,
    grain: 1,
  },
  {
    nom: 'belle',
    px: 4e6,
    pr: 1.5,
    ms: 4,
    ombre: 3072,
    champ: 85,
    saute: 1,
    ao: 14,
    halo: 1,
    relief: 112,
    fin: 46,
    vue: 800,
    arbres: 55,
    bosquets: 180,
    objets: 300,
    gens: 16,
    foule: 36,
    lampes: 4,
    grain: 1,
  },
];

/** Lit un nombre retenu par le navigateur, ou null (la mémoire peut être interdite, d'où le « try »). */
const lire = (cle: string): number | null => {
    try {
      const v = localStorage[cle];
      return v === undefined || v === '' ? null : +v;
    } catch (e) {
      return null;
    }
  },
  /** Retient un nombre dans le navigateur. */
  retenir = (cle: string, valeur: number | null) => {
    try {
      localStorage[cle] = valeur ?? '';
    } catch (e) {}
  };

/** Vrai sur un téléphone ou une tablette : le pointeur principal est un doigt. */
export const doigts = matchMedia('(pointer: coarse)').matches;

/** Choisit un niveau d'après la carte graphique, la mémoire et le nombre de cœurs de la machine. */
function devinerNiveau(): number {
  if (doigts) return 0;
  let carte = '';
  try {
    const c = document.createElement('canvas'),
      gl = c.getContext('webgl2'),
      infos = gl.getExtension('WEBGL_debug_renderer_info');
    carte = String(gl.getParameter(infos ? infos.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch (e) {}
  if (/swiftshader|llvmpipe|software|basic render/i.test(carte) || (navigator.deviceMemory || 8) <= 2)
    return 0;
  return /intel|mali|adreno|vega \d\b|radeon\(tm\) graphics/i.test(carte) ||
    (navigator.deviceMemory || 8) <= 4 ||
    (navigator.hardwareConcurrency || 8) <= 4
    ? 1
    : 2;
}
const demande = new URLSearchParams(location.search).get('image'),
  impose = demande !== null && /^[012]$/.test(demande) ? +demande : null;

/**
 * État courant : choix (null = automatique), n (niveau en cours), k (part de la définition gardée quand le jeu rame).
 */
export const etat = { choix: impose ?? lire('galetteImage'), n: 0, k: 1 }; // choix : null = automatique ; k : part de la définition gardée
etat.n = Math.min(2, Math.max(0, etat.choix ?? lire('galetteAuto') ?? devinerNiveau()));

/** Vrai si le jeu a démarré en image légère : les textures sont alors réduites une fois pour toutes. */
export const PETIT = etat.n == 0; // toiles réduites dès le départ
/** Réglages du niveau en cours. */
export const niveau = () => NIVEAUX[etat.n];

/** Applique le choix du joueur ; null redonne la main au jeu. */
export function choisir(choix: number | null) {
  etat.choix = choix;
  etat.k = 1;
  retenir('galetteImage', choix);
  retenir('galetteAuto', null);
  etat.n = choix ?? devinerNiveau();
}

// le jeu rame : d'abord moins de points, puis un niveau de moins ; renvoie 0 (rien), 1 (définition) ou 2 (niveau)
/**
 * Appelée quand le jeu rame : d'abord moins de points, puis un niveau de moins.
 * Renvoie 0 (plus rien à baisser), 1 (définition réduite) ou 2 (niveau changé).
 */
export function baisser(): number {
  if (etat.k > 0.8) {
    etat.k = 0.8;
    return 1;
  }
  if (etat.choix === null && etat.n) {
    etat.n--;
    etat.k = 1;
    retenir('galetteAuto', etat.n);
    return 2;
  }
  if (etat.k > 0.62) {
    etat.k = 0.62;
    return 1;
  }
  return 0;
}

/** Nombre de points réels par point d'écran, pour une fenêtre donnée. */
export const definition = (largeur: number, hauteur: number): number =>
  Math.min(devicePixelRatio || 1, niveau().pr, Math.sqrt(niveau().px / (largeur * hauteur))) * etat.k;
