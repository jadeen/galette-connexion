/**
 * La marche et la course, construites à partir des pieds.
 *
 * On décide d'abord où va chaque pied : il se pose sur le talon, reste collé au sol pendant que le corps avance,
 * roule sur la pointe, puis revient en l'air. Les angles de la hanche et du genou s'en déduisent ensuite par un
 * calcul de triangle (la « cinématique inverse »). C'est ce qui évite aux pieds de patiner ou de flotter.
 */
import type * as THREE from 'three';
import { borne, NUMERO, PI } from './squelette.js';

/** Longueur de la cuisse, et du tibia, une fois le corps tassé ; hauteur de la cheville ; hanche sous le bassin. */
const OS = 0.3034,
  CHEVILLE = 0.0592,
  HANCHE = 0.022;

/** Ce qu'il faut savoir du pas en cours. */
export interface Pas {
  /** Demi-longueur du chemin du pied au sol, en mètres. */
  A: number;
  /** Part du cycle où le pied touche le sol : 0.6 en marchant, 0.34 en courant. */
  appui: number;
  /** Vitesse du cycle, en radians par seconde. */
  cadence: number;
  /** De 0 (à l'arrêt) à 1 (marche établie), et de 0 (marche) à 1 (course). */
  marche: number;
  course: number;
  /** Hauteur à laquelle le pied se lève. */
  leve: number;
}

/**
 * Règle le pas sur la vitesse. Le pied au sol recule exactement aussi vite que le corps avance : c'est la
 * longueur du pas qui fixe la cadence, et non l'inverse. d : démarche ; taille : échelle du personnage.
 */
export function reglePas(v: number, d: any, taille: number, pivote: number): Pas {
  const u = v / taille,
    course = borne((v - 2.4) / 3, 0, 1),
    marche = borne(u / 0.5, 0, 1),
    style = 1 + (d.amp / d.cad - 1) * (1 - course),
    A = borne((0.13 + 0.16 * Math.min(1, u / 1.4)) * style + course * 0.08, 0.1, 0.37),
    appui = 0.6 - 0.26 * course,
    genou = 1 + (d.genou - 1) * (1 - course);
  return {
    A,
    appui,
    // quand on tourne sur place, on piétine
    cadence: Math.max(Math.min(17, (PI * appui * u) / A), marche < 0.1 ? pivote * 8 : 0),
    marche,
    course,
    leve: (0.055 * genou + 0.17 * course) * Math.max(marche, pivote * 0.8),
  };
}

/** Place d'un pied à l'instant φ du cycle (0 : le talon se pose) : avance, hauteur, et pointe vers le bas. */
function trajet(phi: number, p: Pas): [number, number, number] {
  const A = p.A * p.marche,
    talon = -0.38 * p.marche * (1 - p.course * 0.75),
    pointe = (0.62 + p.course * 0.25) * p.marche;
  if (phi < p.appui) {
    const s = phi / p.appui,
      pose = Math.max(0, 1 - s / 0.2),
      roule = Math.max(0, (s - 0.62) / 0.38),
      r = roule * roule * (3 - 2 * roule);
    return [A * (1 - 2 * s), 0.02 * pose * p.marche + 0.07 * r * p.marche, talon * pose + pointe * r];
  }
  const s = (phi - p.appui) / (1 - p.appui),
    avance = s * s * (3 - 2 * s),
    fin = Math.max(0, (s - 0.45) / 0.55);
  return [
    A * (2 * avance - 1),
    0.07 * p.marche * (1 - s) ** 2 + p.leve * Math.sin(PI * Math.pow(s, 0.8)) + 0.02 * p.marche * s * s,
    pointe * (1 - Math.min(1, s / 0.55)) + talon * fin * fin * (3 - 2 * fin),
  ];
}

/** Hauteur du bassin : au plus bas quand les jambes sont écartées, au plus haut quand l'une passe sous le corps. */
export function hauteurBassin(ph: number, p: Pas, rebond: number): number {
  const A = p.A * p.marche,
    ecart = 0.6 - Math.sqrt(0.36 - A * A),
    marche = 0.686 - 0.004 * p.marche - ecart * 0.66 * (0.5 - 0.5 * Math.cos(2 * ph)),
    // en courant, c'est l'inverse : le corps s'écrase sur l'appui et s'envole entre deux foulées
    envol = Math.cos(2 * (ph - PI / 2 - 0.42 * 2 * PI)),
    course = 0.655 + 0.05 * envol;
  return (
    marche +
    (course - marche) * p.course +
    (rebond - 1) * 0.011 * p.marche * (1 - p.course) * Math.abs(Math.cos(ph))
  );
}

/** Pose des deux jambes. */
export interface Appuis {
  b: THREE.Bone[];
  ph: number;
  pas: Pas;
  d: any;
  /** De quel côté le corps repose à l'arrêt, de -1 à 1. */
  poids: number;
  /** Fraction du chemin à faire à cette image. */
  vif: number;
}

export function poseJambes({ b, ph, pas, d, poids, vif }: Appuis) {
  const bassin = b[0],
    g = 1 - pas.course,
    repos = 1 - pas.marche;
  for (const S of [1, -1]) {
    const [cuisse, tibia, pied] = S > 0 ? [7, 8, 9] : [10, 11, 12],
      phi = ((((ph - PI / 2) / (2 * PI) + (S > 0 ? 0 : 0.5)) % 1) + 1) % 1,
      libre = Math.max(0, -poids * S) * repos;
    let [z, y, pointe] = trajet(phi, pas);
    // à l'arrêt, la jambe qui ne porte pas avance un peu et se détend
    z += libre * 0.05;
    y += libre * 0.012;
    pointe += libre * 0.16;
    const hanche = bassin.position.y - HANCHE + S * 0.092 * Math.sin(bassin.rotation.z),
      envol = Math.max(0, hanche - y - CHEVILLE - 2 * OS),
      bas = hanche - CHEVILLE - y,
      D = Math.min(2 * OS - 0.002, Math.hypot(bas, z)),
      genou = 2 * Math.acos(borne(D / (2 * OS), 0, 1)),
      avant = Math.atan2(z, bas) + genou / 2,
      cote =
        -bassin.position.x / 0.6 -
        bassin.rotation.z +
        S * (d.ecart * 0.35 - d.serre) * g * pas.marche +
        S * 0.03 * repos;
    const vers = (os: THREE.Bone, x: number, ry: number, rz: number) => {
      os.rotation.x += (x - os.rotation.x) * vif;
      os.rotation.y += (ry - os.rotation.y) * vif;
      os.rotation.z += (rz - os.rotation.z) * vif;
    };
    const x = -avant - bassin.rotation.x;
    vers(b[cuisse], x, S * (d.pieds * g + 0.1 * repos) - bassin.rotation.y * 0.8, cote);
    vers(b[tibia], genou, 0, 0);
    // le pied garde son angle avec le sol, quels que soient la hanche et le genou ; en l'air, il pointe
    vers(
      b[pied],
      pointe + Math.min(0.7, envol * 7) - (x + genou + bassin.rotation.x),
      0,
      -cote - bassin.rotation.z,
    );
  }
}

/** Ressorts : un os rejoint sa place avec un peu d'élan, la dépasse à peine, puis s'y arrête. */
export class Ressorts {
  vitesses = new Float32Array(Object.keys(NUMERO).length * 3);
  /** raideur : plus elle est grande, plus l'os est vif ; 0.62 est la part de frein. */
  tire(os: number, rotation: THREE.Euler, x: number, y: number, z: number, raideur: number, dt: number) {
    const v = this.vitesses,
      h = Math.min(dt, 0.05) / 2;
    // deux demi-pas : le calcul reste stable même quand le jeu rame
    for (let k = 0; k < 2; k++) {
      v[os * 3] += ((x - rotation.x) * raideur * raideur - 1.24 * raideur * v[os * 3]) * h;
      v[os * 3 + 1] += ((y - rotation.y) * raideur * raideur - 1.24 * raideur * v[os * 3 + 1]) * h;
      v[os * 3 + 2] += ((z - rotation.z) * raideur * raideur - 1.24 * raideur * v[os * 3 + 2]) * h;
      rotation.x += v[os * 3] * h;
      rotation.y += v[os * 3 + 1] * h;
      rotation.z += v[os * 3 + 2] * h;
    }
  }
}
