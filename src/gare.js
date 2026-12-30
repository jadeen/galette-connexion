// Gare de Rennes, trains à quai et Roazhon Park.
import * as THREE from 'three';
import { mk, tex, toon } from './textures.js';
import { Kit, Path, paths, off, col } from './places.js';
import { emprise } from './metro.js';

const BLANC = col('#f6f1e8'), GRIS = col('#aab4bf'), SOMBRE = col('#3a3f4c'), ROUGE = col('#d4202c'), NOIR = col('#26242c'), HERBE = col('#fff');
// stade : centre, axe long u et axe court v
const ST = { x: -2443, z: 425.5, u: [.936, -.3515], v: [.3515, .936] };
const loc = (x, z) => [(x - ST.x) * ST.u[0] + (z - ST.z) * ST.u[1], (x - ST.x) * ST.v[0] + (z - ST.z) * ST.v[1]], glo = (a, b) => [ST.x + ST.u[0] * a + ST.v[0] * b, ST.z + ST.u[1] * a + ST.v[1] * b];

// au passage de chaque bâtiment : la gare est faite main, le stade remplace ses tribunes
export function marque(b) {
  const x = b.r.reduce((a, p) => a + p[0], 0) / b.r.length, z = b.r.reduce((a, p) => a + p[1], 0) / b.r.length;
  if (b.n == 'Rennes' && Math.hypot(x - 565, z - 900) < 60) { b.cu = { H: 13, rise: null, gare: 1 }; b.n = 'Gare de Rennes'; return; }
  if (emprise(x, z)) { b.cu = { open: true, nu: true, H: 0 }; return; } const [u, v] = loc(x, z); if (Math.abs(u) < 98 && Math.abs(v) < 80 && (/^Tribune /.test(b.n || '') || b.o.length > 90 || Math.abs(u) < 88 && Math.abs(v) < 70)) b.cu = { open: true, nu: true, H: 0 };
}

const enseigne = (city, txt, fond, encre, w, h, f, y, o) => { const c = mk(1024, 1024 * h / w), g = c.getContext('2d'); if (fond) { g.fillStyle = fond; g.fillRect(0, 0, c.width, c.height); } g.fillStyle = encre; g.font = `900 ${c.height * .66}px Figtree,Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 512, c.height * .54, 980); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon({ map: tex(c), transparent: !fond, roughness: .7 })); m.position.set(f.o[0] + f.n[0] * o, y, f.o[1] + f.n[1] * o); m.rotation.y = Math.atan2(f.n[0], f.n[1]); m.receiveShadow = true; city.mailles(m); };

function gare(city) {
  const b = city.D.b.find((q) => q.cu?.gare); if (!b) return; const ring = b.r.slice().reverse(), K = new Kit(city, 565, 900), P0 = paths(ring);
  for (const P of P0) {
    const n = P.L < 4 ? 0 : Math.max(1, Math.round(P.L / 5.2)); K.facade(P, n, [{ h: 4.6, m: 'uni', c: BLANC, op: () => ({ w: 3.7, h: 3.9, y: .1, fm: 'uni', fc: GRIS, f: .14, sill: 0, g: 'verriere' }) }]); K.wall(P, 0, P.L, 4.6, { h: .5, m: 'uni', c: GRIS }); K.wall(P, 0, P.L, 5.1, { h: 6.6, m: 'verriere' }); K.wall(P, 0, P.L, 11.7, { h: 1.3, m: 'uni', c: BLANC });
    for (let i = 0; i <= n && n; i++) { const f = P.frame(i * P.L / n); K.box(f, .3, 11.7, .5, 0, 0, .2, 'uni', BLANC); }
  }
  // toit blanc bombé, comme une dune
  K.band(ring, 12.8, .5, 2.6, 'uni', BLANC); let r = ring, y = 13.3, prev = off(ring, 2.6); for (const [d, h] of [[-3, 15.2], [-7, 16.6], [-10.5, 17.2]]) { r = off(ring, d); K.slope(prev, y, r, h, 'uni', BLANC, 6); prev = r; y = h; } K.cap(prev, y, 'uni', [], BLANC); b.top = 17;
  const N = P0.filter((P) => P.frame(P.L / 2).n[1] < -.5).sort((a, c) => c.L - a.L)[0]; if (N) enseigne(city, 'GARE DE RENNES', '#fffaf0', '#c8202c', 27, 3, N.frame(N.L * .5), 9.2, 1.1);
}

// rame à quai : posée sur la voie la plus proche d'un point
function train(city, x, z, n, [corps, bande, nez]) {
  let best = null, bd = 60; const LV = 23.5; for (const r of city.voies) { const P = new Path(r); if (P.L < n * LV + 6 || P.pris) continue; for (let s = n * LV / 2 + 2; s < P.L - n * LV / 2 - 2; s += 6) { const q = P.at(s), d = Math.hypot(q[0] - x, q[1] - z); if (d < bd && !r.pris) { bd = d; best = [P, s, r]; } } } if (!best) return; const [P, s0, r] = best; r.pris = 1;
  for (let i = 0; i < n; i++) {
    const a = P.at(s0 + (i - n / 2) * LV), b = P.at(s0 + (i + 1 - n / 2) * LV - .5), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], f = { o: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t, n: [-t[1], t[0]] }, K = new Kit(city, ...f.o), bout = i == 0 ? -1 : i == n - 1 ? 1 : 0;
    K.box(f, l - (bout ? 2.6 : 0), 2.9, 2.9, bout * -1.3, .75, 0, 'uni', corps); K.box(f, l - 1.2 - (bout ? 2.6 : 0), .95, 2.96, bout * -1.3, 2.05, 0, 'uni', SOMBRE); K.box(f, l - (bout ? 2.6 : 0), .4, 2.97, bout * -1.3, 1.05, 0, 'uni', bande); K.box(f, l - 3, .35, 2.2, 0, 3.6, 0, 'uni', GRIS); for (const u of [-.32, .32]) { K.box(f, 1.3, 2.1, 3, u * l, .95, 0, 'uni', bande); K.box(f, 3, .7, 2.2, u * l * 1.1, .1, 0, 'uni', NOIR); }
    if (bout) { const g = new THREE.SphereGeometry(1, 16, 10, 0, 6.2832, 0, Math.PI / 2 * 1.25).scale(3.4, 2.7, 1.45); g.rotateY(Math.atan2(f.n[0], f.n[1])).translate(f.o[0] + t[0] * bout * (l / 2 - 2.9), .95, f.o[1] + t[1] * bout * (l / 2 - 2.9)); K.put('uni', g, nez); }
    for (const s of [-1.45, 1.45]) city.addSeg(a[0] + f.n[0] * s, a[1] + f.n[1] * s, b[0] + f.n[0] * s, b[1] + f.n[1] * s, 3.6); if (bout) { const e = bout < 0 ? a : b; city.addSeg(e[0] + f.n[0] * 1.45, e[1] + f.n[1] * 1.45, e[0] - f.n[0] * 1.45, e[1] - f.n[1] * 1.45, 3.6); }
  }
}

function stade(city) {
  const K = new Kit(city, ST.x, ST.z), Rg = 13;
  // une tribune : milieu du premier rang, direction vers l'extérieur, longueur
  const tribune = (c, d, L, prof, haut, nom) => {
    const t = [-d[1], d[0]], f = { o: c, t, n: d }, q = (u, o) => [c[0] + t[0] * u + d[0] * o, c[1] + t[1] * u + d[1] * o];
    for (let i = 0; i < Rg; i++) { const p = prof / Rg, h = 1.1 + (haut - 1.1) * i / (Rg - 1), nb = 5; for (let k = 0; k < nb; k++) { const w = L / nb, u = -L / 2 + (k + .5) * w, rouge = (k + (i > 6 ? 1 : 0)) % 2; K.box(f, w - 1.1, h, p + .02, u, 0, (i + .5) * p, 'uni', i % 2 ? (rouge ? ROUGE : NOIR) : (rouge ? ROUGE : NOIR).map((v) => v * .78)); } K.box(f, L, h - .28, p, 0, 0, (i + .5) * p, 'uni', GRIS); }
    const dos = { o: q(0, prof), t: [-t[0], -t[1]], n: d }; K.box({ o: q(0, prof), t, n: d }, L + .6, haut + 7, .5, 0, 0, .3, 'uni', BLANC); K.box({ o: q(0, prof), t, n: d }, L + .8, 1.6, .7, 0, 3.4, .35, 'uni', ROUGE);
    for (let i = 0; i <= 8; i++) { const u = -L / 2 + i * L / 8; K.box({ o: q(u, prof), t, n: d }, .7, haut + 9.5, 1, 0, 0, .7, 'uni', GRIS); K.beam([...ins(q(u, prof + .6), haut + 9.4)], [...ins(q(u, 1.5), haut + 6.9)], .35, .6, GRIS); }
    const A = q(-L / 2 - 1, prof + 1.2), B = q(L / 2 + 1, prof + 1.2), C = q(L / 2 + 1, .5), D = q(-L / 2 - 1, .5), y0 = haut + 8.6, y1 = haut + 6.6; for (const [e, nn, cc] of [[.35, 1, BLANC], [0, -1, GRIS]]) K.quad('uni', [[A[0], y0 + e, A[1]], [B[0], y0 + e, B[1]], [C[0], y1 + e, C[1]], [D[0], y1 + e, D[1]]], [0, nn, 0], [[0, 0], [L / 4, 0], [L / 4, prof / 4], [0, prof / 4]], cc); K.box(f, L + 2, 1, .3, 0, y1 - .4, .5, 'uni', ROUGE);
    K.solid([q(-L / 2, 0), q(L / 2, 0), q(L / 2, prof + .8), q(-L / 2, prof + .8)], haut + 7); if (nom) enseigne(city, nom, '#c8202c', '#fff6ea', 34, 3.4, { o: q(0, prof), n: d }, haut + 3.4, 1.35);
  };
  const ins = (p, y) => [p[0], y, p[1]], neg = (a) => a.map((v) => -v);
  tribune(glo(0, 38.5), ST.v, 106, 21, 13, 'ROAZHON PARK'); tribune(glo(0, -38.5), neg(ST.v), 106, 21, 13, 'ROAZHON PARK'); tribune(glo(59, 0), ST.u, 66, 21, 12, 'STADE RENNAIS'); tribune(glo(-59, 0), neg(ST.u), 66, 21, 12, 'STADE RENNAIS');
  // terrain, lignes et buts
  const X = 52, Z = 33.5, m = (p) => city.ribbon('_mark', p.map((q) => glo(...q)), .16, 1, false), tour = (a, b, c, d) => m([[a, b], [c, b], [c, d], [a, d], [a, b]]), rond = (cx, r, a0, a1) => m(Array.from({ length: 33 }, (_, i) => { const a = a0 + (a1 - a0) * i / 32; return [cx + Math.cos(a) * r, Math.sin(a) * r]; }));
  city.layer('_gazon', 'grass', 4, .045); city.layer('_gazon2', 'grass', 4, .046); city.M._gazon2.color.set('#c4dfb4'); for (let i = 0; i < 12; i++) { const u = -58 + i * 116 / 12, w = u + 116 / 12; city.poly(i % 2 ? '_gazon' : '_gazon2', [[u, -38], [w, -38], [w, 38], [u, 38]].map((q) => glo(...q)), [], 5); } tour(-X, -Z, X, Z); m([[0, -Z], [0, Z]]); rond(0, 9.15, 0, Math.PI * 2);
  for (const s of [-1, 1]) { tour(s * X, -20.2, s * (X - 16.5), 20.2); tour(s * X, -9.2, s * (X - 5.5), 9.2); const a = Math.acos(5.5 / 9.15); rond(s * (X - 11), 9.15, s > 0 ? Math.PI - a : -a, s > 0 ? Math.PI + a : a); const p = (v, y, d = 0) => ins(glo(s * (X + d), v), y); for (const v of [-3.66, 3.66]) { K.beam(p(v, 0), p(v, 2.44), .12, .12, HERBE); K.beam(p(v, 2.44), p(v, 0, 2), .05, .05, HERBE); city.addCirc(...glo(s * X, v), .12); } K.beam(p(-3.66, 2.44), p(3.66, 2.44), .12, .12, HERBE); }
}

export function gareEtStade(city) {
  city.sansJardin.push(Object.assign([[-92, -72], [92, -72], [92, 72], [-92, 72]].map((q) => glo(...q)), { x0: ST.x - 120, x1: ST.x + 120, z0: ST.z - 120, z1: ST.z + 120 }));
  gare(city); stade(city); const TER = [BLANC, col('#2f7fd0'), col('#2f7fd0')], TGV = [col('#e9edf2'), col('#7d2a62'), col('#dfe5ec')];
  train(city, 400, 925, 5, TGV); train(city, 330, 905, 3, TER); train(city, 820, 850, 4, TER); train(city, 900, 830, 3, TGV);
}
