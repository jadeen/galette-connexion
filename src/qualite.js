// Qualité d'image : trois niveaux, choisis d'après la machine puis ajustés si le jeu ralentit.
export const NIVEAUX = [
  { nom: 'légère', px: .8e6, pr: 2, ms: 2, ombre: 1024, champ: 42, saute: 2, ao: 0, halo: 0, relief: 48, fin: 0, vue: 360, arbres: 0, objets: 90, gens: 3, foule: 14, lampes: 2, grain: 0 },
  { nom: 'moyenne', px: 1.7e6, pr: 1.5, ms: 4, ombre: 2048, champ: 65, saute: 1, ao: 8, halo: 1, relief: 80, fin: 24, vue: 620, arbres: 30, objets: 170, gens: 8, foule: 24, lampes: 4, grain: 1 },
  { nom: 'belle', px: 4e6, pr: 1.5, ms: 4, ombre: 3072, champ: 85, saute: 1, ao: 14, halo: 1, relief: 112, fin: 46, vue: 1000, arbres: 55, objets: 300, gens: 16, foule: 36, lampes: 4, grain: 1 },
];
const lis = (k) => { try { const v = localStorage[k]; return v === undefined || v === '' ? null : +v; } catch (e) { return null; } }, note = (k, v) => { try { localStorage[k] = v ?? ''; } catch (e) { } };
export const doigts = matchMedia('(pointer: coarse)').matches;
function devine() {
  if (doigts) return 0; let carte = ''; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); carte = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { }
  if (/swiftshader|llvmpipe|software|basic render/i.test(carte) || (navigator.deviceMemory || 8) <= 2) return 0; return /intel|mali|adreno|vega \d\b|radeon\(tm\) graphics/i.test(carte) || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 2;
}
const url = new URLSearchParams(location.search).get('image'), force = url !== null && /^[012]$/.test(url) ? +url : null;
export const Q = { choix: force ?? lis('galetteImage'), n: 0, k: 1 }; // choix : null = automatique ; k : part de la définition gardée
Q.n = Math.min(2, Math.max(0, Q.choix ?? lis('galetteAuto') ?? devine())); export const PETIT = Q.n == 0; // toiles réduites dès le départ
export const q = () => NIVEAUX[Q.n];
export function choisir(v) { Q.choix = v; Q.k = 1; note('galetteImage', v); note('galetteAuto', null); Q.n = v ?? devine(); }
// le jeu rame : d'abord moins de points, puis un niveau de moins ; renvoie 0 (rien), 1 (définition) ou 2 (niveau)
export function baisser() { if (Q.k > .8) { Q.k = .8; return 1; } if (Q.choix === null && Q.n) { Q.n--; Q.k = 1; note('galetteAuto', Q.n); return 2; } if (Q.k > .62) { Q.k = .62; return 1; } return 0; }
export const definition = (w, h) => Math.min(devicePixelRatio || 1, q().pr, Math.sqrt(q().px / (w * h))) * Q.k;
