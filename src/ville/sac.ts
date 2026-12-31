/**
 * Le sac de triangles : il réunit toutes les surfaces d'une même matière en un seul objet, bien plus rapide à dessiner.
 */
import * as THREE from 'three';
import type { Teinte } from '../commun/types.js';

/** Sac de triangles : tout ce qui partage une matière et un secteur est dessiné en une seule fois. */
export class Sac {
  /** Positions : x, y, z de chaque sommet. */
  p: number[];
  /** Normales : la direction vers laquelle regarde la surface, pour la lumière. */
  n: number[];
  /** Place de chaque sommet dans l'image de la texture. */
  u: number[];
  /** Teinte de chaque sommet. */
  c: number[];
  /** Triangles : trois numéros de sommets à la fois. */
  i: number[];

  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  /** Ajoute un sommet et renvoie son numéro. */
  v(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    c: Teinte,
  ): number {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.u.push(u, v);
    this.c.push(c[0], c[1], c[2]);
    return this.p.length / 3 - 1;
  }
  /** Transforme le sac en forme que Three.js sait dessiner. */
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}
