// Boîtes aux arêtes adoucies : 24 sommets, les normales tournent dans le chanfrein et l'arête paraît ronde.
import * as THREE from 'three';
import { PETIT } from './qualite.js';
export function rbox(w, h, d, r = Math.min(.07, Math.min(w, h, d) * .32)) {
  if (PETIT) { const g = new THREE.BoxGeometry(w, h, d); g.clearGroups(); return g; } // image légère : quatre fois moins de faces
  const H = [w / 2, h / 2, d / 2], P = [], N = [], U = [], I = [], id = {}, S = [w, h, d];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0], q = [0, 0, 0]; p[a] = s * H[a]; p[b] = u * (H[b] - r); p[c] = v * (H[c] - r); n[a] = s; q[a] = s; q[b] = u; q[c] = v; id[a + '|' + q] = P.length / 3; P.push(...p); N.push(...n); const e = [p[0] / w + .5, p[1] / h + .5, p[2] / d + .5]; U.push(...(a == 0 ? [s > 0 ? 1 - e[2] : e[2], e[1]] : a == 1 ? [e[0], s > 0 ? 1 - e[2] : e[2]] : [s > 0 ? e[0] : 1 - e[0], e[1]])); } }
  const tri = (i, j, k) => { const g = (x) => P.slice(x * 3, x * 3 + 3), A = g(i), B = g(j), C = g(k), u = B.map((v, q) => v - A[q]), v = C.map((x, q) => x - A[q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = n[0] * (A[0] + B[0] + C[0]) / S[0] + n[1] * (A[1] + B[1] + C[1]) / S[1] + n[2] * (A[2] + B[2] + C[2]) / S[2]; I.push(...(m > 0 ? [i, j, k] : [i, k, j])); };
  for (let f = 0; f < 6; f++) { tri(f * 4, f * 4 + 1, f * 4 + 2); tri(f * 4, f * 4 + 2, f * 4 + 3); }
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const k = (f, e) => { const q = [0, 0, 0]; q[a] = e; q[b] = s; q[c] = t; return id[f + '|' + q]; }; const A = k(b, -1), B = k(b, 1), C = k(c, 1), D = k(c, -1); tri(A, B, C); tri(A, C, D); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(...[0, 1, 2].map((a) => id[a + '|' + [x, y, z]]));
  const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
