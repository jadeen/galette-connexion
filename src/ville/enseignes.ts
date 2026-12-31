/**
 * Les noms des commerces, écrits au-dessus des vitrines.
 *
 * Chaque carré de ville a sa propre planche de noms, créée avec lui et effacée avec lui. La planche ne garde
 * que la forme des lettres (un octet par point) ; leur couleur est donnée par les coins de chaque enseigne.
 */
import * as THREE from 'three';
import { mk } from '../image/textures.js';
import { PETIT } from '../image/qualite.js';
import { lin } from './outils.js';
import type { Ville } from './ville.js';

/** Une enseigne à écrire : milieu sur le mur, direction vers la rue, largeur disponible et couleur. */
export interface Enseigne {
  nom: string;
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  largeur: number;
  couleur: string;
}

/** Hauteur d'une ligne de la planche en pixels, largeur de la planche, et hauteur d'une ligne en mètres. */
const LIGNE = PETIT ? 28 : 40,
  LARGEUR = PETIT ? 1024 : 2048,
  HAUT = 0.68;

/** Matière d'une planche de noms : seules les lettres sont visibles, et elles s'éclairent la nuit. */
function matiere(planche: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    alphaMap: planche,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    roughness: 0.6,
    emissive: 0xffffff,
    emissiveIntensity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  // la planche n'a qu'une couche, la rouge ; la lumière de nuit prend la couleur des lettres
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <alphamap_fragment>', 'diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).r;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;');
  };
  return m;
}

/**
 * Écrit toutes les enseignes d'un carré, une ligne de planche à la fois pour ne pas bloquer l'image en cours.
 */
export function* ecrisEnseignes(ville: Ville, liste: Enseigne[]): Generator<void> {
  if (!liste.length) return;
  const toile = mk(LARGEUR, LIGNE),
    g = toile.getContext('2d', { willReadFrequently: true });
  g.font = `900 ${Math.round(LIGNE * 0.74)}px "Arial Rounded MT Bold","Trebuchet MS",sans-serif`;
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';

  // 1. Range les noms en lignes, comme des mots dans un paragraphe.
  const lignes: { e: Enseigne; x: number; w: number }[][] = [[]];
  let x = 0;
  for (const e of liste) {
    const w = Math.min(LARGEUR, Math.ceil(g.measureText(e.nom).width) + 8);
    if (x + w > LARGEUR) {
      lignes.push([]);
      x = 0;
    }
    lignes.at(-1).push({ e, x, w });
    x += w;
  }

  // 2. Écrit chaque ligne, et pose un rectangle devant chaque vitrine.
  const H = lignes.length * LIGNE,
    points = new Uint8Array(LARGEUR * H),
    places: number[] = [],
    normales: number[] = [],
    uv: number[] = [],
    couleurs: number[] = [],
    triangles: number[] = [];
  for (let l = 0; l < lignes.length; l++) {
    g.clearRect(0, 0, LARGEUR, LIGNE);
    for (const { e, x, w } of lignes[l]) {
      g.fillText(e.nom, x + 4, LIGNE * 0.54, w - 8);
      const m = HAUT / LIGNE,
        large = Math.min(w * m, e.largeur),
        // un nom trop long est d'abord un peu resserré, puis rapetissé
        haut = HAUT * Math.min(1, large / (w * m) / 0.8),
        s = places.length / 3,
        c = lin(e.couleur);
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        places.push(e.x + (e.nz * a * large) / 2, e.y + (b * haut) / 2, e.z - (e.nx * a * large) / 2);
        normales.push(e.nx, 0, e.nz);
        uv.push((x + (a > 0 ? w : 0)) / LARGEUR, (l + (b > 0 ? 0 : 1)) / lignes.length);
        couleurs.push(...c);
      }
      triangles.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    const d = g.getImageData(0, 0, LARGEUR, LIGNE).data;
    for (let i = 0, k = l * LIGNE * LARGEUR; i < LARGEUR * LIGNE; i++) points[k + i] = d[i * 4 + 3];
    yield;
  }

  const planche = new THREE.DataTexture(points, LARGEUR, H, THREE.RedFormat);
  planche.generateMipmaps = true;
  planche.minFilter = THREE.LinearMipmapLinearFilter;
  planche.magFilter = THREE.LinearFilter;
  planche.anisotropy = PETIT ? 2 : 8;
  planche.needsUpdate = true;
  // une fois la planche dans la carte graphique, l'ordinateur n'en a plus besoin
  planche.onUpdate = () => ((planche.image as any).data = null);

  const forme = new THREE.BufferGeometry(),
    m = matiere(planche),
    objet = new THREE.Mesh(forme, m);
  forme.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  forme.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
  forme.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  forme.setAttribute('color', new THREE.Float32BufferAttribute(couleurs, 3));
  forme.setIndex(triangles);
  objet.matrixAutoUpdate = false;
  objet.receiveShadow = true;
  objet.onBeforeRender = () => {
    m.emissiveIntensity = ville.M.g_shop.emissiveIntensity * 0.6;
  };
  objet.userData.finir = () => {
    planche.dispose();
    m.dispose();
  };
  ville.mailles(objet);
}
