/**
 * Un personnage : un seul maillage par personne, animé par un squelette.
 *
 * Le dossier se lit dans cet ordre :
 * 1. squelette.ts : la liste des os ;
 * 2. corps.ts : le corps, modelé une fois pour toutes et attaché aux os ;
 *    tete.ts, cheveux.ts et vetements.ts en sont des morceaux, matiere.ts donne l'aspect de la peau et des tissus ;
 * 3. marche.ts : où vont les pieds, et comment les jambes les suivent ;
 * 4. ce fichier : Person bouge les os à chaque image (pose), et la carte graphique déforme le maillage ;
 * 5. expressions.ts et garderobe.ts : de simples tableaux de réglages, faciles à modifier.
 */
import * as THREE from 'three';
import { matierePersonnage } from './matiere.js';
import { POSITIONS, PARENTS, NUMERO, borne, tourMin } from './squelette.js';
import { body } from './corps.js';
import { MARCHE_NORMALE, DEMARCHES, EMO, GESTE, CORPS, PARLE } from './expressions.js';
import { hauteurBassin, poseJambes, reglePas, Ressorts } from './marche.js';
import type { Pas } from './marche.js';
import { niveau } from '../image/qualite.js';
import { forceVoix } from '../commun/audio.js';
import type { Look } from '../commun/types.js';

const peau = matierePersonnage();
let dernierAffinage = 0;
/** Hauteur de l'épaule au repos, par rapport au buste. */
const HAUT_BRAS = POSITIONS[NUMERO.armL][1] - POSITIONS[NUMERO.spine][1];

/** Une personne : le joueur, un passant ou un personnage de l'histoire. */
export class Person {
  /** Hauteur du sol sous les pieds, donnée par la ville (bordures de trottoir). */
  static marche: (x: number, z: number) => number = () => 0;
  /** Hauteur de la marche sur laquelle on se tient, adoucie. */
  pas = 0;
  /** Vrai sous le toit d'un bâtiment ouvert : pas d'ombre au soleil à calculer. */
  abrite = false;
  /** Look : vêtements, taille, coiffure, objets tenus. */
  o: Look;
  /** Os, dans l'ordre de OS. */
  b: THREE.Bone[];
  /** Maillage affiché. */
  m: THREE.SkinnedMesh;
  /** Vrai quand la version détaillée est affichée. */
  fin: boolean;
  x: number;
  y: number;
  z: number;
  /** Cap, en radians. */
  yaw: number;
  /** Vitesse, en m/s. */
  v: number;
  /** Ce que la personne fait : walk, talk, cheer, fall, sit, drive… */
  mode: string;
  /** Horloge personnelle, pour que personne ne bouge en même temps. */
  t: number;
  /** Avancement du pas. */
  ph: number;
  /** Temps avant le prochain clignement des yeux. */
  cl: number;
  /** Décalage propre à chacun. */
  cl0: number;
  /** Démarche. */
  d: any;
  /** Humeur habituelle. */
  hum: string;
  /** Émotion passagère. */
  emo: string | null;
  /** Temps restant pour l'émotion. */
  et: number;
  /** Geste en cours. */
  geste: string | null;
  /** Temps restant pour le geste. */
  gt: number;
  /** Personne regardée. */
  vise: any;
  /** Temps passé immobile. */
  im: number;
  /** Vitesse verticale pendant un saut, et vélo emprunté. */
  vy: number;
  velo: any;
  sol: any;
  trou: boolean;
  home: string;
  /** Assis à une table : place des bras, du buste et de la tête (jeu/gratteurs.ts). */
  assis?: { bras: number[][]; buste: number; tete: number; vif?: number };
  /** Élan des bras, du buste et de la tête. */
  elan = new Ressorts();
  /** Accélération et virage ressentis, adoucis : le corps s'y penche. */
  acc = 0;
  virage = 0;
  /** Vitesse et cap à l'image précédente. */
  avant = { v: 0, yaw: 0 };
  /** Sursaut au changement d'émotion : 1, puis retombe à 0. */
  choc = 0;
  /** Petits mouvements vifs des yeux. */
  saccade = { x: 0, y: 0, t: 0 };
  /** Place des pupilles au repos. */
  r0: { x: number; y: number };
  /** Hauteur des sourcils au repos. */
  s0: number;

  constructor(look: Look, scene: THREE.Scene) {
    this.o = look;
    this.b = POSITIONS.map((p, i) => {
      const b = new THREE.Bone(),
        q = PARENTS[i] < 0 ? [0, 0, 0] : POSITIONS[PARENTS[i]];
      b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      return b;
    });
    PARENTS.forEach((p, i) => p >= 0 && this.b[p].add(this.b[i]));
    this.m = new THREE.SkinnedMesh(body(look, true), peau);
    this.m.add(this.b[0]);
    this.m.updateMatrixWorld(true);
    this.m.bind(new THREE.Skeleton(this.b));
    this.b[2].scale.setScalar(look.tete || 1.95);
    this.m.castShadow = true;
    this.m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.7);
    this.m.scale.setScalar(look.scale || 1);
    scene.add(this.m);
    this.fin = false;
    Object.assign(this, {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      v: 0,
      mode: 'walk',
      t: Math.random() * 40,
      ph: Math.random() * 6,
      cl: 1 + Math.random() * 4,
      d: { ...MARCHE_NORMALE, ...DEMARCHES[look.dem] },
      hum: look.hum || 'neutre',
      emo: null,
      et: 0,
      geste: null,
      gt: 0,
      vise: null,
      im: 0,
    });
    this.r0 = { x: this.b[NUMERO.regard].position.x, y: this.b[NUMERO.regard].position.y };
    this.s0 = this.b[NUMERO.sourcilL].position.y;
    for (const k of ['moue', 'rond', 'goutte', 'joue', 'paupiere']) this.b[NUMERO[k]].scale.setScalar(0.001);
  }
  // netteté selon la distance à l'œil
  net(distance: number) {
    const reglage = niveau(),
      proche = distance < reglage.gens;
    if (proche != this.fin && (!proche || distance < 4 || performance.now() - dernierAffinage > 40)) {
      if (proche) dernierAffinage = performance.now(); // un personnage détaillé à la fois : sinon l'image accroche
      this.fin = proche;
      this.m.geometry = body(this.o, !proche);
    }
    this.m.castShadow = !this.abrite && distance < reglage.champ * 0.7;
    this.m.layers.mask = distance < Math.max(70, reglage.relief * 1.2) ? 1 : 0;
  }
  /** Vitesse de marche propre à cette personne. */
  get allure() {
    return this.d.v;
  }
  // émotion passagère, avec un geste éventuel, pendant « s » secondes
  sent(emotion: string, secondes: number = 2, geste: string | null = null) {
    if (emotion != this.emo) this.choc = 1;
    this.emo = emotion;
    this.et = secondes;
    this.geste = geste;
    this.gt = geste ? secondes : 0;
  }
  /**
   * Fait avancer l'animation de dt secondes.
   * Rien n'est enregistré à l'avance : la marche est une suite de sinus, et chaque os glisse
   * vers la position voulue au lieu d'y sauter, ce qui enchaîne naturellement deux attitudes.
   */
  pose(dt: number) {
    const b = this.b,
      v = this.v,
      o = this.o,
      d = this.d,
      m = this.mode;
    this.t += dt;
    if (this.et > 0 && (this.et -= dt) <= 0) this.emo = null;
    if (this.gt > 0 && (this.gt -= dt) <= 0) this.geste = null;
    this.im = v < 0.05 && m == 'walk' ? this.im + dt : 0;
    const t = this.t,
      pas = reglePas(v, d, o.scale || 1, borne(Math.abs(this.virage) - 0.8, 0, 1)),
      course = pas.course,
      marcheur = Math.min(1, v / 1.1),
      emotion = EMO[this.emo || (course > 0.5 ? 'joie' : this.hum)] || EMO.neutre;
    // ce que le corps ressent : élan, freinage et virages
    const lent = Math.min(1, dt * 7);
    if (dt > 0) {
      this.acc += (borne((v - this.avant.v) / dt, -9, 9) - this.acc) * lent;
      this.virage += (borne(tourMin(this.yaw - this.avant.yaw) / dt, -5, 5) - this.virage) * lent;
    }
    this.avant.v = v;
    this.avant.yaw = this.yaw;
    this.choc = Math.max(0, this.choc - dt * 3.2);
    this.ph += dt * (m == 'walk' || m == 'carry' ? pas.cadence : 0);
    const sinus = Math.sin(this.ph),
      cosinus = Math.cos(this.ph),
      nuance = (a: number): number => 1 + (a - 1) * (1 - course),
      amplitude = marcheur * (0.5 + course * 0.42) * nuance(d.amp),
      rapide = Math.min(1, dt * 16),
      doux = Math.min(1, dt * 9),
      tourne = (os: number, x: number, y: number = 0, z: number = 0, vitesse: number = rapide) => {
        const r = b[os].rotation;
        r.x += (x - r.x) * vitesse;
        r.y += (y - r.y) * vitesse;
        r.z += (z - r.z) * vitesse;
      };
    const ressort = (os: number, x: number, y: number, z: number, raideur: number) =>
      this.elan.tire(os, b[os].rotation, x, y, z, raideur, dt);
    const souffle =
        Math.sin(t * 1.7 * (emotion.so || 1)) * (0.012 + 0.008 * Math.max(0, (emotion.so || 1) - 1)),
      poids = this.im > 0.6 ? Math.sin(t * 0.55 + this.cl0) : 0;
    let bassin = hauteurBassin(this.ph, pas, d.rebond);
    let debout = false;
    // regard et tête : vers la personne visée, sinon petits coups d'œil
    let teteCote = 0,
      teteHaut = 0;
    if (this.vise) {
      const a = tourMin(Math.atan2(this.vise.x - this.x, this.vise.z - this.z) - this.yaw),
        D = Math.hypot(this.vise.x - this.x, this.vise.z - this.z);
      if (Math.abs(a) < 1.9) {
        teteCote = borne(a, -0.95, 0.95);
        teteHaut = borne(Math.atan2(((o.scale || 1) - (this.vise.o?.scale || 1)) * 1.35, D), -0.4, 0.4);
      }
    } else if (this.im > 1.5) {
      const g = Math.sin(t * 0.37 + this.cl0 * 3);
      teteCote = Math.abs(g) > 0.45 ? Math.sign(g) * 0.55 : 0;
    }
    if (this.cl0 === undefined) this.cl0 = Math.random() * 6;
    // bras : [avant, écart, coude, intérieur, doigts, index, poignet] ; s vaut 1 à gauche, -1 à droite
    // vif : fraction du chemin par image ; 0 : mouvement à ressort, l'épaule part d'abord et la main traîne
    const bras = (gestes: number[][], balancement: number = 0, vif: number = doux) => {
      for (const S of [1, -1]) {
        const a = gestes[S > 0 ? 0 : 1],
          n = S > 0 ? 'L' : 'R';
        if (vif) {
          tourne(NUMERO['arm' + n], a[0] + balancement * S + souffle, 0, S * a[1], vif);
          tourne(NUMERO['fore' + n], a[2], 0, S * a[3], vif);
          tourne(NUMERO['main' + n], a[6] || 0, 0, S * (a[7] || 0), vif);
        } else {
          ressort(NUMERO['arm' + n], a[0] + souffle, 0, S * a[1], 12.5);
          ressort(NUMERO['fore' + n], a[2], 0, S * a[3], 10.5);
          ressort(NUMERO['main' + n], a[6] || 0, 0, S * (a[7] || 0), 9);
        }
        // les doigts ne sont jamais tout à fait immobiles
        const main = vif || doux,
          fremit = a[4] < 1 ? Math.sin(t * 1.3 + S + this.cl0) * 0.05 : 0;
        tourne(NUMERO['doigts' + n], 0, 0, -S * (a[4] + fremit), main);
        tourne(NUMERO['bouts' + n], 0, 0, -S * (a[4] + fremit * 1.6) * 1.1, main);
        tourne(NUMERO['index' + n], 0, 0, -S * (a[5] - fremit), main);
        tourne(NUMERO['indexb' + n], 0, 0, -S * (a[5] - fremit) * 1.1, main);
        tourne(NUMERO['pouce' + n], a[4] * 0.35, 0, -S * a[4] * 0.45, main);
      }
    };
    if (m == 'velo') {
      bassin = poseVelo({ personne: this, dt, v, tourne, teteHaut, teteCote, bras });
      // qui est attablé reste assis, même en parlant
    } else if (m == 'sit' || (this.assis && m == 'talk')) {
      bassin = poseAssis(tourne, teteHaut, teteCote, bras, this.assis);
    } else if (m == 'fall') {
      tourne(0, -1.5);
      tourne(1, 0.15);
      tourne(2, 0.1);
      bras([
        [-0.3, 1.1, -0.4, 0, 0.05, 0],
        [-0.6, 1.1, -0.4, 0, 0.05, 0],
      ]);
      tourne(7, -0.3);
      tourne(8, 0.6);
      tourne(10, 0.1);
      tourne(11, 0.3);
      bassin = 0.16;
    } else if (m == 'air') {
      tourne(0, 0.1);
      tourne(1, 0.1);
      tourne(2, -0.1, teteCote);
      bras([
        [-0.5, 1, -0.7, 0, 0.05, 0],
        [-0.5, 1, -0.7, 0, 0.05, 0],
      ]);
      tourne(7, -0.9);
      tourne(8, 1.1);
      tourne(10, 0.2);
      tourne(11, 0.7);
    } else {
      bassin = poseDebout({
        personne: this,
        d,
        marcheur,
        course,
        tourne,
        sinus,
        nuance,
        poids,
        souffle,
        teteCote,
        emotion,
        teteHaut,
        o,
        m,
        doux,
        cosinus,
        amplitude,
        t,
        bassin,
        bras,
        rapide,
        b,
        pas,
        ressort,
      }); // la canne reste d'aplomb
      debout = true;
    }
    poseVisage({ personne: this, dt, b, emotion, teteCote, m, t });
    b[0].position.y += (bassin - b[0].position.y) * Math.min(1, dt * (debout ? 30 : 14));
    if (debout)
      poseJambes({
        b,
        ph: this.ph,
        pas,
        d,
        poids: borne(b[0].position.x / 0.024, -1, 1),
        vif: Math.min(1, dt * (12 + 32 * Math.max(pas.marche, this.choc))),
      });
    else {
      b[0].position.x *= 1 - lent;
      for (const n of ['L', 'R'])
        b[NUMERO['arm' + n]].position.y += (HAUT_BRAS - b[NUMERO['arm' + n]].position.y) * lent;
    }
    // on monte sur les bordures, sauf en métro, en selle ou en plein saut
    const pied = this.y >= 0 && this.y < 0.3 && m != 'sit' && m != 'velo' ? Person.marche(this.x, this.z) : 0;
    this.pas += (pied - this.pas) * Math.min(1, dt * 16);
    this.m.position.set(this.x, this.y + this.pas, this.z);
    this.m.rotation.y = this.yaw;
  }
}

/** Ce que les étapes de pose se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartagePose {
  personne?: Person;
  dt?: number;
  v?: number;
  tourne?: (os: number, x: number, y?: number, z?: number, vitesse?: number) => void;
  teteHaut?: number;
  teteCote?: number;
  bras?: (gestes: number[][], balancement?: number, vif?: number) => void;
  d?: any;
  marcheur?: number;
  course?: number;
  sinus?: number;
  nuance?: (a: number) => number;
  poids?: number;
  souffle?: number;
  emotion?: any;
  o?: Look;
  m?: string;
  doux?: number;
  cosinus?: number;
  amplitude?: number;
  t?: number;
  bassin?: number;
  rapide?: number;
  b?: THREE.Bone<THREE.Object3DEventMap>[];
  pas?: Pas;
  ressort?: (os: number, x: number, y: number, z: number, raideur: number) => void;
}

/** À vélo. */
function poseVelo({ personne, dt, v, tourne, teteHaut, teteCote, bras }: PartagePose) {
  const lissage = Math.sin(personne.ph),
    g = Math.cos(personne.ph);
  personne.ph += dt * v * 0.9;
  tourne(0, 0.32);
  tourne(1, 0.1);
  tourne(2, -0.25 + teteHaut, teteCote);
  tourne(7, -1.05 + lissage * 0.42, 0, 0);
  tourne(8, 1.25 - g * 0.45);
  tourne(9, 0);
  tourne(10, -1.05 - lissage * 0.42, 0, 0);
  tourne(11, 1.25 + g * 0.45);
  tourne(12, 0);
  const b2 = [-1.15, -0.08, -0.1, 0, 0.35, 1];
  bras([b2, b2]);
  const bassin = 0.93;
  return bassin;
}

/** Assis. */
function poseAssis(
  tourne: (os: number, x: number, y?: number, z?: number, vitesse?: number) => void,
  teteHaut: number,
  teteCote: number,
  bras: (gestes: number[][], balancement?: number, vif?: number) => void,
  table?: Person['assis'],
) {
  tourne(0, 0);
  tourne(1, table?.buste ?? 0.08);
  tourne(2, teteHaut + (table?.tete ?? 0), teteCote);
  for (const i of [7, 10]) {
    tourne(i, -1.45, 0, i == 7 ? -0.1 : 0.1);
    tourne(i + 1, 1.35);
    tourne(i + 2, 0);
  }
  const g = [-1.05, -0.12, -0.35, 0, 1.1, 1];
  bras(table?.bras ?? [g, g], 0, table?.vif);
  const bassin = 0.5;
  return bassin;
}

/** Un accent de la parole : 0 le plus souvent, avec de brefs coups à intervalles irréguliers. */
const accent = (t: number): number => {
  const k = Math.floor(t * 1.45),
    f = t * 1.45 - k,
    fort = Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1;
  return fort > 0.3 ? fort * Math.sin(Math.PI * Math.min(1, f * 1.7)) ** 2 : 0;
};

/** Debout : marche, course, gestes des bras et du corps, et objet tenu. Les jambes viennent après, dans marche.ts. */
function poseDebout({
  personne,
  d,
  marcheur,
  course,
  sinus,
  nuance,
  poids,
  souffle,
  teteCote,
  emotion,
  teteHaut,
  o,
  m,
  t,
  amplitude,
  bassin,
  bras,
  rapide,
  b,
  pas,
  ressort,
}: PartagePose) {
  const g2 = 1 - course,
    ro = d.roulis * marcheur * g2,
    parle = m == 'talk',
    coup = parle ? accent(t + personne.cl0) : 0;

  // ---------- quel geste ? ----------
  let nom = personne.geste;
  if (parle) {
    const choix = PARLE[personne.emo || 'neutre'] || PARLE.neutre;
    nom = choix[Math.floor(t / 2.3) % choix.length];
  } else if (m == 'cheer') nom = 'victoire';
  let g = nom && GESTE[nom];
  if (m == 'carry') {
    const q = [-0.75, -0.05, -0.8, 0, 0.6, 0.5];
    g = [q, q];
    nom = null;
  }
  const tenu = o.tient && GESTE[o.tient],
    attend = personne.im > 3.5 && !tenu && !g && o.attente ? o.attente : null,
    att = attend && GESTE[attend],
    corps = CORPS[g ? nom : attend] || {},
    bat = corps.bat,
    temps = bat ? Math.sin(t * bat.r) : 0;

  // ---------- bassin, buste et tête ----------
  const vivant = 1 - marcheur * 0.6,
    penche = borne(personne.acc * 0.028, -0.16, 0.16),
    tourne = borne(personne.virage * (0.02 + personne.v * 0.018), -0.2, 0.2),
    tremble = emotion.tr ? Math.sin(t * 38) * 0.012 : 0,
    rit = emotion == EMO.rire ? Math.abs(Math.sin(t * 8.5)) : 0,
    // le sursaut : on se tasse, puis on se redresse
    sursaut = Math.sin(personne.choc * Math.PI * 2) * personne.choc * 0.035 * vivant;
  const hanche =
    poids * 0.024 * (corps.px ? 0.3 : 1) + (corps.px || 0) * vivant + sinus * 0.012 * marcheur * g2;
  b[0].position.x += (hanche - b[0].position.x) * Math.min(1, rapide * 0.5);
  ressort(
    0,
    course * 0.1 + d.buste * 0.25 * g2 + penche * 0.4,
    sinus * (0.1 + course * 0.1) * marcheur * nuance(d.hanche),
    sinus * (ro * 0.5 + 0.03 * marcheur * g2) + b[0].position.x * 1.6 * vivant - tourne * 0.4,
    22,
  );
  ressort(
    1,
    0.02 +
      course * 0.13 +
      souffle +
      d.buste * g2 +
      penche +
      ((corps.c || 0) + (emotion.c || 0) * (corps.c ? 0.5 : 1)) * vivant +
      (bat?.buste || 0) * temps +
      coup * 0.05 -
      rit * 0.03,
    -sinus * (0.17 + course * 0.1) * marcheur * nuance(d.epaule) + teteCote * 0.22 + (corps.y || 0) * vivant,
    -sinus * ro - b[0].position.x * 2.4 * vivant + (corps.z || 0) * vivant - tourne + tremble,
    marcheur > 0.5 ? 20 : 11,
  );
  ressort(
    2,
    -course * 0.15 +
      d.tete * g2 +
      (emotion.t || 0) +
      (corps.tt || 0) -
      (emotion.c || 0) * 0.4 -
      penche * 0.7 +
      coup * 0.1 +
      rit * 0.05 +
      teteHaut +
      (o.tient == 'telephone' && !personne.vise && !parle ? 0.26 : 0),
    // la tête compense le balancement des épaules : le regard reste droit
    teteCote * 0.75 + sinus * (0.07 + course * 0.05) * marcheur * nuance(d.epaule),
    (emotion.z || 0) + (corps.tz || 0) + sinus * ro * 0.5 + b[0].position.x * 1.2 * vivant + tourne * 0.6,
    12,
  );
  bassin +=
    sursaut -
    (emotion.c > 0.1 ? 0.012 * vivant : 0) -
    Math.abs(b[0].position.x) * 0.25 -
    Math.max(0, personne.choc - 0.6) * (emotion == EMO.surprise ? -0.16 : 0.02) * vivant;
  if (bat?.saut) bassin += (Math.max(0, temps) * 1.3 - 0.45) * bat.saut;

  // épaules : elles montent avec la peur, le rire ou un haussement
  const epaules =
    (corps.ep || 0) + (emotion.ep || 0) * (corps.ep ? 0.4 : 1) + souffle * 0.35 + rit * 0.014 + coup * 0.006;
  for (const n of ['L', 'R']) {
    const e = b[NUMERO['arm' + n]].position;
    e.y += (HAUT_BRAS + epaules - e.y) * Math.min(1, rapide * 0.9);
  }

  // ---------- bras ----------
  const bal = sinus * amplitude * 0.95 * d.bras,
    traine = Math.sin(personne.ph - 0.55) * marcheur,
    // S : 1 à gauche, -1 à droite ; le coude se plie quand le bras passe devant, la main suit en retard
    enMarche = (S: number): number[] => [
      S * bal,
      0.07 + course * 0.07 + d.ecart * g2 * 0.8 + 0.02 * marcheur,
      d.coude * g2 -
        course * 1.43 -
        Math.max(0, -S * traine) * 0.34 * d.bras * g2 +
        S * traine * 0.22 * course,
      -course * 0.3,
      0.42 + course * 0.9,
      0.32 + course * 0.95,
      S * Math.cos(personne.ph - 0.9) * -0.2 * marcheur * g2,
    ];
  let L = g ? g[0] : att ? att[0] : enMarche(1),
    D = g ? g[1] : att ? att[1] : enMarche(-1),
    pris = !!(g || att);
  if (tenu) {
    if (o.tient == 'baguette') L = tenu[0];
    else D = tenu[1];
    pris = pris && marcheur < 0.5;
  }
  const agite = (a: number[], retard: number): number[] => {
    if (!parle) return a;
    const c = accent(t + personne.cl0 - retard),
      q = [...a];
    q[0] += -c * 0.16 + Math.sin(t * 1.9 + retard * 9) * 0.05;
    q[1] += c * 0.08;
    q[2] += c * 0.34 - 0.06;
    q[6] = (q[6] || 0) + c * 0.3;
    return q;
  };
  L = [...agite(L, 0.09)];
  D = [...agite(D, 0)];
  if (personne.geste == 'salut') {
    D[3] = 1.12 + Math.sin(t * 10) * 0.3;
    D[7] = Math.sin(t * 10 - 0.9) * 0.42; // la main fouette en retard sur l'avant-bras
  }
  if (nom == 'menace') D[2] += Math.sin(t * 13) * 0.28;
  if (nom == 'victoire') {
    L[0] += temps * 0.16;
    D[0] += temps * 0.16;
  }
  bras([L, D], 0, pris ? 0 : Math.min(1, rapide * 1.25));
  if (o.tient == 'canne' && D[0] < 0.5)
    b[NUMERO.mainR].rotation.x = -b[NUMERO.armR].rotation.x - b[NUMERO.foreR].rotation.x - b[1].rotation.x;
  return bassin;
}

/** Le visage : paupières, regard, sourcils et bouche. */
function poseVisage({ personne, dt, b, emotion, teteCote, m, t }: PartagePose) {
  // ---------- visage ----------
  personne.cl -= dt;
  // une fois sur cinq, on cligne deux fois de suite
  if (personne.cl < 0) personne.cl = Math.random() < 0.2 ? 0.32 : 1.5 + Math.random() * 4;
  // les yeux ne glissent pas : ils sautent d'un point à l'autre
  const oeillade = personne.saccade;
  if ((oeillade.t -= dt) < 0) {
    const large = personne.vise || m == 'talk' ? 0.0022 : 0.006;
    oeillade.t = 0.5 + Math.random() * 2.2;
    oeillade.x = (Math.random() * 2 - 1) * large;
    oeillade.y = (Math.random() * 2 - 1) * large * 0.5;
  }
  const lissage = Math.min(1, dt * 13),
    vite = Math.min(1, dt * 34),
    etire = (os: number, axe: 'x' | 'y' | 'z', taille: number, vitesse: number = lissage) => {
      b[os].scale[axe] += (taille - b[os].scale[axe]) * vitesse;
    },
    plat = (os: number, x: number, y: number, vitesse: number = lissage) => {
      etire(os, 'x', x, vitesse);
      etire(os, 'y', y, vitesse);
      etire(os, 'z', Math.min(1, y > 0.02 ? 1 : 0.001), vitesse);
    };
  const ferme = personne.cl < 0.13 ? 1 : (emotion.p ?? 0);
  const voile = (os: number, y: number, vitesse: number) => {
    etire(os, 'y', Math.max(0.001, y), vitesse);
    const n = b[os].scale.y > 0.045 ? 1 : 0.001;
    b[os].scale.x = b[os].scale.z = n;
  };
  voile(NUMERO.paupiere, ferme, vite);
  voile(NUMERO.joue, emotion.j || 0, lissage);
  const oeil = emotion.e || 1;
  b[NUMERO.yeux].scale.set(1, b[NUMERO.yeux].scale.y + (oeil - b[NUMERO.yeux].scale.y) * lissage, 1);
  const regard = b[NUMERO.regard];
  regard.position.x +=
    (personne.r0.x +
      (emotion.rx || 0) +
      oeillade.x +
      borne(teteCote - b[2].rotation.y, -0.6, 0.6) * 0.014 -
      regard.position.x) *
    vite;
  regard.position.y += (personne.r0.y + (emotion.ry || 0) + oeillade.y - regard.position.y) * vite;
  etire(NUMERO.regard, 'x', 1);
  for (const S of [1, -1]) {
    const i = NUMERO[S > 0 ? 'sourcilL' : 'sourcilR'],
      q = b[i];
    q.position.y +=
      (personne.s0 +
        (emotion.sy || 0) +
        (S > 0 ? emotion.d || 0 : 0) +
        (m == 'talk' ? accent(t + personne.cl0) * 0.011 : 0) +
        personne.choc * 0.006 -
        q.position.y) *
      lissage;
    q.rotation.z += (-S * (emotion.si || 0) - q.rotation.z) * lissage;
  }
  // la bouche suit la voix enregistrée ; sans elle : des syllabes inégales, et un souffle entre deux morceaux de phrase
  const phrase = borne(Math.sin(t * 1.9) * 3 + 2.3, 0.06, 1),
    voix = m == 'talk' ? forceVoix() : null,
    parole =
      m == 'talk'
        ? (voix ??
          borne(0.45 + 0.34 * Math.sin(t * 17) + 0.32 * Math.sin(t * 10.7 + 1), 0.03, 1) * phrase +
            accent(t + personne.cl0) * 0.2)
        : 0;
  let forme = m == 'cheer' ? 'sourire' : m == 'fall' ? 'rond' : emotion.b,
    ouverture = m == 'cheer' ? 1.4 : m == 'fall' ? 1.4 : emotion.o,
    largeur = emotion.w || 1;
  if (forme == 'moue' && parole > 0.5) {
    forme = 'rond';
    ouverture = 0.45 + parole * 0.5;
    largeur = 1.25;
  } else if (parole)
    ouverture =
      forme == 'sourire' ? 0.3 + parole * Math.max(0.75, ouverture) : ouverture * (0.6 + parole * 0.6);
  // la bouche s'étire sur les « i » et se resserre sur les « o »
  if (parole && forme == 'sourire') largeur *= 1 + 0.14 * Math.sin(t * 6.3) * phrase;
  const coin = b[NUMERO.bouche].rotation;
  coin.z += ((emotion.bz || 0) - coin.z) * lissage;
  const vitesseBouche = m == 'talk' ? vite : lissage;
  plat(
    NUMERO.bouche,
    forme == 'sourire' ? largeur : 0.001,
    forme == 'sourire' ? ouverture : 0.001,
    vitesseBouche,
  );
  plat(NUMERO.moue, forme == 'moue' ? 1 : 0.001, forme == 'moue' ? ouverture : 0.001, vitesseBouche);
  plat(
    NUMERO.rond,
    forme == 'rond' ? 0.75 * largeur + ouverture * 0.25 : 0.001,
    forme == 'rond' ? ouverture : 0.001,
    vitesseBouche,
  );
  const goutte = emotion.g ? 0.85 + Math.sin(t * 5) * 0.15 : 0.001;
  plat(NUMERO.goutte, goutte, goutte);
}
