/**
 * Émotions, gestes et démarches : de simples tableaux de réglages.
 *
 * Pour inventer une émotion ou une façon de marcher, il suffit d'ajouter une ligne.
 */

/**
 * Les émotions. sy, si : hauteur et inclinaison des sourcils ; d : écart entre les deux ; p : paupière fermée ;
 * j : joue ; e : œil agrandi ; rx, ry : regard ; b, o, w : forme, ouverture et largeur de la bouche ;
 * t, z : tête penchée en avant, de côté ; g : goutte de sueur.
 * Le corps suit : c, buste penché ; ep, épaules levées ; so, vitesse du souffle ; tr, tremblement.
 */
export const EMO: Record<string, any> = {
  neutre: { b: 'sourire', o: 0.34, p: 0 },
  joie: { c: -0.03, so: 1.2, sy: 0.008, p: 0, j: 0.24, b: 'sourire', o: 1, w: 1.12, t: -0.05, r: 1.08 },
  rire: {
    c: -0.05,
    ep: 0.012,
    so: 1.4,
    sy: 0.007,
    p: 0.72,
    j: 0.42,
    b: 'sourire',
    o: 1.5,
    w: 1.18,
    t: -0.16,
  },
  tendre: {
    c: 0.02,
    ep: 0.006,
    sy: 0.006,
    si: 0.16,
    p: 0.24,
    j: 0.14,
    b: 'sourire',
    o: 0.5,
    w: 1.08,
    z: 0.13,
    r: 1.1,
  },
  triste: { c: 0.13, ep: -0.016, so: 0.7, sy: 0.004, si: 0.5, p: 0.34, b: 'moue', o: 1, t: 0.17, ry: -0.005 },
  colere: {
    c: 0.09,
    ep: 0.016,
    so: 1.9,
    sy: -0.013,
    si: -0.55,
    p: 0.26,
    j: 0.16,
    b: 'moue',
    o: 1.25,
    t: 0.08,
    r: 0.9,
  },
  surprise: { c: -0.1, ep: 0.02, sy: 0.016, p: 0, e: 1.16, b: 'rond', o: 1.15, t: -0.09, r: 0.84 },
  peur: {
    c: -0.07,
    ep: 0.03,
    so: 2.2,
    tr: 1,
    sy: 0.013,
    si: 0.48,
    p: 0,
    e: 1.14,
    b: 'rond',
    o: 0.75,
    w: 1.5,
    t: 0.03,
    r: 0.7,
    g: 1,
  },
  gene: {
    c: 0.05,
    ep: 0.016,
    sy: 0.008,
    si: 0.34,
    p: 0.22,
    j: 0.1,
    b: 'moue',
    o: 0.55,
    z: -0.12,
    t: 0.08,
    rx: -0.007,
    g: 1,
  },
  fier: {
    c: -0.09,
    ep: 0.006,
    so: 0.8,
    sy: 0.006,
    si: -0.1,
    p: 0.42,
    j: 0.08,
    b: 'sourire',
    o: 0.55,
    w: 1.1,
    t: -0.15,
  },
  malice: {
    c: 0.03,
    bz: 0.13,
    sy: 0,
    si: -0.3,
    d: 0.02,
    p: 0.34,
    j: 0.18,
    b: 'sourire',
    o: 0.62,
    w: 0.92,
    z: 0.1,
    rx: 0.007,
  },
  reflexion: {
    bz: -0.08,
    sy: 0.004,
    d: 0.018,
    si: -0.06,
    p: 0.2,
    b: 'moue',
    o: 0.4,
    z: 0.12,
    rx: 0.007,
    ry: 0.008,
  },
  fatigue: { c: 0.12, ep: -0.016, so: 0.55, sy: -0.002, si: 0.22, p: 0.5, b: 'moue', o: 0.35, t: 0.14 },
};
const REPOS = [0.0, 0.07, -0.2, 0, 0.42, 0.3],
  OUV = [-0.5, 0.28, -1.2, 0.34, 0.06, 0.02, -0.35],
  HAN = [0.12, 0.78, -0.25, -1.55, 0.7, 0.5],
  POING = [0.1, 0.42, -1.35, -0.15, 1.5, 1.45],
  COEUR = [-0.42, 0.14, -1.5, -0.88, 0.22, 0.14, 0.2],
  CROIS = [-0.62, 0.12, -1.35, -1.15, 0.5, 0.4];

/** Les gestes, par nom. Pour chacun : bras gauche, bras droit. */
export const GESTE: Record<string, number[][]> = {
  repos: [REPOS, REPOS],
  ouvert: [OUV, OUV],
  explique: [[-0.35, 0.15, -1.35, -0.35, 0.85, 0, -0.1], OUV],
  hanches: [HAN, HAN],
  poings: [POING, POING],
  coeur: [COEUR, COEUR],
  croises: [CROIS, [-0.72, 0.12, -1.25, -1.2, 0.5, 0.4]],
  joues: [
    [-1.05, 0.42, -2.05, -0.42, 0.3, 0.25],
    [-1.05, 0.42, -2.05, -0.42, 0.3, 0.25],
  ],
  pointe: [HAN, [-0.75, 0.2, -1.65, -0.1, 1.5, 0]],
  menace: [HAN, [-1.75, 0.35, -1.25, 0, 1.5, 1.45]],
  epaules: [
    [-0.14, 0.44, -1.5, 0.8, 0.02, 0, -0.55],
    [-0.14, 0.44, -1.5, 0.8, 0.02, 0, -0.55],
  ],
  nuque: [REPOS, [-2.2, 0.75, -2.1, -0.55, 0.35, 0.3]],
  menton: [
    [-0.38, 0.05, -1.1, -1.25, 0.5, 0.4],
    [-0.62, 0.12, -2.15, -0.5, 1.2, 0.25],
  ],
  salut: [REPOS, [-0.25, 1.35, -0.2, 1.15, 0, 0]],
  victoire: [
    [-2.75, 0.3, -0.25, 0, 1.5, 1.45],
    [-2.75, 0.3, -0.25, 0, 1.5, 1.45],
  ],
  telephone: [REPOS, [-0.62, 0.1, -1.55, -0.38, 0.75, 0.6]],
  cafe: [REPOS, [-0.5, 0.16, -1.5, -0.2, 0.7, 0.6]],
  canne: [REPOS, [-0.2, 0.1, -0.28, 0, 1.15, 1.05]],
  baguette: [[-0.12, 0.22, -1.2, -0.35, 0.9, 0.8], REPOS],
  cabas: [REPOS, [0.02, 0.16, -0.12, 0, 1.4, 1.3]],
};

/**
 * Ce que fait le reste du corps pendant un geste. c, y, z : buste penché, tourné, incliné ; ep : épaules ;
 * tt, tz : tête en avant, de côté ; px : hanche portée sur le côté (vers la gauche du personnage) ;
 * bat : battement, avec son rythme (r), et ce qu'il soulève (saut, buste ou tête).
 */
export const CORPS: Record<string, any> = {
  salut: { z: 0.07, y: 0.1, tz: -0.08, px: 0.018, bat: { r: 11, saut: 0.006 } },
  ouvert: { c: -0.02, tt: -0.03 },
  explique: { c: 0.03, y: -0.08, px: -0.012 },
  hanches: { c: -0.07, px: 0.024, tt: -0.03 },
  poings: { c: 0.07, ep: 0.014, bat: { r: 9, buste: 0.02 } },
  coeur: { c: 0.03, ep: 0.01, tz: 0.1, tt: -0.02 },
  croises: { c: -0.06, px: -0.022, ep: 0.006 },
  joues: { ep: 0.022, tz: 0.06, c: 0.02 },
  pointe: { c: 0.07, y: 0.2, px: 0.014, tt: 0.02 },
  menace: { c: 0.11, y: 0.16, ep: 0.014, tt: 0.05, bat: { r: 13, buste: 0.025 } },
  epaules: { ep: 0.04, tz: 0.12, c: -0.03 },
  nuque: { c: 0.06, y: 0.1, tt: 0.14, tz: -0.1, px: 0.014 },
  menton: { px: 0.02, tz: 0.09, tt: -0.04 },
  victoire: { c: -0.1, tt: -0.14, ep: 0.02, bat: { r: 7, saut: 0.07 } },
};

/** Gestes que l'on fait en parlant, selon l'émotion. */
export const PARLE: Record<string, string[]> = {
  neutre: ['ouvert', 'explique'],
  joie: ['ouvert', 'coeur', 'explique'],
  rire: ['coeur', 'ouvert'],
  tendre: ['coeur', 'explique'],
  triste: ['coeur', 'epaules'],
  colere: ['poings', 'menace', 'pointe'],
  surprise: ['joues', 'ouvert'],
  peur: ['joues', 'epaules'],
  gene: ['nuque', 'epaules'],
  fier: ['hanches', 'pointe'],
  malice: ['hanches', 'pointe', 'croises'],
  reflexion: ['menton', 'explique'],
  fatigue: ['epaules', 'ouvert'],
};

/**
 * Les démarches. cad : cadence ; amp : longueur du pas ; v : vitesse ; le reste règle rebond, hanches, épaules,
 * bras, buste, tête, genoux et pieds. Seules les différences avec la marche normale sont écrites.
 */
export const DEMARCHES: Record<string, any> = {
  normale: {},
  pressee: { cad: 1.12, amp: 1.12, coude: -1.15, buste: 0.13, bras: 0.95, v: 1.35 },
  trainante: { cad: 0.86, amp: 0.74, bras: 0.3, buste: 0.17, tete: 0.2, genou: 0.6, v: 0.74 },
  fiere: { amp: 1.08, buste: -0.11, tete: -0.07, bras: 1.25, coude: -0.45, genou: 1.25 },
  dansante: {
    cad: 1.05,
    rebond: 2.7,
    hanche: 1.9,
    buste: -0.03,
    epaule: 1.9,
    roulis: 0.07,
    bras: 1.2,
    coude: -0.8,
  },
  chaloupee: { hanche: 3, epaule: 1.5, roulis: 0.05, bras: 0.85, serre: 0.05, v: 0.92 },
  menue: { cad: 1.3, amp: 0.5, buste: 0.27, tete: -0.2, bras: 0.3, coude: -0.5, genou: 0.7, v: 0.56 },
  sautillante: { cad: 1.12, rebond: 3.6, genou: 1.65, bras: 1.7, coude: -0.7, v: 1.1 },
  canard: { amp: 0.85, roulis: 0.13, pieds: 0.42, bras: 0.6, ecart: 0.22, buste: -0.05, v: 0.86 },
};
export const MARCHE_NORMALE = {
  cad: 1,
  amp: 1,
  rebond: 1,
  hanche: 1,
  epaule: 1,
  bras: 1,
  coude: -0.18,
  buste: 0,
  tete: 0,
  roulis: 0,
  serre: 0,
  genou: 1,
  pieds: 0,
  ecart: 0,
  v: 1,
};
