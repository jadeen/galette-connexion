// Réseau STAR : heure réelle de Rennes, horaires officiels, positions et retards diffusés en direct.
const delta = (a) => { let x = 0, z = 0; const o = []; for (let i = 0; i < a.length; i += 2) o.push([(x += a[i]) / 10, (z += a[i + 1]) / 10]); return o; };
// ---------- horloge : l'heure de Rennes, où que soit le joueur ----------
export const heure = {
  dec: 0, off: 0, lu: 0, // dec : décalage choisi par le joueur, en secondes
  now() { return Date.now() / 1000 + this.dec; },
  local(t = this.now()) { if (Math.abs(Date.now() - this.lu) > 6e4) { this.lu = Date.now(); const d = new Date, p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(d).map((q) => [q.type, +q.value])); this.off = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - +d) / 9e5) * 900; } return t + this.off; },
  h(t) { return this.local(t) % 86400 / 3600; }, minuit(t) { const l = this.local(t); return l - l % 86400 - this.off; }, jour(t) { return (Math.floor(this.local(t) / 86400) + 3) % 7; }, // 0 = lundi
  hm(t) { const h = this.h(t); return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60 + 1e-6)).padStart(2, '0')}`; },
  // lever et coucher du soleil à Rennes, en heures locales
  soleil() { const t = this.now(), n = Math.floor(t / 86400) % 365.25, j = new Date(t * 1000), an = (Date.UTC(j.getUTCFullYear(), j.getUTCMonth(), j.getUTCDate()) - Date.UTC(j.getUTCFullYear(), 0, 0)) / 864e5, B = 2 * Math.PI * (an - 81) / 364, eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), dec = .4093 * Math.sin(B), f = 48.11 * Math.PI / 180, w = Math.acos(Math.max(-1, Math.min(1, (Math.sin(-.0145) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec))))) * 12 / Math.PI, m = 12 + 1.68 / 15 - eq / 60 + this.off / 3600; return [m - w, m + w]; }
};
// ---------- lecture du format GTFS-RT ----------
const dec = new TextDecoder, f32 = new DataView(new ArrayBuffer(4));
function lire(b) { let i = 0; const o = {}, v = () => { let r = 0, m = 1, c; do { c = b[i++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; }, add = (k, x) => (o[k] ||= []).push(x); while (i < b.length) { const k = v(), f = Math.floor(k / 8), w = k & 7; if (w == 0) add(f, v()); else if (w == 5) { for (let j = 0; j < 4; j++) f32.setUint8(j, b[i + j]); add(f, f32.getFloat32(0, true)); i += 4; } else if (w == 1) i += 8; else if (w == 2) { const n = v(); add(f, b.subarray(i, i + n)); i += n; } else break; } return o; }
const txt = (x) => x ? dec.decode(x) : '', num = (s) => +(/-(\d+)$/.exec(s)?.[1] || 0);
const FLUX = 'https://proxy.transport.data.gouv.fr/resource/star-rennes-integration-gtfs-rt-', KX = 111320 * Math.cos(48.1113 * Math.PI / 180);
const VELOS = 'https://data.explore.star.fr/api/explore/v2.1/catalog/datasets/vls-stations-etat-tr/records?limit=100';
const doux = (u) => { const a = .18; return u < a ? u * u / (2 * a * (1 - a)) : u > 1 - a ? 1 - (1 - u) ** 2 / (2 * a * (1 - a)) : (u - a / 2) / (1 - a); }; // démarre, roule, freine

export class Star {
  constructor() { this.R = null; this.jours = new Map; this.C = new Map; this.rt = new Map; this.pos = new Map; this.alertes = new Map; this.tv = this.tt = this.ta = this.tb = 0; this.direct = 0; this.passe = 0; this.velosDirect = 0; }
  async charge() { const R = await (await fetch('data/star/reseau.json?d=' + new Date().toISOString().slice(0, 10))).json(); for (const p of R.par) { p.pts = delta(p.p); p.p = null; let s = 0; p.cum = p.pts.map((q, i) => i ? s += Math.hypot(q[0] - p.pts[i - 1][0], q[1] - p.pts[i - 1][1]) : 0); p.S = s; p.a = p.a.map((v) => Math.min(v, s)); p.a[p.a.length - 1] = s; p.i = R.par.indexOf(p); }
    R.arrets = R.arrets.map(([id, n, x, z], i) => ({ id, n, x, z, i, par: [] })); for (const p of R.par) p.s.forEach((a, k) => { if (k < p.s.length - 1) R.arrets[a].par.push([p, k]); }); R.velos = (R.velos || []).map(([id, n, x, z, cap, v, l]) => ({ id, n, x, z, cap, v, l })); this.dur = R.prof.map((f) => f.reduce((a, b) => a + b, 0)); this.R = R; return this; }
  jour(j) { if (!this.jours.has(j)) { this.jours.set(j, null); fetch(`data/star/j${j}.json?d=` + new Date().toISOString().slice(0, 10)).then((r) => { if (!r.ok) throw r.status; return r.json(); }).then((J) => { const o = []; for (const k in J) { const l = J[k], c = []; let h = 0, n = 0; for (let i = 0; i < l.length; i += 3) c.push([h += l[i], l[i + 1], n += l[i + 2]]); o.push([this.R.par[k], c]); } o.m = new Map(o); this.jours.set(j, o); this.passe = 0; }).catch(() => setTimeout(() => this.jours.delete(j), 5000)); } return this.jours.get(j); }
  // journées de service en cours : aujourd'hui, et hier tant que ses derniers bus roulent
  services() { const t = heure.now(), m = heure.minuit(t), j = heure.jour(t), o = [[this.jour(j), m, j]]; if (t - m < 4 * 3600) o.push([this.jour((j + 6) % 7), m - 86400, (j + 6) % 7]); return o.filter((q) => q[0]); }
  temps(p, f, t0) { const T = [t0]; for (const d of this.R.prof[f]) T.push(T.at(-1) + d); return T; }
  // un passage : heures à chaque arrêt, corrigées par le direct
  course(p, c, m) {
    const k = p.i + '_' + c[0] + '_' + c[2] + '_' + m; let q = this.C.get(k); if (!q) this.C.set(k, q = { k, p, l: this.R.lignes[p.l], num: c[2], T0: this.temps(p, c[1], m + c[0]), dec: 0, live: false }); this.corrige(q); return q;
  }
  corrige(q) {
    const r = heure.dec == 0 && q.num ? this.rt.get(q.num) : null; if (q.vu === (r || 0) && q.T) return; q.vu = r || 0; q.T = q.T0; q.live = false; if (!r) return; if (r.annule) { q.annule = true; return; }
    let e = null, n = 0; const T = q.p.s.map((a, i) => { const h = r.h.get(this.R.arrets[a].id); if (h && Math.abs(h - q.T0[i]) < 5400) { e = h - q.T0[i]; n++; return h; } return e === null ? null : q.T0[i] + e; }); if (!n) return; const p = T.findIndex((v) => v !== null), d = T[p] - q.T0[p]; for (let i = 0; i < p; i++) T[i] = q.T0[i] + d; for (let i = 1; i < T.length; i++) T[i] = Math.max(T[i], T[i - 1] + 5); q.T = T; q.live = true;
  }
  // distance parcourue à l'instant t ; plat pendant l'arrêt
  lieu(q, t) { const T = q.T, a = q.p.a, n = T.length - 1, W = q.l.m ? 20 : 13; if (t <= T[0]) return { s: 0, i: 0, quai: 0, f: T[0] - t }; if (t >= T[n]) return { s: a[n], i: n, quai: n, f: 0, d: t - T[n] }; let i = 0; while (t >= T[i + 1]) i++; const g = T[i + 1] - T[i], w = Math.min(W, g * .4), u = (t - T[i]) / (g - w); return u >= 1 ? { s: a[i + 1], i: i + 1, quai: i + 1, f: T[i + 1] - t, d: t - T[i + 1] + w } : { s: a[i] + (a[i + 1] - a[i]) * doux(u), i, quai: -1, f: 0 }; }
  point(p, s) { const c = p.cum; let a = 0, b = c.length - 1; while (b - a > 1) { const m = a + b >> 1; c[m] <= s ? a = m : b = m; } const l = c[b] - c[a] || 1, u = (s - c[a]) / l, A = p.pts[a], B = p.pts[b]; return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]; }
  // place d'un point GPS sur le tracé, près de la distance attendue
  projette(p, x, z, s0) { let best = 1e9, s = 0, e = 1e9; for (let i = 1; i < p.pts.length; i++) { const a = p.pts[i - 1], b = p.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)), d = Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz), q = p.cum[i - 1] + u * (p.cum[i] - p.cum[i - 1]), c = d + Math.abs(q - s0) * .02; if (c < best) { best = c; s = q; e = d; } } return [s, e]; }
  // toutes les courses en route maintenant
  recense() {
    const t = heure.now(), L = [], vu = new Set; for (const [J, m] of this.services()) for (const [p, l] of J) for (const c of l) { const r = heure.dec == 0 && c[2] && this.rt.has(c[2]) ? 2400 : 0, h = m + c[0]; if (t < h - 45 - r || t > h + this.dur[c[1]] + 42 + r) continue; const q = this.course(p, c, m); if (q.annule || t < q.T[0] - 45 || t > q.T.at(-1) + (q.l.m ? 42 : 25)) continue; L.push(q); vu.add(q.k); } if (this.C.size > 900) for (const k of this.C.keys()) if (!vu.has(k) && !this.garde?.has(k)) this.C.delete(k); this.actives = L;
  }
  // écart, en secondes, entre la position GPS et la position calculée
  recale(q) { const v = heure.dec == 0 && this.pos.get(q.num); if (!v || v.fait == q.k) return; v.fait = q.k; const s0 = this.lieu(q, v.t).s, [s, e] = this.projette(q.p, v.x, v.z, s0); if (e > 60 || Math.abs(s - s0) < 12) { q.but = 0; q.gps = e <= 60; return; } let a = v.t - 900, b = v.t + 900; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; this.lieu(q, m).s < s ? a = m : b = m; } q.but = Math.max(-600, Math.min(600, a - v.t)); q.gps = true; }
  actif(dt) {
    if (!this.R) return; const n = performance.now(); if (n > this.passe) { this.passe = n + 900; this.recense(); } for (const q of this.actives || []) { this.recale(q); q.dec += Math.max(-dt * .8, Math.min(dt * 1.5, (heure.dec ? 0 : q.but || 0) - q.dec)); if (Math.abs((q.but || 0) - q.dec) > 90) q.dec = q.but || 0; }
    if (heure.dec == 0 && !document.hidden) this.flux(n);
  }
  async lit(nom) { const r = await fetch(FLUX + nom, { cache: 'no-store' }); if (!r.ok) throw r.status; return lire(new Uint8Array(await r.arrayBuffer()))[2] || []; }
  flux(n) {
    if (n > this.tt) { this.tt = n + 3e4; this.lit('trip-update').then((E) => { const m = new Map; for (const e of E) { const u = lire(e)[3]; if (!u) continue; const U = lire(u[0]), t = lire(U[1][0]), h = new Map; for (const s of U[2] || []) { const S = lire(s), d = S[3] || S[2], w = d && lire(d[0])[2]?.[0], a = lire(S[2]?.[0] || new Uint8Array)[2]?.[0]; if (S[4] && (w || a)) h.set(txt(S[4][0]).replace(/^7-/, ''), w || a); } m.set(num(txt(t[1]?.[0])), { h, annule: t[4]?.[0] == 3 }); } this.rt = m; this.direct = Date.now(); this.passe = 0; }).catch(() => { this.tt = performance.now() + 6e4; }); }
    if (n > this.tv) { this.tv = n + 15e3; this.lit('vehicle-position').then((E) => { const m = new Map; for (const e of E) { const u = lire(e)[4]; if (!u) continue; const V = lire(u[0]), t = V[1] && lire(V[1][0]), p = V[2] && lire(V[2][0]); if (t && p) m.set(num(txt(t[1]?.[0])), { x: (p[2][0] + 1.68) * KX, z: (48.1113 - p[1][0]) * 111200, t: V[5]?.[0] || Date.now() / 1000 }); } this.pos = m; this.direct = Date.now(); }).catch(() => { this.tv = performance.now() + 6e4; }); }
    if (n > this.ta) { this.ta = n + 3e5; this.lit('alerts').then((E) => { const m = new Map, now = Date.now() / 1000; for (const e of E) { const u = lire(e)[5]; if (!u) continue; const A = lire(u[0]), per = (A[1] || []).map(lire); if (per.length && !per.some((p) => (p[1]?.[0] || 0) <= now && (p[2]?.[0] || 1e12) >= now)) continue; const tr = (x) => { const T = x && lire(x[0])[1]; return T ? txt(lire(T[0])[1]?.[0]).trim() : ''; }, titre = tr(A[10]), corps = tr(A[11]); for (const i of A[5] || []) { const I = lire(i), l = txt(I[2]?.[0]); if (l) (m.get(l) || m.set(l, []).get(l)).push({ titre, corps, arret: txt(I[5]?.[0]).replace(/^7-/, '') }); } } this.alertes = m; }).catch(() => { }); }
    if (n > this.tb && this.veloProche) { this.tb = n + 18e4; fetch(VELOS).then((r) => { if (!r.ok) throw r.status; return r.json(); }).then((J) => { const m = new Map(this.R.velos.map((v) => [v.id, v])); let k = 0; for (const e of J.results) { const v = m.get(String(e.idstation)); if (v && e.nombrevelosdisponibles != null) { v.v = e.nombrevelosdisponibles; v.l = e.nombreemplacementsdisponibles; k++; } } if (k) { this.velosDirect = Date.now(); this.velosVu = (this.velosVu || 0) + 1; } }).catch(() => { this.tb = performance.now() + 9e5; }); }
  }
  get enDirect() { return heure.dec == 0 && Date.now() - this.direct < 9e4; }
  // prochains passages à un arrêt : [{ l, d, t, live }]
  passages(arrets, n = 5) {
    const t = heure.now(), o = []; for (const a of arrets) for (const [J, m] of this.services()) for (const [p, k] of a.par) { const l = J.m.get(p); if (!l) continue; for (const c of l) { const h = m + c[0]; if (h > t + 7200 || h + this.dur[c[1]] < t - 1800) continue; const q = this.course(p, c, m); if (q.annule) continue; const w = q.T[k] - (q.dec || 0); if (w > t - 2 && w < t + 7200) o.push({ l: q.l, d: p.d, t: w, live: q.live, q }); } } o.sort((a, b) => a.t - b.t); return o.slice(0, n);
  }
  // premier passage à venir, même demain matin
  premier(a) { const t = heure.now(), m = heure.minuit(t); let b = 1e15; for (const [d, j] of [[0, heure.jour(t)], [86400, (heure.jour(t) + 1) % 7]]) { const J = this.jour(j); if (J) for (const [p, k] of a.par) for (const c of J.m.get(p) || []) { const w = m + d + c[0] + this.R.prof[c[1]].slice(0, k).reduce((x, y) => x + y, 0); if (w > t && w < b) b = w; } } return b < 1e15 ? b : null; }
}
export const dansMin = (t) => { const m = Math.floor((t - heure.now()) / 60); return m < 1 ? 'proche' : m < 60 ? m + ' min' : heure.hm(t); };
