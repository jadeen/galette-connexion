/**
 * Le chef d'orchestre : c'est ici que le jeu démarre et que chaque image se prépare.
 *
 * Pour comprendre le jeu, commencer par la fin du fichier et remonter :
 * - boot()  charge le plan, construit la ville, place les personnages ;
 * - loop(t) est appelée par le navigateur à chaque image : elle calcule, puis dessine ;
 * - step(dt) fait avancer le monde de dt secondes : joueur, voitures, passants, mission, caméra.
 *
 * Le reste est rangé par chapitres : ciel et lumière, qualité d'image, état de la partie, conduite,
 * circulation et passants, dialogues, mission, commandes, joueur, caméra, cartes, boucle.
 *
 * Conventions : un cap de 0 regarde vers le sud ; « avant » vaut (sin cap, cos cap) ;
 * dt est toujours un temps en secondes, ce qui rend le jeu indépendant de la vitesse de l'ordinateur.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeMaterials, rng, mk, tex, toon } from './textures.js';
import { Film } from './film.js';
import { boiteArrondie } from './geo.js';
import { etat as IMG, niveau, NIVEAUX, choisir, baisser, definition } from './qualite.js';
import { doigt as DOIGT, tactile } from './tactile.js';
import { City, inside, pair } from './city.js';
import { hallAt, plafond } from './places.js';
import { abri } from './republique.js';
import { fosse } from './tranchee.js';
import { Car, lightM } from './actors.js';
import { Person, randomLook, LOOKS, EMO } from './people.js';
import { initAudio, engine, sfx, radio, say, hush, mute, snd } from './audio.js';
import { STORY, QUIPS } from './story.js';
import { Star, heure } from './star.js';
import { Metro } from './metro.js';
import { Reseau, VELO } from './reseau.js';
import type { Couleur, Graphe, Look, Partie, Pinceau, Point } from './types.js';

/** Élément de la page portant cet identifiant. */
const $ = (id: string): any => document.getElementById(id),
  /** Garde une valeur entre deux limites. */
  borne = (valeur: number, mini: number, maxi: number): number => Math.max(mini, Math.min(maxi, valeur)),
  /** Valeur intermédiaire : t = 0 donne a, t = 1 donne b. */
  entre = (a: number, b: number, t: number): number => a + (b - a) * t,
  /** Ramène un angle entre −π et π, pour toujours tourner du côté le plus court. */
  tourMin = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));
/** Le moteur de rendu de Three.js : il parle à la carte graphique. */
const rendu = new THREE.WebGLRenderer({
  canvas: $('c'),
  antialias: false,
  powerPreference: 'high-performance',
});
/** Points dessinés par point d'écran. */
let finesse = definition(innerWidth, innerHeight);
rendu.setPixelRatio(finesse);
rendu.shadowMap.enabled = true;
rendu.shadowMap.type = THREE.PCFShadowMap;
const fabriqueReflets = new THREE.PMREMGenerator(rendu);
let reflets: THREE.WebGLRenderTarget = null;
const film = new Film(rendu),
  /** Dessine l'image. Sous terre, tout ce qui appartient à la surface est caché le temps du dessin. */
  draw = () => {
    if (!metro?.sous) {
      cadrer();
      return film.render(scene, cam, night * (1 - (metro?.fond || 0)));
    }
    joueur.net(3);
    const garde = [metro.salles, joueur.m, ...metro.gens.map((g) => g.p.m)],
      vus = scene.children.filter((o) => o.visible && !(o as THREE.Light).isLight && !garde.includes(o));
    for (const o of vus) o.visible = false;
    film.render(scene, cam, 0);
    for (const o of vus) o.visible = true;
  };
const star = new Star();
let metro: Metro = null,
  reseau: Reseau = null;
/** Nuit : 0 en plein jour, 1 en pleine nuit. */
let night = 0;
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(62, 1, 0.2, 3000);
scene.fog = new THREE.Fog(0xc3d3e0, 70, 900);
// ciel en dégradé, soleil voilé et nuages cotonneux
const reglagesCiel = {
    top: { value: new THREE.Color() },
    bot: { value: new THREE.Color() },
    sd: { value: new THREE.Vector3() },
    sc: { value: new THREE.Color() },
    on: { value: 1 },
    sol: { value: new THREE.Color('#d9b79a') },
    bas: { value: 0 },
  },
  sky = new THREE.Mesh(
    new THREE.SphereGeometry(1300, 40, 24),
    new THREE.ShaderMaterial({
      side: 1,
      depthWrite: false,
      fog: false,
      uniforms: reglagesCiel,
      vertexShader:
        'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 d;uniform vec3 top,bot,sd,sc;uniform vec3 sol;uniform float on,bas;void main(){vec3 n=normalize(d);float h=pow(clamp(n.y*1.35+.02,0.,1.),.62);vec3 c=mix(bot,top,h);float a=max(dot(n,sd),0.);c+=sc*on*(pow(a,6.)*.10+pow(a,60.)*.28+smoothstep(.9975,.9985,a)*1.6);c=mix(c,sol,smoothstep(.0,-.12,n.y)*bas);gl_FragColor=vec4(c,1.);}',
    }),
  );
sky.renderOrder = -2;
sky.frustumCulled = false;
scene.add(sky);
const sceneReflets = new THREE.Scene();
{
  const m = new THREE.Mesh(sky.geometry, sky.material);
  m.frustumCulled = false;
  sceneReflets.add(m);
}
const clouds = (() => {
  const r = rng(44),
    P = [];
  for (let k = 0; k < 26; k++) {
    const x = (r() + r() - 1) * 125,
      e = 1 - Math.abs(x) / 140,
      s = 14 + e * 26 * (0.6 + r() * 0.6);
    P.push(
      new THREE.IcosahedronGeometry(s, IMG.n ? 2 : 1)
        .scale(1.1, 0.85, 0.9)
        .translate(x, s * 0.5 + r() * e * 26, (r() - 0.5) * 46),
    );
  }
  const g = mergeGeometries(P),
    m = new THREE.InstancedMesh(
      g,
      toon({ color: 0xffffff, fog: false, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.12 }),
      15,
    ),
    o = new THREE.Object3D();
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * 6.283 + r() * 0.3,
      d = 620 + r() * 330;
    o.position.set(Math.cos(a) * d, 150 + r() * 200, Math.sin(a) * d);
    o.rotation.y = -a + Math.PI / 2;
    o.scale.setScalar(0.45 + r() * 0.7);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  m.frustumCulled = false;
  scene.add(m);
  return m;
})();
const sun = new THREE.DirectionalLight(0xfff0d8, 4),
  /** Lumière ambiante : couleur du ciel par le haut, du sol par le bas. */
  hemi = new THREE.HemisphereLight(0xcfe0f5, 0x8a7d68, 0.8);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { near: 1, far: 460 });
sun.shadow.bias = -0.0004;
sun.shadow.radius = 3.2;
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target, hemi);
const voute = new THREE.DirectionalLight(0xffe8c8, 0);
voute.position.set(0.3, 1, 0.5);
scene.add(voute); // lumière des stations
/**
 * Quatre vraies lumières, déplacées chaque image sur les réverbères les plus proches.
 * Des centaines de lampes seraient bien trop lourdes à calculer.
 */
const lampes = [0, 1, 2, 3].map(() => {
  const l = new THREE.PointLight(0xffc27a, 0, 24, 1.6);
  scene.add(l);
  return l;
});
const stars = (() => {
  const c = mk(2048, 1024),
    g = c.getContext('2d');
  const r = rng(5);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(255,250,235,${0.3 + r() * 0.7})`;
    const z = r() < 0.12 ? 7 : 3,
      x = r() * 2048,
      y = r() * 470;
    g.beginPath();
    g.moveTo(x, y - z);
    g.quadraticCurveTo(x, y, x + z, y);
    g.quadraticCurveTo(x, y, x, y + z);
    g.quadraticCurveTo(x, y, x - z, y);
    g.quadraticCurveTo(x, y, x, y - z);
    g.fill();
  }
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1200, 32, 20),
    new THREE.MeshBasicMaterial({
      map: tex(c),
      side: 2,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  m.renderOrder = -1;
  scene.add(m);
  return m;
})();
let dedans = 0,
  M: any,
  city: City,
  hour = heure.h(),
  envH = -9,
  sd = new THREE.Vector3();
const teinte1 = new THREE.Color(),
  /** Mélange trois ambiances : plein jour, soleil bas, nuit. */
  melange = (cible: THREE.Color, jour: any, bas: any, nuit: any, part: number) =>
    cible.set(jour).lerp(teinte1.set(bas), part).lerp(teinte1.set(nuit), night);
/**
 * Règle toute la lumière d'après la vraie heure et le vrai lever du soleil à Rennes.
 * centre : endroit autour duquel l'éclairer.
 */
function daylight(dt: number, centre: any) {
  hour = heure.h();
  const [lev, cou] = heure.soleil(),
    dureeJour = cou - lev,
    angle =
      hour >= lev && hour <= cou
        ? ((hour - lev) / dureeJour) * Math.PI
        : Math.PI * (1 + ((hour - cou + 24) % 24) / (24 - dureeJour)),
    hauteurSoleil = Math.sin(angle) * (angle < Math.PI ? 0.55 + 0.45 * borne((dureeJour - 8) / 8, 0, 1) : 1); // vraie course du soleil à Rennes ce jour-là
  sd.set(Math.cos(angle), Math.max(-0.3, hauteurSoleil) * 0.95, 0.55).normalize();
  night = borne((0.1 - hauteurSoleil) / 0.22, 0, 1);
  const low = borne(1 - hauteurSoleil / 0.42, 0, 1),
    lune = night > 0.75,
    direction = lune
      ? new THREE.Vector3(-0.4, 0.75, 0.4).normalize()
      : sd.clone().setY(Math.max(0.2, sd.y)).normalize();
  melange(sun.color, '#ffe6bd', '#ff9f5e', '#8fb0ff', low);
  sun.intensity =
    (lune ? 0.3 * (night - 0.75) * 4 : entre(1.25, 1.4, low) * borne(hauteurSoleil * 5, 0, 1)) * Math.PI;
  melange(hemi.color, '#c4d6ff', '#e0a8d8', '#5c68d8', low);
  melange(hemi.groundColor, '#ffcfb0', '#e8907a', '#5a3a80', low);
  hemi.intensity = entre(0.26, 0.22, night) * Math.PI;
  dedans += ((hallAt(city, centre.x, centre.z) ? 1 : 0) - dedans) * Math.min(1, dt * 3);
  hemi.intensity *= 1 + dedans * 2.2;
  scene.environmentIntensity = entre(0.36, 0.5, night) * (1 + dedans * 0.5); // l'œil s'habitue sous les halles
  {
    const k = metro?.fond || 0,
      Q = niveau();
    hemi.color.lerp(teinte1.set('#fff2e0'), k);
    hemi.groundColor.lerp(teinte1.set('#7d6f80'), k);
    hemi.intensity = entre(hemi.intensity, 1.75, k);
    voute.intensity = 1.2 * k;
    scene.environmentIntensity = entre(scene.environmentIntensity, 0.4, k);
    (scene.fog as THREE.Fog).near = entre(Q.vue * 0.08, 45, k);
    (scene.fog as THREE.Fog).far = entre(Q.vue * 0.92, 150, metro?.sous ? 1 : 0);
  } // l'œil passe en douceur du jour aux néons
  melange(reglagesCiel.top.value, '#1f86ee', '#5a50cc', '#141a4e', low);
  melange(reglagesCiel.bot.value, '#d9ecf6', '#ff9a72', '#5a4aa6', low);
  melange(reglagesCiel.sc.value, '#fffbe0', '#fff0b0', '#fff', low);
  reglagesCiel.sd.value.copy(lune ? direction : sd);
  reglagesCiel.on.value = lune ? 0.9 : 1;
  melange(scene.fog.color, '#e6e4ee', '#f6b094', '#443a8c', low);
  if (metro?.sous) scene.fog.color.set('#15131a');
  if (Math.abs(hour - envH) > 0.3) {
    envH = hour;
    const o = reflets;
    reglagesCiel.bas.value = 1;
    reflets = fabriqueReflets.fromScene(sceneReflets, 0.03, 0.1, 2000);
    reglagesCiel.bas.value = 0;
    scene.environment = reflets.texture;
    o?.dispose();
  }

  // L'ombre se déplace par petits pas entiers : sinon ses bords scintillent quand on marche.
  const k = ((niveau().champ * 2) / niveau().ombre) * 8,
    tx = Math.round(centre.x / k) * k,
    tz = Math.round(centre.z / k) * k;
  sun.target.position.set(tx, 0, tz);
  sun.position.copy(sun.target.position).addScaledVector(direction, 220);
  sky.position.set(centre.x, 0, centre.z);
  clouds.position.copy(sky.position);
  clouds.rotation.y += dt * 0.0025;
  stars.position.copy(sky.position);
  stars.material.opacity = night;
  stars.visible = night > 0.02;
  for (const m of city.nightMats) m.emissiveIntensity = night * 1.5;
  if (M.clock) M.clock.emissiveIntensity = night * 0.8;
  M.lamp.emissiveIntensity = night * 5;
  lightM.front.emissiveIntensity = 0.3 + night * 4;
  lightM.back.emissiveIntensity = 0.3 + night * 2.5;

  // La nuit, trouve les quatre réverbères les plus proches.
  if (night > 0.05) {
    const n: any[] = [];
    for (const l of city.lamps) {
      const d = (l[0] - centre.x) ** 2 + (l[2] - centre.z) ** 2;
      if (n.length == 4 && d >= n[3][0]) continue;
      n.push([d, l]);
      n.sort((p, q) => p[0] - q[0]);
      n.length = Math.min(4, n.length);
    }
    lampes.forEach((p, i) => {
      if (!n[i]) return;
      p.position.set(n[i][1][0], 4, n[i][1][2]);
      p.intensity = night * 44;
    });
  } else lampes.forEach((p) => (p.intensity = 0));
}
// ---------- qualité : applique le niveau choisi ----------
const grains = new WeakMap();
function qualite() {
  const reglage = niveau(),
    ombre = sun.shadow,
    champOmbre = reglage.champ;
  ombre.mapSize.set(reglage.ombre, reglage.ombre);
  ombre.map?.dispose();
  ombre.map = null;
  Object.assign(ombre.camera, { left: -champOmbre, right: champOmbre, top: champOmbre, bottom: -champOmbre });
  ombre.camera.updateProjectionMatrix();
  ombre.radius = reglage.n ? 3.2 : 2.4;
  rendu.shadowMap.autoUpdate = reglage.saute == 1;
  rendu.shadowMap.needsUpdate = true;
  (scene.fog as THREE.Fog).near = reglage.vue * 0.08;
  (scene.fog as THREE.Fog).far = reglage.vue * 0.92;
  lampes.forEach((p, i) => (p.visible = i < reglage.lampes));
  film.regle();
  mesure = -3;
  images = 0;
  if (M)
    for (const m of Object.values(M) as any[]) {
      if (!m?.isMaterial) continue;
      let u = grains.get(m);
      if (!u) grains.set(m, (u = { nm: m.normalMap, rm: m.roughnessMap }));
      const n = (reglage.grain && u.nm) || null,
        r = (reglage.grain && u.rm) || null;
      if (m.normalMap != n || m.roughnessMap != r) {
        m.normalMap = n;
        m.roughnessMap = r;
        m.needsUpdate = true;
      }
    }
  if ($('img'))
    $('img').textContent = 'Image : ' + (IMG.choix === null ? `auto (${reglage.nom})` : reglage.nom);
  if (typeof joueur == 'object' && joueur)
    while (peds.length > reglage.foule) {
      const p = peds.pop().p;
      scene.remove(p.m);
      p.m.skeleton.dispose();
    }
}
let mesure = -3,
  images = 0,
  tour = 0;
const regard = new THREE.Vector3();
// avant chaque image : ce qui est loin ou hors champ n'est pas dessiné
function cadrer() {
  if (!city?.ou || !joueur) return;
  const reglage = niveau(),
    oeil = cam.position;
  cam.getWorldDirection(regard);
  city.cadre(oeil.x, oeil.z);
  city.relief.update(
    oeil.x,
    oeil.z,
    Math.atan2(regard.x, regard.z),
    Math.atan(Math.tan((cam.fov * Math.PI) / 360) * Math.max(cam.aspect, 0.6)),
  );
  if (reglage.saute > 1 && ++tour % reglage.saute == 0) rendu.shadowMap.needsUpdate = true;
  for (const l of [peds, folk]) for (const e of l) e.p.net(Math.hypot(e.p.x - oeil.x, e.p.z - oeil.z));
  for (const k in npcs) npcs[k].net(Math.hypot(npcs[k].x - oeil.x, npcs[k].z - oeil.z));
  joueur.net(partie.talk ? 0 : IMG.n ? 0 : 9);
}
// ---------- état ----------
/**
 * Tout ce qui décrit la partie en cours.
 * on : le jeu a commencé ; talk : dialogue en cours ; step : étape de l'histoire ; money : argent ;
 * gold : galettes trouvées ; t : temps de jeu ; fresh : fraîcheur des saucisses ; cr : recul actuel de la caméra ;
 * timer : compte à rebours ; map : grande carte ouverte.
 */
const partie: Partie = {
  on: false,
  talk: null,
  step: -1,
  money: 20,
  gold: new Set(),
  t: 0,
  fresh: 100,
  cr: 4,
  timer: 0,
  map: false,
};
/** Nolwenn, le personnage du joueur. */
let joueur: Person,
  /** Voiture conduite, ou null à pied. */
  car: Car = null,
  cars: Car[] = [],
  peds: any[] = [],
  traffic: any[] = [],
  npcs: Record<string, any> = {},
  camCap = 0,
  camPente = 0.16,
  camRecul = 4.4,
  idle = 0,
  bump = 0;
/** Touches enfoncées, par nom : touches.KeyW vaut 1 tant qu'on appuie. */
const touches: Record<string, any> = {},
  safe = { x: 0, z: 0 };
try {
  partie.gold = new Set(JSON.parse(localStorage.galette || '[]'));
} catch (e) {}
/** Affiche un message en bas de l'écran. */
const toast = (texte: string, secondes: number = 3) => {
  const d = document.createElement('div');
  d.textContent = texte;
  $('toast').append(d);
  while ($('toast').children.length > 3) $('toast').firstChild.remove();
  setTimeout(() => d.remove(), secondes * 1000);
};
const dist = (a: any, b: any): number => Math.hypot(a.x - b.x, a.z - b.z),
  /** Véhicule dans lequel se trouve le joueur (voiture ou bus). */
  aBord = () => car || reseau?.bus || null,
  /** Ce que le joueur déplace en ce moment : sa voiture ou lui-même. */
  moi = (): any => aBord() || joueur;
function newCar(type: string, couleur: Couleur, x: number, z: number, cap: number = 0): Car {
  const c = new Car(type, couleur, scene);
  Object.assign(c, { x, z, yaw: cap });
  c.sync(0);
  cars.push(c);
  return c;
}
/** Monter dans une voiture. Si elle roulait, son conducteur la quitte. */
function enter(cible: Car) {
  const t = traffic.findIndex((q) => q.c == cible);
  if (t >= 0) {
    traffic.splice(t, 1);
    toast('« Hé ! Rendez-la avec le plein ! »');
  }
  car = cible;
  joueur.m.visible = false;
  sfx.door();
  const r = radio.start();
  if (r) toast('♪ ' + r + (DOIGT.on ? '' : ' (R pour changer)'));
  partie.hint = '';
  idle = 2;
}
/** Descendre, à gauche de la voiture, là où il y a la place. */
function leave() {
  const s = [Math.cos(car.yaw), -Math.sin(car.yaw)];
  const w = car.T.W / 2 + 0.7,
    o = city.free(car.x + s[0] * w, car.z + s[1] * w, 0.4);
  joueur.x = o.x;
  joueur.z = o.z;
  joueur.y = 0;
  joueur.yaw = car.yaw;
  joueur.v = 0;
  car.vx = car.vz = car.v = 0;
  joueur.m.visible = true;
  car = null;
  engine(false, 0, 0);
  sfx.door();
}
// ---------- conduite ----------
/**
 * Fait rouler une voiture. gaz : accélérateur (−1 à 1) ; volant : volant (−1 à 1) ; freinMain : frein à main.
 * Renvoie la force du choc éventuel.
 * On sépare la vitesse en deux : v dans l'axe des roues, l en travers. Les pneus freinent très vite
 * la seconde ; le frein à main la laisse vivre, et c'est ce qui fait déraper.
 */
function drive(auto: Car, dt: number, gaz: number, volant: number, freinMain: any): number {
  const T = auto.T,
    avant = [Math.sin(auto.yaw), Math.cos(auto.yaw)],
    cote = [avant[1], -avant[0]];
  let v = auto.vx * avant[0] + auto.vz * avant[1],
    l = auto.vx * cote[0] + auto.vz * cote[1];
  const v0 = v;
  if (gaz > 0) v += (v < -0.5 ? 20 : T.acc * (1 - Math.max(0, v) / T.max)) * gaz * dt;
  else if (gaz < 0) v += (v > 0.5 ? -19 : -5 * (1 + v / 8)) * -gaz * dt;
  else v -= Math.sign(v) * Math.min(Math.abs(v), 2.2 * dt);
  if (freinMain) v -= Math.sign(v) * Math.min(Math.abs(v), 7 * dt);
  v -= (v * Math.abs(v) * 0.0011 * dt * 10) / 10;
  const braquage = 0.58 / (1 + Math.abs(v) * 0.055);
  auto.steer += (volant * braquage - auto.steer) * Math.min(1, dt * 7);
  auto.yaw += (v / T.wb) * Math.tan(auto.steer) * dt * (freinMain ? 1.5 : 1);
  l *= Math.exp(-dt * (freinMain ? 1.4 : 8.5));
  if (freinMain && Math.abs(l) > 2 && Math.random() < 0.3) sfx.skid();
  const avant2 = [Math.sin(auto.yaw), Math.cos(auto.yaw)],
    cote2 = [avant2[1], -avant2[0]];
  const keep = 0.55;
  auto.vx = avant2[0] * v + cote2[0] * l + (avant[0] * v - avant2[0] * v) * keep;
  auto.vz = avant2[1] * v + cote2[1] * l + (avant[1] * v - avant2[1] * v) * keep;
  auto.v = v;

  // On avance par petits pas de 50 cm au plus, pour ne jamais traverser un mur.
  const pas = Math.ceil((Math.hypot(auto.vx, auto.vz) * dt) / 0.5) || 1;
  let choc = 0;
  for (let i = 0; i < pas; i++) {
    auto.x += (auto.vx * dt) / pas;
    auto.z += (auto.vz * dt) / pas;
    choc = Math.max(choc, collide(auto));
  }
  auto.pitch += (borne((-(v - v0) / dt) * 0.0035, -0.05, 0.05) - auto.pitch) * dt * 8;
  auto.roll += (borne(v * auto.steer * 0.012, -0.07, 0.07) - auto.roll) * dt * 6;
  return choc;
}
/** Écarte une voiture des murs. La voiture est vue comme trois cercles alignés (cinq pour un bus). */
function collide(auto: Car): number {
  let choc = 0;
  const T = auto.T,
    rayon = T.W / 2,
    demiLongueur = T.L / 2 - rayon;
  for (const k of T.L > 8 ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1]) {
    const fx = Math.sin(auto.yaw),
      fz = Math.cos(auto.yaw),
      o = { x: auto.x + fx * demiLongueur * k, z: auto.z + fz * demiLongueur * k },
      ox = o.x,
      oz = o.z,
      mur = city.push(o, rayon);
    if (mur) {
      const dx = o.x - ox,
        dz = o.z - oz;
      auto.x += dx;
      auto.z += dz;
      const vitesseMur = auto.vx * mur[0] + auto.vz * mur[1];
      if (vitesseMur < 0) {
        choc = Math.max(choc, -vitesseMur);
        auto.vx -= vitesseMur * mur[0] * 1.25;
        auto.vz -= vitesseMur * mur[1] * 1.25;
        auto.vx *= 0.985;
        auto.vz *= 0.985;
      }
      auto.yaw += borne((dz * fx - dx * fz) * -k * 0.35, -0.05, 0.05);
    }
  }
  return choc;
}
/** Choc entre deux voitures : on les écarte et on échange une partie de leur vitesse. */
function carCar(a: Car, b: Car): number {
  const ra = a.T.W / 2 + 0.05,
    rb = b.T.W / 2 + 0.05;
  let imp = 0;
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) {
      const A = a.T.L / 2 - ra,
        B = b.T.L / 2 - rb,
        ax = a.x + Math.sin(a.yaw) * A * i,
        az = a.z + Math.cos(a.yaw) * A * i,
        bx = b.x + Math.sin(b.yaw) * B * j,
        bz = b.z + Math.cos(b.yaw) * B * j,
        dx = ax - bx,
        dz = az - bz,
        d = Math.hypot(dx, dz);
      if (d < ra + rb && d > 0.001) {
        const nx = dx / d,
          nz = dz / d,
          p = (ra + rb - d) / 2;
        a.x += nx * p;
        a.z += nz * p;
        b.x -= nx * p;
        b.z -= nz * p;
        const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (vn < 0) {
          imp = Math.max(imp, -vn);
          a.vx -= vn * nx * 0.7;
          a.vz -= vn * nz * 0.7;
          b.vx += vn * nx * 0.7;
          b.vz += vn * nz * 0.7;
        }
      }
    }
  return imp;
}
// ---------- foule et circulation ----------
const COULEURS = ['#c8ccd0', '#23272e', '#8f1f24', '#2b4c7a', '#e8e6e0', '#4d6b58', '#c9a13b', '#6b7178'];
let lookN = 0;
/** Croisement tiré au sort entre a et b mètres du joueur, hors de sa vue si possible. */
const pick = (graphe: Graphe, mini: number, maxi: number): any => {
  const c = moi();
  return city.carrefour(graphe, c.x, c.z, mini, maxi);
};
/** Choisit la prochaine rue à un croisement, sans faire demi-tour. */
const rueSuivante = (croisement: any, origine: any, grandes?: boolean): any => {
  let o = croisement.e.filter((e: any) => e.ok && e.t != origine);
  if (grandes) {
    const b = o.filter((e: any) => !/living/.test(e.r.k));
    if (b.length) o = b;
  }
  return o.length ? o[(Math.random() * o.length) | 0] : croisement.e.find((e: any) => e.ok);
};
/**
 * Fait apparaître une voiture. Avec q, replace plus loin une voiture sortie du voisinage :
 * il n'y en a jamais plus d'une vingtaine, qui suivent le joueur.
 */
function spawnCar(auto?: any): any {
  const croisement = pick(city.car, 70, 260);
  if (!croisement) return false;
  if (traffic.some((t) => dist(t.c, croisement) < 14) || cars.some((t) => dist(t, croisement) < 10))
    return false;
  const rue = rueSuivante(croisement, null);
  if (rue.r.w < 3.4 || /living/.test(rue.r.k)) return false;
  if (!auto) {
    const r = Math.random(),
      type = r < 0.52 ? 'citadine' : r < 0.85 ? 'berline' : 'camionnette';
    auto = { c: newCar(type, COULEURS[(Math.random() * COULEURS.length) | 0], croisement.x, croisement.z) };
    traffic.push(auto);
  }
  Object.assign(auto, { n: croisement, e: rue, d: 0, sp: 0, stop: 0, wait: 0 });
  auto.c.x = croisement.x;
  auto.c.z = croisement.z;
  auto.c.vx = auto.c.vz = 0;
  auto.c.yaw = Math.atan2(rue.t.x - croisement.x, rue.t.z - croisement.z);
  return true;
}
/**
 * Fait rouler la circulation. Chaque conducteur vise un point devant lui, sur sa file, et règle sa vitesse
 * sur ce qu'il voit : virage, voiture, piéton.
 */
function runTraffic(dt: number) {
  if (traffic.length < 22 && Math.random() < 0.2) spawnCar();
  const centre = moi();
  for (const q of traffic) {
    const c = q.c,
      D = dist(c, centre);
    if (!q.e) {
      spawnCar(q);
      continue;
    }

    // Trop loin, ou coincée depuis longtemps : on la replace.
    if (D > 300 || q.wait > 14) {
      if (D > 40) spawnCar(q);
      else q.wait = 0;
      continue;
    }

    // Elle vient d'être heurtée : elle glisse et s'arrête.
    if (q.stop > 0) {
      q.stop -= dt;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.vx *= 0.92;
      c.vz *= 0.92;
      collide(c);
      c.v = 0;
      c.sync(dt);
      continue;
    }
    const fx = Math.sin(c.yaw),
      fz = Math.cos(c.yaw);

    // Vitesse permise selon la rue, puis réduite par les obstacles.
    let lim = /prim|second/.test(q.e.r.k) ? 11 : /tert|resid/.test(q.e.r.k) ? 8 : 4.5;
    const look = 5 + c.T.L / 2 + q.sp * 1.1,
      regarde = (obstacle: any, marge: number) => {
        const dx = obstacle.x - c.x,
          dz = obstacle.z - c.z,
          f = dx * fx + dz * fz,
          s = Math.abs(dx * fz - dz * fx);
        if (f > 0 && f < look + marge && s < 1.5)
          lim = Math.min(lim, Math.max(0, (f - c.T.L / 2 - marge - 1.6) * 1.1));
      };
    for (const o of cars) if (o != c && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 40) regarde(o, o.T.L / 2);
    if (!car) regarde(joueur, 0.5);
    for (const p of peds) if (Math.abs(p.p.x - c.x) + Math.abs(p.p.z - c.z) < 16) regarde(p.p, 0.3);
    const a = q.n,
      b = q.e.t,
      l = q.e.l,
      dx = (b.x - a.x) / l,
      dz = (b.z - a.z) / l,
      off = q.e.r.o || q.e.r.w < 4.6 ? 0 : q.e.r.w / 4;

    // Le point visé, décalé sur la file de droite.
    const la = Math.min(l, q.d + 3 + q.sp * 0.35),
      tx = a.x + dx * la - dz * off,
      tz = a.z + dz * la + dx * off;
    const want = Math.atan2(tx - c.x, tz - c.z),
      dy = tourMin(want - c.yaw);
    lim *= borne(1.25 - Math.abs(dy) * 1.1, 0.28, 1);
    q.sp += borne(lim - q.sp, -11 * dt, 3.5 * dt);
    if (q.sp < 0.3) q.wait += dt;
    else q.wait = 0;
    if (q.wait > 3 && q.wait < 3.03 && D < 25) sfx.horn();
    c.yaw += borne(dy, -2.1 * dt, 2.1 * dt) * Math.min(1, q.sp / 2);
    c.steer = borne(dy, -0.5, 0.5);
    c.v = q.sp;
    c.x += Math.sin(c.yaw) * q.sp * dt;
    c.z += Math.cos(c.yaw) * q.sp * dt;
    c.vx = Math.sin(c.yaw) * q.sp;
    c.vz = Math.cos(c.yaw) * q.sp;
    q.d = borne((c.x - a.x) * dx + (c.z - a.z) * dz, q.d, l);

    // Croisement atteint : rue suivante.
    if (q.d > l - 1.6 || l < 1.7) {
      q.n = b;
      q.e = rueSuivante(b, a, true);
      q.d = 0;
      if (!q.e) spawnCar(q);
    }
    if (Math.hypot(tx - c.x, tz - c.z) > 16) spawnCar(q);
    c.sync(dt);
  }
}
/** Fait apparaître un passant, ou replace celui qui est trop loin. */
function spawnPed(passant?: any) {
  const n = pick(city.ped, passant?.near ? 8 : 35, 105);
  if (!n) return;
  if (!passant) {
    passant = { p: new Person(randomLook((lookN++ * 7) % LOOKS), scene) };
    peds.push(passant);
  }
  const e = rueSuivante(n, null);
  Object.assign(passant, {
    n,
    e,
    d: Math.random() * e.l,
    sp: (1 + Math.random() * 0.5) * passant.p.allure,
    pause: 0,
    vu: 0,
    off:
      (Math.random() < 0.5 ? -1 : 1) *
      (e.r.w > 4 && !/ped|living|foot|steps/.test(e.r.k) ? e.r.w / 2 + 1.2 : 0.4 + Math.random() * 0.9),
    st: 0,
  });
  const l = e.l,
    dx = (e.t.x - n.x) / l,
    dz = (e.t.z - n.z) / l;
  passant.p.x = n.x + dx * passant.d - dz * passant.off;
  passant.p.z = n.z + dz * passant.d + dx * passant.off;
  passant.p.y = 0;
  passant.p.mode = 'walk';
  const o = { x: passant.p.x, z: passant.p.z };
  city.push(o, 0.3);
  passant.p.x = o.x;
  passant.p.z = o.z;
}
/** Fait vivre les passants : marcher, saluer, fuir une voiture, tomber, se relever, faire une pause. */
function runPeds(dt: number) {
  if (peds.length < niveau().foule) spawnPed();
  const centre = moi();
  for (const q of peds) {
    const p = q.p,
      D = dist(p, centre);
    if (D > 120) {
      spawnPed(q);
      continue;
    }

    // Il a été renversé : il vole, retombe, se relève et proteste.
    if (q.st > 0) {
      q.st -= dt;
      p.v = 0;
      if (p.y > 0 || q.vy > 0) {
        q.vy -= 14 * dt;
        p.y = Math.max(0, p.y + q.vy * dt);
        p.x += q.hx * dt;
        p.z += q.hz * dt;
        city.push(p, 0.35);
      }
      if (q.st < 1.6 && p.mode == 'fall') {
        p.mode = 'walk';
        p.sent('colere', 5, 'menace');
        p.vise = centre;
      }
      if (D < 75) p.pose(dt);
      continue;
    }
    p.vise = D < 5 && !car ? joueur : null;

    // Le joueur passe tout près : un bonjour, de temps en temps.
    if (p.vise && D < 3.4 && q.vu <= 0 && !p.emo) {
      q.vu = 25;
      const r = Math.random();
      if (r < 0.3) p.sent('joie', 2.6, p.o.tient && p.o.tient != 'baguette' ? null : 'salut');
      else if (r < 0.55) p.sent('tendre', 2.5);
      else if (r < 0.7) p.sent('reflexion', 2);
    }
    q.vu -= dt;
    if (joueur.v > 5 && D < 2 && !car && p.emo != 'surprise') p.sent('surprise', 1.6);
    let fuiteX = 0,
      fuiteZ = 0;

    // Chaque voiture proche peut le renverser, ou le faire fuir.
    for (const c of cars) {
      const dx = p.x - c.x,
        dz = p.z - c.z;
      if (Math.abs(dx) + Math.abs(dz) > 14) continue;
      const sp = Math.hypot(c.vx, c.vz);
      const f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw),
        s = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw);
      if (Math.abs(f) < c.T.L / 2 + 0.3 && Math.abs(s) < c.T.W / 2 + 0.3) {
        if (sp > 3.5) {
          q.st = 3.6;
          q.vy = 2.5 + sp * 0.16;
          q.hx = c.vx * 0.65;
          q.hz = c.vz * 0.65;
          p.mode = 'fall';
          p.sent('surprise', 2);
          if (c == car) {
            sfx.hit(0.7);
            sfx.ouch();
            toast(QUIPS.hit[(Math.random() * QUIPS.hit.length) | 0]);
            partie.money = Math.max(0, partie.money - 5);
            partie.knock = (partie.knock || 0) + 1;
          }
        } else {
          const k = Math.sign(s) || 1;
          p.x += Math.cos(c.yaw) * k * 0.1;
          p.z -= Math.sin(c.yaw) * k * 0.1;
        }
        break;
      }
      if (sp > 3 && Math.sign(f) == Math.sign(c.v || 1) && Math.abs(f) < 3 + sp * 0.75 && Math.abs(s) < 2.1) {
        const k = Math.sign(s) || 1;
        fuiteX += Math.cos(c.yaw) * k;
        fuiteZ -= Math.sin(c.yaw) * k;
      }
    }
    const a = q.n,
      b = q.e.t,
      l = q.e.l,
      dx = (b.x - a.x) / l,
      dz = (b.z - a.z) / l;
    if (!(fuiteX || fuiteZ) && q.pause > 0) {
      q.pause -= dt;
      p.v = 0;
      if (D < 75) p.pose(dt);
      continue;
    }
    if (fuiteX || fuiteZ) {
      if (p.emo != 'peur') p.sent('peur', 1.8);
      q.pause = 0;
      p.v = 5;
      p.x += fuiteX * 4.6 * dt;
      p.z += fuiteZ * 4.6 * dt;
      p.yaw += tourMin(Math.atan2(fuiteX, fuiteZ) - p.yaw) * dt * 12;
    } else {
      q.d += q.sp * dt;
      const tx = a.x + dx * q.d - dz * q.off,
        tz = a.z + dz * q.d + dx * q.off,
        ex = tx - p.x,
        ez = tz - p.z,
        d = Math.hypot(ex, ez),
        v = Math.min(q.sp * 1.5, d * 2.5);
      p.v = v > 0.25 ? q.sp : 0;
      if (d > 0.02) {
        p.x += (ex / d) * Math.min(d, v * dt);
        p.z += (ez / d) * Math.min(d, v * dt);
        if (v > 0.2) p.yaw += tourMin(Math.atan2(ex, ez) - p.yaw) * Math.min(1, dt * 6);
      }
      if (d > 5) q.d -= q.sp * dt;
      if (d > 9) {
        spawnPed(q);
        continue;
      }
      if (q.d >= l) {
        q.n = b;
        q.e = rueSuivante(b, a);
        q.d = 0;
        if (Math.random() < 0.16 && b.e.every((e: any) => /ped|foot|path|living/.test(e.r.k)) && !p.vise)
          q.pause = 4 + Math.random() * 7;
      }
    }
    city.push(p, 0.28);

    // Personne ne marche sur l'eau.
    if (city.inWater(p.x, p.z)) {
      spawnPed(q);
      continue;
    }
    if (!car) {
      const ex = p.x - joueur.x,
        ez = p.z - joueur.z,
        d = Math.hypot(ex, ez);
      if (d < 0.6 && d > 0.01) {
        p.x += (ex / d) * (0.6 - d);
        p.z += (ez / d) * (0.6 - d);
      }
    }
    if (D < 75) p.pose(dt);
    else {
      p.m.position.set(p.x, 0, p.z);
      p.m.rotation.y = p.yaw;
    }
  }
}
// ---------- marché couvert ----------
const adulte = (numero: number): any => {
  while (numero % 8 == 5) numero++;
  return randomLook(numero);
};
let folk: any[] = [];
/** Marchands et clients des halles et du marché. */
const mkFolk = () => {
  folk = city.folk.map((f, i) => {
    const p = new Person(
      { ...adulte((i * 5 + 3) % LOOKS), tient: undefined, ...(f.apron && { apron: f.apron }) },
      scene,
    );
    if (f.loop) {
      const a = f.loop[f.i];
      p.x = a[0];
      p.z = a[1];
    } else Object.assign(p, { x: f.x, z: f.z, yaw: f.yaw });
    p.m.visible = false;
    return { p, f, st: 0, wait: 0 };
  });
};
function runFolk(dt: number) {
  const c = moi();
  for (const q of folk) {
    const p = q.p,
      f = q.f,
      D = dist(p, c);
    p.m.visible = D < 75;
    if (D > 85) continue;
    p.v = 0;
    if (!partie.talk) {
      p.vise = D < 5 && !car ? joueur : null;
      q.vu = (q.vu || 0) - dt;
      if (p.vise && q.vu <= 0) {
        q.vu = 20;
        if (!f.loop) p.sent('joie', 3, 'salut');
      }
    }
    if (q.st > 0) q.st -= dt;
    else if (!f.loop) p.yaw += tourMin(f.yaw - p.yaw) * Math.min(1, dt * 4);
    else if (q.wait > 0) q.wait -= dt;
    else {
      const n = f.loop[(f.i + 1) % 6],
        a = f.loop[f.i],
        l = Math.hypot(n[0] - a[0], n[1] - a[1]),
        ex = n[0] - ((n[1] - a[1]) / l) * f.off - p.x,
        ez = n[1] + ((n[0] - a[0]) / l) * f.off - p.z,
        d = Math.hypot(ex, ez);
      if (d < 1) {
        f.i = (f.i + 1) % 6;
        if (Math.random() < 0.5) q.wait = 2 + Math.random() * 5;
      } else {
        p.v = f.sp;
        p.x += (ex / d) * f.sp * dt;
        p.z += (ez / d) * f.sp * dt;
        p.yaw += tourMin(Math.atan2(ex, ez) - p.yaw) * Math.min(1, dt * 6);
        city.push(p, 0.28);
      }
    }
    if (!car && D < 0.6 && D > 0.01) {
      const k = (0.6 - D) / D;
      if (f.loop) {
        p.x += (p.x - joueur.x) * k;
        p.z += (p.z - joueur.z) * k;
        city.push(p, 0.28);
      } else {
        joueur.x -= (p.x - joueur.x) * k;
        joueur.z -= (p.z - joueur.z) * k;
      }
    }
    p.pose(dt);
  }
}
// ---------- pigeons ----------
/** Pétales qui tombent autour de la caméra. Une seule forme, recopiée 150 fois. */
const petals = (() => {
  const n = 150,
    g = new THREE.CircleGeometry(0.055, 6).scale(1, 0.65, 1),
    m = new THREE.InstancedMesh(g, toon({ color: 0xffb7cc, side: 2 }), n),
    o = new THREE.Object3D(),
    q = Array.from({ length: n }, () => [
      Math.random() * 40,
      Math.random() * 8,
      Math.random() * 40,
      Math.random() * 6,
    ]);
  m.frustumCulled = false;
  scene.add(m);
  return (t: number, c: any, hide: any) => {
    m.visible = !hide;
    if (hide) return;
    q.forEach(([x, y, z, p], i) => {
      const w = (v: number, k: number) => k + ((((v - k) % 40) + 60) % 40) - 20;
      o.position.set(
        w(x + t * 0.7 + Math.sin(t + p) * 0.4, c.x),
        8 - ((y + t * 0.45 + 8) % 8),
        w(z + t * 0.3 + Math.cos(t * 0.8 + p) * 0.4, c.z),
      );
      o.rotation.set(t * 1.3 + p, p, t + p);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
})();
let pigeon: THREE.InstancedMesh, aile: THREE.InstancedMesh;
const birds: any[] = [],
  /** Objet vide servant à calculer la place de chaque copie. */
  brouillon = new THREE.Object3D();
function mkBirds() {
  const g = mergeGeometries([
    new THREE.SphereGeometry(0.09, 10, 8).scale(0.8, 0.85, 1.6),
    new THREE.SphereGeometry(0.045, 8, 6).translate(0, 0.1, 0.13),
    new THREE.ConeGeometry(0.05, 0.16, 5).rotateX(-1.57).translate(0, 0.01, -0.18),
    new THREE.ConeGeometry(0.012, 0.04, 5).rotateX(1.57).translate(0, 0.1, 0.19),
  ]);
  const mt = toon({ color: 0x707885, roughness: 0.7, side: 2 }),
    hw = new THREE.PlaneGeometry(0.26, 0.15).rotateX(-1.57).translate(0.15, 0, 0);
  for (const [x, z] of [
    [55, -8],
    [-30, -322],
    [-300, -160],
    [30, 172],
    [160, -80],
  ])
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 7,
        d = 2 + Math.random() * 6,
        q: any = {
          hx: x + Math.cos(a) * d,
          hz: z + Math.sin(a) * d,
          y: 0.1,
          vy: 0,
          t: 0,
          a: Math.random() * 6,
          ph: Math.random() * 9,
        };
      q.x = q.hx;
      q.z = q.hz;
      if (!city.inBuilding(q.x, q.z) && !fosse(q.x, q.z, 0.4)) birds.push(q);
    }
  pigeon = new THREE.InstancedMesh(g, mt, birds.length);
  aile = new THREE.InstancedMesh(hw, mt, birds.length * 2);
  pigeon.frustumCulled = aile.frustumCulled = false;
  pigeon.castShadow = true;
  scene.add(pigeon, aile);
}
function runBirds(dt: number) {
  const c = moi();
  let snd1 = false;
  birds.forEach((b, i) => {
    const D = dist(b, c);
    b.ph += dt;
    if (!b.t && D < (car ? 9 : 4)) {
      b.t = 9;
      b.a = Math.atan2(b.x - c.x, b.z - c.z) + (Math.random() - 0.5);
      snd1 = true;
    }
    if (b.t) {
      b.t = Math.max(0, b.t - dt);
      if (b.t > 4) {
        b.y += (b.t > 7 ? 4 : 0.6) * dt;
        b.x += Math.sin(b.a) * 6 * dt;
        b.z += Math.cos(b.a) * 6 * dt;
        b.a += dt * 0.7;
      } else {
        const k = dt / Math.max(b.t, dt);
        b.a = Math.atan2(b.hx - b.x, b.hz - b.z);
        b.x += (b.hx - b.x) * k;
        b.z += (b.hz - b.z) * k;
        b.y += (0.1 - b.y) * k;
        if (b.t == 0) b.y = 0.1;
      }
    } else if (Math.sin(b.ph * 0.8 + i) > 0.93) {
      b.a += dt * 3;
    }
    brouillon.position.set(b.x, b.y, b.z);
    brouillon.scale.setScalar(1.25);
    brouillon.rotation.set(b.t ? 0 : Math.max(0, Math.sin(b.ph * 2.3 + i)) * 0.7, b.a, 0);
    brouillon.updateMatrix();
    pigeon.setMatrixAt(i, brouillon.matrix);
    for (const s of [0, 1]) {
      brouillon.rotation.set(0, b.a + s * Math.PI, b.t ? Math.sin(b.ph * 26) * 0.9 * (s ? 1 : 1) : -1.35);
      if (!b.t) brouillon.scale.setScalar(0.6);
      brouillon.updateMatrix();
      aile.setMatrixAt(i * 2 + s, brouillon.matrix);
    }
  });
  pigeon.instanceMatrix.needsUpdate = aile.instanceMatrix.needsUpdate = true;
  if (snd1) sfx.wings();
}
// ---------- décor de mission ----------
const marker: any = new THREE.Group();
{
  const m = new THREE.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.28,
      side: 2,
      depthWrite: false,
    }),
    a = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 7, 28, 1, true).translate(0, 3.5, 0), m),
    b = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38).scale(0.8, 1.3, 0.8),
      toon({ color: 0xffc21a, emissive: 0xffa000, emissiveIntensity: 0.7 }),
    );
  const cv = mk(8, 128),
    g = cv.getContext('2d'),
    q = g.createLinearGradient(0, 0, 0, 128);
  q.addColorStop(0, '#000');
  q.addColorStop(1, '#fff');
  g.fillStyle = q;
  g.fillRect(0, 0, 8, 128);
  m.alphaMap = tex(cv, false);
  marker.add(a, b);
  marker.b = b;
  scene.add(marker);
  marker.visible = false;
}
const formeGalette = (() => {
  const p = (g: any, c: THREE.ColorRepresentation) => {
    g = g.index ? g.toNonIndexed() : g;
    const q = new THREE.Color(c),
      a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) a.set([q.r, q.g, q.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  return mergeGeometries([
    p(new THREE.CapsuleGeometry(0.09, 0.62, 6, 14), '#a4502c'),
    p(new THREE.CylinderGeometry(0.16, 0.11, 0.52, 18, 1, true).translate(0, -0.1, 0), '#8a6034'),
    p(new THREE.CylinderGeometry(0.145, 0.1, 0.52, 18, 1, true).translate(0.02, -0.08, 0.01), '#a87c46'),
  ]);
})();
const galM = toon({ vertexColors: true, side: 2, roughness: 0.5 }),
  goldM = toon({
    color: 0xffc84a,
    metalness: 0.75,
    roughness: 0.25,
    emissive: 0xb06a00,
    emissiveIntensity: 0.5,
    side: 2,
  });
/** Les 40 galettes dorées cachées dans la ville. */
let golds: any[] = [],
  crate: THREE.Object3D;
/**
 * Construit le stand de Mado. Renvoie une fonction qui donne la place d'un point du stand dans la ville.
 */
function stand(x: number, z: number, cap: number) {
  const g = new THREE.Group(),
    st = (c: number, o = {}) => toon({ color: c, roughness: 0.7, ...o }),
    b = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.MeshStandardMaterial) => {
      const q = new THREE.Mesh(boiteArrondie(w, h, d), m);
      q.position.set(x, y, z);
      q.castShadow = q.receiveShadow = true;
      g.add(q);
      return q;
    };
  const wd = st(0x8a5a30);
  b(3, 0.95, 0.8, 0, 0.48, 0, wd);
  b(3.2, 0.06, 1, 0, 0.98, 0, st(0xd8c7a0));
  for (const s of [-1, 1]) for (const d of [0.4, -1.5]) b(0.07, 2.5, 0.07, s * 1.5, 1.25, d, st(0xe8e4da));
  const cv = mk(256, 64),
    c = cv.getContext('2d');
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#f4ecdc' : '#c4242e';
    c.fillRect(i * 32, 0, 32, 64);
  }
  const aw = b(3.5, 0.05, 2.6, 0, 2.62, -0.5, toon({ map: tex(cv), roughness: 0.9 }));
  aw.rotation.x = 0.16;
  const sc = mk(1024, 200),
    q = sc.getContext('2d');
  q.fillStyle = '#1c1a1a';
  q.fillRect(0, 0, 1024, 200);
  q.fillStyle = '#ffd23f';
  q.font = '900 104px Georgia,serif';
  q.textAlign = 'center';
  q.fillText('CHEZ MADO', 512, 92);
  q.fillStyle = '#f6eeda';
  q.font = 'italic 60px Georgia,serif';
  q.fillText('galette-saucisse, et rien d’autre', 512, 168, 980);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.56), toon({ map: tex(sc), roughness: 0.8 }));
  sg.position.set(0, 0.56, 0.41);
  g.add(sg);
  const bi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.29, 0.1, 24),
    st(0x1d1d1f, { metalness: 0.5 }),
  );
  bi.position.set(-0.8, 1.06, 0);
  g.add(bi);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(formeGalette, galM);
    m.scale.setScalar(0.55);
    m.rotation.set(1.57, 0, i * 0.1 - 0.2);
    m.position.set(0.2 + i * 0.22, 1.08, 0);
    g.add(m);
  }
  g.position.set(x, 0, z);
  g.rotation.y = cap;
  scene.add(g);
  const cs = Math.cos(cap),
    sn = Math.sin(cap),
    w = (a: number, d: number): Point => [x + a * cs + d * sn, z - a * sn + d * cs],
    p = [w(-1.6, 0.5), w(1.6, 0.5), w(1.6, -0.5), w(-1.6, -0.5)];
  p.forEach((a, i) => {
    const e = p[(i + 1) % 4];
    city.addSeg(a[0], a[1], e[0], e[1], 1.1, 1);
  });
  return w;
}
/** Ajoute un personnage de l'histoire. id : son nom court dans story.ts. */
function npc(id: string, look: Look, x: number, z: number, cap: number, mode: string = 'walk'): Person {
  const p = new Person(look, scene);
  Object.assign(p, { x, z, yaw: cap, mode, home: mode });
  npcs[id] = p;
  return p;
}
// ---------- dialogues et étapes ----------
let causeur: any = null;
/** Ouvre un dialogue. repliques : répliques (story.ts) ; apres : ce qu'on fait après la dernière. */
function talk(repliques: any[], apres?: () => void) {
  partie.talk = { l: repliques, i: -1, end: apres, ped: causeur };
  causeur = null;
  document.exitPointerLock?.();
  nextLine();
}
/** Réplique suivante. Chacune donne : qui parle, le texte, son émotion, la réaction de l'autre. */
function nextLine() {
  const dialogue = partie.talk;
  if (!dialogue) return;
  if (dialogue.i >= 0 && dialogue.who) dialogue.who.mode = dialogue.who.home || 'walk';
  dialogue.i++;
  if (dialogue.i >= dialogue.l.length) {
    for (const personne of new Set([joueur, dialogue.autre, dialogue.who]))
      if (personne) {
        personne.vise = null;
        personne.emo = personne.geste = null;
      }
    partie.talk = null;
    $('dlg').hidden = true;
    hush();
    dialogue.end?.();
    return;
  }
  const [qui, texte, emotion, reaction] = dialogue.l[dialogue.i],
    voix = (STORY.who as any)[qui] || [qui, 1];
  $('dlg').hidden = false;
  $('dn').textContent = voix[0];
  $('dt').textContent = texte;
  dialogue.who = qui == 'nol' ? joueur : npcs[qui] || dialogue.ped;
  if (dialogue.who) {
    dialogue.who.mode = 'talk';
    dialogue.who.sent(emotion || 'joie', 60);
    if (dialogue.who != joueur) dialogue.autre = dialogue.who;
    const autre = dialogue.who == joueur ? dialogue.autre : joueur;
    if (autre && dist(autre, dialogue.who) < 8) {
      autre.vise = dialogue.who;
      dialogue.who.vise = autre;
      if (reaction || autre != joueur) autre.sent(reaction || autre.emo || 'neutre', 60);
      else autre.sent('tendre', 60);
    }
  }
  sfx.blip();
  say(texte, voix[1]);
}
/** Lieu à atteindre pour l'étape en cours. */
const target = () => {
  const s = STORY.steps[partie.step];
  return s && partie.places[s.at];
};
function setStep(etape: number) {
  partie.step = etape;
  const fiche = STORY.steps[etape];
  partie.timer = fiche?.time || 0;
  partie.route = null;
  $('obj').textContent = fiche
    ? DOIGT.on
      ? fiche.txt.replace('(Maj pour courir)', '(manette à fond pour courir)')
      : fiche.txt
    : 'Balade libre : retrouve les 40 galettes dorées';
  $('ob').classList.remove('pop');
  void $('ob').offsetWidth;
  $('ob').classList.add('pop');
  if (fiche?.start) ACTIONS[fiche.start]();
  save();
}
/** Garde les galettes trouvées dans le navigateur du joueur. */
const save = () => {
  try {
    localStorage.galette = JSON.stringify([...partie.gold]);
  } catch (e) {}
};
/** Ce qui se passe au début de certaines étapes (champ « start » de story.ts). */
const ACTIONS: Record<string, () => void> = {
  van() {
    const v = partie.van;
    v.keep = 1;
    if (dist(v, partie.places.lices) > 60 && v != car) {
      Object.assign(v, partie.vanPos);
      v.vx = v.vz = v.v = 0;
      v.sync(0);
    }
  },
  load() {
    partie.vanLoad ||= { x: partie.van.x, z: partie.van.z, yaw: partie.van.yaw };
    partie.fresh = 100;
    crate.visible = true;
    $('fr').hidden = false;
  },
  chase() {
    $('fr').hidden = true;
    crate.visible = false;
    const k = npcs.kev;
    k.m.visible = true;
    const a = partie.places.lices;
    Object.assign(k, city.free(a.x + 9, a.z - 7, 0.5));
    k.mode = 'carry';
    k.path = city
      .route(city.ped, k.x, k.z, partie.places.anne.x, partie.places.anne.z)
      .concat(
        city
          .route(
            city.ped,
            partie.places.anne.x,
            partie.places.anne.z,
            partie.places.hoche.x,
            partie.places.hoche.z,
          )
          .slice(1),
      );
    k.pi = 0;
    k.head = 0;
    {
      let l = 0;
      while (l < 24 && k.pi < k.path.length - 1) {
        const p = k.path[k.pi],
          q = k.path[++k.pi];
        l += Math.hypot(q[0] - p[0], q[1] - p[1]);
      }
      Object.assign(k, { x: k.path[k.pi][0], z: k.path[k.pi][1] });
    }
    partie.places.kev = k;
  },
  gavel() {
    npcs.kev.m.visible = false;
  },
};
/** Étape réussie. */
function finishStep() {
  const s = STORY.steps[partie.step];
  sfx.ok();
  if (s.pay) {
    partie.money += s.pay;
    toast(`+ ${s.pay} €`);
  }
  if (s.end) {
    ending();
    return;
  }
  setStep(partie.step + 1);
}
/** Étape ratée : on remet tout en place et on recommence. */
function fail(texte: string) {
  sfx.bad();
  toast(texte, 5);
  const s = STORY.steps[partie.step];
  const b = s.back ?? partie.step;
  if (s.start == 'load') {
    const v = partie.van;
    if (car && car != v) leave();
    Object.assign(v, partie.vanLoad);
    v.vx = v.vz = v.v = 0;
    v.sync(0);
    if (!car) enter(v);
    camCap = v.yaw;
  }
  if (s.type == 'chase') {
    if (car) leave();
    Object.assign(joueur, { x: partie.places.lices.x, z: partie.places.lices.z, v: 0 });
  }
  setStep(b);
}
function ending() {
  partie.step = STORY.steps.length;
  const m = Math.floor(partie.t / 60),
    s = Math.floor(partie.t % 60);
  $('efr').textContent = Math.round(partie.fresh) + ' %';
  $('et').textContent = `${m} min ${String(s).padStart(2, '0')}`;
  $('ek').textContent = partie.knock || 0;
  $('eg').textContent = `${partie.gold.size} / 40`;
  $('end').hidden = false;
  document.exitPointerLock?.();
  npcs.juge.home = npcs.juge.mode = 'cheer';
}
/** Vérifie, à chaque image, si l'étape en cours est réussie ou ratée. */
function mission(dt: number) {
  partie.t += dt;
  const etape = STORY.steps[partie.step];
  if (!etape) {
    marker.visible = false;
    return;
  }
  const cible = target(),
    ici = moi(),
    distance = dist(cible, ici);
  marker.visible = !partie.talk;
  marker.position.set(cible.x, 0, cible.z);
  marker.b.position.y = 2.9 + Math.sin(partie.t * 3) * 0.15;
  marker.b.rotation.y = partie.t * 2;
  $('di').textContent = distance > 6 ? Math.round(distance) + ' m' : '';
  if (partie.talk) return;
  if (etape.time) {
    partie.timer -= dt;
    if (partie.timer <= 0) return fail('Trop tard ! Les saucisses ont refroidi. On recommence.');
  }
  $('ti').textContent = etape.time
    ? `${Math.floor(partie.timer / 60)}:${String(Math.floor(partie.timer % 60)).padStart(2, '0')}`
    : '';
  if (etape.start == 'load' && partie.fresh <= 0) return fail('Les saucisses sont en purée. On recommence.');
  if (etape.type == 'chase') {
    const k = npcs.kev;
    k.head -= dt;
    const n = k.path[k.pi];
    if (n && k.head < 0) {
      const dx = n[0] - k.x,
        dz = n[1] - k.z,
        d = Math.hypot(dx, dz),
        v = distance > 40 ? 3.4 : distance > 18 ? 5 : 6;
      if (d < 0.8) k.pi++;
      else {
        k.x += (dx / d) * v * dt;
        k.z += (dz / d) * v * dt;
        k.yaw += tourMin(Math.atan2(dx, dz) - k.yaw) * dt * 9;
        city.push(k, 0.3);
      }
      k.v = v;
    } else k.v = 0;
    if (distance < 1.7 && !car) {
      k.v = 0;
      k.mode = k.home = 'walk';
      k.yaw = Math.atan2(joueur.x - k.x, joueur.z - k.z);
      talk(etape.lines, finishStep);
    } else if (!n) fail('Kévin s’est évaporé place Hoche. On reprend la poursuite.');
    return;
  }
  if (etape.type == 'get') {
    if (car == partie.van) finishStep();
    return;
  }
  if (etape.type == 'park') {
    if (distance < 9 && car == partie.van && Math.abs(car.v) < 1.5) {
      leave();
      talk(etape.lines, finishStep);
    } else if (distance < 9 && !car) partie.hint = 'Il faut venir avec la camionnette de Mado';
    return;
  }
  if (etape.type == 'talk' && distance < 3.2 && !car) partie.hint = 'E : parler';
}
// ---------- commandes ----------
/** La touche E, seule pour tout : continuer un dialogue, monter, descendre, prendre un vélo, parler. */
function use() {
  if (partie.talk) return nextLine();
  if (reseau?.bus)
    return reseau.bus.arret ? reseau.descend() : toast('Attends le prochain arrêt pour descendre.');
  if (joueur.velo) return poseVelo();
  if (!car) {
    if (metro?.sous || metro?.r) return;
    const b = reseau?.proche(joueur);
    if (b) {
      joueur.m.visible = false;
      idle = 2;
      return reseau.monte(b);
    }
  }
  if (car) {
    if (Math.abs(car.v) < 6) leave();
    else toast('Ralentis avant de descendre !');
    return;
  }
  const s = STORY.steps[partie.step],
    T = target();
  if (s?.type == 'talk' && dist(T, joueur) < 3.2) {
    const w = npcs[s.with];
    if (w) {
      joueur.yaw = Math.atan2(w.x - joueur.x, w.z - joueur.z);
      w.yaw = Math.atan2(joueur.x - w.x, joueur.z - w.z);
    }
    joueur.v = 0;
    return talk(s.lines, finishStep);
  }
  {
    const v = reseau?.velo(joueur);
    if (v && v.v > 0) return prendsVelo(v);
  }
  let b = null,
    d = 2.6;
  for (const c of cars) {
    if (c.star) continue;
    const f = (joueur.x - c.x) * Math.sin(c.yaw) + (joueur.z - c.z) * Math.cos(c.yaw),
      q = Math.abs((joueur.x - c.x) * Math.cos(c.yaw) - (joueur.z - c.z) * Math.sin(c.yaw)) - c.T.W / 2,
      e = Math.max(q, Math.abs(f) - c.T.L / 2);
    if (e < d && Math.abs(c.v) < 5) {
      d = e;
      b = c;
    }
  }
  if (b) return enter(b);
  const p = [...folk, ...peds].filter((q) => dist(q.p, joueur) < 2.4 && q.st <= 0)[0];
  if (p) {
    p.st = 6;
    p.vy = 0;
    p.p.mode = 'walk';
    p.p.v = 0;
    p.p.yaw = Math.atan2(joueur.x - p.p.x, joueur.z - p.p.z);
    joueur.yaw = p.p.yaw + Math.PI;
    joueur.v = 0;
    causeur = p.p;
    talk(
      [
        [
          p.f?.who || 'Rennais·e',
          ...(p.f?.line
            ? [p.f.line, ['joie', 'fier', 'malice', 'tendre'][(Math.random() * 4) | 0]]
            : QUIPS.talk[(Math.random() * QUIPS.talk.length) | 0]),
        ],
      ],
      () => (p.st = 1),
    );
  }
}
addEventListener('keydown', (e) => {
  if (/Arrow|Space|Tab/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  touches[e.code] = 1;
  if (!partie.on) return;
  if (e.code == 'KeyE' || (partie.talk && /Enter|Space/.test(e.code))) use();
  if (partie.map && /^[+=]$|^NumpadAdd$/.test(e.key.length > 1 ? e.code : e.key)) zoom(1 / 1.5);
  if (partie.map && /^[-_]$/.test(e.key)) zoom(1.5);
  if (e.code == 'KeyM' || e.key == 'm') bigMap(!partie.map);
  if (e.code == 'KeyR') toast('♪ ' + radio.next());
  if (e.code == 'KeyH' && car) sfx.horn();
  if (e.code == 'KeyN') {
    if (metro?.r || reseau?.bus) toast('Impossible en plein trajet.');
    else {
      heure.dec = heure.dec > 64800 - 1 ? 0 : heure.dec + 21600;
      star.passe = 0;
      envH = -9;
      toast(heure.dec ? `+ ${heure.dec / 3600} h : horaires prévus` : 'Retour à l’heure réelle, en direct');
    }
  }
  if (e.code == 'Escape') partie.map ? bigMap(false) : pause(true);
});
addEventListener('keyup', (e) => (touches[e.code] = 0));
addEventListener('blur', () => {
  for (const k in touches) touches[k] = 0;
});
const toile = $('c');
let drag = false;
toile.addEventListener('pointerdown', (e: any) => {
  if (e.pointerType == 'touch') return;
  drag = true;
  if (partie.on && !partie.talk)
    try {
      toile.requestPointerLock()?.catch?.(() => {});
    } catch (e) {}
  if (partie.talk) nextLine();
});
addEventListener('pointerup', () => (drag = false));
addEventListener('pointermove', (e) => {
  if (e.pointerType == 'touch' || !partie.on || !(drag || document.pointerLockElement)) return;
  camCap -= borne(e.movementX, -120, 120) * 0.0024;
  camPente = borne(camPente + borne(e.movementY, -120, 120) * 0.002, -0.5, 1.15);
  idle = 0;
});
addEventListener(
  'wheel',
  (e) => {
    if (partie.on && partie.map) zoom(Math.exp(borne(e.deltaY, -120, 120) * 0.0022));
    else if (partie.on) camRecul = borne(camRecul + e.deltaY * 0.003, 2.4, 8);
  },
  { passive: true },
);
const manette = tactile({
  cv: toile,
  K: touches,
  actif: () => partie.on,
  parler: () => (partie.talk ? (nextLine(), true) : false),
  tourner: (x, y) => {
    camCap -= x * 0.0055;
    camPente = borne(camPente + y * 0.0042, -0.5, 1.15);
    idle = 0;
  },
});
const ZMIN = 160,
  ZMAX = 9000,
  /** Zoom de la grande carte, en mètres visibles : vue (affiché) rejoint but (demandé) en douceur. */
  carte: { vue: number; but: number; doigts: Map<any, any>; t?: number } = {
    vue: 450,
    but: 450,
    doigts: new Map(),
  }; // mètres visibles sur le plus petit côté
const action = () => {
  if (partie.on) use();
};
$('ta').onclick = $('td').onclick = action;
$('tp').onclick = () => pause(true);
$('th').onclick = () => sfx.horn();
$('tr').onclick = () => toast('♪ ' + radio.next());
$('mm').onclick = () => {
  if (DOIGT.on) bigMap(true);
};
$('bx').onclick = () => bigMap(false);
$('bp').onclick = () => zoom(1 / 1.6);
$('bn').onclick = () => zoom(1.6);
{
  const F = carte.doigts,
    c = $('bc'),
    ecart = () => {
      const [a, b] = [...F.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    };
  c.addEventListener('pointerdown', (e: any) => {
    try {
      c.setPointerCapture(e.pointerId);
    } catch (_) {}
    F.set(e.pointerId, [e.clientX, e.clientY]);
  });
  c.addEventListener('pointermove', (e: any) => {
    if (!F.has(e.pointerId)) return;
    const a = F.size == 2 && ecart();
    F.set(e.pointerId, [e.clientX, e.clientY]);
    if (a) zoom(a / ecart());
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
    c.addEventListener(t, (e: any) => F.delete(e.pointerId));
}
$('img').onclick = () => {
  choisir(IMG.choix === null ? 0 : IMG.choix < 2 ? IMG.choix + 1 : null);
  qualite();
};
document.addEventListener('pointerlockchange', () =>
  document.body.classList.toggle('visee', !!document.pointerLockElement),
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && DOIGT.on && partie.on) pause(true);
});
toile.addEventListener('webglcontextlost', (e: any) => {
  e.preventDefault();
  try {
    localStorage.galetteAuto = 0;
  } catch (_) {}
  window.panne?.('La carte graphique a décroché.');
});
function doigts() {
  const c = $('tc').classList,
    h = partie.hint || '',
    e = h.startsWith('E : ');
  c.toggle('passager', !!reseau?.bus);
  c.toggle('auto', !!car);
  $('tc').hidden = !DOIGT.on || !!partie.talk;
  $('ta').hidden = !e || !!car;
  if (e) $('ta').textContent = h[4].toUpperCase() + h.slice(5);
  $('td').hidden = !car || Math.abs(car.v) >= 6;
  if (e && DOIGT.on) partie.hint = '';
}
function pause(active: boolean) {
  partie.on = !active;
  montre();
  manette.lache();
  $('menu').hidden = !active;
  $('hud').hidden = active;
  $('tc').hidden = active || !DOIGT.on;
  $('play').textContent = partie.begun ? 'Reprendre' : 'Jouer';
  if (active) {
    engine(false, 0, 0);
    radio.vol(0);
    document.exitPointerLock?.();
    hush();
  } else radio.vol(0.3);
}
$('play').onclick = () => {
  initAudio();
  if (DOIGT.on && !document.fullscreenElement)
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {});
  pause(false);
  $('play').blur();
  if (!partie.begun) {
    partie.begun = true;
    camCap = joueur.yaw;
    setStep(0);
    talk(STORY.intro);
  }
};
$('keys').onclick = () => {
  $('kl').hidden = !$('kl').hidden;
  $('cl').hidden = true;
};
$('cred').onclick = () => {
  $('cl').hidden = !$('cl').hidden;
  $('kl').hidden = true;
};
$('voice').onclick = () => {
  snd.voice = !snd.voice;
  hush();
  $('voice').textContent = 'Voix : ' + (snd.voice ? 'oui' : 'non');
};
$('go').onclick = () => {
  $('end').hidden = true;
  setStep(STORY.steps.length);
};
$('again').onclick = () => {
  $('end').hidden = true;
  partie.t = 0;
  partie.knock = 0;
  npcs.juge.home = npcs.juge.mode = 'walk';
  setStep(0);
};
$('dlg').onclick = nextLine;
// ---------- vélos STAR ----------
let velo: THREE.Mesh = null;
function prendsVelo(station: any) {
  velo ||= new THREE.Mesh(VELO, toon({ vertexColors: true, roughness: 0.5 }));
  velo.castShadow = true;
  scene.add(velo);
  velo.visible = true;
  station.v--;
  station.l++;
  joueur.velo = station;
  reseau.tm = 0;
  sfx.door();
  toast(`Vélo STAR, station ${station.n}. Rends-le à n’importe quelle station.`);
}
function poseVelo() {
  const v = reseau.velo(joueur);
  if (v && v.l > 0) {
    v.v++;
    v.l--;
    toast('Vélo rendu à la station ' + v.n);
  } else {
    toast('Le vélo repart tout seul vers sa station. C’est un jeu.');
    if (joueur.velo) {
      joueur.velo.v++;
      joueur.velo.l--;
    }
  }
  joueur.velo = null;
  velo.visible = false;
  joueur.y = 0;
  joueur.mode = 'walk';
  reseau.tm = 0;
  sfx.door();
}
/** Le vélo suit le joueur. */
function roulVelo() {
  if (metro.on || car) {
    joueur.velo = null;
    velo.visible = false;
    return;
  }
  velo.position.set(joueur.x, 0, joueur.z);
  velo.rotation.y = joueur.yaw;
}
// ---------- joueur ----------
let pasFaits = 0;
const dernierBon = { x: 0, z: 0 };
/** Filet de sécurité : quoi qu'il arrive, on ne reste jamais dans un mur. */
function solid(o: any) {
  if (!city.inBuilding(o.x, o.z)) {
    dernierBon.x = o.x;
    dernierBon.z = o.z;
    return;
  }
  if (
    Math.hypot(dernierBon.x - o.x, dernierBon.z - o.z) < 6 &&
    !city.inBuilding(dernierBon.x, dernierBon.z)
  ) {
    o.x = dernierBon.x;
    o.z = dernierBon.z;
  } else Object.assign(o, city.free(o.x, o.z, car ? 2 : 0.5));
  if (car) car.vx = car.vz = car.v = 0;
}
/** Déplace le joueur à pied ou à vélo, d'après le clavier ou la manette tactile. */
function walk(dt: number) {
  let versAvant = (touches.KeyW || touches.ArrowUp ? 1 : 0) - (touches.KeyS || touches.ArrowDown ? 1 : 0),
    versCote = (touches.KeyA || touches.ArrowLeft ? 1 : 0) - (touches.KeyD || touches.ArrowRight ? 1 : 0);
  versAvant += DOIGT.y;
  versCote += DOIGT.x;
  if (partie.talk) versAvant = versCote = 0;
  const force = Math.min(1, Math.hypot(versAvant, versCote)),
    court = touches.ShiftLeft || touches.ShiftRight || Math.hypot(DOIGT.x, DOIGT.y) > 0.93,
    vitesseVoulue = force ? (joueur.velo ? (court ? 9.5 : 6) : court ? 7.1 : 2.6 * Math.max(0.45, force)) : 0;
  if (DOIGT.on && force && versAvant > -0.35 && performance.now() - DOIGT.regarde > 700)
    camCap += Math.atan2(versCote, versAvant) * dt * 0.9;
  joueur.v += (vitesseVoulue - joueur.v) * Math.min(1, dt * (force ? 7 : 11));
  if (force) {
    const a = camCap + Math.atan2(versCote, versAvant);
    joueur.yaw += tourMin(a - joueur.yaw) * Math.min(1, dt * 11);
  }
  joueur.x += Math.sin(joueur.yaw) * joueur.v * dt;
  joueur.z += Math.cos(joueur.yaw) * joueur.v * dt;
  if (touches.Space && joueur.y <= 0 && !partie.talk && !joueur.velo) {
    joueur.vy = 5.2;
    joueur.y = 0.01;
  }
  if (joueur.y > 0) {
    joueur.vy -= 14 * dt;
    joueur.y = Math.max(0, joueur.y + joueur.vy * dt);
  }
  if (joueur.mode != 'talk') joueur.mode = joueur.velo ? 'velo' : joueur.y > 0.05 ? 'air' : 'walk';
  joueur.trou = !joueur.velo;
  city.push(joueur, 0.33, joueur.y);

  // Les voitures sont des obstacles : on ressort par le côté le plus proche.
  for (const c of cars) {
    if (c == aBord()) continue;
    const dx = joueur.x - c.x,
      dz = joueur.z - c.z;
    if (Math.abs(dx) + Math.abs(dz) > 9) continue;
    const f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw),
      s = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw),
      a = c.T.L / 2 + 0.3 - Math.abs(f),
      b = c.T.W / 2 + 0.3 - Math.abs(s);
    if (a > 0 && b > 0) {
      if (b < a) {
        const k = Math.sign(s) || 1;
        joueur.x += Math.cos(c.yaw) * b * k;
        joueur.z -= Math.sin(c.yaw) * b * k;
      } else {
        const k = Math.sign(f) || 1;
        joueur.x += Math.sin(c.yaw) * a * k;
        joueur.z += Math.cos(c.yaw) * a * k;
      }
    }
  }
  pasFaits += joueur.v * dt;
  if (pasFaits > 1.1 && joueur.y <= 0 && !joueur.velo) {
    pasFaits = 0;
    sfx.step();
  }
  joueur.pose(dt);
}
/** Tombé à l'eau : retour au dernier endroit sec. */
function wet() {
  const c = moi();
  if ((car || joueur.y <= 0) && city.inWater(c.x, c.z)) {
    sfx.splash();
    toast(QUIPS.water[(Math.random() * QUIPS.water.length) | 0], 4);
    const o = city.free(safe.x, safe.z, car ? 2 : 0.6);
    c.x = o.x;
    c.z = o.z;
    if (car) {
      car.vx = car.vz = car.v = 0;
      if (STORY.steps[partie.step]?.start == 'load') partie.fresh -= 25;
    } else joueur.v = 0;
  } else if (!city.near2water(c)) {
    safe.x = c.x;
    safe.z = c.z;
  }
}
const champ = (angle: number): number =>
  cam.aspect >= 1.1
    ? angle
    : Math.min(
        88,
        (2 * Math.atan(Math.tan((angle * Math.PI) / 360) * Math.min(1.75, 1.1 / cam.aspect)) * 180) / Math.PI,
      ); // écran en hauteur : on ouvre le champ
let plan = 0;
const vA = new THREE.Vector3(),
  vB = new THREE.Vector3(); // gros plan sur la personne qui parle, décor flou
/** Pendant un dialogue, la caméra glisse vers un gros plan de celui qui parle, décor flou. */
function closeup(dt: number) {
  const vedette = partie.talk?.who,
    on = !car && vedette;
  plan = on ? Math.min(1, plan + dt * 2.2) : 0;
  film.dof = plan;
  if (!on) {
    film.focus = partie.cr || 4;
    return;
  }
  const interlocuteur =
      vedette == joueur
        ? Object.values(npcs)
            .concat(
              peds.map((q) => q.p),
              folk.map((q) => q.p),
            )
            .filter((q) => q && q != joueur && q.m.visible)
            .sort((angle, b) => dist(angle, joueur) - dist(b, joueur))[0]
        : joueur,
    near = interlocuteur && dist(interlocuteur, vedette) < 6,
    angle =
      (near ? Math.atan2(interlocuteur.x - vedette.x, interlocuteur.z - vedette.z) : vedette.yaw) +
      (vedette == joueur ? -0.5 : 0.5),
    taille = vedette.o.scale || 1,
    recul = Math.min(
      1.12,
      Math.max(0.8, city.ray(vedette.x, vedette.z, Math.sin(angle), Math.cos(angle), 2.2, 1.4) - 0.3),
    );
  vA.set(vedette.x + Math.sin(angle) * recul, 1.47 * taille, vedette.z + Math.cos(angle) * recul);
  vB.set(
    vedette.x + Math.cos(angle) * 0.14,
    (DOIGT.on && cam.aspect > 1.3 ? 1.24 : 1.36) * taille,
    vedette.z - Math.sin(angle) * 0.14,
  );
  const doux = plan * plan * (3 - 2 * plan);
  cam.position.lerp(vA, doux);
  cam.lookAt(vB.lerpVectors(vA.set(joueur.x, 1.42, joueur.z), vB, doux));
  cam.fov = entre(cam.fov, champ(46), doux);
  cam.updateProjectionMatrix();
  film.focus = cam.position.distanceTo(vA.set(vedette.x, 1.3 * taille, vedette.z));
  joueur.m.visible = vedette == joueur || dist(joueur, cam.position) > 0.7;
}
/** La caméra tourne autour du joueur. Si un mur la gêne, elle avance ; elle recule ensuite doucement. */
function camera(dt: number) {
  if (metro?.on) {
    cam.fov += (champ(66) - cam.fov) * Math.min(1, dt * 4);
    cam.updateProjectionMatrix();
    metro.camera(cam, camCap, camPente, camRecul);
    return;
  }
  const car = aBord(),
    ici = moi(),
    hauteur = car ? (car.T.L > 8 ? 3 : 1.5) : 1.3,
    recul = car ? camRecul + car.T.L * 0.75 : camRecul;
  idle += dt;
  if (car && idle > 1 && Math.abs(car.v) > 1.5) {
    camCap += tourMin((car.v < -1 ? car.yaw + Math.PI : car.yaw) - camCap) * Math.min(1, dt * 2.6);
    camPente += (0.2 - camPente) * dt * 1.5;
  }
  let versX = -Math.sin(camCap) * Math.cos(camPente),
    versZ = -Math.cos(camCap) * Math.cos(camPente),
    versY = Math.sin(camPente);
  const aPlat = Math.hypot(versX, versZ) || 1;
  const libre =
    city.ray(
      ici.x,
      ici.z,
      versX / aPlat,
      versZ / aPlat,
      recul * aPlat + 0.5,
      hauteur + (joueur.y || 0),
      versY / aPlat,
    ) - 0.45;
  const place = borne(libre / aPlat, 0.5, recul);
  if (metro) metro.t0 = 0;
  partie.cr = place < (partie.cr ?? recul) ? place : entre(partie.cr, place, Math.min(1, dt * 4));
  const y = hauteur + (car ? 0 : joueur.y);
  cam.position.set(
    ici.x + versX * partie.cr,
    Math.max(0.25, y + versY * partie.cr + 0.12),
    ici.z + versZ * partie.cr,
  );
  const hal = hallAt(city, ici.x, ici.z);
  if (hal) cam.position.y = Math.min(cam.position.y, plafond(hal, cam.position.x, cam.position.z));
  cam.position.y = Math.min(
    cam.position.y,
    abri(city, ici.x, ici.z),
    abri(city, cam.position.x, cam.position.z),
  );
  bump *= Math.exp(-dt * 6);
  cam.position.y += Math.sin(partie.t * 60) * bump * 0.05;
  cam.lookAt(ici.x, y + 0.12, ici.z);
  joueur.m.visible = !car && partie.cr > 0.8;
  const champVoulu = champ(62) + (car ? borne(Math.abs(car.v) - 8, 0, 20) * 0.7 : 0);
  cam.fov += (champVoulu - cam.fov) * Math.min(1, dt * 4);
  cam.updateProjectionMatrix();
}
// ---------- cartes ----------
const pinceauMini = $('mm').getContext('2d');
let mt = 0,
  mc = 0;
const pastille = (pinceau: Pinceau, x: number, y: number, r: number, couleur: Couleur) => {
  pinceau.beginPath();
  pinceau.arc(x, y, r, 0, 7);
  pinceau.fillStyle = '#fff';
  pinceau.fill();
  pinceau.beginPath();
  pinceau.arc(x, y, r * 0.72, 0, 7);
  pinceau.fillStyle = couleur;
  pinceau.fill();
};
function itineraire(pinceau: Pinceau, echelle: number) {
  if (!partie.route) return;
  pinceau.strokeStyle = '#d3202a';
  pinceau.lineWidth = 5 / echelle;
  pinceau.lineJoin = 'round';
  pinceau.beginPath();
  partie.route.forEach((p: number[], i: any) =>
    i ? pinceau.lineTo(p[0], p[1]) : pinceau.moveTo(p[0], p[1]),
  );
  pinceau.stroke();
}
// on suit déjà l'itinéraire : on efface ce qui est derrière au lieu de tout recalculer
function suit(ici: any): boolean {
  const chemin = partie.route;
  let ecart = 20,
    k = -1;
  for (let i = 1; i < Math.min(chemin.length, 40); i++) {
    const d = city.sd(ici.x, ici.z, {
      ax: chemin[i - 1][0],
      az: chemin[i - 1][1],
      bx: chemin[i][0],
      bz: chemin[i][1],
    });
    if (d < ecart) {
      ecart = d;
      k = i;
    }
  }
  if (k < 0) return false;
  chemin.splice(0, k, [ici.x, ici.z]);
  return true;
}
/** Petite carte ronde : elle tourne avec la caméra, et l'itinéraire est recalculé de temps en temps. */
function mini(dt: number) {
  mt -= dt;
  const c = moi(),
    T = target();
  if (mt <= 0) {
    mt = 1.5;
    const veut = T && dist(T, c) > 12 && (STORY.steps[partie.step].type != 'chase' || dist(T, c) > 35),
      g = car ? city.car : city.ped,
      sur =
        veut &&
        partie.route &&
        partie.versT == T &&
        partie.versG == g &&
        Math.hypot(partie.route.at(-1)[0] - T.x, partie.route.at(-1)[1] - T.z) < 3 &&
        suit(c);
    if (!veut) partie.route = null;
    else if (!sur) {
      partie.route = city.route(g, c.x, c.z, T.x, T.z);
      partie.route[0] = [c.x, c.z];
      partie.route.push([T.x, T.z]);
      partie.versT = T;
      partie.versG = g;
    }
    const s = metro?.nom || city.street(c.x, c.z);
    if (s) $('st').textContent = s;
  }
  mc -= dt;
  if (mc > 0 || partie.map) return;
  mc = IMG.n ? 0 : 0.09;
  const g = pinceauMini,
    W = 360,
    s = car ? 1.35 : 2;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#d9d3c5';
  g.fillRect(0, 0, W, W);
  g.translate(W / 2, W / 2);
  g.rotate(camCap + Math.PI);
  g.scale(s, s);
  g.translate(-c.x, -c.z);
  const pl = city.plan(c.x, c.z);
  g.drawImage(pl.c, pl.x, pl.z, pl.d, pl.d);
  reseau?.trace(
    g,
    (x) => x,
    (z) => z,
    9e3,
    1e9,
    1e9,
  );
  itineraire(g, s);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const place = (x: number, z: number): any => {
    const a = camCap + Math.PI,
      dx = (x - c.x) * s,
      dz = (z - c.z) * s;
    let X = dx * Math.cos(a) - dz * Math.sin(a),
      Y = dx * Math.sin(a) + dz * Math.cos(a);
    const l = Math.hypot(X, Y),
      m = W / 2 - 18;
    if (l > m) {
      X *= m / l;
      Y *= m / l;
      return [X + W / 2, Y + W / 2, 1];
    }
    return [X + W / 2, Y + W / 2, 0];
  };
  for (const q of golds)
    if (!q.got) {
      const [x, y, o] = place(q.x, q.z);
      if (!o) pastille(g, x, y, 7, '#e0a020');
    }
  if (T) {
    const [x, y] = place(T.x, T.z);
    pastille(g, x, y, 14, '#d3202a');
  }
  g.translate(W / 2, W / 2);
  g.rotate(camCap - moi().yaw);
  g.fillStyle = '#17181c';
  g.strokeStyle = '#fff';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, -17);
  g.lineTo(11, 12);
  g.lineTo(0, 6);
  g.lineTo(-11, 12);
  g.closePath();
  g.stroke();
  g.fill();
}
// ---------- carte : un panneau à droite, centré sur le joueur ; le jeu continue derrière ----------
function bigMap(ouverte: any) {
  partie.map = ouverte;
  carte.t = 0;
  montre();
}
function montre() {
  const v = !!partie.map && partie.on && !partie.talk;
  if ($('bm').hidden == v) {
    $('bm').hidden = !v;
    document.body.classList.toggle('carte', v);
  }
  return v;
}
function zoom(facteur: number) {
  carte.but = borne(carte.but * facteur, ZMIN, ZMAX);
}
function drawMap(dt: number) {
  if (!montre()) return;
  carte.vue *= Math.pow(carte.but / carte.vue, 1 - Math.exp(-dt * 11));
  if ((carte.t -= dt) > 0) return;
  carte.t = IMG.n ? 0 : 0.06;
  const c = $('bc'),
    r = Math.min(2, devicePixelRatio || 1),
    w = c.clientWidth,
    h = c.clientHeight,
    W = Math.round(w * r),
    H = Math.round(h * r);
  if (!W) return;
  if (c.width != W || c.height != H) {
    c.width = W;
    c.height = H;
  }
  const pinceau = c.getContext('2d'),
    ici = moi(),
    bornes = city.D.B,
    largeurVue = carte.vue,
    echelle = Math.min(w, h) / largeurVue,
    X = (x: number): number => w / 2 + (x - ici.x) * echelle,
    Y = (z: number): number => h / 2 + (z - ici.z) * echelle;
  pinceau.setTransform(r, 0, 0, r, 0, 0);
  pinceau.fillStyle = '#c4c3b4';
  pinceau.fillRect(0, 0, w, h);
  const pose = (image: any, x: number, z: number, longueur: number, haut: number) =>
    pinceau.drawImage(image, X(x), Y(z), longueur * echelle, haut * echelle);
  pose(city.mapc, bornes[0], bornes[1], bornes[2] - bornes[0], bornes[3] - bornes[1]);
  if (largeurVue < 1500) {
    const large = (largeurVue * Math.max(w, h)) / Math.min(w, h),
      D = [560, 1000, 1800, 3000].find((d) => d > large * 1.6) || 3000,
      pl = city.plan(ici.x, ici.z, D, IMG.n ? 1500 : 1000, 'pg');
    pose(pl.c, pl.x, pl.z, D, D);
  }
  reseau?.trace(pinceau, X, Y, largeurVue, w, h);
  pinceau.save();
  pinceau.translate(X(0), Y(0));
  pinceau.scale(echelle, echelle);
  itineraire(pinceau, echelle);
  pinceau.restore();
  for (const q of golds) if (!q.got) pastille(pinceau, X(q.x), Y(q.z), 5, '#e0a020');
  pinceau.font = '700 14px Georgia,serif';
  pinceau.textAlign = 'center';
  pinceau.lineJoin = 'round';
  const mis = [[w / 2, h / 2, 12]];
  for (const [n, x, z] of [...(reseau?.noms(largeurVue) || []), ...STORY.labels] as [
    string,
    number,
    number,
  ][]) {
    const a = X(x),
      b = Y(z),
      l = pinceau.measureText(n).width / 2 + 5;
    if (
      a < -l ||
      a > w + l ||
      b < 0 ||
      b > h + 12 ||
      mis.some((q) => Math.abs(q[0] - a) < q[2] + l && Math.abs(q[1] - b) < 17)
    )
      continue;
    mis.push([a, b, l]);
    pinceau.lineWidth = 4;
    pinceau.strokeStyle = '#fffbf0';
    pinceau.strokeText(n, a, b);
    pinceau.fillStyle = '#2a2320';
    pinceau.fillText(n, a, b);
  }
  const T = target();
  if (T) {
    let a = X(T.x) - w / 2,
      b = Y(T.z) - h / 2;
    const k = Math.min(1, (w / 2 - 14) / Math.abs(a || 1), (h / 2 - 14) / Math.abs(b || 1));
    pastille(pinceau, w / 2 + a * k, h / 2 + b * k, 8, '#d3202a');
  } // hors du cadre, l'objectif reste au bord
  pinceau.save();
  pinceau.translate(w / 2, h / 2);
  pinceau.rotate(Math.PI - ici.yaw);
  pinceau.beginPath();
  pinceau.moveTo(0, -12);
  pinceau.lineTo(8, 9);
  pinceau.lineTo(0, 5);
  pinceau.lineTo(-8, 9);
  pinceau.closePath();
  pinceau.lineWidth = 4;
  pinceau.strokeStyle = '#fff';
  pinceau.stroke();
  pinceau.fillStyle = '#17181c';
  pinceau.fill();
  pinceau.restore();
  const m = [20, 50, 100, 200, 500, 1000, 2000].findLast((q) => q * echelle < w * 0.34) || 20;
  $('be').style.width = m * echelle + 'px';
  $('be').textContent = m < 1000 ? m + ' m' : m / 1000 + ' km';
}
// ---------- boucle ----------
/**
 * Fait avancer tout le jeu de dt secondes. L'ordre compte : on bouge d'abord le joueur, puis le monde
 * autour de lui, et la caméra en dernier, une fois que plus rien ne bouge.
 */
function step(dt: number) {
  star.actif(dt);

  // 1. La ville : charger les secteurs proches, et arrêter le joueur aux limites de Rennes.
  if (metro?.sous) city.avance(joueur.x, joueur.z);
  else {
    const c = moi(),
      B = city.D.B;
    if (!metro?.on && !reseau?.bus)
      if (c.x < B[0] || c.x > B[2] || c.z < B[1] || c.z > B[3]) {
        c.x = borne(c.x, B[0], B[2]);
        c.z = borne(c.z, B[1], B[3]);
        if (car) car.vx = car.vz = car.v = 0;
        if (partie.t - (partie.bord || -9) > 6) {
          partie.bord = partie.t;
          toast('Rennes s’arrête ici. Après, c’est la campagne.');
        }
      }
    city.avance(c.x, c.z);
    if (city.attente(c.x, c.z) && partie.t - (partie.att || -9) > 6) {
      partie.att = partie.t;
      toast('Le quartier se télécharge…');
    }
  }

  // 2. Le joueur : en voiture, en bus, dans le métro ou à pied.
  partie.hint = '';
  if (partie.on) {
    if (car) {
      const thr = partie.talk
          ? 0
          : (touches.KeyW || touches.ArrowUp ? 1 : 0) - (touches.KeyS || touches.ArrowDown ? 1 : 0),
        st = borne(
          (touches.KeyA || touches.ArrowLeft ? 1 : 0) -
            (touches.KeyD || touches.ArrowRight ? 1 : 0) -
            Math.sign(DOIGT.x) * DOIGT.x ** 2,
          -1,
          1,
        );
      let choc = drive(car, dt, thr, st, touches.Space);
      for (const c of cars)
        if (c != car && dist(c, car) < 13) {
          const i = carCar(car, c);
          if (i > 1) {
            const q = traffic.find((t) => t.c == c);
            if (q) {
              q.stop = 3;
              if (i > 3) sfx.horn();
            }
          }
          choc = Math.max(choc, i);
        }
      if (choc > 2.5) {
        sfx.hit(borne(choc / 12, 0.2, 1));
        bump = Math.min(3, choc * 0.3);
        if (STORY.steps[partie.step]?.start == 'load' && car == partie.van) {
          partie.fresh = Math.max(0, partie.fresh - choc * 1.7);
        }
      }
      car.sync(dt);
      engine(true, Math.abs(car.v), Math.abs(thr));
      $('sp').textContent = Math.round(Math.abs(car.v) * 3.6);
      joueur.x = car.x;
      joueur.z = car.z;
      joueur.y = 0;
    } else if (reseau?.bus) {
      joueur.x = reseau.bus.x;
      joueur.z = reseau.bus.z;
      joueur.y = 0;
      joueur.m.visible = false;
    } else if (metro?.on) {
      metro.marche(dt, touches, DOIGT, camCap);
      joueur.pose(dt);
      pasFaits += joueur.sol && joueur.v > 0.5 ? joueur.v * dt : 0;
      if (pasFaits > 1.1) {
        pasFaits = 0;
        sfx.step();
      }
    } else {
      walk(dt);
    }
    if (car && metro?.st) metro.st = null;
    const libre = !metro?.on && !reseau?.bus;
    if (libre) {
      solid(moi());
      wet();
    }
    $('sb').hidden = !car;

    // 3. Le monde : métro, bus, circulation, passants, mission.
    if (metro) {
      metro.step(dt, 1 - night);
      if (joueur.velo) roulVelo();
    }
    if (metro?.sous) partie.t += dt;
    else {
      reseau?.runBus(dt, moi(), [...cars.filter((c) => c != reseau.bus), ...(aBord() ? [] : [joueur])]);
      runTraffic(dt);
      runPeds(dt);
      runFolk(dt);
      runBirds(dt);
      for (const c of cars)
        if (c != car && !c.star && !traffic.some((t) => t.c == c) && (c.vx || c.vz)) {
          c.x += c.vx * dt;
          c.z += c.vz * dt;
          c.vx *= 0.94;
          c.vz *= 0.94;
          collide(c);
          if (Math.hypot(c.vx, c.vz) < 0.05) c.vx = c.vz = 0;
          c.v = 0;
          c.sync(dt);
        }
      for (const k in npcs) if (npcs[k].m.visible && dist(npcs[k], joueur) < 90) npcs[k].pose(dt);
      mission(dt);
      if (reseau && (reseau.tm = (reseau.tm || 0) - dt) <= 0) {
        reseau.tm = 1.2;
        reseau.mobilier(moi());
      }
    }

    // 4. Les galettes dorées à ramasser.
    if (!metro?.sous)
      for (const g of golds)
        if (!g.got) {
          if (!g.vu && dist(g, moi()) < 200 && !city.attente(g.x, g.z)) {
            g.vu = 1;
            if (city.inBuilding(g.x, g.z) || city.inWater(g.x, g.z)) {
              Object.assign(g, city.free(g.x, g.z, 0.8));
              g.m.position.x = g.x;
              g.m.position.z = g.z;
            }
          }
          g.m.rotation.y += dt * 2;
          if (dist(g, moi()) < (car ? 2.6 : 1.4)) {
            g.got = true;
            g.m.visible = false;
            partie.gold.add(g.i);
            partie.money += 10;
            save();
            sfx.coin();
            joueur.sent('rire', 2.4, 'victoire');
            toast(`Galette dorée ${partie.gold.size} / 40 (+ 10 €)`);
            if (partie.gold.size == 40) toast('Toutes les galettes dorées ! Rennes te doit une statue.', 6);
          }
        }

    // 5. Ce que ferait la touche E, affiché en bas de l'écran.
    if (reseau?.bus) partie.hint = reseau.aBord();
    else if (joueur.velo) partie.hint = 'E : descendre du vélo';
    else if (metro?.sous || metro?.r) partie.hint = '';
    else if (!car && !partie.hint && !partie.talk) {
      const b = reseau?.proche(joueur),
        v = reseau?.velo(joueur);
      if (b) partie.hint = `E : monter dans le ${b.r.l.n} vers ${b.r.p.d}`;
      else if (v?.v > 0) partie.hint = 'E : prendre un vélo';
      else if (cars.some((c) => !c.star && dist(c, joueur) < c.T.L / 2 + 1.7 && Math.abs(c.v) < 5))
        partie.hint = 'E : monter';
      else if ([...folk, ...peds].some((q) => q.st <= 0 && dist(q.p, joueur) < 2.2))
        partie.hint = 'E : papoter';
    }

    // 6. La caméra, les cartes et les compteurs.
    camera(dt);
    metro?.voit();
    closeup(dt);
    mini(dt);
    drawMap(dt);
    doigts();
    $('hi').textContent = partie.hint;
    $('mo').textContent = partie.money + ' €';
    $('gd').textContent = partie.gold.size + ' / 40';
    $('fb').style.width = partie.fresh + '%';
    $('hr').textContent = heure.hm();
    $('rt').hidden = !star.enDirect;
    reseau?.fiche(car ? null : joueur, metro?.sous || metro?.r, dt);
    daylight(dt, moi());
  } else if (!partie.begun) {
    partie.t += dt;
    const a = partie.t * 0.045 + 2.2;
    cam.position.set(50 + Math.cos(a) * 95, 42, -5 + Math.sin(a) * 95);
    cam.lookAt(30, 12, -5);
    daylight(0, { x: 40, z: 0 });
  }
  petals(partie.t, moi() || { x: 0, z: 0 }, !!hallAt(city, moi()?.x ?? 0, moi()?.z ?? 0));
  M.water.map.offset.set(partie.t * 0.012, partie.t * 0.006);
}
/** Adapte l'image à la taille de la fenêtre. */
function size() {
  const w = innerWidth,
    h = innerHeight;
  if (
    toile.clientWidth != w ||
    toile.clientHeight != h ||
    Math.abs(rendu.domElement.width - w * finesse) > 1.5 ||
    finesse != definition(w, h)
  ) {
    finesse = definition(w, h);
    rendu.setPixelRatio(finesse);
    rendu.setSize(w, h);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
}
let avant = 0;
/** Appelée par le navigateur à chaque image. heureMs : heure, en millisecondes. */
function loop(heureMs: number) {
  requestAnimationFrame(loop);
  const ecoule = (heureMs - avant) / 1000;
  avant = heureMs;
  if (document.hidden || ecoule > 2) return;
  size();
  let dt = Math.min(0.12, ecoule || 0.016);

  // Un pas de calcul ne dépasse jamais 50 ms, sinon les objets rapides traverseraient les murs.
  const pas = Math.ceil(dt / 0.05);
  for (let i = 0; i < pas; i++) step(dt / pas);
  draw();

  // Toutes les 3 secondes, si l'image est trop lente, la qualité baisse d'un cran.
  mesure += ecoule;
  if (mesure > 0) images++;
  if (mesure > 3) {
    const parSeconde = (partie.fps = images / mesure);
    mesure = images = 0;
    if (parSeconde < 40) {
      const baisse = baisser();
      if (baisse == 2) qualite();
      else if (baisse) mesure = -1;
    }
  }
}
/** Démarrage du jeu. */
async function boot() {
  /** Lit puis efface des données rangées dans la page. */
  const lit = (id: string): any => {
      const e = $(id),
        d = JSON.parse(e.textContent);
      e.remove();
      return d;
    },
    planVille = lit('plan'),
    depart = lit('depart');
  M = makeMaterials();
  qualite();
  city = new City(planVille, M, scene);
  await city.build(
    (k) => {
      $('lb').style.width = k * 100 + '%';
    },
    56,
    -4,
    depart,
  );
  qualite();
  city.near2water = (c) => {
    for (const [a, b] of [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ])
      if (city.inWater(c.x + a, c.z + b)) return true;
    return false;
  };
  joueur = new Person(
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
  Object.assign(joueur, city.free(56, -4, 1));
  joueur.yaw = -Math.PI / 2;
  safe.x = joueur.x;
  safe.z = joueur.z;
  camCap = joueur.yaw;
  const libre = (x: number, z: number, rayon: number): any => city.free(x, z, rayon),
    marche = libre(-316, -158, 2.6),
    lieux: Record<string, any> = (partie.places = {
      lices: marche,
      criee: libre(24, 352, 3.2),
      anne: libre(-30, -322, 1.5),
      hoche: libre(200, -440, 1.5),
      parl: libre(city.parl.x, city.parl.z + 2, 1.5),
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
  const s1 = libre(50, 14, 2.4),
    v0 = libre(marche.x + 11, marche.z + 4, 2.7);
  newCar('citadine', '#e3b52c', s1.x, s1.z, -1.9);
  partie.van = newCar('camionnette', '#f0e8d6', v0.x, v0.z, 0.6);
  partie.van.sign(['CHEZ MADO', 'galette-saucisse à toute heure'], '#c4242e', '#fff4dc');
  partie.vanPos = { x: v0.x, z: v0.z, yaw: 0.6 };
  lieux.van = partie.van;
  crate = new THREE.Group();
  crate.visible = false;
  for (const [x, y] of [
    [-0.4, 0],
    [0.35, 0],
    [0, 0.42],
  ]) {
    const q = new THREE.Mesh(boiteArrondie(0.7, 0.4, 0.6), toon({ color: 0xc09358 }));
    q.position.set(x, 2.48 + y, -0.8);
    q.castShadow = true;
    crate.add(q);
  }
  partie.van.bodyG.add(crate);
  for (const [t, c, x, z, y] of [
    ['berline', '#2b4c7a', 175, -60, 0],
    ['citadine', '#8f1f24', -60, 158, 1.57],
    ['berline', '#c8ccd0', 90, 340, 1.5],
    ['citadine', '#4d6b58', -20, -300, 0.5],
  ] as [string, string, number, number, number][]) {
    const o = libre(x, z, 2.4);
    newCar(t, c, o.x, o.z, y);
  }
  const Q = rng(2029),
    bord = pair(planVille.lim);
  let n = 0;
  while (golds.length < 40 && n++ < 40000) {
    const e = city.ped.list[(Q() * city.ped.list.length) | 0];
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
  mkBirds();
  mkFolk();
  {
    const o = {
      cam,
      scene,
      city,
      star,
      sfx,
      toast,
      say,
      P: () => joueur,
      newCar,
      prepare: (g: any) => {
        rendu.compile(g, cam, scene);
        g.traverse((m: any) => {
          const t = m.material?.map;
          if (t) rendu.initTexture(t);
        });
      },
      vue: (y: number) => {
        camCap = y;
        camPente = 0.12;
        idle = 0;
      },
      tourne: (d: number) => {
        camCap += d;
      },
      recule: (v: number) => (v === undefined ? partie.cr : (partie.cr = v)),
      passager: aBord,
      passant: (i: number) => new Person(adulte(i % LOOKS), scene),
      sortie: (c: any) => {
        const s = [Math.cos(c.yaw), -Math.sin(c.yaw)],
          q = city.free(c.x - s[0] * 2.2, c.z - s[1] * 2.2, 0.4);
        Object.assign(joueur, { x: q.x, z: q.z, y: 0, v: 0, yaw: c.yaw });
        joueur.m.visible = true;
      },
    };

    // Le métro et les bus reçoivent de quoi agir sur le jeu, sans importer ce fichier.
    metro = new Metro(o);
    reseau = new Reseau(o);
    star.charge().catch((e) => console.warn('Horaires STAR indisponibles', e));
  }

  // Première image calculée d'avance, derrière l'écran de chargement, pour éviter une saccade au départ.
  for (let i = 0; i < Math.min(24, niveau().foule); i++) spawnPed();
  step(0.016);
  size();
  rendu.setRenderTarget(film.rt);
  await rendu.compileAsync(scene, cam).catch(() => {});
  metro.station(metro.toutes.find((q) => q.n == 'République'));
  metro.batitBouche(metro.bouches[0]);
  metro.batitBouche(metro.bouches[2]);
  await rendu.compileAsync(scene, cam).catch(() => {});
  $('load').hidden = true;
  $('menu').hidden = false;
  requestAnimationFrame(loop);
}
// Poignée pour les essais : les scripts de tools/ pilotent le jeu par window.__g.
window.__g = {
  async va(x: number, z: number, y: any) {
    const c = moi();
    c.x = x;
    c.z = z;
    await city.attends(x, z);
    this.tp(x, z, y);
  },
  qualite: (n: number) => {
    choisir(n);
    qualite();
  },
  IMG,
  DOIGT,
  randomLook,
  EMO,
  G: partie,
  K: touches,
  sim: step,
  collide,
  step: (n = 1, dt = 0.033) => {
    for (let i = 0; i < n; i++) step(dt);
    size();
    draw();
  },
  use,
  enter,
  leave,
  tp(x: number, z: number, y: number) {
    const c = moi();
    c.x = x;
    c.z = z;
    city.avance(x, z, Infinity);
    if (y !== undefined) c.yaw = camCap = y;
  },
  cam: (y: number, p: number, d: number) => {
    camCap = y;
    camPente = p;
    if (d) camRecul = d;
    idle = 0;
  },
  heure,
  star,
  get metro() {
    return metro;
  },
  get reseau() {
    return reseau;
  },
  hour: (h: number) => {
    heure.dec = Math.round(heure.dec + (h - heure.h()) * 3600) || 1;
    star.passe = 0;
    envH = -9;
  },
  get car() {
    return car;
  },
  get P() {
    return joueur;
  },
  get city() {
    return city;
  },
  cars,
  peds,
  traffic,
  npcs,
  relief: () => city.relief,
  draw,
  info: rendu.info,
  cv: cam,
  R: rendu,
  STORY,
  golds,
  get folk() {
    return folk;
  },
};
boot().catch((e) => {
  $('lt').textContent = 'Le jeu n’a pas pu démarrer : ' + e.message;
  console.error(e);
});
