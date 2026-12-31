/**
 * Une surprise rue Saint-Hélier : à la terrasse du Piccante, Mickael et Gwen partagent une pizza et grattent
 * des tickets « GOAL ». Ils perdent presque toujours. Presque.
 *
 * Chacun répète la même suite d'actions (SUITE), décalée de celle de l'autre. Leurs répliques sont
 * dans histoire.ts, et leur table est celle que la ville a posée devant le restaurant.
 */
import * as THREE from 'three';
import { mk, tex, toon } from '../image/textures.js';
import { scene } from './scene.js';
import { monde, npcs, partie } from './etat.js';
import { npc } from './decor.js';
import { dist, moi, toast } from './outils.js';
import { sfx } from '../commun/audio.js';
import { NUMERO } from '../personnages/squelette.js';
import { GRATTEURS } from './histoire.js';
import { talk } from './mission.js';
import type { Look } from '../commun/types.js';
import type { Person } from '../personnages/personne.js';

/** Le restaurant : la table la plus proche de ce point est la leur. */
const PICCANTE = { x: 654, z: 457 };

const LOOKS: Record<string, Look> = {
  mickael: {
    skin: '#e8b48c',
    hair: '#5a3822',
    style: 'short',
    beard: 1,
    top: '#d8323c',
    stripe: '#26262b',
    pants: '#2f3a5a',
    shoes: '#fff6ea',
    echarpe: '#d8323c',
    fat: 1.2,
    scale: 1.02,
    nez: 1.3,
    hum: 'joie',
  },
  // « gwen » tout court est déjà Gwenolé, le boucher de l'histoire
  gwenPiccante: {
    skin: '#b97f56',
    hair: '#1e181c',
    style: 'frise',
    top: '#ffc94a',
    pants: '#3f6cb0',
    shoes: '#ef5b50',
    lunettes: ['#3a2a34', 0],
    scale: 1,
    hum: 'malice',
  },
};

/** Les actions, dans l'ordre, et leur durée en secondes. */
const SUITE: [string, number][] = [
  ['gratte', 6.5],
  ['resultat', 3.2],
  ['mange', 5.5],
];

/** Bras posés sur la table : [avant, écart, coude, intérieur, doigts, index, poignet]. */
const POSE = [-0.88, 0.02, -0.92, -0.32, 0.4, 0.3, 0.35],
  GRATTE = [-0.98, -0.02, -0.72, -0.62, 0.9, 0.6, 0.6],
  BOUCHE = [-1.6, 0.12, -1.65, -0.7, 0.8, 0.6, 0],
  EN_LAIR = [-2.75, 0.3, -0.25, 0, 1.5, 1.45, 0];

/** Un des deux joueurs, avec son ticket. */
interface Gratteur {
  p: Person;
  /** Action en cours (rang dans SUITE) et temps passé à la faire. */
  a: number;
  t: number;
  /** Le ticket en cours est-il gagnant ? */
  gagne: boolean;
  /** Part déjà grattée, en dixièmes, telle qu'elle est dessinée. */
  dessin: number;
  toile: HTMLCanvasElement;
  image: THREE.Texture;
  piece: THREE.Mesh;
  part: THREE.Mesh;
}

let duo: Gratteur[] = [],
  /** Pizza, verres et tickets posés sur la table. */
  decor: THREE.Group,
  confettis: THREE.InstancedMesh,
  /** Temps restant avant la fin de la fête. */
  fete = 0,
  installes = false,
  /** Ont-ils déjà gagné devant le joueur, et déjà offert un ticket ? */
  vus = false,
  offert = false;

/** Dessine un ticket, gratté à k dixièmes. */
function dessine(toile: HTMLCanvasElement, k: number, gagne: boolean) {
  const g = toile.getContext('2d'),
    { width: L, height: H } = toile;
  // le terrain
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? '#2f9a4c' : '#3bb05a';
    g.fillRect(0, (i * H) / 6, L, H / 6 + 1);
  }
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5;
  g.strokeRect(5, 5, L - 10, H - 10);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 60px Figtree,Arial,sans-serif';
  g.lineWidth = 12;
  g.lineJoin = 'round';
  g.strokeStyle = '#1d3a6e';
  g.strokeText('GOAL', L / 2, 48);
  g.fillStyle = '#ffd23f';
  g.fillText('GOAL', L / 2, 48);
  // trois cases à gratter : un ballon pour gagner, un poteau sinon
  for (let i = 0; i < 3; i++) {
    const y = 88 + i * 54,
      fait = Math.max(0, Math.min(1, (k / 10) * 3 - i)),
      ballon = gagne || i == 1;
    g.fillStyle = '#fff6e2';
    g.fillRect(20, y, L - 40, 44);
    g.fillStyle = ballon ? '#26262b' : '#d8323c';
    g.font = '900 34px Figtree,Arial,sans-serif';
    if (ballon) {
      g.beginPath();
      g.arc(L / 2, y + 22, 17, 0, 7);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(L / 2 - 5, y + 17, 7, 0, 7);
      g.fill();
    } else g.fillText('RATÉ', L / 2, y + 24);
    g.fillStyle = '#b9bec8';
    g.fillRect(20 + (L - 40) * fait, y, (L - 40) * (1 - fait), 44);
  }
}

/** Une pièce de décor, posée dans un groupe. */
function pose(
  groupe: THREE.Object3D,
  forme: THREE.BufferGeometry,
  matiere: THREE.Material,
  x: number,
  y: number,
  z: number,
) {
  const m = new THREE.Mesh(forme, matiere);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  groupe.add(m);
  return m;
}

/** Fabrique les deux clients, leur repas et leurs tickets. Rien n'est visible tant qu'on est loin. */
export function mkGratteurs() {
  const uni = (color: number) => toon({ color, roughness: 0.7 }),
    pate = uni(0xe0a04a),
    sauce = uni(0xc9341f),
    fromage = uni(0xffd98a),
    olive = uni(0x2b2b31),
    // une part : un triangle épais, la pointe vers le bas
    part = new THREE.CylinderGeometry(0.15, 0.15, 0.018, 5, 1, false, -0.4, 0.8)
      .rotateX(Math.PI / 2)
      .rotateZ(Math.PI)
      .translate(0, -0.02, 0);
  decor = new THREE.Group();
  decor.visible = false;
  scene.add(decor);

  // la pizza, au milieu, sur le côté : il en manque déjà un quart
  const pizza = new THREE.Group();
  pizza.position.set(0, 0.77, -0.2);
  pose(pizza, new THREE.CylinderGeometry(0.165, 0.15, 0.012, 24), uni(0xfff6e2), 0, 0, 0);
  pose(pizza, new THREE.CylinderGeometry(0.145, 0.145, 0.02, 24, 1, false, 0, 4.9), pate, 0, 0.014, 0);
  pose(pizza, new THREE.CylinderGeometry(0.126, 0.126, 0.02, 24, 1, false, 0, 4.9), sauce, 0, 0.018, 0);
  for (let i = 0; i < 9; i++) {
    const a = 0.3 + i * 0.52,
      r = i % 2 ? 0.09 : 0.05;
    pose(
      pizza,
      new THREE.CylinderGeometry(i % 3 ? 0.022 : 0.012, 0.022, 0.012, 10),
      i % 3 ? fromage : olive,
      Math.sin(a) * r,
      0.03,
      Math.cos(a) * r,
    );
  }
  decor.add(pizza);
  for (const [x, z, c] of [
    [0.09, 0.25, 0xf0923c],
    [-0.09, 0.25, 0xc9341f],
  ])
    pose(
      decor,
      new THREE.CylinderGeometry(0.034, 0.026, 0.11, 12),
      toon({ color: c, roughness: 0.2 }),
      x,
      0.815,
      z,
    );

  duo = ['mickael', 'gwenPiccante'].map((nom, i) => {
    const p = npc(nom, LOOKS[nom], 0, 0, 0, 'sit'),
      toile = mk(192, 256);
    p.m.visible = false;
    dessine(toile, 0, false);
    const image = tex(toile),
      cote = i ? -1 : 1,
      ticket = pose(
        decor,
        new THREE.BoxGeometry(0.15, 0.004, 0.2),
        toon({ map: image, roughness: 0.6 }),
        cote * 0.25,
        0.764,
        0,
      );
    ticket.rotation.y = (cote * Math.PI) / 2 + 0.12;
    // la pièce et la part de pizza suivent la main droite
    const main = p.b[NUMERO.mainR],
      piece = pose(
        main,
        new THREE.CylinderGeometry(0.02, 0.02, 0.005, 14).rotateZ(Math.PI / 2),
        toon({ color: 0xffc84a, metalness: 0.6, roughness: 0.3 }),
        0.012,
        -0.13,
        0.03,
      ),
      morceau = pose(main, part, fromage, 0.02, -0.12, 0.03);
    pose(morceau, new THREE.BoxGeometry(0.13, 0.03, 0.03), pate, 0, 0.125, 0);
    morceau.visible = false;
    return { p, a: i * 2, t: i * 2, gagne: false, dessin: 0, toile, image, piece, part: morceau };
  });

  // les tickets perdants, jetés sous la table
  const perdu = mk(192, 256);
  dessine(perdu, 10, false);
  const jetes = toon({ map: tex(perdu), roughness: 0.8 });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      r = 0.35 + (i % 3) * 0.22;
    pose(
      decor,
      new THREE.BoxGeometry(0.15, 0.004, 0.2),
      jetes,
      Math.cos(a) * r,
      0.012 + i * 0.002,
      Math.sin(a) * r,
    ).rotation.y = a * 1.7;
  }

  confettis = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.05, 0.03),
    new THREE.MeshBasicMaterial({ side: 2 }),
    70,
  );
  const couleurs = ['#ffd23f', '#ef5b50', '#3fb47c', '#3f8fd8', '#fff6e2'];
  for (let i = 0; i < 70; i++) confettis.setColorAt(i, new THREE.Color(couleurs[i % 5]));
  confettis.frustumCulled = false;
  confettis.visible = false;
  scene.add(confettis);
}

/** Assoit le duo dès que la table du restaurant est construite. */
function installe(): boolean {
  let table: number[], chaises: number[][];
  const loin = (o: number[]) => Math.hypot(o[0] - PICCANTE.x, o[2] - PICCANTE.z);
  for (const carre of monde.city.tuiles.values())
    for (const t of carre.tb || [])
      if (loin(t) < 3 && (!table || loin(t) < loin(table))) {
        table = t;
        chaises = carre.chs.filter((c: number[]) => Math.hypot(c[0] - t[0], c[2] - t[2]) < 0.9);
      }
  if (chaises?.length != 2) return false;
  const [x, , z] = table;
  duo.forEach(({ p }, i) => {
    const [cx, , cz, cap] = chaises[i];
    // un peu avancés sur leur chaise, pour atteindre la table
    Object.assign(p, { x: cx + Math.sin(cap) * 0.06, z: cz + Math.cos(cap) * 0.06, yaw: cap });
  });
  decor.position.set(x, 0, z);
  decor.rotation.y = Math.atan2(-(chaises[0][2] - z), chaises[0][0] - x);
  return true;
}

/** GOAL ! Les deux lèvent les bras, sous les confettis. */
function goal(q: Gratteur, D: number) {
  fete = 4.5;
  for (const { p } of duo) p.sent('rire', 4.5);
  if (D > 16) return;
  vus = true;
  sfx.ok();
  toast(q.p == npcs.gwenPiccante ? GRATTEURS.goal[1] : GRATTEURS.goal[0], 5);
}

/** Fait vivre le duo, à chaque image. */
export function runGratteurs(dt: number) {
  if (!duo.length) return;
  const D = dist(PICCANTE, moi());
  if (D < 85 && !installes) installes = installe();
  const visible = installes && D < 80;
  for (const { p } of duo) p.m.visible = visible;
  decor.visible = visible && D < 55;
  confettis.visible = decor.visible && fete > 0;
  if (!decor.visible) return;

  fete = Math.max(0, fete - dt);
  if (confettis.visible) lanceConfettis(4.5 - fete);
  const parle = partie.talk && duo.some(({ p }) => p == partie.talk.who || p == partie.talk.autre);
  for (const q of duo) {
    if (!parle) avance(q, dt, D);
    anime(q, parle);
    ecarteJoueur(q.p);
  }
}

/** Passe d'une action à la suivante. */
function avance(q: Gratteur, dt: number, D: number) {
  if (fete > 0) return;
  q.t += dt;
  const [action, duree] = SUITE[q.a];
  if (action == 'gratte') {
    const k = Math.min(10, Math.floor((q.t / (duree - 0.6)) * 11));
    if (k != q.dessin) {
      q.dessin = k;
      dessine(q.toile, k, q.gagne);
      q.image.needsUpdate = true;
    }
  }
  if (q.t < duree) return;
  q.t = 0;
  q.a = (q.a + 1) % SUITE.length;
  if (SUITE[q.a][0] == 'resultat') {
    if (q.gagne) goal(q, D);
    else q.p.sent(['triste', 'colere', 'gene'][(Math.random() * 3) | 0], 3);
  } else if (SUITE[q.a][0] == 'gratte') {
    // la première fois qu'on s'approche, le ticket suivant est toujours le bon
    q.gagne = vus ? Math.random() < 0.12 : D < 14;
    q.dessin = 0;
    dessine(q.toile, 0, q.gagne);
    q.image.needsUpdate = true;
  }
}

/** Donne à chacun la pose de son action. */
function anime(q: Gratteur, parle: boolean) {
  const { p, t } = q,
    action = parle ? 'parle' : fete > 0 ? 'fete' : SUITE[q.a][0],
    autre = duo.find((o) => o != q).p;
  q.piece.visible = action == 'gratte';
  q.part.visible = action == 'mange';
  if (action == 'gratte') {
    const main = [...GRATTE];
    main[3] += Math.sin(p.t * 19) * 0.16;
    main[0] += Math.sin(t * 0.9) * 0.05;
    p.assis = { bras: [POSE, main], buste: 0.2, tete: 0.3, vif: 0.6 };
    p.vise = null;
  } else if (action == 'mange') {
    // la main va de la table à la bouche, trois fois
    const k = Math.max(0, Math.sin((t / SUITE[2][1]) * Math.PI * 6 - Math.PI / 2)) ** 0.6;
    p.assis = { bras: [POSE, GRATTE.map((v, i) => v + (BOUCHE[i] - v) * k)], buste: 0.12, tete: 0.05 };
    if (k > 0.7) p.sent('joie', 0.4);
    p.vise = autre;
  } else if (action == 'fete') {
    const saut = Math.sin(p.t * 9) * 0.2,
      haut = EN_LAIR.map((v, i) => (i ? v : v + saut));
    p.assis = { bras: [haut, haut], buste: -0.05, tete: -0.15 };
    p.vise = null;
  } else {
    p.assis = { bras: [POSE, POSE], buste: 0.1, tete: 0 };
    if (action == 'resultat') p.vise = t > 1.2 ? autre : null;
  }
}

const brouillon = new THREE.Object3D();
/** Les confettis montent puis retombent en tournant. t : secondes depuis le but. */
function lanceConfettis(t: number) {
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4,
      v = 0.5 + ((i * 7) % 10) / 9,
      y = 1.1 + (2.6 + ((i * 3) % 7) * 0.25) * t * Math.exp(-t * 0.9) - 0.35 * t;
    brouillon.position.set(
      decor.position.x + Math.cos(a) * v * (1 - Math.exp(-t * 2)),
      Math.max(0.02, y),
      decor.position.z + Math.sin(a) * v * (1 - Math.exp(-t * 2)),
    );
    if (y > 0.02) brouillon.rotation.set(t * 5 + i, i, t * 4);
    else brouillon.rotation.set(Math.PI / 2, 0, i);
    brouillon.updateMatrix();
    confettis.setMatrixAt(i, brouillon.matrix);
  }
  confettis.instanceMatrix.needsUpdate = true;
}

/** On ne traverse pas quelqu'un qui mange. */
function ecarteJoueur(p: Person) {
  if (monde.voiture) return;
  const ex = monde.joueur.x - p.x,
    ez = monde.joueur.z - p.z,
    d = Math.hypot(ex, ez);
  if (d < 0.55 && d > 0.01) {
    monde.joueur.x += (ex / d) * (0.55 - d);
    monde.joueur.z += (ez / d) * (0.55 - d);
  }
}

/** Ce que ferait la touche E près de leur table, ou rien. */
export const pretsAParler = (): string =>
  installes && !monde.voiture && duo.some(({ p }) => dist(p, monde.joueur) < 2.2)
    ? offert
      ? 'E : papoter'
      : 'E : demander un ticket'
    : '';

/** Leur parler. La première fois, ils offrent un ticket. */
export function parleAuxGratteurs() {
  const { x, z } = decor.position;
  monde.joueur.yaw = Math.atan2(x - monde.joueur.x, z - monde.joueur.z);
  monde.joueur.v = 0;
  if (offert) return talk(GRATTEURS.apres[(Math.random() * GRATTEURS.apres.length) | 0]);
  talk(GRATTEURS.ticket, () => {
    offert = true;
    partie.money += 5;
    sfx.coin();
    monde.joueur.sent('rire', 3, 'victoire');
    toast(GRATTEURS.gain, 5);
  });
}

/** Pour les essais (essais.ts) : le duo, sa table et le temps de fête restant. */
export const gratteurs = () => ({ duo, decor, fete, offert });
