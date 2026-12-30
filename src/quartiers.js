// Chargement par quartiers : la ville est coupée en carrés de 256 m, construits petit à petit autour du joueur puis effacés au loin.
// Les rues, l'eau et les parcs de toute la ville restent en mémoire. Les bâtiments arrivent par secteurs de 1024 m, téléchargés à l'avance.
import { fosse } from './tranchee.js';
import { emprise } from './metro.js';
import * as THREE from 'three';
import { rng } from './textures.js';
import { q as niveau } from './qualite.js';
import { customOf } from './places.js';
import { enBoule } from './republique.js';

export const TQ = 256, SQ = 1024;
export const delta = (a) => { const o = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) o.push([(x += a[i]) / 10, (z += a[i + 1]) / 10]); return o; }; // points écrits par différences, en décimètres
const BORD = 45; // un carré touche aux bâtiments voisins
const cle = (x, z) => Math.floor(x / TQ) * 1000 + Math.floor(z / TQ);
const loin = (t, x, z) => Math.hypot(Math.max(t.x - x, 0, x - t.x - TQ), Math.max(t.z - z, 0, z - t.z - TQ)); // distance au carré

export const Quartiers = (Base) => class extends Base {
  tuile(x, z) { const k = cle(x, z); let t = this.tuiles.get(k); if (!t) this.tuiles.set(k, t = { k, x: Math.floor(x / TQ) * TQ, z: Math.floor(z / TQ) * TQ, q: Math.floor(x / SQ) + '_' + Math.floor(z / SQ), rives: [], b: [], roads: new Set, rails: new Set, trees: [], cross: [], green: [], terr: [], lampes: [], blocs: [], chunks: new Map }); return t; }
  ici(x, z) { return !this.cur || cle(x, z) == this.cur.k; }
  // range chaque élément du plan dans son carré
  decouper() {
    const D = this.D, long = (p, champ, r) => { for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 60) || 1; for (let k = 0; k <= n; k++) for (const dx of [-10, 10]) for (const dz of [-10, 10]) this.tuile(a[0] + (b[0] - a[0]) * k / n + dx, a[1] + (b[1] - a[1]) * k / n + dz)[champ].add(r); } };
    for (const r of D.roads) long(r.pts, 'roads', r); for (const r of this.voies) long(r, 'rails', r); for (const c of D.cross) this.tuile(c[0], c[1]).cross.push(c);
    this.eau = new Set; for (const p of this.waterP) { for (const r of p) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 60) || 1; if (Math.hypot(c[0] - a[0], c[1] - a[1]) > .1) this.tuile(...a).rives.push([a, c]); for (let k = 0; k <= n; k++) for (const e of [-8, 8]) for (const f of [-8, 8]) this.eau.add(cle(a[0] + (c[0] - a[0]) * k / n + e, a[1] + (c[1] - a[1]) * k / n + f)); } for (let x = Math.floor(p.bb[0] / TQ); x <= p.bb[2] / TQ; x++) for (let z = Math.floor(p.bb[1] / TQ); z <= p.bb[3] / TQ; z++) if (this.dans((x + .5) * TQ, (z + .5) * TQ, p[0])) this.eau.add(x * 1000 + z); }
  }
  // ---------- secteurs ----------
  secteurs(D) { this.sect = new Map; for (const k of D.sect) { const [i, j] = k.split('_').map(Number); this.sect.set(k, { k, x: i * SQ, z: j * SQ, etat: 0, essai: 0 }); } this.recus = []; }
  // demande les secteurs proches, oublie les lointains
  demande(x, z, V) {
    for (const s of this.sect.values()) {
      const d = Math.hypot(Math.max(s.x - x, 0, x - s.x - SQ), Math.max(s.z - z, 0, z - s.z - SQ)); if (d > V + 1500 && s.etat == 2 && !s.fixe) this.lache(s); if (d > V + 650 || s.etat || performance.now() < s.essai) continue;
      s.etat = 1; fetch(`data/secteurs/${s.k}.json?v=${VERSION}`).then((r) => { if (!r.ok) throw r.status; return r.json(); }).then((D) => this.recus.push(this.installe(s, D))).catch(() => { s.etat = 0; s.essai = performance.now() + 4000; });
    }
  }
  *installe(s, D) { let n = 0; for (const b of D.b) { this.contour(b, s.k); if (++n % 40 == 0) yield; } this.devantures(D.spots, s); for (let i = 0; i < D.trees.length; i += 2) this.tuile(D.trees[i], D.trees[i + 1]).trees.push([D.trees[i], D.trees[i + 1]]); s.etat = 2; this.ou = null; this.neufs = (this.neufs || 0) + 1; }
  lache(s) {
    s.etat = 0; for (const e of s.vitrines || []) this.shopEdges.delete(e); s.vitrines = null; for (const t of this.tuiles.values()) if (t.q == s.k) { this.oublie(t); Object.assign(t, { b: [], trees: [], terr: [], lampes: [], murs: 0, pose: 0, T: null, A: null }); }
    const vide = (m, pas, tag) => { for (let i = Math.floor((s.x - 90) / pas); i <= (s.x + SQ + 90) / pas; i++) for (let j = Math.floor((s.z - 90) / pas); j <= (s.z + SQ + 90) / pas; j++) { const k = i * 10007 + j, l = m.get(k); if (!l) continue; const o = l.filter((e) => tag(e) != s.k); o.length ? m.set(k, o) : m.delete(k); } }; vide(this.grid, 12, (e) => e.q); vide(this.circ, 12, (e) => e[3]); vide(this.lgrid, 12, (e) => e.q); vide(this.bgrid, 40, (e) => e.q); this.lamps = this.lamps.filter((l) => l.q != s.k);
  }
  // les bâtiments d'un carré et de ses abords sont-ils là ?
  dispo(t) { t.dep ||= [...new Set([0, 1, 2, 3].map((i) => Math.floor((t.x + (i & 1 ? TQ + BORD : -BORD)) / SQ) + '_' + Math.floor((t.z + (i & 2 ? TQ + BORD : -BORD)) / SQ)))].map((k) => this.sect.get(k)).filter(Boolean); return t.dep.every((s) => s.etat == 2); }
  // murs infranchissables d'un carré
  murs(t) { if (!t || t.murs) return; const s = this.sect.get(t.q); if (s && s.etat != 2) return; t.murs = 1; this.qs = t.q; for (const b of t.b) { if (customOf(b)?.open) continue; for (const r of [b.r, ...b.hr]) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length]; if (Math.hypot(c[0] - a[0], c[1] - a[1]) >= .05) this.addSeg(a[0], a[1], c[0], c[1], b.H); } } this.qs = null; }
  autour(x, z) { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) this.murs(this.tuiles.get(cle(x + i * TQ, z + j * TQ))); }
  // construction d'un carré, coupée en petites étapes
  *fabrique(t) {
    this.autour(t.x + TQ / 2, t.z + TQ / 2); this.poser(t); yield; for (const b of t.b) { this.building(b); yield; }
    yield* this.sol(t); this.rive(t); this.meubler(t); yield; for (const [k, b] of t.chunks) { this.maille(k, b); yield; }
    t.chunks.clear(); this.relief.fin(t.k); t.pret = true; this.vu = null;
  }
  pousse(t) { t.g ||= this.fabrique(t); this.actifs.add(t); this.cur = t; this.relief.tq = t.k; try { if (t.g.next().done) { t.g = null; return true; } } finally { this.cur = null; this.relief.tq = 0; } return false; }
  oublie(t) { for (const b of t.blocs) { this.group.remove(b.m); b.m.isInstancedMesh ? b.m.dispose() : b.m.geometry.dispose(); } t.blocs = []; t.chunks.clear(); t.g = null; t.pret = false; this.relief.oublie(t.k); this.actifs.delete(t); }
  // à chaque image : un peu de travail, le plus proche d'abord ; ms = Infinity pour tout finir
  avance(x, z, ms = 4) {
    const V = niveau().vue, f = this.ou; if (!f || Math.hypot(f[0] - x, f[1] - z) > 24 || f[2] != V) {
      this.ou = [x, z, V]; this.file = []; const r = V + 30; for (let i = Math.floor((x - r) / TQ); i <= Math.floor((x + r) / TQ); i++) for (let j = Math.floor((z - r) / TQ); j <= Math.floor((z + r) / TQ); j++) { const t = this.tuiles.get(i * 1000 + j), d = t && loin(t, x, z); if (!t || d > r) continue; if (d < 330) this.murs(t); if (!t.pret && (t.b.length || t.roads.size || t.green.length || t.rives.length || !this.dispo(t))) this.file.push([d, t]); }
      for (const t of [...this.actifs]) if (loin(t, x, z) > V + 220) this.oublie(t); this.file.sort((a, b) => a[0] - b[0]);
    }
    if (performance.now() > (this.prochain || 0)) { this.prochain = performance.now() + 700; this.demande(x, z, V); }
    if (this.recus.length) { const t0 = performance.now(); while (this.recus.length && performance.now() - t0 < ms) if (this.recus[0].next().done) this.recus.shift(); if (ms < 1e3) return; if (!this.ou) return this.avance(x, z, ms); }
    const F = this.file, t0 = performance.now(); while (F.length) { const i = F.findIndex((e) => this.dispo(e[1])); if (i < 0) return; const [d, t] = F[i]; if (t.pret || this.pousse(t)) F.splice(i, 1); if (d > 0 && performance.now() - t0 > (d < 120 ? ms * 2.5 : ms)) return; }
  }
  // le sol sous les pieds attend-il encore ses bâtiments ?
  attente(x, z) { const t = this.tuiles.get(cle(x, z)); return !!t && !this.dispo(t); }
  async attends(x, z) { for (let i = 0; i < 400; i++) { this.prochain = 0; this.avance(x, z, 60); if (this.ou && !this.file.length) return true; await new Promise((r) => setTimeout(r, 5)); } return false; }
  mailles(m) { // enregistre un objet dans le carré en cours, ou parmi les objets permanents
    const g = m.isInstancedMesh ? m : m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); m.updateMatrixWorld(); const s = m.isInstancedMesh ? g.boundingSphere : g.boundingSphere.clone().applyMatrix4(m.matrixWorld); (this.cur?.blocs || this.fixes).push({ m, x: s.center.x, z: s.center.z, r: s.radius, objet: m.isInstancedMesh && !m.userData.arbre }); if (this.cur) m.visible = false; this.group.add(m);
  }
  *blocsVus() { yield* this.fixes; for (const t of this.actifs) if (t.pret) yield* t.blocs; }
  // place arbres, réverbères, tables et bancs une fois pour toutes
  poser(t) {
    if (t.pose || !this.dispo(t)) return; t.pose = 1; this.qs = t.q; const R = rng(Math.abs(t.k) * 7 + 77), libre = (x, z) => !this.inBuilding(x, z) && !this.inWater(x, z); t.T = []; t.A = [[], []]; t.tb = []; t.chs = []; t.um = [[], [], [], [], []]; t.bn = [];
    for (const [x, z] of t.trees) { if (fosse(x, z, .4)) continue; if (!libre(x, z) || emprise(x, z, 2)) continue; if (enBoule(x, z)) { this.boules.push([x, z]); continue; } const l = [x, 0, z, R() * 6, .75 + R() * .5]; t.A[R() < .6 ? 0 : 1].push(l); t.T.push(l); this.addCirc(x, z, .28); }
    // hors du centre, le plan n'a presque pas d'arbres : jardins semés dans les vides
    t.jardins = []; const vides = this.sansJardin.filter((p) => p.x1 > t.x && p.x0 < t.x + TQ && p.z1 > t.z && p.z0 < t.z + TQ); for (let i = 0; i < (t.b.length < 40 ? 95 : 60); i++) { const x = t.x + R() * TQ, z = t.z + R() * TQ, s = .7 + R() * .55; if (x > -640 && x < 1050 && z > -590 && z < 545 || x < this.D.B[0] || x > this.D.B[2] || z < this.D.B[1] || z > this.D.B[3]) continue; if (!libre(x, z) || fosse(x, z, .5) || emprise(x, z, 2) || this.onRoad(x, z, 2.2) || this.push({ x, z }, 2) || vides.some((p) => this.dans(x, z, p)) || [...t.rails].some((r) => r.some((p, k) => k && this.sd(x, z, { ax: r[k - 1][0], az: r[k - 1][1], bx: p[0], bz: p[1] }) < 5))) continue; t.jardins.push([x, z, 3.5 + R() * 5.5]); if (R() < .72) { const l = [x, 0, z, R() * 6, s]; t.A[R() < .6 ? 0 : 1].push(l); t.T.push(l); this.addCirc(x, z, .28); } }
    for (const r of t.roads) {
      if (!/ary$|resid|living|pedestrian/.test(r.k) || r.b || r.t || r.lampes) continue; let acc = 12, sd = 1; for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc < l) {
          const nx = -(b[1] - a[1]) / l * sd, nz = (b[0] - a[0]) / l * sd, d = r.w / 2 + .8, x = a[0] + (b[0] - a[0]) * acc / l + nx * d, z = a[1] + (b[1] - a[1]) * acc / l + nz * d; acc += 27; sd = -sd; if (cle(x, z) != t.k || !libre(x, z) || fosse(x, z, .2) || this.onRoad(x, z, .1) || this.push({ x, z }, .5)) continue; let pres = false; this.near(this.lgrid, x, z, 14, (q) => { if (Math.abs(q[0] - x) + Math.abs(q[2] - z) < 14) pres = true; }); if (pres) continue;
          const L = Object.assign([x, 0, z, Math.atan2(-nx, -nz), 1], { q: t.q }), k = Math.floor(x / 12) * 10007 + Math.floor(z / 12); this.lamps.push(L); if (!this.lgrid.has(k)) this.lgrid.set(k, []); this.lgrid.get(k).push(L); t.lampes.push(L); this.addCirc(x, z, .12);
        } acc -= l;
      }
    }
    for (const [a, b, nx, nz, L] of t.terr) { const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, c = R() * 5 | 0, n = Math.min(4, Math.floor(L / 2.6)); for (let i = 0; i < n; i++) { const u = (i + .5) / n * L, x = a[0] + tx * u + nx * 2.3, z = a[1] + tz * u + nz * 2.3; if (!libre(x, z) || this.carNear(x, z) || this.push({ x, z }, .9)) continue; t.tb.push([x, 0, z, 0, 1]); if (i % 2 == 0) t.um[c].push([x, 0, z, R() * 2, 1]); for (const s of [-1, 1]) t.chs.push([x + tx * s * .75, 0, z + tz * s * .75, Math.atan2(-tx * s, -tz * s), 1]); this.addCirc(x, z, .4); } }
    for (const r of t.roads) { if (r.k != 'footway') continue; const m = r.pts[r.pts.length >> 1], q = r.pts[(r.pts.length >> 1) - 1]; if (cle(m[0], m[1]) != t.k || R() < .6 || !this.auParc(m[0], m[1])) continue; const l = Math.hypot(m[0] - q[0], m[1] - q[1]) || 1, nx = -(m[1] - q[1]) / l, nz = (m[0] - q[0]) / l, x = (m[0] + q[0]) / 2 + nx * 2, z = (m[1] + q[1]) / 2 + nz * 2; if (this.inBuilding(x, z)) continue; t.bn.push([x, 0, z, Math.atan2(-nx, -nz), 1]); this.addCirc(x, z, .5); } this.qs = null;
  }
  auParc(x, z) { return this.parks.some((p) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && this.dans(x, z, p)); }
};
