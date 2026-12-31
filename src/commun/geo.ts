/**
 * Fabrique la forme de base du jeu : une boîte aux arêtes adoucies.
 *
 * Une boîte ordinaire a des arêtes coupantes, qui font « jeu vidéo ». Ici chaque arête reçoit un
 * petit chanfrein (une facette en biais), et les normales tournent progressivement dans ce chanfrein.
 * Une normale est la direction vers laquelle « regarde » la surface : c'est elle que l'éclairage
 * utilise, donc l'œil voit une arête ronde alors qu'il n'y a que 24 sommets.
 */
import * as THREE from 'three';
import { PETIT } from '../image/qualite.js';
import type { Point3 } from './types.js';

/**
 * Construit une boîte centrée sur l'origine.
 * largeur, hauteur, profondeur : largeur (x), hauteur (y) et profondeur (z) ; chanfrein : taille du chanfrein.
 */
export function boiteArrondie(
  largeur: number,
  hauteur: number,
  profondeur: number,
  chanfrein: number = Math.min(0.07, Math.min(largeur, hauteur, profondeur) * 0.32),
): THREE.BufferGeometry {
  if (PETIT) {
    const g = new THREE.BoxGeometry(largeur, hauteur, profondeur);
    g.clearGroups();
    return g;
  } // image légère : quatre fois moins de faces
  const moitie = [largeur / 2, hauteur / 2, profondeur / 2],
    positions: any = [],
    normales = [],
    textures = [],
    triangles: any = [],
    sommets: Record<string, number> = {},
    tailles = [largeur, hauteur, profondeur];
  for (let a = 0; a < 3; a++)
    for (const s of [-1, 1]) {
      const b = (a + 1) % 3,
        c = (a + 2) % 3;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const p = [0, 0, 0],
          n = [0, 0, 0],
          q = [0, 0, 0];
        p[a] = s * moitie[a];
        p[b] = u * (moitie[b] - chanfrein);
        p[c] = v * (moitie[c] - chanfrein);
        n[a] = s;
        q[a] = s;
        q[b] = u;
        q[c] = v;
        sommets[a + '|' + q] = positions.length / 3;
        positions.push(...p);
        normales.push(...n);
        const e = [p[0] / largeur + 0.5, p[1] / hauteur + 0.5, p[2] / profondeur + 0.5];
        textures.push(
          ...(a == 0
            ? [s > 0 ? 1 - e[2] : e[2], e[1]]
            : a == 1
              ? [e[0], s > 0 ? 1 - e[2] : e[2]]
              : [s > 0 ? e[0] : 1 - e[0], e[1]]),
        );
      }
    }
  /** Ajoute un triangle, en choisissant l'ordre des sommets pour qu'il soit visible de l'extérieur. */
  const triangle = (i: number, j: number, k: number) => {
    const g = (x: number) => positions.slice(x * 3, x * 3 + 3),
      A = g(i),
      B = g(j),
      C = g(k),
      u = B.map((v: number, q: any) => v - A[q]),
      v = C.map((x: number, q: any) => x - A[q]),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      m =
        (n[0] * (A[0] + B[0] + C[0])) / tailles[0] +
        (n[1] * (A[1] + B[1] + C[1])) / tailles[1] +
        (n[2] * (A[2] + B[2] + C[2])) / tailles[2];
    triangles.push(...(m > 0 ? [i, j, k] : [i, k, j]));
  };
  for (let f = 0; f < 6; f++) {
    triangle(f * 4, f * 4 + 1, f * 4 + 2);
    triangle(f * 4, f * 4 + 2, f * 4 + 3);
  }
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3,
      c = (a + 2) % 3;
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const k = (f: any, e: number) => {
          const q = [0, 0, 0];
          q[a] = e;
          q[b] = s;
          q[c] = t;
          return sommets[f + '|' + q];
        };
        const A = k(b, -1),
          B = k(b, 1),
          C = k(c, 1),
          D = k(c, -1);
        triangle(A, B, C);
        triangle(A, C, D);
      }
  }
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1]) triangle(...([0, 1, 2].map((a) => sommets[a + '|' + [x, y, z]]) as Point3));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(textures, 2));
  g.setIndex(triangles);
  return g;
}
