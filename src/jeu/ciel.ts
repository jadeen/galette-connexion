/**
 * Le ciel et la lumière : soleil, nuages, étoiles, réverbères.
 *
 * daylight() règle toutes les couleurs d'après l'heure et l'endroit, dehors ou sous terre.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rendu, scene } from './scene.js';
import { rng, toon, mk, tex } from '../image/textures.js';
import { etat as IMG, niveau } from '../image/qualite.js';
import { heure } from '../transports/star.js';
import { borne, entre } from './outils.js';
import { hallAt } from '../lieux/halles.js';
import { monde } from './etat.js';
import { lightM } from './vehicules.js';

const fabriqueReflets = new THREE.PMREMGenerator(rendu);
let reflets: THREE.WebGLRenderTarget = null;

/** Nuit : 0 en plein jour, 1 en pleine nuit. */
export let night = 0;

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
export const sun = new THREE.DirectionalLight(0xfff0d8, 4),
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
export const lampes = [0, 1, 2, 3].map(() => {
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
  hour = heure.h(),
  sd = new THREE.Vector3();
const teinte1 = new THREE.Color(),
  /** Mélange trois ambiances : plein jour, soleil bas, nuit. */
  melange = (cible: THREE.Color, jour: any, bas: any, nuit: any, part: number) =>
    cible.set(jour).lerp(teinte1.set(bas), part).lerp(teinte1.set(nuit), night);

/**
 * Règle toute la lumière d'après la vraie heure et le vrai lever du soleil à Rennes.
 * centre : endroit autour duquel l'éclairer.
 */
export function daylight(dt: number, centre: any) {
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
  dedans += ((hallAt(monde.city, centre.x, centre.z) ? 1 : 0) - dedans) * Math.min(1, dt * 3);
  hemi.intensity *= 1 + dedans * 2.2;
  scene.environmentIntensity = entre(0.36, 0.5, night) * (1 + dedans * 0.5); // l'œil s'habitue sous les halles
  {
    const k = monde.metro?.fond || 0,
      Q = niveau();
    hemi.color.lerp(teinte1.set('#fff2e0'), k);
    hemi.groundColor.lerp(teinte1.set('#7d6f80'), k);
    hemi.intensity = entre(hemi.intensity, 1.75, k);
    voute.intensity = 1.2 * k;
    scene.environmentIntensity = entre(scene.environmentIntensity, 0.4, k);
    (scene.fog as THREE.Fog).near = entre(Q.vue * 0.08, 45, k);
    (scene.fog as THREE.Fog).far = entre(Q.vue * 0.92, 150, monde.metro?.sous ? 1 : 0);
  } // l'œil passe en douceur du jour aux néons
  melange(reglagesCiel.top.value, '#1f86ee', '#5a50cc', '#141a4e', low);
  melange(reglagesCiel.bot.value, '#d9ecf6', '#ff9a72', '#5a4aa6', low);
  melange(reglagesCiel.sc.value, '#fffbe0', '#fff0b0', '#fff', low);
  reglagesCiel.sd.value.copy(lune ? direction : sd);
  reglagesCiel.on.value = lune ? 0.9 : 1;
  melange(scene.fog.color, '#e6e4ee', '#f6b094', '#443a8c', low);
  if (monde.metro?.sous) scene.fog.color.set('#15131a');
  if (Math.abs(hour - monde.envH) > 0.3) {
    monde.envH = hour;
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
  for (const m of monde.city.nightMats) m.emissiveIntensity = night * 1.5;
  if (monde.matieres.clock) monde.matieres.clock.emissiveIntensity = night * 0.8;
  monde.matieres.lamp.emissiveIntensity = night * 5;
  lightM.front.emissiveIntensity = 0.3 + night * 4;
  lightM.back.emissiveIntensity = 0.3 + night * 2.5;

  // La nuit, trouve les quatre réverbères les plus proches.
  if (night > 0.05) {
    const n: any[] = [];
    for (const l of monde.city.lamps) {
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
