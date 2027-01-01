/**
 * Un personnage : un seul maillage par personne, animé par un squelette.
 *
 * Le dossier se lit dans cet ordre :
 * 1. squelette.ts : la liste des os ;
 * 2. corps.ts : le corps, modelé une fois pour toutes et attaché aux os ;
 * 3. ce fichier : Person bouge les os à chaque image (pose), et la carte graphique déforme le maillage ;
 * 4. expressions.ts et garderobe.ts : de simples tableaux de réglages, faciles à modifier.
 */
import * as THREE from 'three';
import { toon } from '../image/textures.js';
import { POSITIONS, PARENTS, NUMERO, borne, tourMin } from './squelette.js';
import { body } from './corps.js';
import { MARCHE_NORMALE, DEMARCHES, EMO, GESTE, PARLE } from './expressions.js';
import { niveau } from '../image/qualite.js';
import type { Look } from '../commun/types.js';

const peau = toon({ vertexColors: true, roughness: 0.78, side: 2 });
let dernierAffinage = 0;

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
      course = borne((v - 2.4) / 3, 0, 1),
      marcheur = Math.min(1, v / 1.1),
      emotion = EMO[this.emo || (course > 0.5 ? 'joie' : this.hum)] || EMO.neutre;
    this.ph += dt * (v < 0.05 ? 0 : (3.6 + v * 1.28) * (1 + (d.cad - 1) * (1 - course)));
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
    const souffle = Math.sin(t * 1.7) * 0.012,
      poids = this.im > 0.6 ? Math.sin(t * 0.55 + this.cl0) : 0;
    let bassin =
      0.688 -
      marcheur * 0.012 +
      Math.abs(cosinus) * marcheur * (0.02 * nuance(d.rebond) + course * 0.045) -
      (emotion == EMO.triste ? 0.008 : 0);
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
    const bras = (gestes: number[][], balancement: number = 0, vif: number = doux) => {
      for (const S of [1, -1]) {
        const a = gestes[S > 0 ? 0 : 1],
          n = S > 0 ? 'L' : 'R';
        tourne(NUMERO['arm' + n], a[0] + balancement * S + souffle, 0, S * a[1], vif);
        tourne(NUMERO['fore' + n], a[2], 0, S * a[3], vif);
        tourne(NUMERO['main' + n], a[6] || 0, 0, 0, vif);
        tourne(NUMERO['doigts' + n], 0, 0, -S * a[4], vif);
        tourne(NUMERO['bouts' + n], 0, 0, -S * a[4] * 1.1, vif);
        tourne(NUMERO['index' + n], 0, 0, -S * a[5], vif);
        tourne(NUMERO['indexb' + n], 0, 0, -S * a[5] * 1.1, vif);
        tourne(NUMERO['pouce' + n], a[4] * 0.35, 0, -S * a[4] * 0.45, vif);
      }
    };
    if (m == 'velo') {
      bassin = poseVelo({ personne: this, dt, v, tourne, teteHaut, teteCote, bras });
    }
    // qui est attablé reste assis, même en parlant
    if (m == 'sit' || (this.assis && m == 'talk')) {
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
      }); // la canne reste d'aplomb
    }
    poseVisage({ personne: this, dt, b, emotion, teteCote, m, t });
    b[0].position.y += (bassin - b[0].position.y) * Math.min(1, dt * 14);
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

/** Debout : marche, course, gestes des bras et objet tenu. */
function poseDebout({
  personne,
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
}: PartagePose) {
  const ro = d.roulis * marcheur * (1 - course),
    g2 = 1 - course;
  tourne(
    0,
    course * 0.1 + d.buste * 0.25 * g2,
    sinus * 0.07 * marcheur * nuance(d.hanche),
    sinus * ro * 0.5 + poids * 0.035,
  );
  tourne(
    1,
    0.02 + course * 0.13 + souffle + d.buste * g2,
    -sinus * 0.13 * marcheur * nuance(d.epaule) + teteCote * 0.18,
    -sinus * ro - poids * 0.05,
  );
  tourne(
    2,
    -course * 0.15 +
      d.tete * g2 +
      (emotion.t || 0) +
      teteHaut +
      (o.tient == 'telephone' && !personne.vise && m != 'talk' ? 0.26 : 0),
    teteCote * 0.75 + sinus * 0.06 * marcheur * nuance(d.epaule),
    (emotion.z || 0) + sinus * ro * 0.5,
    doux,
  );
  const ec = d.ecart * g2,
    se = d.serre * g2,
    ge = nuance(d.genou);
  for (const [S, i] of [
    [1, 7],
    [-1, 10],
  ]) {
    const ss = sinus * S,
      cc = cosinus * S;
    tourne(i, -ss * amplitude - course * 0.15, S * d.pieds * g2, S * (ec * 0.35 - se) + poids * 0.03);
    tourne(
      i + 1,
      marcheur * (0.12 + Math.max(0, cc) * (0.65 * ge + course * 0.95)) + (poids * S < -0.3 ? 0.12 : 0),
    );
    tourne(i + 2, -ss * 0.2 * marcheur - (poids * S < -0.3 ? 0.1 : 0));
  }
  let g = personne.geste && GESTE[personne.geste];
  if (m == 'talk') {
    const largeur = PARLE[personne.emo || 'neutre'] || PARLE.neutre;
    g = GESTE[largeur[Math.floor(t / 2.3) % largeur.length]];
  } else if (m == 'cheer') {
    g = GESTE.victoire;
    bassin += Math.abs(Math.sin(t * 6)) * 0.1;
  } else if (m == 'carry') {
    const q = [-0.75, -0.05, -0.8, 0, 0.6, 0.5];
    g = [q, q];
  }
  const tenu = o.tient && GESTE[o.tient],
    att = personne.im > 3.5 && !tenu && !g && o.attente ? GESTE[o.attente] : null,
    viv = m == 'talk' ? 1 : 0,
    bal = sinus * amplitude * 0.85 * d.bras;
  const marche = [
    bal * 0,
    0.06 + course * 0.06 + ec * 0.8,
    d.coude * g2 - course * 1.43,
    0,
    0.42 + course * 0.9,
    0.32 + course * 0.95,
  ];
  let L = g ? g[0] : att ? att[0] : marche,
    D = g ? g[1] : att ? att[1] : marche;
  if (tenu) {
    if (o.tient == 'baguette') L = tenu[0];
    else D = tenu[1];
  }
  const agite = (bras: number[], decalage: number): number[] =>
      viv
        ? [
            bras[0] + Math.sin(t * 3.1 + decalage) * 0.13,
            bras[1] + Math.sin(t * 2.3 + decalage) * 0.05,
            bras[2] + Math.sin(t * 4 + decalage) * 0.18,
            bras[3],
            bras[4],
            bras[5],
          ]
        : bras,
    balL = L == marche ? bal : 0,
    balD = D == marche ? -bal : 0;
  L = [...agite(L, 0)];
  D = [...agite(D, 2)];
  L[0] += balL;
  D[0] += balD;
  if (personne.geste == 'salut') D[3] = 1.15 + Math.sin(t * 11) * 0.35;
  if (personne.geste == 'menace') D[2] += Math.sin(t * 13) * 0.28;
  bras([L, D], 0, g || att ? doux : rapide);
  if (o.tient == 'canne' && D[0] < 0.5)
    b[NUMERO.mainR].rotation.x = -b[NUMERO.armR].rotation.x - b[NUMERO.foreR].rotation.x - b[1].rotation.x;
  return bassin;
}

/** Le visage : paupières, regard, sourcils et bouche. */
function poseVisage({ personne, dt, b, emotion, teteCote, m, t }: PartagePose) {
  // ---------- visage ----------
  personne.cl -= dt;
  if (personne.cl < 0) personne.cl = 1.5 + Math.random() * 4;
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
      borne(teteCote - b[2].rotation.y, -0.6, 0.6) * 0.014 -
      regard.position.x) *
    lissage;
  regard.position.y += (personne.r0.y + (emotion.ry || 0) - regard.position.y) * lissage;
  etire(NUMERO.regard, 'x', 1);
  for (const S of [1, -1]) {
    const i = NUMERO[S > 0 ? 'sourcilL' : 'sourcilR'],
      q = b[i];
    q.position.y +=
      (personne.s0 +
        (emotion.sy || 0) +
        (S > 0 ? emotion.d || 0 : 0) +
        (m == 'talk' ? Math.max(0, Math.sin(t * 2.7)) * 0.005 : 0) -
        q.position.y) *
      lissage;
    q.rotation.z += (-S * (emotion.si || 0) - q.rotation.z) * lissage;
  }
  const parole = m == 'talk' ? borne(0.5 + 0.32 * Math.sin(t * 17) + 0.3 * Math.sin(t * 10.7 + 1), 0, 1) : 0;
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
