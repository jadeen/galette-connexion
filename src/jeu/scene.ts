/**
 * La scène 3D : l'écran où l'on dessine, la caméra et le brouillard du lointain.
 */
import * as THREE from 'three';
import { $ } from './outils.js';
import { monde } from './etat.js';

/** Le moteur de rendu de Three.js : il parle à la carte graphique. */
export const rendu = new THREE.WebGLRenderer({
  canvas: $('c'),
  antialias: false,
  powerPreference: 'high-performance',
});
rendu.setPixelRatio(monde.finesse);
rendu.shadowMap.enabled = true;
rendu.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(62, 1, 0.2, 3000);
scene.fog = new THREE.Fog(0xc3d3e0, 70, 900);
