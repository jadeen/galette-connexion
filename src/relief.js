// Relief des façades : chaque travée proche du joueur reçoit ses volumes (encadrements, volets, colombages, balcons…).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from './textures.js';
import { bay } from './bays.js';
import { rbox } from './geo.js';
import { q as niveau } from './qualite.js';

const CELL = 32, V = 19; // portée du relief ; valeurs par travée (matrice et teinte)
// largeur et hauteur d'une travée, en mètres puis en pixels
const DIM = (k) => /^timber|^stone|^plaster|^brick|^modern/.test(k) ? [2.7, 3, 256, 1024 / 3] : k == 'g_shop' ? [5.4, 3.7, 512, 512] : k[0] == 'g' && k[1] == '_' ? [2.7, 3.7, 256, 512] : k == 'grand' ? [3.6, 5, 256, 512] : [6, 10, 512, 1024];
const paint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
// boîte sans face arrière ; doux : arêtes et angles arrondis
let doux = true;
function box(w, h, z0, d, x, y, rot = 0) {
  const P = [], N = [], I = [], r = doux ? Math.min(.05, Math.min(w, h, d * 1.4) * .3) : 0, a = w / 2, b = h / 2, v = (p, n) => { P.push(...p); N.push(...n); return P.length / 3 - 1; }, quad = (i, j, k, l) => I.push(i, j, k, i, k, l);
  const E = [[[1, 0], [a, -b + r], [a, b - r]], [[0, 1], [a - r, b], [-a + r, b]], [[-1, 0], [-a, b - r], [-a, -b + r]], [[0, -1], [-a + r, -b], [a - r, -b]]], S = E.map(([n, p, q]) => [0, d - r].map((z) => [v([...p, z], [...n, 0]), v([...q, z], [...n, 0])]));
  const f = [[a - r, -b + r], [a - r, b - r], [-a + r, b - r], [-a + r, -b + r]].map((p) => v([...p, d], [0, 0, 1])); quad(f[0], f[1], f[2], f[3]);
  for (let k = 0; k < 4; k++) { const [B, T] = S[k], [B2, T2] = S[(k + 1) % 4], g = f[k], h2 = f[(k + 1) % 4]; quad(B[0], B[1], T[1], T[0]); if (!r) continue; quad(T[0], T[1], h2, g); quad(B[1], B2[0], T2[0], T[1]); I.push(T[1], T2[0], h2); }
  const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g.rotateZ(rot).translate(x, y, z0 + d / 2 - d / 2);
}
function build(kind, i, j) {
  const [W, H, pw, ph] = DIM(kind), sx = W / pw, sy = H / ph, X = (x) => (x - pw / 2) * sx, Y = (y) => (ph - y) * sy, out = [];
  for (const p of bay(kind, i, j).parts) {
    if (p.g) continue;
    if (p.awn) { const [x, y, w, d] = p.awn, n = 8, a = .5, len = d / Math.cos(a); for (let k = 0; k < n; k++) { const c = k % 2 ? '#fff6e2' : p.c, x0 = X(x + (k + .5) * w / n), ww = w / n * sx; out.push(paint(rbox(ww, .06, len).rotateX(a).translate(x0, Y(y) - Math.tan(a) * d / 2, d / 2), c), paint(new THREE.CylinderGeometry(ww / 2, ww / 2, .05, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).translate(x0, Y(y) - Math.tan(a) * d + .02, d), c)); } continue; }
    if (p.r) { out.push(paint(new THREE.IcosahedronGeometry(p.r * sx, doux ? 2 : 0).translate(X(p.x), Y(p.y), p.d), p.c)); continue; }
    if (p.x2 !== undefined) { const a = [X(p.x), Y(p.y)], b = [X(p.x2), Y(p.y2)]; out.push(paint(box(Math.hypot(b[0] - a[0], b[1] - a[1]), p.w * sx, 0, p.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0])), p.c)); continue; }
    out.push(paint(box(p.w * sx, p.h * sy, p.z, p.d, X(p.x + p.w / 2), Y(p.y + p.h / 2)), p.c));
  } return mergeGeometries(out);
}
// chaîne d'angle : pierres alternées, l'angle à l'origine et l'intérieur vers -x -z
function chaine() { const o = []; for (let k = 0; k < 6; k++) { const s = k % 2 ? .42 : .62; o.push(paint(rbox(s, .47, s, .07).translate(.09 - s / 2, k * .5 + .25, .09 - s / 2), k % 2 ? '#ffe9bb' : '#fff3d4')); } return mergeGeometries(o); }

export class Relief {
  constructor(group) { this.group = group; this.cells = new Map; this.tq = 0; this.par = new Map; this.mods = new Map; this.mat = toon({ vertexColors: true, roughness: .7 }); this.at = null; this.o = new THREE.Object3D; this.n = 0; }
  put(key, make, x, y, z, rot, sx, sy, c) { const k = Math.floor(x / CELL) * 10007 + Math.floor(z / CELL); let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); let e = l.find((e) => e.q == this.tq); if (!e) { l.push(e = { q: this.tq, m: new Map, ok: false }); if (!this.par.has(this.tq)) this.par.set(this.tq, new Set); this.par.get(this.tq).add(k); } const m = e.m; let a = m.get(key); if (!a) m.set(key, a = []); if (!this.mods.has(key)) this.mods.set(key, { v: [1500, 5000].map((max, i) => ({ max, fin: !i, make, q: null, cap: 0, k: 0, b: 0 })) }); const o = this.o; o.position.set(x, y, z); o.rotation.set(0, rot, 0); o.scale.set(sx, sy, 1); o.updateMatrix(); a.push(...o.matrix.elements, ...c); }
  // une travée : (x, z) milieu du bas, n = normale, w et h = taille réelle
  bay(kind, i, j, x, y, z, nx, nz, w, h, c) { const D = DIM(kind); this.put(kind + '|' + bay(kind, i, j).id, () => build(kind, i, j), x, y, z, Math.atan2(nx, nz), w / D[0], h / D[1], c); }
  corner(x, y, z, a, b, h, c) { this.put('chaine', chaine, x, y, z, Math.atan2(a[0] + b[0], a[1] + b[1]) - Math.PI / 4, 1, h / 3, c); }
  // un quartier est prêt, ou s'efface
  fin(q) { for (const k of this.par.get(q) || []) for (const e of this.cells.get(k)) if (e.q == q) { for (const [n, a] of e.m) e.m.set(n, new Float32Array(a)); e.ok = true; } this.at = null; }
  oublie(q) { for (const k of this.par.get(q) || []) { const l = this.cells.get(k).filter((e) => e.q != q); l.length ? this.cells.set(k, l) : this.cells.delete(k); } this.par.delete(q); this.at = null; }
  agrandir(w, cap) { doux = w.fin; const g = w.geo ||= w.make(), q = new THREE.InstancedMesh(g, this.mat, cap); if (w.q) { this.group.remove(w.q); w.q.dispose(); } q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); q.count = 0; q.visible = q.frustumCulled = false; q.castShadow = w.fin; q.receiveShadow = true; this.group.add(q); w.q = q; w.cap = cap; }
  update(x, z, a0, ouv) { // a0 : direction du regard, ouv : demi-angle montré
    const { relief: R, fin: PRES } = niveau(), at = this.at; if (at && at[3] == R && Math.hypot(at[0] - x, at[1] - z) < 8 && Math.abs(Math.atan2(Math.sin(at[2] - a0), Math.cos(at[2] - a0))) < .3 && Math.abs(at[4] - ouv) < .1) return; this.at = [x, z, a0, R, ouv]; for (const m of this.mods.values()) for (const w of m.v) w.k = w.b = 0; const L = [], a = Math.ceil(R / CELL), I = Math.floor(x / CELL), J = Math.floor(z / CELL);
    for (let i = -a; i <= a; i++) for (let j = -a; j <= a; j++) { const dx = (I + i + .5) * CELL - x, dz = (J + j + .5) * CELL - z, d = Math.hypot(dx, dz), c = d < R && this.cells.get((I + i) * 10007 + J + j); if (!c) continue; if (d > 36) { const e = Math.atan2(dx, dz) - a0; if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) > ouv + .35 + 23 / d) continue; } for (const e of c) if (e.ok) L.push([d, e.m]); } L.sort((p, q) => p[0] - q[0]);
    for (const [d, c] of L) for (const [k, v] of c) this.mods.get(k).v[d < PRES ? 0 : 1].b += v.length / V; for (const m of this.mods.values()) for (const w of m.v) { w.b = Math.min(w.b, w.max); if (w.b > w.cap) this.agrandir(w, Math.min(w.max, Math.ceil(w.b * 1.4) + 16)); }
    for (const [d, c] of L) for (const [k, v] of c) { const w = this.mods.get(k).v[d < PRES ? 0 : 1], M = w.q?.instanceMatrix.array, C = w.q?.instanceColor.array; for (let q = 0; q < v.length && w.k < w.cap; q += V) { M.set(v.subarray(q, q + 16), w.k * 16); C.set(v.subarray(q + 16, q + V), w.k++ * 3); } }
    for (const m of this.mods.values()) for (const w of m.v) { const q = w.q; if (!q) continue; q.count = w.k; q.visible = w.k > 0; if (w.k) for (const [b, s] of [[q.instanceMatrix, 16], [q.instanceColor, 3]]) { b.clearUpdateRanges(); b.addUpdateRange(0, w.k * s); b.needsUpdate = true; } }
  }
}
