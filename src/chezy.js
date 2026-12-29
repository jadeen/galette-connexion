// Boulevard de Chézy et rue de Dinan, d'après les photos de rue Panoramax (2018 à 2023).
// Les bâtiments n'ont pas de nom dans les données : on les reconnaît à leur centre.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, Path, paths, off, col } from './places.js';
import { rng, toon } from './textures.js';
import { rbox } from './geo.js';

const CREME = col('#ecd6a4'), SABLE = col('#e2cfa6'), CLAIR = col('#efe8d6'), BLANC = col('#f4f1e8'), TUFFEAU = col('#e9dfc6'), BRIQUE = col('#b5664a'), GRIS = col('#8a8780'), SOMBRE = col('#5a4a42'), TURQ = col('#3f9a98'), ARD = col('#6b7280');
// pas : largeur d'une travée ; ga : rez-de-chaussée ; n × fh : étages ; toit : [retrait, hauteur]
const RES = { gen: residence, c: CREME, base: CLAIR, pas: 3.1, ga: 3.3, n: 3, fh: 2.8, toit: [1.3, 2.7] };
const SPECS = [
  { at: [-512, -215], gen: hotel, H: 9 }, { at: [-502, -238], gen: rangee, H: 8.6 }, // hôtel de tuffeau et maisons mitoyennes
  { at: [-525, -276], ...RES, loggia: 4, bow: [-532.5, -275] }, { at: [-532, -297], ...RES, loggia: 3, arc: 1 },
  { at: [-544, -324], gen: maisonCreme, H: 10.4, rise: 1.6 }, { at: [-546, -332], gen: polychrome, H: 10.4, rise: 1.4 }, { at: [-547, -343], gen: polychrome, H: 10.4, rise: 1.6 },
  { at: [-537, -382], gen: panneaux, H: 12 }, { at: [-497, -431], ...RES, c: BLANC, n: 4, loggia: 5 }, { at: [-472, -544], ...RES, c: SABLE, n: 3, toit: null },
  ...[[-461, -575], [-477, -534], [-469, -554], [-476, -524]].map((at) => ({ at, gen: moellons, H: 6, rise: 3 })),
  { at: [-382, -219], ...RES, n: 4, toit: [3, 5.4], volets: 1, base: GRIS }, { at: [-411, -232], ...RES, n: 4 }, { at: [-408, -247], ...RES, n: 4, balcon: 3 }, { at: [-405, -264], ...RES, c: SABLE, n: 3 },
  { at: [-399, -280], ...RES, n: 2, balcon: 3 }, { at: [-393, -310], ...RES, n: 3, balcon: 4 }, { at: [-386, -351], ...RES, c: SABLE, n: 3, vitrine: 1 },
];
const centre = (r) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length], line = (p) => p.map(([x, z]) => [x, z]);
// décale une ligne ouverte : d > 0 vers la gauche du sens de marche
const side = (p, d) => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] + (b[1] - a[1]) / l * d, q[1] - (b[0] - a[0]) / l * d]; });
// du sud au nord : piste cyclable, allée piétonne et bord du canal
const PISTE = line([[-541.9, -252.3], [-548.1, -279.4], [-556.3, -306.6], [-563.6, -333.2], [-564.9, -350.5], [-564.6, -358.6], [-561.4, -377.2], [-559.5, -383.2], [-541.4, -425], [-530.1, -452.5], [-514.8, -489.5], [-507.3, -508.2], [-499.3, -527.3], [-489.6, -550.5], [-481.4, -570], [-476.5, -581.4], [-467.5, -603.1], [-458.9, -624], [-450.5, -644.1], [-439.6, -669.5]]);
const ALLEE = line([[-545.7, -256.7], [-552.3, -275.7], [-563.2, -309.5], [-568.2, -325.2], [-570.1, -334.4], [-571.4, -348.7], [-570.8, -358.6], [-569.4, -369.4], [-566.7, -378.1], [-561.6, -391.7], [-549.8, -420], [-529.5, -468.6], [-519.6, -491.8], [-507.3, -521.5], [-481.1, -583.4], [-460.3, -633.6]]);
const BERGE = line([[-549.4, -253.6], [-565.8, -305.1], [-574.2, -334.3], [-574.5, -357.8], [-569.9, -382], [-563.1, -398.6], [-558.2, -410.4], [-546.6, -438.3], [-524.2, -492], [-497.9, -555.4], [-453.8, -658.9], [-449.3, -674.2]]);
const PISTE_SUD = line([[-510.6, -131.6], [-535.2, -219.2], [-541.9, -252.3]]), MURET = line([[-505.4, -141], [-512, -164], [-528.3, -221], [-531.6, -236]]); // passage Saint-Cast, entre le canal et le boulevard

// avant la construction : largeurs, revêtements et gabarits réels
export function prepare(city) {
  for (const b of city.D.b) { const c = centre(b.r).map(Math.trunc), s = SPECS.find((s) => s.at[0] == c[0] && s.at[1] == c[1]); if (s) b.cu = { ...s, H: s.H ?? s.ga + s.n * s.fh + .3, rise: s.rise ?? null, dorm: 1 }; if (c[0] == -338 && c[1] == -276) Object.assign(b, { k: 'plaster', l: 2 }); if (c[0] == -496 && c[1] == -191) Object.assign(b, { k: 'brick', l: 3 }); }
  city.chezy = []; for (const r of city.D.roads) { if (r.n == 'Rue de Dinan') { r.k = 'residential'; r.w = 4.4; } if (r.n == 'Passage Saint-Cast') { r.w = 5; r.lampes = 1; } if (r.n != 'Boulevard de Chézy') continue; r.w = r.k == 'primary' ? 5.4 : 4.8; r.lampes = 1; const p = r.p; for (let i = 0; i + 3 < p.length; i += 2) city.chezy.push({ ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], w: r.w }); }
  for (const c of city.D.cross) { const s = city.chezy.find((s) => city.sd(c[0], c[1], s) < 1.5); if (s) c[3] = s.w; }
}
const chezyD = (city, x, z) => Math.min(...city.chezy.map((s) => city.sd(x, z, s)));
// nature du bord du canal : « haie » plantée, « mur » de quai, ou rien de particulier
export function berge(city, x, z) { if (x < -615 || x > -440 || z > -128 || z < -676) return null; return z > -254 && chezyD(city, x, z) < 21 ? 'mur' : 'haie'; }
export function parapet(city, u, v) { const l = Math.hypot(v[0] - u[0], v[1] - u[1]), a = -Math.atan2(v[1] - u[1], v[0] - u[0]), x = (u[0] + v[0]) / 2, z = (u[1] + v[1]) / 2; city.box(x, z, 'uni', x, .45, z, l + .02, .9, .34, a, col('#a9a498')); city.box(x, z, 'uni', x, .95, z, l + .02, .12, .5, a, col('#c4beb0')); }

const visible = (city, P, s) => { const f = P.frame(s); return !city.inBuilding(f.o[0] + f.n[0] * .8, f.o[1] + f.n[1] * .8); };
// contour sans les petits décrochements, pour les toits
function simple(r) { r = r.slice(); for (let ok = false; !ok && r.length > 4;) { ok = true; for (let i = 0; i < r.length; i++) { const n = r.length, a = r[(i + n - 1) % n], p = r[i], b = r[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l; if (h < .9 || Math.hypot(p[0] - a[0], p[1] - a[1]) < 1.2) { r.splice(i, 1); ok = false; break; } } } return r; }
function comble(K, city, ring, H, [d, h], pas, T, lu = true) { // toit brisé en ardoise, avec lucarnes
  const r = simple(ring); K.band(ring, H - .25, .3, .28, 'uni', T); K.slope(off(r, .1), H, off(r, -d), H + h, 'slate'); K.cap(off(r, -d), H + h, 'zinc', [], ARD); K.band(off(r, -d), H + h - .05, .14, .1, 'uni', ARD); if (!lu) return;
  for (const P of paths(r)) { const n = Math.max(1, Math.round(P.L / pas)); if (P.L < 3) continue; for (let i = 0; i < n; i++) { const s = (i + .5) * P.L / n, f = P.frame(s); if (visible(city, P, s)) city.dormer(K.cx, K.cz, f.o[0] - f.n[0] * .12, f.o[1] - f.n[1] * .12, -f.n[0], -f.n[1], H + .3, 1.35, T); } }
}
const filet = (K, P, h, d, y, o, c) => { for (let i = 1; i < P.p.length; i++) { const q = new Path([P.p[i - 1], P.p[i]]); K.box(q.frame(q.L / 2), q.L + .04, h, d, 0, y, o, 'uni', c); } }; // moulure qui suit la façade
function residence(K, city, ring, s) {
  const F = { f: .1, fc: CLAIR };
  for (const P of paths(ring)) {
    const n = P.L < 2 ? 0 : Math.max(1, Math.round(P.L / s.pas)), bw = P.L / Math.max(1, n), vis = Array.from({ length: n }, (_, i) => visible(city, P, (i + .5) * bw)), door = n >> 1, lg = (i) => s.loggia && n > 3 && i % s.loggia == 1;
    K.facade(P, n, [{ h: s.ga, m: 'uni', c: s.base, op: (i) => !vis[i] ? null : s.vitrine ? { w: bw - .5, h: 2.7, y: .15, d: .25, ...F, fc: SOMBRE } : i == door && n > 2 ? { w: 1.6, h: 2.5, y: .05, d: .8, g: 'porte', ...F } : i % 2 ? { w: 1.2, h: 1.1, y: 1.3, ...F } : null },
      ...Array.from({ length: s.n }, (_, e) => ({ h: s.fh, m: 'uni', c: s.c, op: (i) => !vis[i] ? null : lg(i) ? { w: Math.min(2.4, bw - .4), h: 2.3, y: .2, d: 1.1, sill: 0, ...F, fc: s.c } : s.balcon && i % s.balcon == 1 ? { w: 1.4, h: 2.1, y: .2, rail: 1, sill: 0, ...F } : { w: i % 3 == 2 ? .85 : 1.3, h: 1.45, y: .85, ...F } })), { h: .3, m: 'uni', c: s.c }]);
    if (!n) continue; filet(K, P, .12, .08, s.ga - .06, .03, CLAIR); if (s.base == CLAIR) for (const y of [.8, 1.6, 2.4]) filet(K, P, .035, .03, y, 0, GRIS);
    for (let i = 0; i < n; i++) { if (!vis[i]) continue; const g = P.frame((i + .5) * bw); if (lg(i)) for (let e = 0; e < s.n; e++) K.box(g, Math.min(2.5, bw - .3), .95, .1, 0, s.ga + e * s.fh + .1, .1, 'uni', CLAIR); else if (s.balcon && i % s.balcon == 1) for (let e = 0; e < s.n; e++) K.box(g, 1.9, .14, .5, 0, s.ga + e * s.fh + .06, .2, 'uni', CLAIR); else if (s.volets) for (let e = 0; e < s.n; e++) if (i % 3 != 2) for (const q of [-1, 1]) K.box(g, .5, 1.5, .05, q * .98, s.ga + e * s.fh + .82, .03, 'uni', BLANC); }
    if (s.arc && P.L > 9 && P.frame(P.L / 2).n[0] < -.5) { const w = 4.4, g = P.frame(P.L * .42); K.fronton(g, w, 2, .5, 0, s.H - .05, -.25, 'uni', CLAIR, true); K.box(g, w, 1.4, .3, 0, s.H - 1.4, .02, 'uni', CLAIR); }
  }
  if (s.toit) comble(K, city, ring, s.H, s.toit, s.pas * 1.25, CLAIR); else { K.band(ring, s.H - .2, .5, .12, 'uni', CLAIR); K.cap(ring, s.H + .05, 'uni', [], GRIS); }
  if (s.bow) { const [x, z] = s.bow; K.cyl(x, z, 1.75, 1.75, s.ga, .5, 'uni', CLAIR, 20); for (let e = 0; e <= s.n; e++) { const y = s.ga + .5 + e * s.fh; K.cyl(x, z, 1.62, 1.62, y, s.fh - .55, 'uni', TURQ, 10); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * Math.PI * 2, n = [Math.sin(a), Math.cos(a)]; K.box({ o: [x, z], t: [n[1], -n[0]], n }, .82, s.fh - .85, .06, 0, y + .15, 1.56, 'vitre0', [1, 1, 1]); } K.cyl(x, z, 1.75, 1.75, y + s.fh - .55, .55, 'uni', CLAIR, 20); } K.cyl(x, z, 1.8, .9, s.ga + .5 + (s.n + 1) * s.fh, .7, 'zinc', ARD, 20); }
}
function hotel(K, city, ring, s) { // cinq travées, baies cintrées au rez-de-chaussée
  const T = { fc: TUFFEAU, fm: 'uni' }; for (const P of paths(ring)) { const f = P.frame(P.L / 2), rue = f.n[0] < -.7, n = rue ? 5 : 3, bw = P.L / n, v = (i) => visible(city, P, (i + .5) * bw);
    K.facade(P, n, [{ h: .6, m: 'granit' }, { h: 3.9, m: 'tuf', op: (i) => !v(i) ? null : rue && i == 2 ? { w: 1.5, h: 3.1, y: .02, r: .7, key: 1, g: 'porte', ...T } : rue || i == 1 ? { w: 1.35, h: 2.7, y: .5, r: .65, key: 1, ...T } : null }, { h: 4.5, m: 'tuf', op: (i) => v(i) && (rue || i == 1) ? { w: 1.25, h: 2.7, y: .6, r: .2, key: 1, rail: .9, ...T } : null }]);
    K.box(f, P.L + .3, .26, .3, 0, 4.4, .08, 'uni', TUFFEAU); K.box(f, P.L + .3, .2, .24, 0, 8.3, .06, 'uni', TUFFEAU); if (rue) { K.box(f, 4.2, .2, .9, 0, 4.86, .4, 'uni', TUFFEAU); K.box(f, 4.2, 1, .08, 0, 5.05, .82, 'grille', [.35, .38, .4]); K.fronton(P.frame(P.L / 2), 2.6, 1.1, .4, 0, 11.6, -.55, 'uni', TUFFEAU, true); } }
  comble(K, city, ring, s.H, [1.2, 3], 3, TUFFEAU); const m = centre(ring); for (const p of [ring[0], ring[2]]) K.box({ o: [p[0] * .8 + m[0] * .2, p[1] * .8 + m[1] * .2], t: [1, 0], n: [0, 1] }, 1.6, 2.4, .8, 0, 11.4, 0, 'uni', TUFFEAU);
}
function rangee(K, city, ring, s, b) { // trois maisons sur la même parcelle
  const mix = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], A = [-519.1, -220.2], B = [-526.4, -244.2], I = [-509.8, -223.3], J = [-515, -239.6], T = { fc: TUFFEAU, fm: 'uni' };
  const bloc = (t0, t1) => [mix(I, J, t0), mix(A, B, t0), mix(A, B, t1), mix(I, J, t1)].reverse(), west = (P) => P.frame(P.L / 2).n[0] < -.7;
  for (const [r, n, w, h, H] of [[bloc(0, .36), 2, 1.5, 3.2, 5.4], [bloc(.36, .62), 2, 1.1, 2.3, 4.6]]) { for (const P of paths(r)) { K.facade(P, west(P) ? n : 0, [{ h: .5, m: 'granit' }, { h: H - .5, m: 'tuf', op: (i) => n == 2 && H < 5 && i ? { w: 1.9, h: 2.5, y: 0, r: .6, g: 'porte', ...T } : { w, h, y: .5, r: .3, key: 1, ...T } }]); if (west(P)) K.box(P.frame(P.L / 2), P.L, .2, .2, 0, H - .5, .06, 'uni', TUFFEAU); } comble(K, city, r, H, [1.1, 2.7], 3.4, TUFFEAU); }
  const i0 = b.r.findIndex((p) => p[0] == B[0]), rest = []; for (let i = i0; i < b.r.length; i++) rest.push(b.r[i]); for (let i = 0; i < b.r.length; i++) { rest.push(b.r[i]); if (b.r[i][0] == J[0]) break; } const r3 = [...rest, mix(I, J, .62), mix(A, B, .62)].reverse(); residence(K, city, r3, { ...RES, n: 2, ga: 3.2, fh: 2.7, H: s.H, c: SABLE, balcon: 4, toit: null }); comble(K, city, r3, s.H, [1.1, 2.6], 3.8, SABLE);
}
function maisonCreme(K, city, ring) { // façade crème à fronton courbe et balcons de fer
  const T = { fc: CLAIR, fm: 'uni' }; for (const P of paths(ring)) { const f = P.frame(P.L / 2), rue = f.n[0] < -.7, n = 3, bw = P.L / n, v = (i) => visible(city, P, (i + .5) * bw), op = (h) => (i) => !v(i) ? null : rue && i == 1 ? { w: .9, h: h - .3, y: .6, r: .4, key: 1, ...T } : { w: 1.15, h, y: .4, rail: rue ? 1 : 0, sill: 0, ...T };
    K.facade(P, n, [{ h: 1, m: 'granit' }, { h: 3, m: 'uni', c: SABLE, op: (i) => rue && i == 1 ? { w: 1.2, h: 2.6, y: 0, g: 'porte', ped: 1, ...T } : op(2.3)(i) }, { h: 3.2, m: 'uni', c: SABLE, op: op(2.3) }, { h: 3.2, m: 'uni', c: SABLE, op: op(2.2) }]); for (const y of [4, 7.2, 10.2]) K.box(f, P.L + .1, .2, .2, 0, y - .1, .06, 'uni', CLAIR);
    if (rue) { K.fronton(f, 4.3, 1.5, .5, 0, 10.3, -.3, 'uni', SABLE, true); K.put('vitre0', new THREE.CylinderGeometry(.45, .45, .1, 20).rotateX(Math.PI / 2).rotateY(Math.atan2(f.n[0], f.n[1])).translate(f.o[0] + f.n[0] * .22, 10.95, f.o[1] + f.n[1] * .22)); for (const y of [4.2, 7.4]) for (const u of [-bw, bw]) { K.box(f, 2.3, .18, .75, u, y, .35, 'uni', CLAIR); K.box(f, 2.3, .95, .06, u, y + .18, .7, 'grille', [.3, .3, .32]); } } }
  K.band(ring, 10.2, .25, .3, 'uni', CLAIR);
}
function polychrome(K, city, ring) { // enduit ocre, chaînages de brique, soubassement rayé
  const T = { fc: BRIQUE, fm: 'uni', f: .26 }, m = Math.max(...paths(ring).map((P) => P.L)) > 12; for (const P of paths(ring)) { const f = P.frame(P.L / 2), n = Math.max(1, Math.round(P.L / 2.9)), bw = P.L / n, v = (i) => visible(city, P, (i + .5) * bw), rue = f.n[0] < -.7, c = n >> 1;
    K.facade(P, n, [{ h: .8, m: 'granit' }, { h: 3.2, m: 'raye', op: (i) => !v(i) ? null : rue && i == c ? { w: 1.2, h: 2.7, y: 0, g: 'porte', ...T } : { w: 1.15, h: 2.1, y: .5, rail: .5, ...T } }, ...[3.2, 3.2].map((h) => ({ h, m: 'uni', c: col('#cdb58a'), op: (i) => v(i) ? { w: 1.1, h: 2, y: .7, r: rue && i == c ? .4 : 0, key: 1, rail: .5, ...T } : null }))]);
    for (const y of [4, 10.2]) K.box(f, P.L, .24, .2, 0, y - .1, .06, 'uni', CLAIR); if (rue && m) { K.box(f, 1.9, 2, .5, 0, 10.3, -.2, 'uni', BRIQUE); K.box(f, 1, 1.4, .1, 0, 10.6, .06, 'vitre1', [1, 1, 1]); K.fronton(f, 2.4, .6, .6, 0, 12.3, -.4, 'uni', CLAIR); } }
  K.band(ring, 10.2, .25, .32, 'uni', CLAIR);
}
function panneaux(K, city) { // résidence contemporaine : grands panneaux crème et loggias sombres
  const ring = [[-541.1, -352.3], [-552.1, -351.5], [-549.9, -363.5], [-547, -375.7], [-543.4, -384.6], [-535.8, -403.6], [-530.7, -414.9], [-520.9, -410.5], [-527, -393.6], [-534.4, -374.3], [-538.4, -359]].reverse(), T = { f: .06, fc: TURQ, sill: 0 };
  for (const P of paths(ring)) { const n = Math.max(1, Math.round(P.L / 3.6)), bw = P.L / n, v = (i) => visible(city, P, (i + .5) * bw), rue = P.frame(P.L / 2).n[0] < -.7; K.facade(P, n, [{ h: 1, m: 'uni', c: SABLE }, { h: 2.3, m: 'uni', c: CLAIR, op: (i) => v(i) ? i % 4 == 2 ? { w: 1.5, h: 2.1, y: 0, g: 'uni', gc: TURQ, ...T } : { w: 1.3, h: 1.4, y: .4, ...T } : null }, ...[0, 1, 2].map(() => ({ h: 2.9, m: 'uni', c: CREME, op: (i) => !v(i) ? null : i % 2 ? { w: Math.min(3, bw - .3), h: 2.5, y: .15, d: 1, f: .05, fc: SOMBRE, sill: 0 } : rue ? null : { w: 1.2, h: 1.4, y: .8, ...T } }))]);
    for (let i = 0; i < n; i++) { if (!v(i)) continue; const f = P.frame((i + .5) * bw); if (i % 2) for (let e = 0; e < 3; e++) K.box(f, Math.min(3, bw - .3), .95, .08, 0, 3.4 + e * 2.9, -.02, 'uni', SOMBRE); else if (rue) K.box(f, bw * .96, 8.5, .28, 0, 3.4, .16, 'uni', CREME); if (rue && i % 4 == 2) { K.cyl(f.o[0] - f.n[0] * 1.2, f.o[1] - f.n[1] * 1.2, 1.35, 1.35, 12, 2.6, 'vitre0', [.7, 1, 1], 18); K.cyl(f.o[0] - f.n[0] * 1.2, f.o[1] - f.n[1] * 1.2, 1.6, 1.4, 14.5, .4, 'uni', ARD, 18); } } }
  const r = off(ring, -1.6); K.cap(ring, 12, 'uni', [], GRIS); K.band(ring, 11.8, .3, .1, 'uni', CLAIR); for (const P of paths(r)) K.facade(P, Math.round(P.L / 3), [{ h: 2.3, m: 'uni', c: CLAIR, op: () => ({ w: 1.8, h: 1.7, y: .3, ...T }) }], 12); K.band(r, 14.2, .3, .9, 'uni', ARD); K.cap(off(r, .1), 14.5, 'zinc', [], ARD);
}
function moellons(K, city, ring, s) { // maison de schiste, encadrements de brique
  const T = { fc: BRIQUE, fm: 'uni', f: .2 }; let porte = 0; for (const P of paths(ring)) { const n = Math.max(1, Math.round(P.L / 3)), bw = P.L / n, v = (i) => visible(city, P, (i + .5) * bw), rue = P.frame(P.L / 2).n[0] < -.5; K.facade(P, P.L < 2 ? 0 : n, [{ h: 3.1, m: 'schiste', op: (i) => !v(i) ? null : rue && !porte && (porte = 1) ? { w: 1.05, h: 2.3, y: .1, g: 'porte', ...T } : { w: 1.1, h: 1.5, y: 1, ...T } }, { h: s.H - 3.1, m: 'schiste', op: (i) => v(i) ? { w: 1.05, h: 1.5, y: .7, ...T } : null }]); }
  K.band(ring, s.H - .2, .24, .3, 'uni', CLAIR);
}

// muret et garde-corps entre le passage bas et le boulevard
function muret(city) { for (let i = 1; i < MURET.length; i++) { const a = MURET[i - 1], b = MURET[i], P = new Path([a, b]), K = new Kit(city, ...a), f = P.frame(P.L / 2), n = Math.round(P.L / 2); K.box(f, P.L, .45, .3, 0, 0, 0, 'uni', col('#a9a498')); for (let k = 0; k < n; k++) { const u = P.at(k / n * P.L), v = P.at((k + 1) / n * P.L); K.quad('rail', [[u[0], .45, u[1]], [v[0], .45, v[1]], [v[0], 1.4, v[1]], [u[0], 1.4, u[1]]], [f.n[0], 0, f.n[1]], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1]); } city.addSeg(...a, ...b, 1.4, 1); } }
// mur de clôture en schiste, ouvert là où passe un chemin
function mur(city, pts, h) {
  const roads = city.D.roads.filter((r) => !r.t), cut = (a, b) => { const o = []; for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const p = r.pts[i - 1], q = r.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], ex = q[0] - p[0], ez = q[1] - p[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue; const t = ((p[0] - a[0]) * ez - (p[1] - a[1]) * ex) / den, w = ((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / den; if (t >= -.02 && t <= 1.02 && w >= 0 && w <= 1) o.push([t * Math.hypot(dx, dz), r.w / 2 + 1]); } return o.sort((p, q) => p[0] - q[0]); };
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], P = new Path([a, b]), K = new Kit(city, ...a), f = P.frame(P.L / 2); let s = 0; const bout = (s0, s1) => { if (s1 - s0 < .8) return; const u = P.at(s0), v = P.at(s1), o = (p, d) => [p[0] + f.n[0] * d, p[1] + f.n[1] * d]; for (const [p, q] of [[o(u, .22), o(v, .22)], [o(v, -.22), o(u, -.22)]]) K.wall(new Path([p, q]), 0, s1 - s0, 0, { h, m: 'schiste' }); const m = P.frame((s0 + s1) / 2); K.box(m, s1 - s0 + .1, .14, .62, 0, h, 0, 'granit', [.9, .9, .9]); for (const e of [-1, 1]) K.box(m, .16, h, .46, e * ((s1 - s0) / 2), 0, 0, 'granit', [.85, .85, .85]); city.addSeg(...u, ...v, h); }; for (const [t, w] of cut(a, b)) { bout(s, t - w); s = Math.max(s, t + w); } bout(s, P.L); }
}

// après la chaussée : bâtiments, revêtements, murs
export function chezyBuild(city) {
  for (const b of city.D.b) if (b.cu) b.cu.gen(new Kit(city, (b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2), city, b.r.slice().reverse(), b.cu, b);
  city.layer('_voie', 'asphalt', 4, .055); city.M._voie.color.set('#ffe3c0'); city.layer('_herbe', 'grass', 3, .045);
  city.poly('_herbe', [...side(PISTE, 1.3), ...BERGE.slice().reverse()], [], 5); city.ribbon('_voie', PISTE, 2.6, 5); city.ribbon('_voie', ALLEE, 2.2, 5); city.layer('_beton', 'kerb', 4, .055); city.M._beton.color.set('#c2bdb2'); city.ribbon('_beton', side(PISTE_SUD, .3), 3, 4); muret(city);
  const V = side(line([[-556.7, -322.7], [-559.5, -335], [-560.4, -350], [-559.3, -362.2], [-556.5, -375.3], [-551.7, -388], [-542, -412]]), -4.1); city.ribbon('_herbe', V, 1.7, 5, false); // accotement planté devant les immeubles
  const schiste = new Path([[-385.8, -278.9], [-395, -241.5]].map(([x, z]) => [x - .16, z - .04])); new Kit(city, -390, -260).facade(schiste, 10, [{ h: 6.6, m: 'schiste', op: () => ({ w: 1.3, h: 3.2, y: 1.8, r: .65, d: .14, f: .16, fm: 'uni', fc: BRIQUE, g: 'uni', gc: SOMBRE, sill: 0 }) }, { h: .6, m: 'uni', c: CLAIR }]);
  mur(city, [[-385.4, -279.6], [-381, -300], [-375.2, -320], [-361, -357], [-339, -356.6], [-329.6, -354]], 3.3); mur(city, [[-326, -417.6], [-338.6, -416.8], [-346, -397.6], [-355, -373.2], [-339.4, -369.4]], 3.1); mur(city, [[-310.4, -517], [-312.3, -508.7], [-314.8, -497.2]], 2.9);
}

// mobilier : platanes, haies, lampadaires, bordure de la piste
export function chezyLife(city) {
  const R = rng(1838), S = (c, o = {}) => toon({ color: c, roughness: .8, ...o }), ok = (x, z, r) => !city.inBuilding(x, z) && !city.inWater(x, z) && !city.onRoad(x, z, r), pas = (p, d, fn) => { const P = new Path(p); for (let s = d / 2; s < P.L; s += d) fn(P.frame(s), s); };
  const A = [[], []], T = [], H = [[], []], B = [], L = [], C = []; const plat = (x, z, s) => { const l = [x, 0, z, R() * 6, s]; T.push(l); A[R() < .5 ? 0 : 1].push(l); city.addCirc(x, z, .4); };
  const milieu = PISTE.slice(0, -3).map((p, i) => { let b = null, d = 1e9; for (let k = 1; k < ALLEE.length; k++) { const a = ALLEE[k - 1], c = ALLEE[k], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))), q = [a[0] + dx * t, a[1] + dz * t], e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; b = q; } } return [p[0] * .5 + b[0] * .5, p[1] * .5 + b[1] * .5]; });
  pas(milieu.slice(1), 9.5, ({ o }) => plat(o[0] + R() * .5, o[1] + R() - .5, 1.65 + R() * .4)); // rangée de platanes
  for (const p of city.waterP) for (const r of p) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); for (let d = R(); d < l; d += 1.5) { const x = a[0] + (c[0] - a[0]) * d / l, z = a[1] + (c[1] - a[1]) * d / l; if (berge(city, x, z) != 'haie' || city.onRoad(x, z, 2.5, 1)) continue; const n = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l], s = city.inWater(x + n[0] * .6, z + n[1] * .6) ? -1 : 1, k = .55 + R() * .5; if (R() < .12) continue; H[R() < .5 ? 0 : 1].push([x + n[0] * s * .5, -.15, z + n[1] * s * .5, R() * 6, k]); if (R() < .07 && ok(x + n[0] * s * 1.2, z + n[1] * s * 1.2, 1.3)) plat(x + n[0] * s * 1.2, z + n[1] * s * 1.2, .9 + R() * .5); } }
  const { tronc, crown } = city.arbre; city.inst(tronc, city.M.platane, T, true, 160); city.inst(crown(5, 52, 2.1, 2.3), city.M.leaf0, A[0], true, 160); city.inst(crown(9, 46, 1.9, 2.6), city.M.leaf0, A[1], true, 160); city.inst(crown(12, 26, 1, .8, .9), city.M.leaf0, H[0], true, 160); city.inst(crown(14, 24, .9, 1.1, 1.1), city.M.leaf0, H[1], true, 160);
  const pres = (x, z) => city.D.cross.some((c) => Math.hypot(c[0] - x, c[1] - z) < 6) || city.D.roads.some((r) => !/Chézy|Saint-Cast/.test(r.n) && /ary|resid|living|service|unclass/.test(r.k) && r.pts.some((p, i) => i && city.sd(x, z, { ax: r.pts[i - 1][0], az: r.pts[i - 1][1], bx: p[0], bz: p[1] }) < r.w / 2 + 2));
  const bord = (p, d) => pas(side(p, d), 2, ({ o, t }) => { if (chezyD(city, ...o) > 2.45 && !pres(...o)) B.push([o[0], 0, o[1], Math.atan2(-t[1], t[0]), 1]); }); bord(PISTE, -1.35); bord(PISTE_SUD, -1.4); city.inst(rbox(2.02, .2, .34).translate(0, .12, 0), S(0xb9b4a8), B);
  const lamp = (p, d, e) => pas(side(p, d), e, ({ o, n }) => { if (city.inWater(...o) || city.inBuilding(...o)) return; const s = chezyD(city, o[0] + n[0], o[1] + n[1]) < chezyD(city, ...o) ? 1 : -1; L.push([o[0], 0, o[1], Math.atan2(n[0] * s, n[1] * s), 1]); city.addCirc(...o, .14); }); lamp(PISTE.slice(0, -3), 1.9, 27); lamp(MURET, 0, 27);
  const bras = new THREE.TorusGeometry(1.3, .045, 6, 12, Math.PI * .5).rotateY(-Math.PI / 2).translate(0, 7.2, 1.3); city.inst(mergeGeometries([new THREE.CylinderGeometry(.06, .11, 7.2, 8).translate(0, 3.6, 0), bras, new THREE.CylinderGeometry(.2, .1, .14, 10).translate(0, 8.45, 1.5)]), S(0x7f858a, { metalness: .5, roughness: .5 }), L); city.inst(new THREE.CylinderGeometry(.17, .17, .05, 10).translate(0, 8.36, 1.5), city.M.lamp, L, false); city.lamps.push(...L);
  pas(side(line([[-556.7, -322.7], [-559.5, -335], [-560.4, -350], [-559.3, -362.2], [-556.5, -375.3], [-551.7, -388], [-542, -412]]), -4.3), 4.5, ({ o }) => { C.push([o[0], 0, o[1], R(), 1]); }); city.inst(rbox(.28, .45, .28).translate(0, .22, 0), S(0x9c968a), C);
}
