// Les deux accès de la station République : une tranchée à ciel ouvert entre la place et la salle des billets.
// l : en travers (le palais du côté positif), d : distance à la baie vitrée du bas, y : hauteur au-dessus du palier
import * as THREE from 'three';
import { ACCES } from './acces.js';
export const TR = { x: [46, 76.2], z: 182.9, hw: 4.2, L: 14.5, bas: 5, H: 4.47, l0: -1.5, ax: .3 };
const { hw, L, bas, H, l0 } = TR, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const FOSSES = [[TR.x[0] - L, TR.z - hw, TR.x[0], TR.z + hw], [TR.x[1], TR.z - hw, TR.x[1] + L, TR.z + hw]];
const BOUCHES = Object.values(ACCES).filter((a) => a.yaw !== undefined);
// les quatre rampes entre tunnel et viaduc : point haut, direction, longueur (contrôlées par tools/trajet.js)
export const RAMPES = [[-776, -1088.3, .674, .739, 52.8], [-1582.2, -1105.1, -1, .008, 53], [2279, 2639.1, -1, -.024, 53], [2748.2, -1235, -.956, -.292, 53]];
const enRampe = (r, x, z) => [(x - r[0]) * r[2] + (z - r[1]) * r[3], (x - r[0]) * r[3] - (z - r[1]) * r[2]];
// écarte les rues qui longent une rampe et coupe les sentiers qui la traversent
export function degage(roads) {
  const S = (t) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  for (const q of roads) for (const R of RAMPES) {
    if (q.t || q.b || !q.pts.some((p, i) => { if (!i) return 0; const a = q.pts[i - 1], n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 2); for (let t = 0; t <= n; t++) { const [l, w] = enRampe(R, a[0] + (p[0] - a[0]) * t / n, a[1] + (p[1] - a[1]) * t / n); if (l > -2 && l < R[4] + 2 && Math.abs(w) < 5.4 + q.w / 2) return 1; } return 0; })) continue;
    if (/foot|path|steps|cycle/.test(q.k)) { if (q.pts.some((p, i) => i && enRampe(R, ...q.pts[i - 1])[1] * enRampe(R, ...p)[1] < 0)) { q.x = 1; continue; } }
    const P = []; q.pts.forEach((p, i) => { if (i) { const a = q.pts[i - 1], n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 6); for (let t = 1; t < n; t++) P.push([a[0] + (p[0] - a[0]) * t / n, a[1] + (p[1] - a[1]) * t / n]); } P.push(p); });
    q.pts = P.map((p, i) => { if (!i || i == P.length - 1) return p; const [l, w] = enRampe(R, ...p), m = 5.6 + q.w / 2, k = S((l + 26) / 24) * S((R[4] + 26 - l) / 24); if (!k || Math.abs(w) >= m) return p; const d = (Math.sign(w) * m - w) * k; return [p[0] + R[3] * d, p[1] - R[2] * d]; });
  }
}
// rien ne se pose sur une bouche de métro, juste devant, ni dans une rampe
export const fosse = (x, z, m = 0) => RAMPES.some((r) => { const [l, w] = enRampe(r, x, z); return l > -1 - m && l < r[4] + 1 + m && Math.abs(w) < 5 + m; }) || BOUCHES.some((b) => { const a = x - b.x, c = z - b.z; if (Math.abs(a) + Math.abs(c) > 12) return false; const s = Math.sin(b.yaw), k = Math.cos(b.yaw), l = a * s + c * k; return l > -3.2 - m && l < 5 + m && Math.abs(a * k - c * s) < 1.7 + m; }) || FOSSES.some((f) => x > f[0] - m && x < f[2] + m && z > f[1] - m && z < f[3] + m);
export const marche = (d) => clamp((d - bas) * H / (L - bas), 0, H); // hauteur des marches
const dehors = (d) => 2.9 + 1.45 * d / L, dedans = (d) => Math.min(marche(d) + .45, 4.35); // dallage incliné, du côté de la place
export const surface = (l, d) => l < l0 ? dedans(d) + (dehors(d) - dedans(d)) * clamp((l0 - .12 - l) / (hw + l0 - .12), 0, 1) : marche(d);
// trous dans le sol de la ville (bouches de métro, rampes) : [x, z, sin, cos] et [demi-largeur, début, fin]
export const TROUS = { a: { value: Array.from({ length: 6 }, () => new THREE.Vector4) }, b: { value: Array.from({ length: 6 }, () => new THREE.Vector4) } };
export function perce(m) { m.onBeforeCompile = (s) => { s.uniforms.trA = TROUS.a; s.uniforms.trB = TROUS.b; s.vertexShader = 'varying vec2 vTrou;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvTrou=(modelMatrix*vec4(transformed,1.)).xz;'); s.fragmentShader = 'varying vec2 vTrou;uniform vec4 trA[6],trB[6];\n' + s.fragmentShader.replace('void main() {', 'void main() {\nfor(int i=0;i<6;i++){vec2 d=vTrou-trA[i].xy;float l=dot(d,trA[i].zw),w=d.x*trA[i].w-d.y*trA[i].z;if(abs(w)<trB[i].x&&l>trB[i].y&&l<trB[i].z)discard;}'); }; m.customProgramCacheKey = () => 'perce'; return m; }
const PAVE = ['#d3cec4', '#c9c4b9', '#dad5cb', '#c4beb3'], GRANIT = '#a3a09d', INOX = '#d9dde0', NOIR = '#22252a';

// B : lot de formes de metro.js ; teint(g, c) : colore une géométrie ; s : côté ; v0, y0 : origine dans le repère du lot
export function tranchee(B, W, teint, s, v0, y0, D) { // D : longueur du vestibule, de la baie à la salle
  const V = (d) => s * (v0 + d), P = (l, d, y) => new THREE.Vector3(-V(d), y + y0, l);
  const b = (a, c, d0, d1, ya, yb, k, lot, r) => B.b(a, c, Math.min(V(d0), V(d1)), Math.max(V(d0), V(d1)), ya + y0, yb + y0, k, lot, r);
  const face = (Q, c, lot = B.p, recto) => { const g = new THREE.BufferGeometry, p = [], T = [[0, 1, 2], [0, 2, 3], ...(recto ? [] : [[2, 1, 0], [3, 2, 0]])]; for (const t of T) for (const i of t) p.push(...P(...Q[i]).toArray()); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); lot.push(teint(g, c)); };
  const tube = (a, c, r, k, lot = B.l) => { const A = P(...a), D = P(...c).sub(A), g = new THREE.CylinderGeometry(r, r, D.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize())); lot.push(teint(g.translate(A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2), k)); };
  // palier, grand escalier central
  for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) b(l0 + j * .8143, l0 + (j + 1) * .8143, i, i + 1, -.2, 0, PAVE[(i * 3 + j) % 4]);
  const n = 26, g = (L - bas) / n; for (let i = 0; i < n; i++) { const d = bas + i * g, y = (i + 1) / n * H; b(l0, 1.95, d, d + g, y - .45, y, i % 2 ? '#cbc6bc' : '#bcb7ad'); b(l0, 1.95, d, d + .05, y - .012, y + .004, '#8d8983'); b(2.45, 3.45, d, d + g, y - .3, y - .02, i % 2 ? '#4a4f56' : '#3a3e45', B.l); }
  for (const l of [-1.3, 1.8]) { tube([l, 4.7, .95], [l, bas, .95], .035, INOX); tube([l, bas, .95], [l, L, H + .95], .035, INOX); for (let i = 0; i <= 6; i++) { const d = bas + i * (L - bas) / 6; tube([l, d, marche(d)], [l, d, marche(d) + .95], .022, INOX); } }
  // escalier mécanique, contre le palais : joues d'inox, verre et main courante noire
  for (const l of [2.35, 3.55]) { const j = l < 3 ? [1.95, 2.45] : [3.45, hw]; face([[j[0], 0, 0], [j[1], 0, 0], [j[1], bas, .12], [j[0], bas, .12]].map(([a, d, y]) => [a, d, y + .01]), '#b9bdc1', B.l); face([[j[0], bas, .12], [j[1], bas, .12], [j[1], L, H + .1], [j[0], L, H + .1]], '#b9bdc1', B.l); face([[l, bas - .9, .1], [l, bas, .12], [l, bas, .92], [l, bas - .9, .9]], '#fff', B.v, 1); face([[l, bas, .12], [l, L, H + .12], [l, L, H + .92], [l, bas, .92]], '#fff', B.v, 1); face([[l, L, H + .05], [l, L + .8, H + .05], [l, L + .8, H + .85], [l, L, H + .92]], '#fff', B.v, 1);
    tube([l, bas - .9, .92], [l, bas, .95], .05, NOIR); tube([l, bas, .95], [l, L, H + .95], .05, NOIR); tube([l, L, H + .95], [l, L + .8, H + .92], .05, NOIR); for (const [d, y] of [[bas - .9, .5], [L + .8, H + .5]]) { const q = new THREE.TorusGeometry(.42, .05, 6, 14, Math.PI).rotateZ((d > bas ? 1 : -1) * s * Math.PI / 2), o = P(l, d, y); B.l.push(teint(q.translate(o.x, o.y, o.z), NOIR)); } }
  b(2.4, 3.5, L, L + .9, H, H + .03, '#8f959b', B.l);
  // dallage de granit incliné côté place, puis murs
  const Dk = [0, 1.7, 3.35, bas, 7.1, 9.2, 11.3, 13.29, L]; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const D = [Dk[i], Dk[i + 1]], A = [j, j + 1].map((k) => l0 - .12 - k * (hw + l0 - .12) / 3); face([[A[0], D[0]], [A[0], D[1]], [A[1], D[1]], [A[1], D[0]]].map(([l, d]) => [l, d, surface(l, d)]), PAVE[(i * 5 + j * 2 + (i >> 1)) % 4]); }
  for (let i = 0; i < 8; i++) { const a = Dk[i], c = Dk[i + 1]; for (const l of [l0, l0 - .12]) face([[l, a, marche(a) - .3], [l, c, marche(c) - .3], [l, c, dedans(c) + .06], [l, a, dedans(a) + .06]], '#b7b2a8'); face([[l0, a, dedans(a) + .06], [l0, c, dedans(c) + .06], [l0 - .12, c, dedans(c) + .06], [l0 - .12, a, dedans(a) + .06]], '#c9c4ba'); face([[-hw, a, dehors(a) - .4], [-hw, c, dehors(c) - .4], [-hw, c, H], [-hw, a, H]], PAVE[i % 4]); for (let k = 0; k < 4; k++) face([[hw, a, k * H / 4 + .02], [hw, c, k * H / 4 + .02], [hw, c, (k + 1) * H / 4], [hw, a, (k + 1) * H / 4]], PAVE[(i * 3 + k * 5 + (k % 2)) % 4]); }
  for (let k = 0; k < 4; k++) b(hw - .012, hw + .02, 0, L, k * H / 4 - .015, k * H / 4 + .02, '#8f8a81');
  // baie vitrée du bas, portes ouvertes
  for (const l of [-hw + .05, -2.9, -1.6, 1.6, 2.9, hw - .05]) b(l - .05, l + .05, -.06, .06, 0, 2.9, '#6f767d', B.l); for (const [a, c] of [[-hw, -2.9], [-2.9, -1.6], [1.6, 2.9], [2.9, hw]]) b(a + .05, c - .05, -.012, .012, .08, 2.86, '#fff', B.v); b(-hw, hw, -.06, .06, 2.32, 2.4, '#6f767d', B.l); b(-1.6, 1.6, -.012, .012, 2.4, 2.86, '#fff', B.v); for (const l of [-1.55, 1.55]) b(l - .02, l + .02, .05, 1.35, .05, 2.3, '#fff', B.v);
  b(-hw, hw, -.3, .12, 2.9, H, '#beb9ae'); b(-hw, hw, .12, .16, 3.55, 3.6, '#99948a');
  // garde-corps autour de la fosse : socle de granit, verre, lisse d'inox
  const garde = (A, C) => { const [la, da] = A, [lc, dc] = C, long = Math.hypot(lc - la, dc - da), n = Math.max(1, Math.round(long / 1.7)), e = la == lc; b(Math.min(la, lc) - (e ? .17 : 0), Math.max(la, lc) + (e ? .17 : 0), Math.min(da, dc) - (e ? 0 : .17), Math.max(da, dc) + (e ? 0 : .17), H - .1, H + .42, GRANIT); face([[la, da, H + .42], [lc, dc, H + .42], [lc, dc, H + 1.04], [la, da, H + 1.04]], '#fff', B.v, 1); tube([la, da, H + 1.1], [lc, dc, H + 1.1], .055, INOX); for (let i = 0; i <= n; i++) { const t = i / n, q = [la + (lc - la) * t, da + (dc - da) * t]; tube([...q, H + .4], [...q, H + 1.08], .02, INOX); } };
  garde([hw + .17, -.17], [hw + .17, L]); garde([-hw - .17, -.17], [-hw - .17, L]); garde([-hw, -.17], [hw, -.17]); garde([-hw, L], [l0 - .1, L]);
  // vestibule, jusqu'au mur de la salle : lot W, éclairé comme la station
  B = W;
  for (let i = 0, n = Math.round(D); i < n; i++) for (let j = 0; j < 8; j++) b(-hw + j * hw / 4, -hw + (j + 1) * hw / 4, -D + i * D / n, -D + (i + 1) * D / n, -.2, 0, ['#e6e2d8', '#dfdbd0', '#eae6dc'][(i * 2 + j) % 3]); b(-hw - .3, hw + .3, -D, -.3, 3.3, 3.5, '#8b8478'); for (const l of [-hw - .3, hw]) for (let k = 0; k < 6; k++) b(l, l + .3, -D, -.06, k * .55, (k + 1) * .55 - .02, ['#cfcabd', '#c6c1b4', '#d5d0c4'][k % 3]); for (const l of [-2.4, 2.4]) { b(l - .1, l + .1, -D + .3, -.6, 3.12, 3.2, '#5d5a55', B.l); for (let i = 0; i < 4; i++) b(l - .075, l + .075, -D + .7 + i * D / 4, -D + 1.9 + i * D / 4, 3.07, 3.12, '#fff6e4', B.e); } for (const [l, c] of [[-hw + .01, '#e2593b'], [hw - .05, '#2f8fb8']]) { b(l, l + .04, -D * .72, -D * .3, .7, 2.5, '#22262c', B.l); b(l < 0 ? l + .04 : l - .01, l < 0 ? l + .05 : l, -D * .7, -D * .32, .78, 2.42, c, B.e); }
}
