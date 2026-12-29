// Toutes les textures sont dessinées par le jeu, façon film d'animation : couleurs peintes, joints doux et matière légère.
import * as THREE from 'three';
import { PETIT } from './qualite.js';
import { bay, SHOPS, ROOF, INK } from './bays.js';

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
function tex(c, srgb = true) { if (PETIT && c.width >= 512) { const d = mk(c.width / 2, c.height / 2); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); c = d; } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = PETIT ? 2 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }

// Lumière enveloppante : le bord de l'ombre est doux et tire vers le corail, avec un liseré clair sur les contours
{ const C = THREE.ShaderChunk, a = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', k = 'lights_physical_pars_fragment', i = C[k].lastIndexOf(a); if (i < 0) console.warn('éclairage doux indisponible');
  else { let e = C[k].slice(i).replace(a, 'float rawNL = dot( geometryNormal, directLight.direction ), dotNL = saturate( ( rawNL + .28 ) / 1.28 );\n\tvec3 doux = mix( vec3( 1.12, .8, .78 ), vec3( 1. ), smoothstep( 0., .5, dotNL ) );').replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * doux * directLight.color, net = saturate( rawNL ) * directLight.color;').replace('irradiance * specularBRDF', 'net * specularBRDF'); C[k] = C[k].slice(0, i) + e; }
  C.lights_fragment_end += '\n#ifdef STANDARD\n{ float lis = pow( 1. - saturate( dot( geometryNormal, geometryViewDir ) ), 3. ); reflectedLight.indirectDiffuse += lis * .3 * reflectedLight.indirectDiffuse + lis * .16 * reflectedLight.directDiffuse; }\n#endif'; }
export function toon(o = {}) { const { roughness = .75, metalness = 0, envMapIntensity, ...r } = o; if (PETIT) { delete r.clearcoat; delete r.clearcoatRoughness; } return new (o.clearcoat && !PETIT ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ roughness: Math.max(.3, roughness), metalness: Math.min(.15, metalness), ...r }); }
// grain commun à toutes les matières
const grain = (() => { const n = 256, c = mk(n, n), g = c.getContext('2d'), R = rng(404); g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { const x = R() * n, y = R() * n, r = 3 + R() * 15, v = R() < .5 ? 0 : 255; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${v},${v},${v},.16)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
  const s = g.getImageData(0, 0, n, n).data, im = g.createImageData(n, n), H = (x, y) => s[((y + n) % n * n + (x + n) % n) * 4] / 255; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (H(x - 1, y) - H(x + 1, y)) * 5, b = (H(x, y + 1) - H(x, y - 1)) * 5, l = 1 / Math.hypot(a, b, 1), i = (y * n + x) * 4; im.data.set([(a * l * .5 + .5) * 255, (b * l * .5 + .5) * 255, (l * .5 + .5) * 255, 255], i); } g.putImageData(im, 0, 0); return tex(c, false); })();
const grainy = (k, f = .4) => { const t = grain.clone(); t.repeat.set(k, k); t.needsUpdate = true; return { normalMap: t, normalScale: new THREE.Vector2(f, f) }; };

// Une toile à deux couches : couleur et lumière de nuit
class Sheet {
  constructor(w, h, seed) { this.w = w; this.h = h; this.r = rng(seed); this.c = mk(w, h); this.e = mk(w / 2, h / 2); this.g = this.c.getContext('2d'); this.q = this.e.getContext('2d'); this.q.scale(.5, .5); this.q.fillStyle = '#000'; this.q.fillRect(0, 0, w, h); this.g.lineJoin = this.g.lineCap = 'round'; this.k = mk(w / 2, h / 2); this.s = this.k.getContext('2d'); this.s.scale(.5, .5); this.s.fillStyle = 'rgb(0,200,0)'; this.s.fillRect(0, 0, w, h); }
  // grandes nuances peintes, chaudes et froides
  peint(a = .1, n = 26) { const g = this.g; for (let i = 0; i < n; i++) { const x = this.r() * this.w, y = this.r() * this.h, s = this.w * (.08 + this.r() * .2), c = ['255,236,200', '190,110,120', '120,110,190'][this.r() * 3 | 0]; for (const dx of [-this.w, 0, this.w]) for (const dy of [-this.h, 0, this.h]) { if (x + dx + s < 0 || x + dx - s > this.w || y + dy + s < 0 || y + dy - s > this.h) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + dx - s, y + dy - s, s * 2, s * 2); } } }
  rect(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(x, y, w, h); }
  ink(x, y, w, h, lw = 4, c = INK) { this.g.strokeStyle = c; this.g.lineWidth = lw; this.g.strokeRect(x, y, w, h); }
  // pierre arrondie cernée d'un trait
  bloc(x, y, w, h, c, line, r = 9, lw = 4) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); g.strokeStyle = line; g.lineWidth = lw; g.stroke(); }
  glass(x, y, w, h, nx, ny, frame, lit, arc = 0) {
    const g = this.g, q = this.q, shape = (k) => { k.beginPath(); if (arc) { k.moveTo(x, y + h); k.lineTo(x, y + arc); k.quadraticCurveTo(x, y, x + w / 2, y); k.quadraticCurveTo(x + w, y, x + w, y + arc); k.lineTo(x + w, y + h); k.closePath(); } else k.rect(x, y, w, h); };
    this.s.fillStyle = 'rgb(0,48,0)'; shape(this.s); this.s.fill(); g.save(); shape(g); g.clip(); g.fillStyle = '#4d8fb5'; g.fillRect(x, y, w, h); { const v = g.createLinearGradient(0, y, 0, y + h); v.addColorStop(0, '#2f5f8a'); v.addColorStop(1, '#8cc7d8'); g.fillStyle = v; g.fillRect(x, y, w, h); } // reflets en biais
    g.fillStyle = 'rgba(220,244,250,.28)'; for (const [a, b] of [[.12, .3], [.42, .5]]) { g.beginPath(); g.moveTo(x + w * (a + .45), y); g.lineTo(x + w * (b + .45), y); g.lineTo(x + w * (b - .1), y + h); g.lineTo(x + w * (a - .1), y + h); g.fill(); }
    if (this.r() < .5) { g.fillStyle = '#fff4dc'; for (const s of [0, 1]) { g.beginPath(); g.moveTo(x + s * w, y); g.lineTo(x + w * (s ? .6 : .4), y); g.quadraticCurveTo(x + w * (s ? .75 : .25), y + h * .5, x + s * w, y + h * .7); g.fill(); } }
    g.restore(); if (lit) { q.save(); shape(q); q.fillStyle = ['#ffc94f', '#ffb13d', '#ffdf86'][this.r() * 3 | 0]; q.fill(); q.restore(); }
    for (const [k, c, lw] of [[g, INK, 11], [g, frame, 6], [q, '#000', 8]]) { k.strokeStyle = c; k.lineWidth = lw; k.beginPath(); for (let i = 1; i < nx; i++) { k.moveTo(x + w * i / nx, y); k.lineTo(x + w * i / nx, y + h); } for (let i = 1; i < ny; i++) { k.moveTo(x, y + h * i / ny); k.lineTo(x + w, y + h * i / ny); } k.stroke(); shape(k); k.stroke(); }
  }
  // dessine à plat la travée dont relief.js fait le volume
  bay(kind, i, j, ox, oy) {
    const g = this.g, { parts } = bay(kind, i, j); g.save(); g.translate(ox, oy); for (const k of [this.q, this.s]) { k.save(); k.translate(ox, oy); }
    for (const p of parts) if (p.g) this.glass(...p.g, p.f || '#fff6e2', this.r() < (p.lit ?? .5), p.arc || 0);
    for (const p of parts) { if (p.g) continue; g.strokeStyle = INK; g.lineWidth = 5; g.fillStyle = p.c; this.q.fillStyle = this.q.strokeStyle = '#000'; if (p.x2 !== undefined) { for (const [c, w] of [[INK, p.w + 5], [p.c, p.w - 2]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x2, p.y2); g.stroke(); } g.lineCap = 'round'; this.q.lineWidth = p.w; this.q.beginPath(); this.q.moveTo(p.x, p.y); this.q.lineTo(p.x2, p.y2); this.q.stroke(); } else if (p.r) { g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.stroke(); g.fill(); } else { g.strokeRect(p.x, p.y, p.w, p.h); g.fillRect(p.x, p.y, p.w, p.h); this.q.fillRect(p.x, p.y, p.w, p.h); } }
    g.restore(); this.q.restore(); this.s.restore();
  }
  mat(o = {}) { return toon({ roughness: 1, roughnessMap: tex(this.k, false), ...grainy(this.w / 128 | 0, .3), map: tex(this.c), emissiveMap: tex(this.e), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, ...o }); }
}

// quelques pierres dessinées çà et là sur un fond uni
function stones(S, bw, bh, col, p, y0 = 0, y1 = S.h) { let r = 0; for (let y = y0; y < y1 - 2; y += bh, r++) for (let x = 0; x < S.w; x += bw) if (S.r() < p && x + (r % 2) * bw / 2 + bw <= S.w) S.bloc(x + (r % 2) * bw / 2 + 5, y + 5, bw - 10, Math.min(bh, y1 - y) - 10, shade(col, S.r() < .5 ? .93 : 1.06), shade(col, .84)); }
function wall(kind, seed, base, deco) { const S = new Sheet(1024, 1024, seed); S.rect(0, 0, 1024, 1024, base); S.peint(); deco?.(S); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) S.bay(kind, i, j, i * 256, j * 1024 / 3); return S.mat(); }
function low(kind, seed, base, deco) { const S = new Sheet(1024, 512, seed); S.rect(0, 0, 1024, 512, base); deco?.(S); for (let i = 0; i < 4; i++) S.bay(kind, i, 0, i * 256, 0); return S.mat(); }
function shops(seed) {
  const S = new Sheet(4096, 512, seed), g = S.g, q = S.q; SHOPS.forEach(([n, c, w], i) => {
    const x = i * 512; S.rect(x, 0, 512, 512, c); S.rect(x + 14, 18, 484, 92, w); S.ink(x + 14, 18, 484, 92, 6);
    for (const k of [g, q]) { k.fillStyle = k == g ? c : '#ffe08a'; k.font = '900 62px "Arial Rounded MT Bold","Trebuchet MS",sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; if (k == g) { g.fillStyle = '#fff'; } k.fillText(n, x + 256, 66, 440); }
    S.bay('g_shop', i, 0, x, 0); const cols = ['#ffcf4a', '#ff7a59', '#7fd08a', '#fff3d0', '#ff9fc0']; for (const px of [40, 322]) for (const sy of [330, 436]) { g.fillStyle = '#8a4f2a'; g.fillRect(x + px + 4, sy, 142, 8); for (let k = 0; k < 4; k++) { const X = x + px + 22 + k * 35; g.fillStyle = cols[S.r() * 5 | 0]; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); if (i == 2 || i == 4) g.rect(X - 11, sy - 46, 22, 46); else g.ellipse(X, sy - 15, 15, 14, 0, 0, 7); g.fill(); g.stroke(); } }
  }); return S.mat();
}
const flat = (size, seed, fn, o) => { const S = new Sheet(size, size, seed); fn(S); if (size > 100) S.peint(.09, 22); return toon({ map: tex(S.c), ...(size > 100 ? grainy(size / 128, .5) : {}), vertexColors: true, ...o }); };
const pave = (col, bw, bh, p) => (S) => { S.rect(0, 0, S.w, S.h, col); stones(S, bw, bh, col, p); };
const taches = (S, c, n, r) => { const g = S.g; g.fillStyle = c; for (let i = 0; i < n; i++) { const x = S.r() * S.w, y = S.r() * S.h, a = r * (.5 + S.r()); for (const dx of [-S.w, 0, S.w]) for (const dy of [-S.h, 0, S.h]) { g.beginPath(); g.ellipse(x + dx, y + dy, a, a * .6, 0, 0, 7); g.fill(); } } };

export function makeMaterials() {
  const lignes = (c, n) => (S) => { const g = S.g; g.strokeStyle = c; g.lineWidth = 4; for (let i = 0; i < n; i++) { const x = S.r() * 940, y = S.r() * 1000, l = 26 + S.r() * 50; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); } };
  const M = {
    timber0: wall('timber0', 3, '#ffe7b0'), timber1: wall('timber1', 7, '#fff0cc'), timber2: wall('timber2', 11, '#ffeecb'), timber3: wall('timber3', 13, '#fff3d6'),
    stone: wall('stone', 5, '#f4dfae', (S) => stones(S, 64, 34.13, '#f4dfae', .13)), plaster0: wall('plaster0', 8, '#ffedc9', lignes('#e6c994', 26)), plaster1: wall('plaster1', 9, '#ffedc9', lignes('#e6c994', 26)),
    brick: wall('brick', 6, '#dd7658', (S) => stones(S, 42.66, 21.33, '#dd7658', .22)), modern: wall('modern', 4, '#e9e6f0'),
    grand: (() => { const S = new Sheet(1024, 1024, 12); S.rect(0, 0, 1024, 1024, '#f8e6b8'); stones(S, 85.33, 42.66, '#f8e6b8', .16); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) S.bay('grand', i, j, i * 256, j * 512); return S.mat(); })(),
    church: (() => { const S = new Sheet(1024, 1024, 15); S.rect(0, 0, 1024, 1024, '#c9bba6'); stones(S, 85.33, 42.66, '#c9bba6', .22); for (let i = 0; i < 2; i++) { S.bay('church', i, 0, i * 512, 0); const g = S.g, cx = i * 512 + 256; g.save(); g.beginPath(); g.moveTo(cx - 70, 790); g.lineTo(cx - 70, 330); g.quadraticCurveTo(cx - 70, 200, cx, 140); g.quadraticCurveTo(cx + 70, 200, cx + 70, 330); g.lineTo(cx + 70, 790); g.closePath(); g.clip(); for (let y = 0; y < 9; y++) for (let x = 0; x < 3; x++) { g.fillStyle = ['#e8455a', '#3f7fd6', '#ffc93c', '#3dae78', '#8a56c2'][S.r() * 5 | 0]; g.fillRect(cx - 70 + x * 47, 130 + y * 74, 47, 74); S.q.fillStyle = '#7a5a2c'; S.ink(cx - 70 + x * 47, 130 + y * 74, 47, 74, 8); } g.restore(); S.q.fillStyle = '#8a6230'; S.q.fillRect(cx - 60, 260, 120, 520); } return S.mat(); })(),
    g_stone0: low('g_stone0', 21, '#c4b49c', (S) => stones(S, 102.4, 51.2, '#c4b49c', .3)), g_stone1: low('g_stone1', 22, '#dcc394', (S) => stones(S, 102.4, 51.2, '#dcc394', .3)), g_shop: shops(23), g_modern: low('g_modern', 24, '#b9b6c6'),
    slate: flat(512, 31, (S) => { S.rect(0, 0, 512, 512, '#5c7fa6'); for (let j = 7; j >= 0; j--) for (let i = -1; i < 9; i++) S.bloc(i * 64 + (j % 2) * 32, j * 64 - 20, 64, 84, shade('#6e92b8', [1, .93, 1.07][(i + 9 + j * 2) % 8 % 3]), '#4a6690', 26, 5); }),
    flatroof: flat(256, 32, (S) => { S.rect(0, 0, 256, 256, '#a5a3b4'); taches(S, '#9794a8', 4, 30); }), trim: flat(128, 33, (S) => S.rect(0, 0, 128, 128, '#f6e4ba')),
    ground: flat(1024, 34, pave('#e6caa2', 128, 85.33, .16)), plaza: flat(1024, 35, pave('#eac592', 128, 102.4, .24)), cobble: flat(1024, 36, pave('#e2bd9c', 85.33, 64, .3)),
    asphalt: flat(512, 37, (S) => { S.rect(0, 0, 512, 512, '#7d7892'); taches(S, '#76718b', 5, 60); }), kerb: flat(128, 38, (S) => S.rect(0, 0, 128, 128, '#fff2d6')),
    grass: flat(512, 39, (S) => { S.rect(0, 0, 512, 512, '#8ccb5c'); taches(S, '#7fc052', 6, 70); const g = S.g; g.strokeStyle = '#68a83c'; g.lineWidth = 5; for (let i = 0; i < 26; i++) { const x = 20 + S.r() * 470, y = 30 + S.r() * 470; g.beginPath(); g.moveTo(x - 9, y - 14); g.lineTo(x, y); g.lineTo(x + 1, y - 19); g.moveTo(x, y); g.lineTo(x + 11, y - 12); g.stroke(); } }),
    sand: flat(512, 40, (S) => { S.rect(0, 0, 512, 512, '#ecca92'); taches(S, '#e4bd80', 6, 40); }), pitch: flat(128, 41, (S) => S.rect(0, 0, 128, 128, '#e2673f')), quay: flat(512, 42, pave('#b7a88f', 128, 64, .45)),
  };
  // matières des monuments
  M.granit = flat(1024, 71, pave('#c9ae86', 204.8, 85.33, .34)); M.tuf = flat(1024, 72, pave('#fbeac2', 204.8, 85.33, .14)); M.uni = flat(64, 73, (S) => S.rect(0, 0, 64, 64, '#fff6e6'));
  M.briques = flat(1024, 74, (S) => { S.rect(0, 0, 1024, 1024, '#e0703f'); for (let r = 0; r < 16; r++) for (let i = -1; i < 8; i++) { const d = Math.abs((i + 8) % 4 + (r % 2) / 2 - 2) * 2 + Math.abs(r % 8 - 4); S.bloc(i * 128 + (r % 2) * 64 + 3, r * 64 + 3, 122, 58, d >= 4 || d < 1.5 ? '#e0703f' : '#ffd98c', '#a3452a', 8, 5); } });
  for (const l of [0, 1]) { const S = new Sheet(256, 512, 75 + l); S.glass(0, 0, 256, 512, 2, 4, '#fff6e2', !l); M['vitre' + l] = S.mat(); }
  { const S = new Sheet(512, 512, 78), g = S.g; g.clearRect(0, 0, 512, 512); g.fillStyle = 'rgba(150,222,246,.4)'; g.fillRect(0, 0, 512, 512); g.fillStyle = 'rgba(235,252,255,.55)'; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const x = i * 64, y = j * 171; g.beginPath(); g.moveTo(x + 36, y); g.lineTo(x + 54, y); g.lineTo(x + 22, y + 171); g.lineTo(x + 4, y + 171); g.fill(); } S.q.fillStyle = '#6a4d24'; S.q.fillRect(0, 0, 512, 512); g.fillStyle = '#3f8f8a'; S.q.fillStyle = '#000'; for (const k of [g, S.q]) { for (let i = 0; i <= 8; i++) k.fillRect(i * 64 - 4, 0, 8, 512); for (let j = 0; j < 3; j++) k.fillRect(0, j * 171 - 6, 512, 12); } M.verriere = S.mat({ transparent: true, side: 2, depthWrite: false }); }
  M.porte = flat(256, 79, (S) => { S.rect(0, 0, 256, 256, '#a8502c'); for (const x of [16, 140]) for (const [y, h] of [[14, 62], [94, 62], [174, 66]]) S.bloc(x, y, 100, h, '#c76a38', INK, 8, 6); S.rect(125, 0, 6, 256, INK); S.g.fillStyle = '#ffd23f'; S.g.beginPath(); S.g.arc(146, 126, 9, 0, 7); S.g.fill(); });
  M.grille = flat(256, 80, (S) => { S.rect(0, 0, 256, 256, '#24435a'); for (let x = 4; x < 256; x += 32) S.bloc(x, -10, 14, 276, '#54b3a6', INK, 2, 4); for (const y of [0, 96, 236]) S.bloc(-10, y, 276, 18, '#54b3a6', INK, 2, 4); });
  M.schiste = flat(1024, 91, (S) => { S.rect(0, 0, 1024, 1024, '#6d4f56'); const R = rng(92), C = ['#a9786a', '#b98a72', '#96697a', '#c79a78', '#a27f8a']; for (let y = 0; y < 1023; y += 64) for (let x = 0; x < 1024;) { let w = 80 + R() * 120; if (1024 - x - w < 80) w = 1024 - x; S.bloc(x + 6, y + 6 + R() * 6, w - 12, 50 - R() * 6, C[R() * 5 | 0], INK, 18, 5); x += w; } });
  M.raye = flat(512, 93, (S) => { for (let i = 0; i < 8; i++) S.rect(0, i * 64, 512, 64, i % 2 ? '#dc6440' : '#ffe2a0'); });
  M.zinc = flat(512, 81, (S) => { S.rect(0, 0, 512, 512, '#9db4cc'); for (let x = 0; x < 512; x += 128) S.bloc(x, -10, 14, 532, '#c2d5e6', '#5e7696', 1, 5); });
  M.or = toon({ color: 0xffc52e, emissive: 0x6a3a00 });
  { const c = mk(64, 64), g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#ffc52e'; g.lineWidth = 6; g.fillRect(0, 56, 64, 8); g.fillRect(29, 6, 6, 52); g.beginPath(); g.arc(32, 14, 8, 0, 7); g.fill(); g.beginPath(); g.arc(12, 46, 14, -1.6, 1); g.arc(52, 46, 14, 2.1, 4.7); g.stroke(); M.crete = toon({ map: tex(c), alphaTest: .4, side: 2 }); }
  { const S = new Sheet(256, 256, 51); S.rect(0, 0, 256, 256, '#fff0cc'); S.ink(0, 0, 256, 256, 14); S.glass(56, 44, 144, 184, 2, 2, '#fff6e2', true); M.dormer = S.mat(); }
  for (const k of ['ground', 'plaza', 'cobble', 'asphalt', 'kerb', 'grass', 'sand', 'pitch']) { M[k].vertexColors = false; M[k].polygonOffset = true; }
  { const r = mk(256, 128), g = r.getContext('2d'); g.fillStyle = '#23607a'; g.fillRect(0, 2, 256, 14); g.fillRect(0, 106, 256, 12); g.fillRect(0, 0, 14, 128); for (let x = 32; x < 256; x += 32) g.fillRect(x, 10, 10, 100); M.rail = toon({ map: tex(r), alphaTest: .4, side: 2 }); }
  M.leaf0 = toon({ color: 0x7ac24a, vertexColors: true, side: 2, roughness: .85 }); M.leaf1 = toon({ color: 0xffa9c2, vertexColors: true, side: 2, roughness: .85 }); M.platane = toon({ color: 0xd9b98a }); M.bark = toon({ color: 0x9a5a34 });
  { const S = new Sheet(512, 512, 95), g = S.g; S.rect(0, 0, 512, 512, '#2f9fc4'); taches(S, '#2891b6', 6, 60); g.strokeStyle = 'rgba(215,247,250,.5)'; g.lineWidth = 6; for (let i = 0; i < 13; i++) { const x = S.r() * 400, y = 20 + S.r() * 480, l = 24 + S.r() * 30; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 14, x + l, y); g.quadraticCurveTo(x + l * 1.5, y + 14, x + l * 2, y); g.stroke(); } M.water = toon({ map: tex(S.c), roughness: .3, ...grainy(3, .9) }); }
  return M;
}
export { mk, tex, shade, SHOPS, ROOF, INK };
