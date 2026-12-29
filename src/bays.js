// Dessin d'une travée de façade, en pixels (256 px = une travée). La même description sert à peindre
// la texture vue de loin (textures.js) et à construire le relief vu de près (relief.js).
export const INK = 'rgba(104,58,62,.3)', ROOF = 1.32;
export const SHOPS = [['BOULANGERIE', '#e2543f', '#8f2a24'], ['CRÊPERIE', '#2f7fd0', '#1d4c8a'], ['LIBRAIRIE', '#2fa06a', '#1d6a48'], ['CAFÉ DU COIN', '#f0912c', '#a4541c'], ['DISQUES', '#7a4fc0', '#472b80'], ['FROMAGERIE', '#f2b92c', '#a8701a'], ['BAR', '#d8416e', '#8a2048'], ['FLEURS', '#3fb3a4', '#1f7168']];
const K = (h, k) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };
const r = (x, y, w, h, d, c, z = 0) => ({ x, y, w, h, d, c, z }), l = (x, y, x2, y2, w, d, c) => ({ x, y, x2, y2, w, d, c, z: 0 }), o = (x, y, R, d, c) => ({ x, y, r: R, d, c });
const BOIS = ['#d9574a', '#8a5238', '#3f97ae', '#eba24a'], VOLET = ['#52b3a4', '#7f9be0'];

// fenêtre : encadrement et appui saillants, volets, balcon ou jardinière en option
function win(cx, y, w, h, q = {}) {
  const x = cx - w / 2, b = q.b ?? 15, s = q.st || '#fff3d2', p = [{ g: [x, y, w, h, 2, q.ny || 3], lit: q.lit, f: q.f }];
  p.push(r(x - b, y, b, h, .13, s), r(x + w, y, b, h, .13, s), r(x - b - 3, y - b * 1.4, w + b * 2 + 6, b * 1.4, .17, s), r(x - b - 9, y + h, w + b * 2 + 18, 15, .27, K(s, .94)));
  if (q.key) p.push(r(cx - 11, y - b * 2.1, 22, b * 2.3, .24, K(s, .95)));
  if (q.volet) for (const e of [-1, 1]) { const vw = w * .46, vx = e < 0 ? x - b - vw - 2 : x + w + b + 2; p.push(r(vx, y - 3, vw, h + 6, .08, q.volet)); for (let k = 0; k < 4; k++) p.push(r(vx + 6, y + 10 + k * (h - 8) / 4, vw - 12, (h - 8) / 4 - 14, .12, K(q.volet, 1.18))); }
  if (q.fleurs) { p.push(r(x - 6, y + h - 14, w + 12, 24, .42, '#b5562f', .14)); for (let k = 0; k < 6; k++) p.push(o(x + 4 + k * (w - 8) / 5, y + h - 21 - (k % 2) * 6, 11, .3, ['#ff5d73', '#ffd23f', '#5dbb46'][k % 3])); }
  if (q.balcon) { const X = x - b - 12, W = w + b * 2 + 24, Y = y + h - 78; p.push(r(X - 4, y + h - 2, W + 8, 17, .72, K(s, .96)), r(X, Y, W, 8, .07, '#2c4160', .6), r(X, y + h - 14, W, 6, .06, '#2c4160', .6)); for (let k = 0; k <= 8; k++) p.push(r(X + k * (W - 6) / 8, Y + 6, 6, 74, .05, '#2c4160', .6)); for (const e of [0, W - 7]) p.push(r(X + e, Y, 7, 8, .6, '#2c4160')); for (const e of [14, W - 34]) p.push(r(X + e, y + h + 15, 20, 26, .45, K(s, .85))); }
  return p;
}
const eclats = (c, list) => list.map(([x, y, w, h]) => r(x, y, w, h, .07, c)); // pierres ou briques qui dépassent

export function bay(kind, i, j) {
  const n = +kind.slice(-1), k = kind.replace(/\d$/, '');
  if (k == 'timber') {
    const c = BOIS[n], L = K(c, 1.12), v = (i + j) % 3, p = [...win(128, 74, 104, 150, { b: 9, st: L, ny: 3, fleurs: v == 1, lit: .55 })]; // pans de bois
    p.push(r(0, 0, 256, 26, .24, c), r(0, 318, 256, 23, .19, c), r(18, 26, 21, 292, .15, L), r(217, 26, 21, 292, .15, L), r(39, 250, 178, 15, .11, c), r(39, 42, 178, 12, .11, c));
    if (v == 0) p.push(l(39, 316, 82, 266, 15, .09, L), l(217, 316, 174, 266, 15, .09, L), r(120, 265, 16, 53, .09, L)); if (v == 1) p.push(l(42, 312, 214, 268, 14, .08, L), l(214, 312, 42, 268, 14, .1, L)); if (v == 2) for (const x of [66, 96, 146, 176]) p.push(r(x, 265, 14, 53, .09, L));
    for (const x of [18, 82, 146, 217]) p.push(r(x, 322, 21, 19, .38, K(c, .8))); return { id: v, parts: p };
  }
  if (k == 'stone') { const b = j == 1 || i % 4 == 2 ? 1 : 0; return { id: b, parts: [r(0, 0, 256, 20, .16, '#fff0c8'), ...win(128, 76, 100, 214, { key: 1, b: 17, ny: 4, balcon: b, st: '#fff3d2' }), ...eclats('#ecd193', [[4, 60, 42, 28], [214, 128, 40, 28], [2, 226, 34, 28], [220, 286, 34, 26]])] }; }
  if (k == 'plaster') { const v = (i + j * 2) % 4; return { id: v, parts: [r(0, 0, 256, 13, .1, '#ffdf9f'), ...win(128, 88, 92, 180, { volet: v == 3 ? null : VOLET[n], fleurs: v == 1, key: v == 3, b: v == 3 ? 18 : 12 }), ...(v == 2 ? eclats('#d9683f', [[2, 294, 32, 15], [38, 294, 32, 15], [18, 312, 32, 15], [54, 312, 32, 15], [2, 276, 30, 15]]) : v == 3 ? eclats('#d9683f', [[206, 34, 32, 15], [190, 52, 32, 15], [226, 52, 26, 15], [208, 70, 32, 15]]) : [])] }; }
  if (k == 'brick') { const b = j == 1 ? 1 : 0; return { id: b, parts: [r(0, 0, 256, 22, .17, '#ffe6ab'), ...win(128, 84, 102, 196, { key: 1, b: 18, st: '#ffe6ab', ny: 3, balcon: b }), ...eclats('#ee7f52', [[8, 70, 38, 17], [30, 91, 38, 17], [206, 196, 38, 17], [188, 217, 38, 17], [212, 238, 38, 17], [6, 290, 38, 17]])] }; }
  if (k == 'modern') { const b = (i + j) % 2, c = ['#ff9a4d', '#4fb7c9'][j % 2]; return { id: b + ' ' + j % 2, parts: [r(0, 0, 256, 34, .22, '#cfcbdc'), { g: [34, 92, 188, 168, 2, 1], f: '#fff' }, r(22, 78, 212, 14, .16, '#fff'), r(22, 92, 12, 168, .16, '#fff'), r(222, 92, 12, 168, .16, '#fff'), r(22, 260, 212, 14, .24, '#fff'), ...(b ? [r(14, 196, 228, 92, .1, c, .85), r(14, 288, 228, 14, .95, '#cfcbdc'), r(14, 196, 9, 92, .85, c), r(233, 196, 9, 92, .85, c)] : [])] }; }
  if (k == 'g_modern') return { id: 0, parts: [r(0, 0, 256, 40, .3, '#8f8ba6'), { g: [16, 70, 224, 380, 2, 1], f: '#fff' }, r(-8, 40, 24, 472, .28, '#d9d6e6'), r(240, 40, 24, 472, .28, '#d9d6e6'), r(16, 450, 224, 62, .2, '#8f8ba6')] };
  if (k == 'g_stone') {
    const c = ['#c4b49c', '#dcc394'][n], s = '#fff0cd', p = [r(0, 0, 256, 28, .22, s), r(0, 462, 256, 50, .15, K(c, .88))];
    if (i == 1) { const d = ['#c8402f', '#2a8c86'][n]; p.push(r(66, 100, 124, 412, .02, d), { g: [76, 110, 104, 62, 3, 1], f: '#fff6e2', lit: 1 }, r(44, 84, 22, 428, .2, s), r(190, 84, 22, 428, .2, s), r(36, 58, 184, 30, .3, s), r(116, 48, 24, 46, .36, K(s, .93)), r(60, 494, 136, 18, .5, K(c, 1.05))); for (const x of [78, 134]) for (const y of [186, 332]) p.push(r(x, y, 44, 128, .07, K(d, 1.22))); p.push(o(124, 330, 7, .1, '#ffd23f')); }
    else p.push(...win(128, 136, 102, 240, { b: 19, key: 1, st: s, ny: 4 }), ...eclats(K(c, 1.1), [[4, 60, 58, 40], [196, 108, 56, 40], [2, 250, 48, 40], [208, 330, 46, 40], [70, 412, 74, 40]])); return { id: i == 1 ? 1 : 0, parts: p };
  }
  if (k == 'g_shop') {
    const [, c, w] = SHOPS[i], p = [r(0, 0, 512, 16, .34, c), r(0, 16, 14, 496, .24, c), r(498, 16, 14, 496, .24, c), r(14, 108, 484, 12, .16, c)];
    for (const x of [40, 322]) p.push({ g: [x, 140, 150, 296, 1, 1], f: c, lit: 1 }, r(x - 12, 128, 12, 330, .15, c), r(x + 150, 128, 12, 330, .15, c), r(x - 14, 436, 178, 18, .3, K(c, 1.15)), r(x - 6, 458, 162, 54, .12, w)); p.push(r(212, 128, 88, 384, .02, w), { g: [226, 146, 60, 220, 1, 2], f: c, lit: 1 }, r(226, 386, 60, 100, .07, c), o(292, 340, 7, .12, '#ffd23f'), { awn: [18, 118, 476, 1.25], x: 18, y: 118, w: 476, h: 34, d: 0, c }); return { id: i, parts: p };
  }
  if (k == 'grand') { const c = '#fff1cc', p = [r(0, 0, 256, 34, .4, c), r(0, 34, 256, 16, .22, '#eed39a'), { g: [70, 124, 116, 318, 2, 4], arc: 58 }]; for (const x of [-22, 234]) p.push(r(x, 72, 44, 440, .3, c), r(x - 7, 50, 58, 24, .42, c), r(x - 7, 486, 58, 26, .42, c)); p.push(r(50, 176, 20, 266, .18, c), r(186, 176, 20, 266, .18, c), l(56, 184, 80, 122, 20, .18, c), l(78, 126, 130, 106, 20, .19, c), l(126, 106, 178, 126, 20, .18, c), l(176, 122, 200, 184, 20, .19, c), r(116, 88, 24, 40, .3, c), r(56, 442, 144, 18, .4, c)); for (let q = 0; q < 6; q++) p.push(r(64 + q * 23, 392, 12, 50, .14, c, .18)); p.push(r(58, 380, 140, 13, .22, c, .14)); return { id: 0, parts: p }; }
  if (k == 'church') { const c = '#e6d8be', p = [r(0, 0, 512, 40, .5, c), r(-34, 60, 68, 964, .85, c), r(-44, 640, 88, 384, 1.15, '#d6c6aa'), r(478, 60, 68, 964, .85, c), r(468, 640, 88, 384, 1.15, '#d6c6aa'), r(162, 330, 26, 470, .28, c), r(324, 330, 26, 470, .28, c), l(175, 336, 200, 200, 26, .28, c), l(196, 214, 262, 126, 26, .29, c), l(250, 126, 316, 214, 26, .28, c), l(312, 200, 337, 336, 26, .29, c), r(150, 800, 212, 30, .5, c)]; return { id: 0, parts: p }; }
  return { id: 0, parts: [] };
}
