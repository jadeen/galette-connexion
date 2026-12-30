// Le métro est bâti pour de bon sous la ville : ici, les escaliers, paliers et couloirs entre chaque bouche et sa salle des billets.
// Un accès est une suite de formes en plan, en coordonnées de la ville : rectangles (escalier, couloir, seuil) et ronds (paliers d'angle).
import * as THREE from 'three';
import { TR, marche, surface } from './tranchee.js';
export const FOND = -9.27, SALLE = -4.47, SOR = 9.4, RA = 2.2, HP = 2.7, LE = 1.15, LC = 1.4, PEN = -SALLE / 9.5; // rail, salle, longueur de l'escalier, rayon des paliers, hauteurs et demi-largeurs, pente
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const ROND = 1, RECT = 0;
const rect = (o, d, l0, l1, w0, w1, y, plaf) => ({ t: RECT, o, d, l0, l1, w0, w1, y, plaf }), rond = (o, y) => ({ t: ROND, o, R: RA, y: () => y, plaf: HP });
export const rep = (f, x, z) => { const a = x - f.o[0], b = z - f.o[1]; return [a * f.d[0] + b * f.d[1], a * f.d[1] - b * f.d[0]]; }; // l le long, w en travers
export const marge = (f, x, z) => { if (f.t) return f.R - Math.hypot(x - f.o[0], z - f.o[1]); const [l, w] = rep(f, x, z); return Math.min(l - f.l0, f.l1 - l, w - f.w0, f.w1 - w); };
export const solDe = (f, x, z) => f.t ? f.y() : f.y(rep(f, x, z)[0]);
// escalier de rue : l = 2,5 en haut, sur le trottoir
export const yEsc = (l) => clamp((l - 2.5) * PEN, SALLE, 0);
export const escalierRue = (p) => rect([p.x, p.z], [Math.sin(p.yaw), Math.cos(p.yaw)], -SOR, 4, -LE, LE, yEsc, 99);
// suite de paliers et de couloirs ; ya, yb : niveau au début et à la fin
export function chaine(pts, ya, yb) {
  const F = pts.map((p) => rond(p, 0)), ar = Math.sqrt(RA * RA - LC * LC), al = ya == yb ? ar : RA, S = []; let tot = 0; const lon = pts.slice(1).map((p, i) => { const l = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); tot += l - 2 * al; return l; }); let y = ya; F[0].y = () => ya;
  lon.forEach((L, i) => { const a = pts[i], b = pts[i + 1], y0 = y, y1 = y = lerp(ya, yb, 0) + (yb - ya) * (lon.slice(0, i + 1).reduce((s, l) => s + l - 2 * al, 0) / tot); F[i + 1].y = () => y1; const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], f = rect(a, d, 0, L, -LC, LC, (l) => lerp(y0, y1, clamp((l - al) / (L - 2 * al), 0, 1)), HP); S.push(f); if (ya != yb) { f.court = [RA, L - RA]; S.push({ ...rect(a, d, 0, RA, -LC, LC, () => y0, HP), court: [ar, RA] }, { ...rect(a, d, L - RA, L, -LC, LC, () => y1, HP), court: [L - RA, L - ar] }); } /* bout de couloir plat jusqu'au bord du palier */ }); return [F, S];
}
// seuil entre la salle et le premier palier : B centre du palier, h direction vers la salle
export const seuil = (B, h, y) => rect(B, h, 0, 4.4, -LC, LC, () => y, HP);
// accès de République : la fosse, la porte vitrée, le vestibule jusqu'à la salle ; s = 1 à l'ouest
export function accesFosse(s, D) { const o = [TR.x[s > 0 ? 0 : 1], TR.z], d = [-s, 0], W = (a, b) => s > 0 ? [a, b] : [-b, -a]; const f = (l0, l1, a, b, y, p) => { const [w0, w1] = W(a, b); return rect(o, d, l0, l1, w0, w1, y, p); }; return [f(.12, TR.L + 4, TR.l0, TR.hw, (l) => marche(l) + SALLE, 99), f(-1, 1.2, -1.55, 1.55, () => SALLE, 2.3), f(-D - 1, -.1, -TR.hw, TR.hw, () => SALLE, 3.3)]; }
export const videFosse = (s, x, y, z) => { const d = -s * (x - TR.x[s > 0 ? 0 : 1]), l = z - TR.z; if (d < 0 || d > TR.L) return y > .25 && Math.abs(d) < 40; if (Math.abs(l) > TR.hw - .2) return y > .25; return y > surface(l, d) + SALLE + .35 && (d > .35 || y < SALLE + 2.8 || y > .25); };

// ---------- formes ----------
// face de quatre points, tournée vers « dedans » ; m : couleur ou matière (4 m par dalle)
export function face(B, col, m, Q, dedans) {
  const v = Q.map((p) => new THREE.Vector3(...p)), n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])), t = dedans && n.dot(new THREE.Vector3(...dedans).sub(v[0])) < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], P = [], U = [], L = v[0].distanceTo(v[1]), plan = Math.abs(n.y) > n.length() * .5;
  for (const i of t) { P.push(v[i].x, v[i].y, v[i].z); U.push(...plan ? [v[i].x / 4, v[i].z / 4] : [(i == 1 || i == 2 ? L : 0) / 4, v[i].y / 4]); } const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
  if (typeof m == 'string') B.p.push(col(g, m)); else if (m.isMaterial) { if (!B.t.has(m)) B.t.set(m, []); B.t.get(m).push(g); } else m.lot.push(col(g, m.c));
}
// couloirs et paliers ; o : origine, trous : directions ouvertes de chaque palier [cap, demi-largeur]
export function batitCouloirs(B, col, o, ronds, bandes, ouvertures, mur, sol, accent) {
  const X = (x) => x - o[0], Z = (z) => z - o[1], E = { lot: B.e, c: '#fff1d8' }, T = { lot: B.l, c: accent }, PL = '#d6d2ca';
  const pan = (a, b, ya, yb, dd) => { const A = [X(a[0]), Z(a[1])], C = [X(b[0]), Z(b[1])], D = [X(dd[0]), (ya + yb) / 2 + 1, Z(dd[1])], q = (u, v, m) => face(B, col, m, [[A[0], ya + u, A[1]], [C[0], yb + u, C[1]], [C[0], yb + v, C[1]], [A[0], ya + v, A[1]]], D); q(0, HP, mur); const k = Math.hypot(D[0] - A[0], D[2] - A[1]), dx = (D[0] - A[0]) / k * .02, dz = (D[2] - A[1]) / k * .02, r = (u, v, m) => face(B, col, m, [[A[0] + dx, ya + u, A[1] + dz], [C[0] + dx, yb + u, C[1] + dz], [C[0] + dx, yb + v, C[1] + dz], [A[0] + dx, ya + v, A[1] + dz]], D); r(.95, 1.07, T); r(0, .12, '#7b7770'); };
  ronds.forEach((f, i) => { const y = f.y(), c = [X(f.o[0]), Z(f.o[1])], ou = ouvertures[i].map(([h, w]) => [h, Math.asin(w / RA)]), N = 48, pt = (a, r = RA) => [f.o[0] + Math.sin(a) * r, f.o[1] + Math.cos(a) * r]; for (let k = 0; k < N; k++) { const a = pt(k / N * 6.2832), b = pt((k + 1) / N * 6.2832); face(B, col, sol, [[c[0], y, c[1]], [X(a[0]), y, Z(a[1])], [X(b[0]), y, Z(b[1])], [c[0], y, c[1]]], [c[0], y + 1, c[1]]); face(B, col, PL, [[c[0], y + HP, c[1]], [X(a[0]), y + HP, Z(a[1])], [X(b[0]), y + HP, Z(b[1])], [c[0], y + HP, c[1]]], [c[0], y + 1, c[1]]); }
    const J = ou.map(([h, a]) => [((h - a) % 6.28319 + 6.28319) % 6.28319, 2 * a]).sort((a, b) => a[0] - b[0]); J.forEach(([a, w], k) => { const de = a + w, vers = k + 1 < J.length ? J[k + 1][0] : J[0][0] + 6.28319, n = Math.max(1, Math.ceil((vers - de) / .22)); if (vers - de > .01) for (let j = 0; j < n; j++) pan(pt(lerp(de, vers, j / n)), pt(lerp(de, vers, (j + 1) / n)), y, y, f.o); });
    for (let k = 0; k < 20; k++) { const a = k / 20 * 6.2832, b = (k + 1) / 20 * 6.2832, p = (t, r) => { const q = pt(t, r); return [X(q[0]), y + HP - .03, Z(q[1])]; }; face(B, col, E, [p(a, 1), p(b, 1), p(b, 1.14), p(a, 1.14)], [c[0], y + 1, c[1]]); } });
  for (const f of bandes) { const { d } = f, W = f.w1, al = Math.sqrt(RA * RA - W * W), a = f.court ? f.court[0] : al, b = f.court ? f.court[1] : f.l1 - al, P = (l, w, y = 0) => [f.o[0] + d[0] * l + d[1] * w, y, f.o[1] + d[1] * l - d[0] * w], R = (p) => [X(p[0]), p[1], Z(p[2])], ya = f.y(a), yb = f.y(b), n = Math.max(1, Math.round((b - a) / 4)), pente = Math.abs(yb - ya) > .1, D = R(P((a + b) / 2, 0, (ya + yb) / 2 + 1.2));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const p = P(lerp(a, b, i / n), s * W), q = P(lerp(a, b, (i + 1) / n), s * W), m = P(lerp(a, b, (i + .5) / n), 0); pan([p[0], p[2]], [q[0], q[2]], lerp(ya, yb, i / n), lerp(ya, yb, (i + 1) / n), [m[0], m[2]]); }
    face(B, col, PL, [R(P(a, -W, ya + HP)), R(P(b, -W, yb + HP)), R(P(b, W, yb + HP)), R(P(a, W, ya + HP))], D); if (!pente) face(B, col, sol, [R(P(a, -W, ya)), R(P(b, -W, yb)), R(P(b, W, yb)), R(P(a, W, ya))], R(P((a + b) / 2, 0, ya + 1)));
    else { const k = Math.round(Math.abs(yb - ya) / .17); for (let i = 0; i < k; i++) { const l0 = lerp(a, b, i / k), l1 = lerp(a, b, (i + 1) / k), y = lerp(ya, yb, (yb > ya ? i + 1 : i) / k), y2 = lerp(ya, yb, (yb > ya ? i : i + 1) / k), c = i % 2 ? '#cdc9c0' : '#bfbab0', H = R(P((l0 + l1) / 2, 0, y + 1)), nez = yb > ya ? l0 : l1; face(B, col, c, [R(P(l0, -W, y)), R(P(l1, -W, y)), R(P(l1, W, y)), R(P(l0, W, y))], H); face(B, col, '#a8a39a', [R(P(nez, -W, y2)), R(P(nez, W, y2)), R(P(nez, W, y)), R(P(nez, -W, y))], R(P(yb > ya ? l0 - 1 : l1 + 1, 0, y2 + .05))); } for (const s of [-1, 1]) face(B, col, { lot: B.l, c: '#e2e5e7' }, [R(P(a, s * (W - .08), ya + .9)), R(P(b, s * (W - .08), yb + .9)), R(P(b, s * (W - .08), yb + .97)), R(P(a, s * (W - .08), ya + .97))], D); }
    for (let i = 0; i < n; i++) { const l0 = lerp(a, b, (i + .25) / n), l1 = lerp(a, b, (i + .75) / n), h = (l) => lerp(ya, yb, (l - a) / (b - a)) + HP - .03; face(B, col, E, [R(P(l0, -.09, h(l0))), R(P(l1, -.09, h(l1))), R(P(l1, .09, h(l1))), R(P(l0, .09, h(l0)))], D); } }
}
