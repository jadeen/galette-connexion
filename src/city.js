// Construit Rennes en 3D à partir du plan OpenStreetMap
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, SHOPS, ROOF, mk, tex, toon } from './textures.js';
import { Relief } from './relief.js';
import { rbox } from './geo.js';
import { q as niveau, PETIT } from './qualite.js';
import { prepare, berge, parapet, chezyBuild, chezyLife } from './chezy.js';
import { FOSSES, fosse, perce, degage } from './tranchee.js';
import { prepareRepublique, republique, republiqueLife } from './republique.js';
import { customOf, monuments, placesLife, hallAt } from './places.js';
import { Quartiers, TQ, delta } from './quartiers.js';
import { marque, gareEtStade } from './gare.js';

const CELL = PETIT ? TQ / 2 : TQ, G = 12;
const W1 = [1, 1, 1], V2 = (x, y) => new THREE.Vector2(x, y);
export const pair = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
export const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) != (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
const lin = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };
const TINTS = { timber: ['#ffffff', '#fff2e0', '#ffe9cf'], stone: ['#ffffff', '#fff0d0', '#ffe3c4', '#f2ecff'], plaster: ['#ffffff', '#ffd08a', '#ffb8a0', '#c8ecd2', '#ffe98f', '#bfe0ff', '#ffc4d4', '#e2d0ff'], brick: ['#ffffff', '#ffd9c4', '#ffc0b0'], modern: ['#ffffff', '#ffe9c4', '#cfeef4', '#ffd9d0'], grand: ['#ffffff'], church: ['#ffffff', '#fff0dc'] };

class Ville {
  constructor(D, M, scene) {
    this.D = D; this.M = M; this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.chunks = new Map(); this.segs = []; this.grid = new Map(); this.circ = new Map(); this.bgrid = new Map(); this.R = rng(29);
    this.relief = new Relief(this.group); this.waterP = D.water.map((p) => p.map(delta)); for (const p of this.waterP) { const X = p[0].map((q) => q[0]), Z = p[0].map((q) => q[1]); p.bb = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; } this.nightMats = []; this.tuiles = new Map(); this.actifs = new Set; this.fixes = []; this.cur = null; this.lamps = []; this.lgrid = new Map(); this.dans = inside; this.voies = D.rails.map(delta); D.b = []; this.qs = null; this.shopEdges = new Set; this.terr = []; this.secteurs(D);
  }
  buf(x, z, m) { const k = Math.floor(x / CELL) + '_' + Math.floor(z / CELL) + '|' + m, C = this.cur?.chunks || this.chunks; let b = C.get(k); if (!b) C.set(k, b = new Buf()); return b; }
  addSeg(ax, az, bx, bz, h, kind = 0) {
    const s = { ax, az, bx, bz, h, kind, q: this.qs }, L = Math.hypot(bx - ax, bz - az), G = this.grid.pas || 12, n = Math.ceil(L / .5) || 1; let vu = null;
    for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, k = Math.floor(x / G) * 10007 + Math.floor(z / G); if (k != vu) { vu = k; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(s); } }
    return s;
  }
  addCirc(x, z, r) { const k = Math.floor(x / G) * 10007 + Math.floor(z / G); if (!this.circ.has(k)) this.circ.set(k, []); this.circ.get(k).push([x, z, r, this.qs]); }
  near(map, x, z, r, fn) { const G = map.pas || 12; for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const l = map.get(i * 10007 + j); if (l) for (const s of l) fn(s); } }
  // repousse un cercle hors des murs ; renvoie le vecteur normal du choc
  push(o, r, y = 0) {
    let hit = null; for (let it = 0; it < 2; it++) {
      this.near(this.grid, o.x, o.z, r + 1, (s) => { if (y > s.h || s.seuil && o.trou) return; const dx = s.bx - s.ax, dz = s.bz - s.az, l = dx * dx + dz * dz; let t = l ? ((o.x - s.ax) * dx + (o.z - s.az) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); const px = o.x - s.ax - t * dx, pz = o.z - s.az - t * dz, d = Math.hypot(px, pz); if (d < r && d > 1e-5) { o.x += px / d * (r - d); o.z += pz / d * (r - d); hit = [px / d, pz / d]; } });
      this.near(this.circ, o.x, o.z, r + 2, (c) => { const px = o.x - c[0], pz = o.z - c[1], d = Math.hypot(px, pz), q = r + c[2]; if (d < q && d > 1e-5) { o.x += px / d * (q - d); o.z += pz / d * (q - d); hit = [px / d, pz / d]; } });
    } return hit;
  }
  // distance libre le long d'un rayon horizontal
  ray(x, z, dx, dz, max, y0 = 1.6, dy = 0) {
    let best = max; const seen = new Set; for (let t = 0; t <= max + G; t += G / 2) this.near(this.grid, x + dx * t, z + dz * t, G / 4, (s) => { if (seen.has(s) || s.kind) return; seen.add(s); const ex = s.bx - s.ax, ez = s.bz - s.az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) return; const qx = s.ax - x, qz = s.az - z, u = (qx * ez - qz * ex) / den, w = (qx * dz - qz * dx) / den; if (u > 0 && u < best && w >= 0 && w <= 1 && y0 + dy * u < s.h) best = u; }); return best;
  }
  inBuilding(x, z) { const l = this.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40)); return !!l && l.some((b) => inside(x, z, b.r) && !b.h.some((h) => inside(x, z, h))); }
  inWater(x, z) { if (!this.eau.has(Math.floor(x / TQ) * 1000 + Math.floor(z / TQ))) return false; for (const p of this.waterP) if (x > p.bb[0] && x < p.bb[2] && z > p.bb[1] && z < p.bb[3] && inside(x, z, p[0]) && !p.slice(1).some((h) => inside(x, z, h))) return !this.onRoad(x, z, 1.4, 1); return false; }
  onRoad(x, z, pad, br) { let y = false; this.near(this.rgrid, x, z, 12, (s) => { if (!y && (!br || s.b) && this.sd(x, z, s) < s.w / 2 + pad) y = true; }); return y; }
  sd(x, z, s) { const dx = s.bx - s.ax, dz = s.bz - s.az, l = dx * dx + dz * dz; let t = l ? ((x - s.ax) * dx + (z - s.az) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - s.ax - t * dx, z - s.az - t * dz); }
  street(x, z) { if (hallAt(this, x, z)) return 'Halles Martenot'; let b = 40, n = null; this.near(this.rgrid, x, z, 30, (s) => { if (!s.n) return; const d = this.sd(x, z, s); if (d < b) { b = d; n = s.n; } }); return n; }
  free(x, z, r = 1.2) { this.autour(x, z); for (let k = 0; k < 400; k++) { const a = k * 2.4, d = Math.sqrt(k) * 1.6, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (this.inBuilding(X, Z) || this.inWater(X, Z) || fosse(X, Z, .6)) continue; const o = { x: X, z: Z }; if (!this.push(o, r)) return o; } return { x, z }; }

  async build(progress, x0, z0, depart) {
    const D = this.D, canal = new MessageChannel, souffle = () => new Promise((r) => { canal.port1.onmessage = r; canal.port2.postMessage(0); }); // pas de minuterie : un onglet caché les ralentit
    for (const k in depart) D.b.push(...depart[k].b); this.index(); this.graphs(); progress(.1); await souffle();
    this.decouper(); for (const k in depart) for (const _ of this.installe(Object.assign(this.sect.get(k), { fixe: 1 }), depart[k])); this.devantures(this.restes, {}); this.couches(); this.modeles(); this.socle(); progress(.2); await souffle();
    for (const g of D.green) g.p = null; D.water = D.ground = D.rails = null; this.landmarks(); gareEtStade(this); chezyBuild(this); progress(.3); await souffle();
    for (const t of this.tuiles.values()) if (Math.hypot(t.x + TQ / 2 + 180, t.z + TQ / 2 + 120) < 420) { this.autour(t.x, t.z); this.poser(t); } placesLife(this); chezyLife(this); republiqueLife(this); for (const [k, b] of this.chunks) this.maille(k, b); this.chunks.clear(); progress(.4); await souffle();
    this.nightMats = Object.values(this.M).filter((m) => m.emissiveMap); this.map(); let n = 0; do { this.avance(x0, z0, 40); n ||= this.file.length; progress(1 - .6 * this.file.length / (n || 1)); await souffle(); } while (this.file.some((e) => this.dispo(e[1])));
  }
  haut(b) { const k = b.k, big = k == 'grand', ch = k == 'church', cu = customOf(b); return cu ? cu.H : ch ? 5 + b.l * 2.4 : (big ? 0 : 3.7) + (big ? Math.max(2, Math.min(b.l, 3)) * 5 : (b.l - 1) * 3) + .3; }
  maille(k, b) { const m = k.split('|')[1], me = new THREE.Mesh(b.geo(), this.M[m]), gr = m[0] == '_'; me.receiveShadow = true; me.castShadow = !gr && m != 'rail' && m != 'verriere'; me.matrixAutoUpdate = false; me.geometry.computeBoundingSphere(); for (const a of [...Object.values(me.geometry.attributes), me.geometry.index]) a.onUpload(function () { this.array = null; }); this.mailles(me); }
  // ne montre que ce qui porte jusqu'à l'œil, et simplifie les arbres lointains
  cadre(x, z) { const Q = niveau(), a = this.vu; if (a && a[2] == Q && Math.hypot(a[0] - x, a[1] - z) < 6) return; this.vu = [x, z, Q]; for (const b of this.blocsVus()) { const d = Math.hypot(b.x - x, b.z - z) - b.r; b.m.visible = d < (b.objet ? Q.objets : Q.vue); const l = b.m.userData.arbre; if (l) b.m.geometry = l[d < Q.arbres && Q.arbres ? 0 : 1]; } }
  index() {
    for (const b of this.D.b) b.r = pair(b.o); for (const r of this.D.roads) { r.pts = delta(r.p); r.p = r.pts.flat(); } degage(this.D.roads); for (const r of this.D.roads) r.p = r.pts.flat(); prepare(this); prepareRepublique(this); for (const r of this.D.roads) r.p = null; this.restes = [];
    this.rgrid = new Map; this.rgrid.pas = 40; const sv = this.grid; this.grid = this.rgrid; for (const r of this.D.roads) for (let i = 1; i < r.pts.length; i++) { const s = this.addSeg(...r.pts[i - 1], ...r.pts[i], 0); s.w = r.w; s.n = r.n; s.b = r.b; } this.grid = sv;
  }
  // un bâtiment arrive : contour, hauteur, place dans la grille et dans son carré
  contour(b, q) {
    b.r ||= pair(b.o); b.hr = (b.h || []).map(pair); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of b.r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } b.bb = [x0, z0, x1, z1]; marque(b); b.o = b.h = null; b.H = this.haut(b); this.tuile((x0 + x1) / 2, (z0 + z1) / 2).b.push(b); if (customOf(b)?.open) return;
    const e = { r: b.r, h: b.hr, q }; for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) { const k = i * 10007 + j; if (!this.bgrid.has(k)) this.bgrid.set(k, []); this.bgrid.get(k).push(e); }
  }
  graphs() {
    const id = (p) => Math.round(p[0] * 10) * 262144 + Math.round(p[1] * 10), drive = /ary|resid|living|unclass/, mkG = () => ({ n: new Map, }); this.car = mkG(); this.ped = mkG(); const add = (g, i, p) => { if (!g.n.has(i)) g.n.set(i, { x: p[0], z: p[1], e: [] }); return g.n.get(i); };
    for (const r of this.D.roads) { const D = drive.test(r.k) && !r.x, W = !/ary$|_link|cycle|busway/.test(r.k) && !r.x; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; if (D) { const A = add(this.car, id(a), a), B = add(this.car, id(b), b); const o = r.o || 0; A.e.push({ t: B, l, r, ok: o >= 0 }); B.e.push({ t: A, l, r, ok: o <= 0 }); } if (W) { const A = add(this.ped, id(a), a), B = add(this.ped, id(b), b); A.e.push({ t: B, l, r, ok: true }); B.e.push({ t: A, l, r, ok: true }); } } }
    for (const g of [this.car, this.ped]) { // garde la plus grande composante
      let best = []; const seen = new Set; for (const s of g.n.values()) { if (seen.has(s)) continue; const c = [s]; seen.add(s); for (let i = 0; i < c.length; i++) for (const e of c[i].e) if (!seen.has(e.t)) { seen.add(e.t); c.push(e.t); } if (c.length > best.length) best = c; } g.list = best; g.n = null; }
  }
  // carrefours à une distance donnée, tirés au sort
  carrefour(g, x, z, a, b) { const S = 64; if (!g.cases) { g.cases = new Map; for (const n of g.list) { const k = Math.floor(n.x / S) * 10007 + Math.floor(n.z / S); if (!g.cases.has(k)) g.cases.set(k, []); g.cases.get(k).push(n); } } for (let i = 0; i < 30; i++) { const t = Math.random() * 6.2832, d = Math.sqrt(a * a + Math.random() * (b * b - a * a)), l = g.cases.get(Math.floor((x + Math.cos(t) * d) / S) * 10007 + Math.floor((z + Math.sin(t) * d) / S)); if (!l) continue; const n = l[Math.random() * l.length | 0], e = Math.hypot(n.x - x, n.z - z); if (e > a && e < b && n.e.some((e) => e.ok)) return n; } return null; }
  nearest(g, x, z) { let b = null, d = 1e9; for (const n of g.list) { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < d) { d = q; b = n; } } return b; }
  route(g, x0, z0, x1, z1, oneway = false) {
    const a = this.nearest(g, x1, z1), t = this.nearest(g, x0, z0), dist = new Map([[a, 0]]), prev = new Map, heap = [[0, a]]; // recherche A* depuis l'arrivée
    const pushH = (v) => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
    const done = new Set; while (heap.length) { const [, n] = pop(); if (done.has(n)) continue; done.add(n); if (n == t) break; for (const e of n.e) { const d = dist.get(n) + e.l; if (d < (dist.get(e.t) ?? 1e9)) { dist.set(e.t, d); prev.set(e.t, n); pushH([d + Math.hypot(e.t.x - t.x, e.t.z - t.z), e.t]); } } }
    const o = []; let n = t; while (n) { o.push([n.x, n.z]); n = prev.get(n); } return o;
  }
  devantures(spots, s) {
    s.vitrines = []; for (const [x, z, bar] of spots) { const l = [...(this.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40)) || [])]; let best = null, bd = 9; for (const e of l) for (let i = 0; i < e.r.length; i++) { const a = e.r[i], b = e.r[(i + 1) % e.r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3.2) continue; const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L, mx = (a[0] + b[0]) / 2 + nx * 2, mz = (a[1] + b[1]) / 2 + nz * 2; const d = this.sd(x, z, { ax: a[0], az: a[1], bx: b[0], bz: b[1] }); if (d < bd && !this.inBuilding(mx, mz)) { bd = d; best = [a, b, nx, nz, L]; } } if (best) { const e = best[0].join(); if (!this.shopEdges.has(e)) s.vitrines.push(e); this.shopEdges.add(e); if (bar) this.tuile(...best[0]).terr.push(best); } }
  }
  building(b) {
    const R = rng((b.bb[0] * 73 + b.bb[1] * 131) | 0), k = b.k, cx = (b.bb[0] + b.bb[2]) / 2, cz = (b.bb[1] + b.bb[3]) / 2; const tl = TINTS[k], T = lin(tl[R() * tl.length | 0], .93 + R() * .12), T0 = T.map((v) => v * .86);
    const big = k == 'grand', ch = k == 'church', sh = big ? 5 : 3, gh = ch || big ? 0 : 3.7, up = big ? Math.max(2, Math.min(b.l, 3)) : ch ? 0 : b.l - 1, cu = customOf(b), H = b.H = cu ? cu.H : ch ? 5 + b.l * 2.4 : gh + up * sh + .3;
    const mU = k == 'timber' ? 'timber' + (R() * 4 | 0) : k == 'plaster' ? 'plaster' + (R() * 2 | 0) : k, mG = k == 'modern' ? 'g_modern' : R() < .5 ? 'g_stone0' : 'g_stone1'; const seed = R() * 4 | 0;
    const wall = (r, hole) => {
      const n = r.length, E = r.map((a, i) => { const c = r[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz) || 1e-6, nx = dz / L, nz = -dx / L; return { a, c, L, nx, nz, free: hole || !this.inBuilding((a[0] + c[0]) / 2 + nx * .9, (a[1] + c[1]) / 2 + nz * .9) }; });
      // contour décalé vers la rue, sauf du côté des murs mitoyens
      const ring = (o) => r.map((p, i) => { const e = E[(i + n - 1) % n], f = E[i], q = e.free ? o : 0, s = f.free ? o : 0, D = e.nx * f.nz - e.nz * f.nx; if (Math.abs(D) < .35) { const m = Math.max(q, s); return [p[0] + f.nx * m, p[1] + f.nz * m]; } return [p[0] + (q * f.nz - s * e.nz) / D, p[1] + (s * e.nx - q * f.nx) / D]; });
      const jet = k == 'timber' && !hole, fh = up ? (H - gh) / up : 0, floors = jet ? Array.from({ length: up }, (_, f) => ring(.2 + .17 * f)) : null;
      const quad = (B, p, nn, uv, c) => { const s = B.v(...p[0], ...nn, ...uv[0], c); for (let q = 1; q < 4; q++) B.v(...p[q], ...nn, ...uv[q], c); B.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };
      for (let i = 0; i < n; i++) {
        const { a, c, L, nx, nz, free } = E[i]; if (L < .05 || cu) continue; const N = [nx, 0, nz], rel = free && !hole;
        const q = (m, A, C, y0, y1, u0, u1, v0, v1, c0, c1) => quad(this.buf(cx, cz, m), [[C[0], y0, C[1]], [A[0], y0, A[1]], [A[0], y1, A[1]], [C[0], y1, C[1]]], N, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], c1);
        // volumes : la travée t part de c (à gauche vu de la rue)
        const bays = (m, A, C, nb, y, h, fi, j) => { if (!rel) return; for (let t = 0; t < nb; t++) { const w = (t + .5) / nb; this.relief.bay(m, fi(t), j, C[0] + (A[0] - C[0]) * w, y, C[1] + (A[1] - C[1]) * w, nx, nz, Math.hypot(A[0] - C[0], A[1] - C[1]) / nb, h, T); } };
        const nx2 = E[(i + 1) % n]; if (rel && nx2.free && L > 1.5 && nx2.L > 1.5 && /stone|plaster|brick/.test(k) && Math.abs(nx * nx2.nx + nz * nx2.nz) < .35 && nx * nx2.nz - nz * nx2.nx > 0) { this.relief.corner(c[0], 0, c[1], [nx, nz], [nx2.nx, nx2.nz], gh, T); for (let f = 0; f < up; f++) this.relief.corner(c[0], gh + f * fh, c[1], [nx, nz], [nx2.nx, nx2.nz], fh, T); }
        if (ch) { const nb = L < 3.5 ? 0 : Math.max(1, Math.round(L / 6)); q('church', a, c, 0, H, 0, nb ? nb / 2 : .06, 0, 1, T0, T); bays('church', a, c, nb, 0, H, () => 0, 0); continue; }
        const nb = L < 1.5 ? 0 : Math.max(1, Math.round(L / (big ? 3.6 : 2.7))), s0 = (seed + i) % 4, u0 = nb ? s0 / 4 : 0, u1 = nb ? u0 + nb / 4 : .02, col4 = (t) => (s0 + t) % 4;
        if (big) { q('grand', a, c, 0, H, u0, u1, 0, H / 10, T0, T); for (let f = 0; f < up; f++) bays('grand', a, c, nb, f * 5, 5, col4, 0); continue; }
        if (!hole && this.shopEdges.has(a.join())) { const ns = Math.max(1, Math.round(L / 5.4)), s = R() * 8 | 0; q('g_shop', a, c, 0, gh, s / 8, (s + ns) / 8, 0, 1, W1, W1); if (rel) for (let e = 0; e < ns; e++) { const w = (e + .5) / ns; this.relief.bay('g_shop', (s + e) % 8, 0, c[0] + (a[0] - c[0]) * w, 0, c[1] + (a[1] - c[1]) * w, nx, nz, L / ns, gh, W1); } } else { q(mG, a, c, 0, gh, u0, u1, 0, 1, T0, T); bays(mG, a, c, nb, 0, gh, col4, 0); }
        const r0 = seed % 3; for (let f = 0; f < up; f++) { const P = floors?.[f], A = P ? P[i] : a, C = P ? P[(i + 1) % n] : c, y = gh + f * fh, v = (r0 + f) / 3; q(mU, A, C, y, y + fh, u0, u1, v, v + 1 / 3, T, T); bays(mU, A, C, nb, y, fh, col4, 2 - (r0 + f) % 3); if (P && free) { const O = f ? floors[f - 1] : r, A0 = O[i], C0 = O[(i + 1) % n]; quad(this.buf(cx, cz, 'trim'), [[C0[0], y, C0[1]], [A0[0], y, A0[1]], [A[0], y, A[1]], [C[0], y, C[1]]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], lin('#8a4a2c')); } }
      }
      if (cu) return;
      // corniche et avant-toit
      const off = jet ? .2 + .17 * (up - 1) + .42 : big ? .85 : k == 'modern' ? .2 : .55, hh = big ? .8 : .34, B = this.buf(cx, cz, 'trim'), P = ring(off), TT = k == 'timber' ? lin('#a5522e') : T, y1 = H + .04, y0 = y1 - hh, S = this.buf(cx, cz, b.rv ? 'slate' : 'trim'), drop = b.rv ? .22 : 0;
      for (let i = 0; i < n; i++) { const { a: ai, c: ci, nx, nz, free } = E[i], a = P[i], c = P[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .05) continue; quad(B, [[c[0], y0 - drop, c[1]], [a[0], y0 - drop, a[1]], [a[0], y1 - drop, a[1]], [c[0], y1 - drop, c[1]]], [nx, 0, nz], [[0, 0], [L / 2, 0], [L / 2, .3], [0, .3]], TT); quad(B, [[ci[0], y0 - .15, ci[1]], [ai[0], y0 - .15, ai[1]], [a[0], y0 - drop, a[1]], [c[0], y0 - drop, c[1]]], [0, -1, 0], [[0, 0], [L / 2, 0], [L / 2, .2], [0, .2]], TT); quad(S, [[c[0], y1 - drop, c[1]], [a[0], y1 - drop, a[1]], [ai[0], y1 + .06, ai[1]], [ci[0], y1 + .06, ci[1]]], [nx * .3, .95, nz * .3], [[0, 0], [L / 4, 0], [L / 4, .2], [0, .2]], b.rv ? W1 : TT); }
    };
    if (cu?.open) return; wall(b.r, false); b.hr.forEach((h) => wall(h, true)); if (cu && cu.rise == null) { b.top = H + 8; return; }
    if (b.rv) {
      const B = this.buf(cx, cz, 'slate'), v = []; let mt = 0; for (let i = 0; i < b.rv.length; i += 3) { v.push([b.rv[i], b.rv[i + 1], b.rv[i + 2]]); mt = Math.max(mt, b.rv[i + 2]); }
      const sl = cu ? cu.rise / mt : ROOF * Math.min(ch ? 1.25 : big ? 1.1 : k == 'timber' ? 1.15 : .95, (big || ch ? 12 : 7) / Math.max(mt, 1)), sc = lin(['#ffffff', '#dfe6ff', '#ffe3e0', '#d8fff2'][R() * 4 | 0]); b.top = H + mt * sl;
      for (const f of b.rf) {
        let q = f.map((i) => v[i]); if (q.length < 3) continue; const base = q.filter((p) => p[2] < .02); const y = (p) => H + p[2] * sl; const e = base.length > 1 ? [base[0], base[base.length - 1]] : [q[0], q[1]]; let ex = e[1][0] - e[0][0], ez = e[1][1] - e[0][1]; const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el;
        const P = q.map((p) => new THREE.Vector3(p[0], y(p), p[1])); const nn = new THREE.Vector3; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; nn.x += (a.y - c.y) * (a.z + c.z); nn.y += (a.z - c.z) * (a.x + c.x); nn.z += (a.x - c.x) * (a.y + c.y); } nn.normalize(); if (nn.y < 0) nn.negate();
        if (nn.y < .06) { // pignon vertical
          const W = this.buf(cx, cz, 'trim'), gx = nn.x, gz = nn.z; const s = q.map((p) => W.v(p[0], y(p), p[1], gx, 0, gz, p[0] / 4, p[2] / 4, T)); for (const o of [[0, 1, 2], [0, 2, 1]]) W.i.push(...o.map((i) => s[i])); continue;
        }
        const tri = THREE.ShapeUtils.triangulateShape(q.map((p) => V2(p[0], p[1])), []), s0 = Math.hypot(1, sl); const s = q.map((p) => B.v(p[0], y(p), p[1], nn.x, nn.y, nn.z, (p[0] * ex + p[1] * ez) / 4, p[2] * s0 / 4, sc));
        for (const t of tri) { const [a, c, d] = t.map((i) => q[i]); const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]); const o = cr < 0 ? t : [t[0], t[2], t[1]]; B.i.push(...o.map((i) => s[i])); }
        // lucarnes
        if (!ch && base.length > 1 && el > 5 && mt > 2.6 && b.l > 2 && R() < .8) { const nd = Math.min(5, Math.floor(el / 4.2)); const hx = -ez, hz = ex; const mid = q.reduce((a, p) => [a[0] + p[0] / q.length, a[1] + p[1] / q.length], [0, 0]); const sgn = ((mid[0] - e[0][0]) * hx + (mid[1] - e[0][1]) * hz) > 0 ? 1 : -1; for (let i = 0; i < nd; i++) { const t = (i + .5) / nd * el, x = e[0][0] + ex * t + hx * sgn * .55, z = e[0][1] + ez * t + hz * sgn * .55; this.dormer(cx, cz, x, z, hx * sgn, hz * sgn, H + .5 * sl, cu ? cu.dorm : 1.05 + (big ? .5 : 0), T); } }
      }
      // cheminées
      const hi = v.filter((p) => p[2] > mt * .7); if (!ch && hi.length) for (let i = 0; i < (b.l > 2 ? 2 : 1); i++) { const p = hi[R() * hi.length | 0]; this.box(cx, cz, 'trim', p[0], H + p[2] * sl + .7, p[1], .9 + R() * .5, 2.3, .8, R() * 3, lin('#e2734a')); this.box(cx, cz, 'trim', p[0], H + p[2] * sl + 1.9, p[1], 1.35, .3, 1.15, 0, lin('#ffe6b8')); }
    } else {
      const B = this.buf(cx, cz, 'flatroof'), pts = [...b.r, ...b.hr.flat()], tri = THREE.ShapeUtils.triangulateShape(b.r.map((p) => V2(...p)), b.hr.map((h) => h.map((p) => V2(...p)))); const s = pts.map((p) => B.v(p[0], H - .25, p[1], 0, 1, 0, p[0] / 3, p[1] / 3, [1, 1, 1])); for (const t of tri) { const [a, c, d] = t.map((i) => pts[i]); const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]); B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => s[i])); } b.top = H;
      if (b.l > 3) this.box(cx, cz, 'trim', b.r[0][0] * .3 + cx * .7, H + .9, b.r[0][1] * .3 + cz * .7, 3, 2.4, 3, 0, T);
    }
  }
  dormer(cx, cz, x, z, hx, hz, y, w, T) {
    const B = this.buf(cx, cz, 'dormer'), S = this.buf(cx, cz, 'slate'), rx = -hz, rz = hx, h = 1.6, d = 2.2, h2 = w / 2; const P = (s, u, f) => [x + rx * s * h2 + hx * f, y + u, z + rz * s * h2 + hz * f];
    const quad = (b, a, n, uv, c) => { const s = b.p.length / 3; a.forEach((p, i) => b.v(...p, ...n, ...uv[i], c)); b.i.push(s, s + 1, s + 2, s, s + 2, s + 3, s + 2, s + 1, s, s + 3, s + 2, s); };
    quad(B, [P(-1, 0, 0), P(1, 0, 0), P(1, h, 0), P(-1, h, 0)], [-hx, 0, -hz], [[0, 0], [1, 0], [1, 1], [0, 1]], T); for (const s of [-1, 1]) quad(S, [P(s, 0, 0), P(s, 0, d), P(s, h, d), P(s, h, 0)], [rx * s, 0, rz * s], [[0, 0], [.4, 0], [.4, .4], [0, .4]], [1, 1, 1]);
    for (const s of [-1, 1]) quad(S, [P(s * 1.2, h - .1, -.2), P(s * 1.2, h - .1, d), P(0, h + .65, d + .5), P(0, h + .65, -.2)], [rx * s * .6, .8, rz * s * .6], [[0, 0], [.5, 0], [.5, .25], [0, .25]], [1, 1, 1]); quad(B, [P(-1.1, h - .1, -.02), P(1.1, h - .1, -.02), P(0, h + .6, -.02), P(0, h + .6, -.02)], [-hx, 0, -hz], [[.02, .02], [.1, .02], [.05, .08], [.05, .08]], T);
  }
  box(cx, cz, m, x, y, z, w, h, d, a, c) { const g = rbox(w, h, d); g.rotateY(a); g.translate(x, y, z); this.geo(cx, cz, m, g, c); }
  geo(cx, cz, m, g, c) { const B = this.buf(cx, cz, m), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, s = B.p.length / 3; for (let i = 0; i < p.count; i++) B.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u.getX(i), u.getY(i), c); if (g.index) for (const i of g.index.array) B.i.push(s + i); else for (let i = 0; i < p.count; i++) B.i.push(s + i); }
  landmarks() {
    const F = (re) => this.D.b.find((b) => re.test(b.n || '')), W = [1, 1, 1], st = lin('#fff6e4'); const lathe = (b, m, x, z, pts, seg = 24, c = W) => { const g = new THREE.LatheGeometry(pts.map((p) => V2(p[0], p[1])), seg); g.translate(x, 0, z); this.geo(x, z, m, g, c); }; const put = (m, g, x, y, z, c = W) => { g.translate(x, y, z); this.geo(x, z, m, g, c); };
    const column = (x, y, z, r, h) => { put('trim', new THREE.CylinderGeometry(r * .86, r, h, 10), x, y + h / 2, z, st); put('trim', rbox(r * 2.6, .3, r * 2.6), x, y + h, z, st); };
    const spin = (g, k = 1) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i)); return g; };
    monuments(this); republique(this); let b;
    // Cathédrale : façade ouest à deux tours de granit
    b = F(/Cathédrale Saint-Pierre/); if (b) {
      const west = b.r.filter((p) => p[0] < b.bb[0] + 9), z0 = Math.min(...west.map((p) => p[1])), z1 = Math.max(...west.map((p) => p[1])), x = b.bb[0] + 5, w = 9; for (const z of [z0 + w / 2, z1 - w / 2]) { let y = 0; for (const [s, h] of [[w, 14], [w - .5, 11], [w - 1.2, 10], [w - 2.2, 8]]) { put('church', spin(rbox(s, h, s), .5), x, y + h / 2, z, W); put('trim', rbox(s + .9, .6, s + .9), x, y + h, z, lin('#d5cbb8')); for (const [a, c] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) column(x + a * (s / 2 + .1), y, z + c * (s / 2 + .1), .42, h - .5); y += h; } put('slate', new THREE.ConeGeometry(4.6, 3, 4, 1).rotateY(Math.PI / 4), x, y + 1.6, z); }
      const zc = (z0 + z1) / 2, W2 = z1 - z0 - 2 * w; if (W2 > 2) { put('church', rbox(7, 22, W2 + 1), x + .8, 11, zc, W); for (let i = 0; i < 4; i++) column(x - 3.1, 0, zc - W2 / 2 + (i + .5) * W2 / 4, .45, 13); put('trim', rbox(1.4, .9, W2 + 1), x - 3, 13.6, zc, st); put('trim', new THREE.CylinderGeometry(W2 * .62, W2 * .62, 1, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), x - 2.6, 22, zc, st); } this.cath = { x: b.bb[0] - 14, z: zc };
    }
    // Portes Mordelaises
    b = F(/Mordelaise/); if (b) { const cx = (b.bb[0] + b.bb[2]) / 2, cz = (b.bb[1] + b.bb[3]) / 2; let far = b.r.slice().sort((p, q) => p[0] - q[0]); const p1 = far[0], p2 = far.find((p) => Math.hypot(p[0] - p1[0], p[1] - p1[1]) > 9) || far[1]; for (const p of [p1, p2]) { const x = p[0] * .8 + cx * .2, z = p[1] * .8 + cz * .2, r = 3.6; put('quay', new THREE.CylinderGeometry(r, r + .4, 12, 20, 1).toNonIndexed(), x, 6, z, lin('#fff', 1.3)); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; put('trim', rbox(.35, 1, .6).rotateY(-a), x + Math.cos(a) * (r + .3), 11.4, z + Math.sin(a) * (r + .3), lin('#cdbfa6')); } put('quay', new THREE.CylinderGeometry(r + .7, r + .7, 2.2, 20), x, 13, z, lin('#fff', 1.3)); put('slate', new THREE.ConeGeometry(r + 1.1, 6, 20), x, 17, z); this.addCirc(x, z, r + .4); } }
    // Notre-Dame-de-Bonne-Nouvelle : clocher côté place Sainte-Anne
    b = F(/Bonne-Nouvelle/); if (b) { const s = b.r.slice().sort((p, q) => q[1] - p[1])[0], x = (b.bb[0] + b.bb[2]) / 2, z = s[1] - 5; put('church', spin(rbox(8, 30, 8), .5), x, 15, z, W); put('trim', rbox(9, .7, 9), x, 30, z, st); put('slate', new THREE.ConeGeometry(5.2, 20, 8), x, 40, z); for (const [a, c] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) put('trim', new THREE.ConeGeometry(.9, 4.5, 6), x + a * 3.8, 32.4, z + c * 3.8, st); }
    for (const re of [/Saint-Sauveur/, /Saint-Germain/, /glise Saint-.tienne/, /Toussaints/, /Saint-Melaine$/]) { b = F(re); if (!b || b.k != 'church') continue; const x = b.bb[0] * .75 + b.bb[2] * .25, z = (b.bb[1] + b.bb[3]) / 2; put('church', spin(rbox(5.5, 10, 5.5), .5), x, b.H + 5, z, W); put('trim', rbox(6.2, .5, 6.2), x, b.H + 10, z, st); lathe(b, 'slate', x, z, [[3.5, b.H + 10.2], [3, b.H + 12], [1.6, b.H + 13.4], [.8, b.H + 14], [.7, b.H + 16], [0, b.H + 19]], 12); }
  }
  layer(name, mat, off, y) { this.M[name] = this.M[mat].clone(); this.M[name].polygonOffset = true; this.M[name].polygonOffsetFactor = -off * .5; this.M[name].polygonOffsetUnits = -off * 2; this.M[name].vertexColors = false; this.ly = this.ly || {}; this.ly[name] = y; }
  poly(name, outer, holes, s) { const y = this.ly[name], pts = [...outer, ...holes.flat()]; let tri; try { tri = THREE.ShapeUtils.triangulateShape(outer.map((p) => V2(...p)), holes.map((h) => h.map((p) => V2(...p)))); } catch (e) { return; } const c = outer[0], B = this.buf(c[0], c[1], name), k = pts.map((p) => B.v(p[0], y, p[1], 0, 1, 0, p[0] / s, p[1] / s, [1, 1, 1])); for (const t of tri) { const [a, b, d] = t.map((i) => pts[i]), cr = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => k[i])); } }
  ribbon(name, p, w, s, cap = true) {
    const y = this.ly[name]; for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[i + 1]; if (!this.ici(a[0], a[1])) continue; const B = this.buf(a[0], a[1], name), q = (x, z) => B.v(x, y, z, 0, 1, 0, x / s, z / s, [1, 1, 1]); if (cap || (i && b)) { const c = q(a[0], a[1]), n = w > 3 ? 12 : 7, r = []; for (let k = 0; k < n; k++) r.push(q(a[0] + Math.cos(k / n * 6.2832) * w / 2, a[1] + Math.sin(k / n * 6.2832) * w / 2)); for (let k = 0; k < n; k++) B.i.push(c, r[(k + 1) % n], r[k]); }
      if (b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; const k = q(a[0] + nx, a[1] + nz); q(b[0] + nx, b[1] + nz); q(b[0] - nx, b[1] - nz); q(a[0] - nx, a[1] - nz); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    }
  }
  couches() {
    const L = (n, m, o, y) => this.layer(n, m, o, y); L('_g', 'ground', 0, 0); L('_grass', 'grass', 1, .02); L('_plaza', 'plaza', 2, .025); L('_pitch', 'pitch', 2, .03); L('_sand', 'sand', 3, .035); L('_ped', 'cobble', 3, .04); L('_kerb', 'kerb', 4, .05); L('_road', 'asphalt', 5, .06); L('_mark', 'kerb', 7, .075); this.M._mark.color.set(0xffffff); this.M._mark.map = null; L('_ballast', 'asphalt', 3, .04); this.M._ballast.color.set('#d8b79c'); L('_acier', 'kerb', 6, .1); this.M._acier.color.set('#b9c4d6');
    for (const n in this.ly) perce(this.M[n]);
  }
  // sol de toute la ville : terre, eau et grands parcs
  socle() {
    for (const p of this.D.ground) { const r = delta(p[0]); this.poly('_g', r, [...p.slice(1).map(delta), ...FOSSES.filter((f) => inside(f[0], f[1], r)).map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]])], 4.6); } // sol percé aux accès du métro République
    this.sansJardin = []; this.grands = []; const parks = this.parks = []; for (const g of this.D.green) { const p = delta(g.p), X = p.map((q) => q[0]), Z = p.map((q) => q[1]); Object.assign(p, { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }); if (g.k == 'park') parks.push(p); if (g.k != 'park' && g.k != 'grass') this.sansJardin.push(p); g.pts = p; if (Math.max(p.x1 - p.x0, p.z1 - p.z0) > 200) { this.vert(g); this.grands.push(g); } else this.tuile((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2).green.push(g); }
    this.ly._w = -2.4; this.M._w = this.M.water; for (const p of this.waterP) this.poly('_w', p[0], p.slice(1), 14);
    this.poly('_sand', [[141, -110], [182, -110], [182, -63], [141, -63]], [], 5); // allée sablée devant le Parlement
  }
  vert(g) { this.poly({ park: '_grass', grass: '_grass', pitch: '_pitch', plaza: '_plaza', rail: '_ballast' }[g.k], g.pts, [], g.k == 'plaza' ? 6 : g.k == 'pitch' ? 4 : 5); }
  // sol d'un carré : rues, voies ferrées, passages piétons, ombres au pied des murs
  *sol(t) {
    let n = 0; for (const g of t.green) this.vert(g); for (const [x, z, r] of t.jardins) this.poly('_grass', Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.2832, d = r * (1 + .16 * Math.sin(a * 3 + x)); return [x + Math.cos(a) * d, z + Math.sin(a) * d]; }), [], 5); yield; for (const r of t.rails) { this.ribbon('_ballast', r, 3.6, 4); for (const s of [-.72, .72]) this.ribbon('_acier', r.map((p, i) => { const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * s, p[1] + (b[0] - a[0]) / l * s]; }), .11, 4, false); } yield;
    const drive = /ary|resid|living|service|busway/; for (const r of t.roads) {
      if (r.t && !drive.test(r.k)) continue; if (r.k == 'pedestrian') this.ribbon('_ped', r.pts, r.w + 1, 3.6); else if (r.k == 'living_street') this.ribbon('_ped', r.pts, r.w + 1, 3.6);
      else if (drive.test(r.k)) { this.ribbon('_kerb', r.pts, r.w + .5, 2); this.ribbon('_road', r.pts, r.w, 5); if (/prim|second|tert/.test(r.k) && !r.o) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 2; d + 3 < l; d += 7) { const f = (t) => [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]; this.ribbon('_mark', [f(d), f(d + 3)], .14, 1, false); } } }
      else if (/footway|path|cycle/.test(r.k)) { const m = r.pts[r.pts.length >> 1]; if (r.parc ??= this.auParc(m[0], m[1])) this.ribbon('_sand', r.pts, Math.max(2.4, r.w), 5); }
      if (r.b && this.ici(...r.pts[0])) for (const s of [-1, 1]) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .5) continue; this.box(a[0], a[1], 'quay', (a[0] + b[0]) / 2, -.45, (a[1] + b[1]) / 2, l, .85, r.w + 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), lin('#fff')); break; }
      if (++n % 12 == 0) yield;
    }
    for (const [x, z, a, w] of t.cross) { const n = Math.floor(w / 1); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1, px = x + Math.cos(a) * o, pz = z - Math.sin(a) * o; this.ribbon('_mark', [[px - Math.sin(a) * 1.4, pz - Math.cos(a) * 1.4], [px + Math.sin(a) * 1.4, pz + Math.cos(a) * 1.4]], .5, 1, false); } }
    yield;
    const P = [], C = [], I = []; for (const b of t.b) if (!b.cu?.nu) for (const r of [b.r, ...b.hr]) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < .6) continue; const nx = (c[1] - a[1]) / l * 1.5, nz = -(c[0] - a[0]) / l * 1.5, s = P.length / 3; P.push(c[0], .09, c[1], a[0], .09, a[1], a[0] + nx, .09, a[1] + nz, c[0] + nx, .09, c[1] + nz); C.push(.12, .06, .25, .3, .12, .06, .25, .3, 0, 0, 0, 0, 0, 0, 0, 0); I.push(s, s + 1, s + 2, s, s + 2, s + 3); }
    if (!I.length) return; const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); const m = new THREE.Mesh(g, this.ombre ||= perce(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20 }))); m.renderOrder = 1; this.mailles(m);
  }
  // quais et garde-corps d'un carré
  rive(t) {
    const neuf = !t.rive; t.rive = 1; for (const [a, c] of t.rives) {
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]); const B = this.buf(a[0], a[1], 'quay'), nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l; for (const s of [1, -1]) { const k = B.v(a[0], -3.5, a[1], nx * s, 0, nz * s, 0, 0, [.8, .85, .75]); B.v(c[0], -3.5, c[1], nx * s, 0, nz * s, l / 4, 0, [.8, .85, .75]); B.v(c[0], 0, c[1], nx * s, 0, nz * s, l / 4, .9, [1, 1, 1]); B.v(a[0], 0, a[1], nx * s, 0, nz * s, 0, .9, [1, 1, 1]); B.i.push(...(s < 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k + 2, k + 1, k, k + 3, k + 2, k])); }
        const n = Math.max(1, Math.round(l / 2)); for (let j = 0; j < n; j++) { const f = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], u = f(j / n), v = f((j + 1) / n), m = f((j + .5) / n); if (this.onRoad(m[0], m[1], 1.1, 1)) continue; const be = berge(this, m[0], m[1]); if (be) { if (be == 'mur') parapet(this, u, v); if (neuf) this.addSeg(u[0], u[1], v[0], v[1], be == 'mur' ? .9 : 1.5, 1); continue; } const Q = this.buf(a[0], a[1], 'rail'), k = Q.v(u[0], 0, u[1], nx, 0, nz, 0, 0, [1, 1, 1]); Q.v(v[0], 0, v[1], nx, 0, nz, 1, 0, [1, 1, 1]); Q.v(v[0], 1.05, v[1], nx, 0, nz, 1, 1, [1, 1, 1]); Q.v(u[0], 1.05, u[1], nx, 0, nz, 0, 1, [1, 1, 1]); Q.i.push(k, k + 1, k + 2, k, k + 2, k + 3); if (neuf) this.addSeg(u[0], u[1], v[0], v[1], .8, 1); }
    }
  }
  inst(geo, mat, list, shadow = true, cell = 125, loin = null) { // liste [x,y,z,rot,échelle]
    const by = new Map; for (const l of list) { const k = Math.floor(l[0] / cell) + '_' + Math.floor(l[2] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(l); } const o = new THREE.Object3D; for (const ls of by.values()) { const m = new THREE.InstancedMesh(geo, mat, ls.length); ls.forEach((l, i) => { o.position.set(l[0], l[1], l[2]); o.rotation.set(0, l[3], 0); o.scale.setScalar(l[4] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); if (loin) m.userData.arbre = [geo, loin]; this.mailles(m); }
  }
  // modèles partagés : arbres et mobilier
  modeles() {
    // feuillage : boules bosselées, hérissées de petites feuilles qui adoucissent la silhouette
    const crown = (seed, n, w, h, y0 = 5.6, fin = true) => {
      const R = rng(seed), o = [], small = y0 < 2, k = small ? 2 : 6, F = { p: [], n: [], c: [], i: [] }; for (let i = 0; i < k; i++) {
        const a = i * 2.4 + R(), top = i == k - 1, d = top ? 0 : .55 + R() * .15, s = (top ? .8 : .62 + R() * .2) * (small ? 1.15 : 1), C = [Math.cos(a) * w * d, y0 + (top ? h * .45 : (R() - .6) * h * .5), Math.sin(a) * w * d], S = [w * s, h * s * .9, w * s], ph = R() * 9, bump = (x, y, z) => 1 + .07 * Math.sin(x * 5 + ph) * Math.sin(y * 6 + ph * 2) * Math.sin(z * 5 + ph * 3) + .04 * Math.sin(x * 11 + y * 9 + ph), teinte = (y) => Math.min(1.12, Math.max(.7, .92 + (y - y0) / h * .24));
        const g = new THREE.IcosahedronGeometry(1, fin ? 2 : 1).deleteAttribute('uv'), p = g.attributes.position, c = []; for (let q = 0; q < p.count; q++) { const [x, y, z] = [p.getX(q), p.getY(q), p.getZ(q)], b = bump(x, y, z); p.setXYZ(q, C[0] + x * b * S[0], C[1] + y * b * S[1], C[2] + z * b * S[2]); const v = teinte(C[1] + y * S[1]) * (.9 + (b - 1) * 2); c.push(v, v, v * .95); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); o.push(g);
        for (let q = 0, m = small ? 46 : 62; q < m; q++) { const u = R() * 2 - 1, t = R() * 6.283, e = Math.sqrt(1 - u * u), N = new THREE.Vector3(Math.cos(t) * e, u, Math.sin(t) * e), b = bump(N.x, N.y, N.z), O = new THREE.Vector3(C[0] + N.x * b * S[0] * .97, C[1] + N.y * b * S[1] * .97, C[2] + N.z * b * S[2] * .97), T = new THREE.Vector3(R() - .5, R() - .5, R() - .5).cross(N).normalize(), B = N.clone().cross(T), l = (small ? .16 : .3) * (.7 + R() * .6), D = T.clone().multiplyScalar(.75).addScaledVector(N, .55).normalize(), v = teinte(O.y) * (.92 + R() * .2), z = F.p.length / 3; if (!fin) continue; for (const [f, s2, r] of [[0, 0, 0], [.5, .34, .06], [1, 0, 0], [.5, -.34, .06]]) { const V = O.clone().addScaledVector(D, l * f).addScaledVector(B, l * s2).addScaledVector(N, r * l); F.p.push(V.x, V.y, V.z); F.n.push(N.x, N.y, N.z); F.c.push(v, v, v * .95); } F.i.push(z, z + 1, z + 2, z, z + 2, z + 3); }
      } const f = new THREE.BufferGeometry; for (const [k, a] of [['position', F.p], ['normal', F.n], ['color', F.c]]) f.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); f.setIndex(F.i); return fin ? mergeGeometries([...o, f.toNonIndexed()]) : mergeGeometries(o);
    };
    const tr = mergeGeometries([new THREE.CylinderGeometry(.14, .24, 4.4, 7, 1).translate(0, 2.2, 0), new THREE.CylinderGeometry(.05, .1, 2.6, 5).translate(0, 1.3, 0).rotateZ(.6).translate(0, 3.6, 0), new THREE.CylinderGeometry(.05, .1, 2.6, 5).translate(0, 1.3, 0).rotateZ(-.6).rotateY(1).translate(0, 3.4, 0)]); this.arbre = { tronc: tr, crown, h: [[5, 52, 2.3, 2.3, 2.4, 2.4], [9, 46, 2.2, 2.4, 2.3, 2.5]].map(([a, n, w, h, w2, h2]) => [crown(a, n, w, h), crown(a, n, w2, h2, 5.6, false)]) };
    const S = (c, o = {}) => toon({ color: c, roughness: .6, ...o }), bx = (w, h, d, x, y, z) => rbox(w, h, d).translate(x, y, z); this.M.lamp = toon({ color: 0xfff2d8, emissive: 0xffc878, emissiveIntensity: 0, roughness: .3 });
    this.meubles = { lampes: [[mergeGeometries([new THREE.CylinderGeometry(.045, .07, 3.7, 8).translate(0, 1.85, 0), new THREE.CylinderGeometry(.13, .17, .7, 8).translate(0, .35, 0), new THREE.CylinderGeometry(.3, .06, .1, 6).translate(0, 4.5, 0), new THREE.ConeGeometry(.3, .28, 6).translate(0, 4.68, 0), new THREE.CylinderGeometry(.1, .05, .2, 6).translate(0, 3.8, 0)]), S(0x22302c, { metalness: .5 })], [new THREE.CylinderGeometry(.22, .13, .6, 6).translate(0, 4.18, 0), this.M.lamp, false]],
      tb: [[mergeGeometries([new THREE.CylinderGeometry(.38, .38, .04, 14).translate(0, .74, 0), new THREE.CylinderGeometry(.03, .03, .72, 6).translate(0, .37, 0), new THREE.CylinderGeometry(.2, .24, .03, 10).translate(0, .02, 0)]), S(0x3b3a38, { metalness: .4 })]],
      chs: [[mergeGeometries([bx(.42, .04, .42, 0, .45, 0), bx(.42, .4, .04, 0, .72, -.2), bx(.03, .45, .03, .18, .22, .18), bx(.03, .45, .03, -.18, .22, .18), bx(.03, .45, .03, .18, .22, -.18), bx(.03, .45, .03, -.18, .22, -.18)]), S(0xa0703c)]],
      bn: [[mergeGeometries([bx(1.7, .06, .45, 0, .45, 0), bx(1.7, .35, .06, 0, .75, -.24), bx(.07, .45, .4, .7, .22, 0), bx(.07, .45, .4, -.7, .22, 0)]), S(0x6f4a2c)]] };
    const par = mergeGeometries([new THREE.ConeGeometry(1.6, .5, 8, 1, true).translate(0, 2.6, 0), new THREE.CylinderGeometry(1.6, 1.6, .16, 8, 1, true).translate(0, 2.27, 0)]); this.parasols = [0xa8322c, 0x20487a, 0xe6dcc4, 0x2f5c48, 0xd99a2b].map((c) => [par, S(c, { side: 2, roughness: .9 })]); this.pied = [new THREE.CylinderGeometry(.03, .03, 2.7, 6).translate(0, 1.35, 0), S(0xd8d4c8)];
  }
  // pose le mobilier d'un carré
  meubler(t) {
    const { tronc, h } = this.arbre; this.inst(tronc, this.M.bark, t.T, true, 80, tronc); h.forEach(([p, l], i) => this.inst(p, this.M['leaf' + i], t.A[i], true, 80, l));
    for (const k in this.meubles) for (const [g, m, o = true] of this.meubles[k]) this.inst(g, m, t[k], o); t.um.forEach((l, i) => l.length && this.inst(...this.parasols[i], l)); this.inst(...this.pied, t.um.flat());
  }
  carNear(x, z) { let y = false; this.near(this.rgrid, x, z, 8, (s) => { if (s.w > 6.4 && this.sd(x, z, s) < s.w / 2 + .8) y = true; }); return y; }
  // carte de toute la ville, sans les bâtiments
  map() { const B = this.D.B, K = this.mk = PETIT ? .3 : .4, c = this.mapc = mk((B[2] - B[0]) * K, (B[3] - B[1]) * K), g = c.getContext('2d'); g.scale(K, K); g.translate(-B[0], -B[1]); const L = pair(this.D.lim); g.fillStyle = '#c4c3b4'; g.fillRect(B[0], B[1], 2e4, 2e4); g.fillStyle = '#d9d3c5'; g.beginPath(); L.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); this.trace(g, this.D.green, this.waterP, this.D.roads, this.voies, [], 1.6); g.strokeStyle = '#a3485a'; g.lineWidth = 14; g.setLineDash([60, 34]); g.beginPath(); L.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.stroke(); }
  // carte détaillée autour du joueur, redessinée quand il s'éloigne
  plan(x, z, D = 760, px = D * (PETIT ? 1.25 : 2), nom = 'pl') {
    const p = this[nom] ||= { c: mk(px, px), n: -1 }; if (p.n == this.neufs && p.d == D && Math.hypot(p.cx - x, p.cz - z) < D * .22) return p; const K = p.c.width / D, g = p.c.getContext('2d'), x0 = x - D / 2, z0 = z - D / 2, T = []; Object.assign(p, { cx: x, cz: z, x: x0, z: z0, d: D, n: this.neufs }); g.setTransform(K, 0, 0, K, -x0 * K, -z0 * K); g.fillStyle = '#d9d3c5'; g.fillRect(x0, z0, D, D);
    for (let i = Math.floor(x0 / TQ); i <= (x0 + D) / TQ; i++) for (let j = Math.floor(z0 / TQ); j <= (z0 + D) / TQ; j++) { const t = this.tuiles.get(i * 1000 + j); if (t) T.push(t); } const set = (k) => [...new Set(T.flatMap((t) => [...t[k]]))], vu = (b) => b[0] < x0 + D && b[2] > x0 && b[1] < z0 + D && b[3] > z0;
    this.trace(g, [...this.grands.filter((q) => vu([q.pts.x0, q.pts.z0, q.pts.x1, q.pts.z1])), ...set('green')], this.waterP.filter((q) => vu(q.bb)), set('roads'), set('rails'), set('b'), 1); return p;
  }
  trace(g, vert, eau, rues, rails, bat, gros) {
    const P = (r) => { g.beginPath(); for (const q of r) { q.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); } g.fill('evenodd'); }, trait = (p) => p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q));
    for (const q of vert) { g.fillStyle = q.k == 'plaza' ? '#eadfc6' : q.k == 'rail' ? '#c9c2b8' : '#a9c98a'; P([q.pts]); } g.fillStyle = '#6fa3c4'; for (const p of eau) P(p); g.lineCap = g.lineJoin = 'round';
    for (const [re, col, x] of [[/foot|path|steps/, '#efe9da', 0], [/ped|living/, '#fdf6e2', 2], [/resid|service/, '#fff', 1.5], [/ary/, '#f6cf6a', 2]]) { if (gros > 1 && x == 0) continue; g.strokeStyle = col; const w = new Map; for (const r of rues) if (re.test(r.k) && !(gros > 1 && r.k == 'service')) { if (!w.has(r.w)) w.set(r.w, []); w.get(r.w).push(r); } for (const [l, L] of w) { g.lineWidth = (l * .8 + x) * (col == '#f6cf6a' ? gros * 1.3 : gros); g.beginPath(); for (const r of L) trait(r.pts); g.stroke(); } }
    g.strokeStyle = '#8d8a92'; g.lineWidth = 1.2 * gros; g.beginPath(); for (const r of rails) trait(r); g.stroke(); for (const b of bat) { if (b.cu?.nu) continue; g.fillStyle = customOf(b)?.open ? '#e6c79a' : b.n && /grand|church/.test(b.k) ? '#a88f78' : '#bdb3a3'; P([b.r, ...b.hr]); }
  }
}
export class City extends Quartiers(Ville) { }
