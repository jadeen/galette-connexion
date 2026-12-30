// Géométrie du métro : axe de chaque ligne, sections en viaduc, stations et bouches réelles → data/metro.json
// (données : data/brut/metro.json, export OpenStreetMap non inclus, et data/star/reseau.json)
import fs from 'fs';
const O = JSON.parse(fs.readFileSync('data/brut/metro.json')).elements,
  R = JSON.parse(fs.readFileSync('data/star/reseau.json')),
  KX = 111320 * Math.cos((48.1113 * Math.PI) / 180),
  xz = (q) => [(q.lon + 1.68) * KX, (48.1113 - q.lat) * 111200];
const lit = (a) => {
    let x = 0,
      z = 0;
    const o = [];
    for (let i = 0; i < a.length; i += 2) o.push([(x += a[i]) / 10, (z += a[i + 1]) / 10]);
    return o;
  },
  r1 = (v) => Math.round(v * 10) / 10;
const voies = O.filter((e) => e.type == 'way' && e.tags?.railway == 'subway' && !e.tags.service),
  quais = O.filter(
    (e) => e.geometry && (e.tags?.railway == 'platform' || e.tags?.public_transport == 'platform'),
  ),
  bouches = O.filter(
    (e) =>
      (e.type == 'node' && e.tags?.railway == 'subway_entrance') ||
      (e.type == 'node' && e.tags?.highway == 'elevator' && 0),
  ).map((e) => ({ p: xz(e), t: e.tags }));
const out = [];
for (const n of ['a', 'b']) {
  const l = R.lignes.findIndex((q) => q.n == n),
    P = R.par.filter((q) => q.l == l).sort((a, b) => b.s.length - a.s.length)[0];
  let C = lit(P.p);
  const cum = [0];
  for (let i = 1; i < C.length; i++)
    cum.push(cum[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
  const S = cum.at(-1);
  const proj = (p) => {
    let b = [1e9, 0, 0];
    for (let i = 1; i < C.length; i++) {
      const a = C[i - 1],
        dx = C[i][0] - a[0],
        dz = C[i][1] - a[1],
        L = dx * dx + dz * dz || 1,
        u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L)),
        d = Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dz);
      if (d < b[0])
        b = [d, cum[i - 1] + u * Math.sqrt(L), (dx * (p[1] - a[1]) - dz * (p[0] - a[0])) / Math.sqrt(L)];
    }
    return b;
  };
  const at = (s) => {
    let i = 1;
    while (i < C.length - 1 && cum[i] < s) i++;
    const u = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [C[i - 1][0] + (C[i][0] - C[i - 1][0]) * u, C[i - 1][1] + (C[i][1] - C[i - 1][1]) * u];
  };
  // sections aériennes : là où les voies OSM ne sont pas en tunnel
  const bin = new Int8Array(Math.ceil(S / 10) + 1),
    ecarts = [];
  for (const v of voies) {
    const g = v.geometry.map(xz);
    for (let i = 1; i < g.length; i++) {
      const L = Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]),
        k = Math.ceil(L / 5);
      for (let j = 0; j <= k; j++) {
        const q = proj([
          g[i - 1][0] + ((g[i][0] - g[i - 1][0]) * j) / k,
          g[i - 1][1] + ((g[i][1] - g[i - 1][1]) * j) / k,
        ]);
        if (q[0] < 12) {
          ecarts.push(q[2]);
          if (v.tags.bridge) bin[Math.round(q[1] / 10)] = 2;
          else if (!v.tags.tunnel) bin[Math.round(q[1] / 10)] ||= 1;
        }
      }
    }
  }
  const air = [];
  for (let i = 0; i < bin.length; i++)
    if (bin[i] == 2) {
      const s = i * 10;
      if (air.length && s - air.at(-1)[1] < 90) air.at(-1)[1] = s;
      else air.push([s, s]);
    }
  const st = P.s.map((a, i) => {
    const [id, nom, x, z] = R.arrets[a],
      q = quais
        .filter((e) => {
          const g = e.geometry.map(xz),
            m = [g.reduce((s, p) => s + p[0], 0) / g.length, g.reduce((s, p) => s + p[1], 0) / g.length],
            d = proj(m);
          return d[0] < 22 && Math.abs(d[1] - P.a[i]) < 45;
        })
        .map((e) => {
          const s = e.geometry.map((p) => proj(xz(p))[1]);
          return [Math.min(...s), Math.max(...s)];
        });
    const s = q.length ? (Math.min(...q.map((v) => v[0])) + Math.max(...q.map((v) => v[1]))) / 2 : P.a[i];
    return {
      n: nom,
      s: Math.round(s),
      sg: P.a[i],
      lq: q.map((v) => Math.round(v[1] - v[0])),
      air: air.some((e) => s > e[0] - 15 && s < e[1] + 15) ? 1 : 0,
      p: at(s).map(r1),
    };
  });
  out.push({
    n,
    c: R.lignes[l].c,
    S: Math.round(S),
    air,
    st,
    p: P.p,
    ec: ecarts
      .sort((a, b) => a - b)
      .filter((_, i, a) => [0.1, 0.5, 0.9].some((f) => i == ((a.length * f) | 0)))
      .map(r1),
  });
}
// chaque bouche va à la station la plus proche ; on fusionne celles qui se touchent (portes doubles, ascenseurs)
for (const b of bouches) {
  let m = null,
    d = 170;
  for (const l of out)
    for (const s of l.st) {
      const e = Math.hypot(s.p[0] - b.p[0], s.p[1] - b.p[1]);
      if (e < d) {
        d = e;
        m = s.n;
      }
    }
  b.s = m;
}
const E = {};
for (const b of bouches.sort(
  (a, c) => (a.t.level < 0 || a.t.layer < 0 ? 1 : 0) - (c.t.level < 0 || c.t.layer < 0 ? 1 : 0),
))
  if (b.s) {
    const l = (E[b.s] ||= []);
    if (!l.some((q) => Math.hypot(q[0] - b.p[0], q[1] - b.p[1]) < 14)) l.push(b.p.map(r1));
  }
for (const l of out) for (const s of l.st) E[s.n] ||= [[r1(s.p[0] + 9), r1(s.p[1] + 9)]];
fs.writeFileSync(
  'data/metro.json',
  JSON.stringify({
    lignes: out.map(({ n, c, S, air, st, p }) => ({
      n,
      c,
      S,
      air,
      st: st.map(({ n, s, air, p }) => ({ n, s, air, p })),
      p,
    })),
    bouches: E,
  }),
);
for (const l of out) {
  console.log(l.n, l.S, 'aérien', l.air, 'écart voies', l.ec);
  for (const s of l.st)
    console.log(' ', s.n, s.s, s.sg, s.lq, s.air ? 'VIADUC' : '', s.p, 'bouches', E[s.n].length);
}
