/**
 * Le démarrage : boot() charge le plan, construit la ville et place tout ce qu'il faut pour jouer.
 */
import * as THREE from 'three';
import { $, dist, toast, aBord } from './outils.js';
import { monde, safe, vue, partie, star } from './etat.js';
import { makeMaterials, toon, rng } from '../image/textures.js';
import { qualite } from './reglages.js';
import { City } from '../ville/ville.js';
import { scene, cam, rendu } from './scene.js';
import { Person } from '../personnages/personne.js';
import { stand, npc, golds, formeGalette, goldM } from './decor.js';
import { boiteArrondie } from '../commun/geo.js';
import { newCar } from './conduite.js';
import { pair, inside } from '../ville/outils.js';
import { mkBirds } from './pigeons.js';
import { mkGratteurs } from './gratteurs.js';
import { mkFolk, adulte, spawnPed } from './passants.js';
import { sfx, say } from '../commun/audio.js';
import { LOOKS } from '../personnages/garderobe.js';
import { Metro } from '../transports/metro/metro.js';
import { Reseau } from '../transports/reseau.js';
import { niveau } from '../image/qualite.js';
import { step, size, loop } from './boucle.js';
import { film } from './dessin.js';

/** Démarrage du jeu. */
export async function boot() {
  /** Lit puis efface des données rangées dans la page. */
  const lit = (id: string): any => {
      const e = $(id),
        d = JSON.parse(e.textContent);
      e.remove();
      return d;
    },
    planVille = lit('plan'),
    depart = lit('depart');
  monde.matieres = makeMaterials();
  qualite();
  monde.city = new City(planVille, monde.matieres, scene);
  await monde.city.build(
    (k) => {
      $('lb').style.width = k * 100 + '%';
    },
    56,
    -4,
    depart,
  );
  qualite();
  monde.city.near2water = (c) => {
    for (const [a, b] of [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ])
      if (monde.city.inWater(c.x + a, c.z + b)) return true;
    return false;
  };
  Person.marche = (x, z) => monde.city.marche(x, z);
  creeJoueur();
  const { libre, marche, lieux } = placePersonnages();
  placeVehicules(libre, marche, lieux);
  semeGalettes(planVille, libre);
  mkBirds();
  mkFolk();
  mkGratteurs();
  brancheTransports();
  await premiereImage();
  $('load').hidden = true;
  $('menu').hidden = false;
  requestAnimationFrame(loop);
}

/** Crée Nolwenn, place de la Mairie. */
function creeJoueur() {
  monde.joueur = new Person(
    {
      skin: '#ffc9a0',
      hair: '#c4521e',
      fem: true,
      style: 'long',
      top: '#fff6e2',
      stripe: '#2b4fa8',
      pants: '#3f6fc0',
      shoes: '#ee3540',
      hat: 'beanie',
      hatc: '#ee3540',
      bag: '#ffc52e',
      revers: 1,
      echarpe: '#ee3540',
      rousseurs: 1,
      boucles: '#ffd36a',
      eyes: '#3f8a5a',
      hum: 'joie',
      attente: 'hanches',
      dem: 'fiere',
    },
    scene,
  );
  Object.assign(monde.joueur, monde.city.free(56, -4, 1));
  monde.joueur.yaw = -Math.PI / 2;
  safe.x = monde.joueur.x;
  safe.z = monde.joueur.z;
  vue.cap = monde.joueur.yaw;
}

/** Place les personnages de l'histoire, et rend les lieux de la mission. */
function placePersonnages() {
  const libre = (x: number, z: number, rayon: number): any => monde.city.free(x, z, rayon),
    marche = libre(-316, -158, 2.6),
    lieux: Record<string, any> = (partie.places = {
      lices: marche,
      criee: libre(24, 352, 3.2),
      anne: libre(-30, -322, 1.5),
      hoche: libre(200, -440, 1.5),
      parl: libre(monde.city.parl.x, monde.city.parl.z + 2, 1.5),
    });
  const w = stand(marche.x, marche.z, 0.5),
    m = w(0, -1.2);
  npc(
    'mado',
    {
      skin: '#eebd9b',
      hair: '#b9b2a8',
      fem: true,
      style: 'bun',
      top: '#d8505a',
      pants: '#4a4468',
      apron: '#fff6ea',
      fat: 1.24,
      scale: 0.93,
      vieux: 1,
      lunettes: ['#8a4a58', 1],
      collier: '#fffaf0',
      boucles: '#ffd36a',
      ruban: '#ffc94a',
      jupe: '#7a5a90',
      jupeL: 0.36,
      collant: '#8a7a84',
      hum: 'tendre',
      attente: 'hanches',
    },
    m[0],
    m[1],
    0.5,
    'walk',
  );
  const fr = w(0, 2);
  lieux.lices = libre(fr[0], fr[1], 0.6);
  const g = libre(lieux.criee.x + 4, lieux.criee.z + 5, 0.8);
  npc(
    'gwen',
    {
      skin: '#e8b08c',
      hair: '#7a3a1c',
      style: 'short',
      beard: 1,
      top: '#fffaf0',
      stripe: '#d8505a',
      pants: '#3a3a58',
      apron: '#c23a42',
      fat: 1.36,
      scale: 1.08,
      nez: 1.5,
      hat: 'beret',
      hatc: '#c23a42',
      short: 1,
      hum: 'joie',
      attente: 'croises',
    },
    g.x,
    g.z,
    Math.atan2(lieux.criee.x - g.x, lieux.criee.z - g.z),
  );
  const kv = npc(
    'kev',
    {
      skin: '#f0c8a8',
      hair: '#3a2414',
      style: 'meche',
      top: '#5aa884',
      capuche: '#5aa884',
      pants: '#4a5a90',
      large: 1,
      shoes: '#fff6ea',
      hat: 'cap',
      hatc: '#ffc94a',
      bag: '#ef5b50',
      lunettes: ['#3a2a34', 0],
      rousseurs: 1,
      fat: 0.88,
      hum: 'gene',
      dem: 'trainante',
    },
    marche.x,
    marche.z,
    0,
  );
  kv.m.visible = false;
  const cr = new THREE.Mesh(boiteArrondie(0.42, 0.22, 0.32), toon({ color: 0xb58a52 }));
  cr.position.set(0, 0.12, 0.38);
  cr.castShadow = true;
  kv.b[1].add(cr);
  npc(
    'juge',
    {
      skin: '#d9a27c',
      hair: '#8f8a84',
      style: 'short',
      robe: '#35304a',
      top: '#35304a',
      pants: '#35304a',
      fat: 1.16,
      scale: 1.05,
      vieux: 1,
      moustache: 1,
      lunettes: ['#d8a84a', 1],
      nez: 1.35,
      hum: 'fier',
      attente: 'croises',
    },
    lieux.parl.x,
    lieux.parl.z,
    0,
  );
  return { libre, marche, lieux };
}

/** Gare la camionnette de Mado et les autres voitures. */
function placeVehicules(
  libre: (x: number, z: number, rayon: number) => any,
  marche: any,
  lieux: Record<string, any>,
) {
  const s1 = libre(50, 14, 2.4),
    v0 = libre(marche.x + 11, marche.z + 4, 2.7);
  newCar('citadine', '#e3b52c', s1.x, s1.z, -1.9);
  partie.van = newCar('camionnette', '#f0e8d6', v0.x, v0.z, 0.6);
  partie.van.sign(['CHEZ MADO', 'galette-saucisse à toute heure'], '#c4242e', '#fff4dc');
  partie.vanPos = { x: v0.x, z: v0.z, yaw: 0.6 };
  lieux.van = partie.van;
  monde.crate = new THREE.Group();
  monde.crate.visible = false;
  for (const [x, y] of [
    [-0.4, 0],
    [0.35, 0],
    [0, 0.42],
  ]) {
    const q = new THREE.Mesh(boiteArrondie(0.7, 0.4, 0.6), toon({ color: 0xc09358 }));
    q.position.set(x, 2.48 + y, -0.8);
    q.castShadow = true;
    monde.crate.add(q);
  }
  partie.van.bodyG.add(monde.crate);
  for (const [t, c, x, z, y] of [
    ['berline', '#2b4c7a', 175, -60, 0],
    ['citadine', '#8f1f24', -60, 158, 1.57],
    ['berline', '#c8ccd0', 90, 340, 1.5],
    ['citadine', '#4d6b58', -20, -300, 0.5],
  ] as [string, string, number, number, number][]) {
    const o = libre(x, z, 2.4);
    newCar(t, c, o.x, o.z, y);
  }
}

/** Répartit les 40 galettes dorées : 20 dans le centre, les autres dans toute la ville. */
function semeGalettes(planVille: any, libre: (x: number, z: number, rayon: number) => any) {
  const Q = rng(2029),
    bord = pair(planVille.lim);
  let n = 0;
  while (golds.length < 40 && n++ < 40000) {
    const e = monde.city.ped.list[(Q() * monde.city.ped.list.length) | 0];
    const pres = Math.abs(e.x - 60) < 560 && Math.abs(e.z) < 480;
    if (
      pres != golds.length < 20 ||
      (!pres && (e.e.length < 2 || !inside(e.x, e.z, bord))) ||
      golds.some((q) => dist(q, e) < (pres ? 125 : 850))
    )
      continue;
    const o = pres ? libre(e.x, e.z, 0.8) : { x: e.x, z: e.z },
      m = new THREE.Mesh(formeGalette, goldM),
      i = golds.length,
      got = partie.gold.has(i);
    m.position.set(o.x, 1.15, o.z);
    m.rotation.z = 0.35;
    m.scale.setScalar(1.3);
    m.visible = !got;
    scene.add(m);
    golds.push({ ...o, m, i, got });
  }
}

/** Crée le métro et les bus, en leur prêtant de quoi agir sur le jeu. */
function brancheTransports() {
  {
    const o = {
      cam,
      scene,
      city: monde.city,
      star,
      sfx,
      toast,
      say,
      P: () => monde.joueur,
      newCar,
      prepare: (g: any) => {
        rendu.compile(g, cam, scene);
        g.traverse((m: any) => {
          const t = m.material?.map;
          if (t) rendu.initTexture(t);
        });
      },
      vue: (y: number) => {
        vue.cap = y;
        vue.pente = 0.12;
        vue.repos = 0;
      },
      tourne: (d: number) => {
        vue.cap += d;
      },
      recule: (v: number) => (v === undefined ? partie.cr : (partie.cr = v)),
      passager: aBord,
      passant: (i: number) => new Person(adulte(i % LOOKS), scene),
      sortie: (c: any) => {
        const s = [Math.cos(c.yaw), -Math.sin(c.yaw)],
          q = monde.city.free(c.x - s[0] * 2.2, c.z - s[1] * 2.2, 0.4);
        Object.assign(monde.joueur, { x: q.x, z: q.z, y: 0, v: 0, yaw: c.yaw });
        monde.joueur.m.visible = true;
      },
    };

    // Le métro et les bus reçoivent de quoi agir sur le jeu, sans importer ce fichier.
    monde.metro = new Metro(o);
    monde.reseau = new Reseau(o);
    star.charge().catch((e) => console.warn('Horaires STAR indisponibles', e));
  }
}

/** Calcule une première image derrière l'écran de chargement. */
async function premiereImage() {
  // Première image calculée d'avance, derrière l'écran de chargement, pour éviter une saccade au départ.
  for (let i = 0; i < Math.min(24, niveau().foule); i++) spawnPed();
  step(0.016);
  size();
  rendu.setRenderTarget(film.rt);
  await rendu.compileAsync(scene, cam).catch(() => {});
  monde.metro.station(monde.metro.toutes.find((q) => q.n == 'République'));
  monde.metro.batitBouche(monde.metro.bouches[0]);
  monde.metro.batitBouche(monde.metro.bouches[2]);
  await rendu.compileAsync(scene, cam).catch(() => {});
}
