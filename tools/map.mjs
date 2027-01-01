// Plan de Rennes : exports OpenStreetMap (non inclus) → data/plan.json et data/secteurs/
import './env.mjs';
import fs from 'fs';
import pc from 'polygon-clipping';
import * as SS from 'straight-skeleton';
const pr = globalThis.process;
const SB = SS.SkeletonBuilder || SS.default?.SkeletonBuilder;
await SB.init();
// plan large d'abord, puis le centre déjà soigné, qui l'emporte
const lis = (f) => JSON.parse(fs.readFileSync(f)).elements,
  d = { elements: [] };
for (const f of ['brut/q1', 'brut/q2', 'brut/q3', 'brut/q4', 'osm-grand', 'osm'])
  for (const e of lis(`data/${f}.json`)) d.elements.push(e);
for (const e of lis('data/cr.json')) d.elements.push(e);
const LAT = 48.1113,
  LON = -1.68,
  KY = 111320,
  KX = KY * Math.cos((LAT * Math.PI) / 180);
const P = (lat, lon) => [(lon - LON) * KX, -(lat - LAT) * KY];
const RX = new Map();
const N = new Map(),
  W = new Map(),
  R = [];
for (const e of d.elements) {
  if (e.type == 'node') {
    const o = N.get(e.id);
    N.set(e.id, { id: e.id, p: P(e.lat, e.lon), t: e.tags || o?.t });
  } else if (e.type == 'way') {
    const o = W.get(e.id);
    if (!o || e.tags) W.set(e.id, e);
  } else {
    const i = RX.get(e.id);
    if (i === undefined) {
      RX.set(e.id, R.length);
      R.push(e);
    } else if (e.tags) R[i] = e;
  }
}
// commune : contour simplifié, élargi de 130 m
const lim = (() => {
  const m = lis('data/brut/limite.json')[0]
    .members.filter((q) => q.type == 'way' && q.role != 'inner')
    .map((q) => q.geometry.map((g) => P(g.lat, g.lon)));
  let c = m.shift();
  const pr = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
  while (m.length) {
    const i = m.findIndex((q) => pr(q[0], c.at(-1)) || pr(q.at(-1), c.at(-1)));
    if (i < 0) break;
    let q = m.splice(i, 1)[0];
    if (!pr(q[0], c.at(-1))) q.reverse();
    c.push(...q.slice(1));
  }
  const o = [c[0]];
  for (const p of c) if (Math.hypot(p[0] - o.at(-1)[0], p[1] - o.at(-1)[1]) > 25) o.push(p);
  return o;
})();
const G0 = [...P(48.1185, -1.7165), ...P(48.1015, -1.66)],
  dansG = (p) => p[0] > G0[0] && p[0] < G0[2] && p[1] > G0[1] && p[1] < G0[3];
const x0 = Math.min(...lim.map((p) => p[0])) - 130,
  x1 = Math.max(...lim.map((p) => p[0])) + 130,
  z0 = Math.min(...lim.map((p) => p[1])) - 130,
  z1 = Math.max(...lim.map((p) => p[1])) + 130;
const B = [x0, z0, x1, z1].map(Math.round);
const memo = new Map();
const inB = (p) => {
  if (dansG(p)) return true;
  const k = Math.round(p[0] / 12) + ',' + Math.round(p[1] / 12);
  let v = memo.get(k);
  if (v === undefined) {
    v = pip(p, lim);
    if (!v) for (let i = 0; i < lim.length && !v; i++) v = segD(p, lim[i], lim[(i + 1) % lim.length]) < 130;
    memo.set(k, v);
  }
  return v;
};
const r1 = (v) => Math.round(v * 10) / 10,
  flat = (r) => r.flatMap((p) => [r1(p[0]), r1(p[1])]);
const pts = (w) => w.nodes.map((i) => N.get(i)?.p).filter(Boolean);
const area = (r) => {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i],
      q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
};
const open = (r) => {
  r = r.slice();
  while (r.length > 1 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.05) r.pop();
  return r;
};
function clean(r) {
  r = open(r);
  let ch = true;
  while (ch && r.length > 3) {
    ch = false;
    for (let i = 0; i < r.length; i++) {
      const a = r[(i + r.length - 1) % r.length],
        b = r[i],
        c = r[(i + 1) % r.length];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const dd = Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1])) / l;
      if (dd < 0.12 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.25) {
        r.splice(i, 1);
        ch = true;
        break;
      }
    }
  }
  return r;
}
function rings(rel) {
  const out = { outer: [], inner: [] };
  for (const role of ['outer', 'inner']) {
    let segs = rel.members
      .filter((m) => m.type == 'way' && (m.role || 'outer') == role && W.has(m.ref))
      .map((m) => W.get(m.ref).nodes.slice());
    while (segs.length) {
      let s = segs.shift(),
        g = true;
      while (s[0] != s.at(-1) && g) {
        g = false;
        for (let i = 0; i < segs.length; i++) {
          const t = segs[i];
          if (t[0] == s.at(-1)) {
            s.push(...t.slice(1));
          } else if (t.at(-1) == s.at(-1)) {
            s.push(...t.slice(0, -1).reverse());
          } else continue;
          segs.splice(i, 1);
          g = true;
          break;
        }
      }
      const r = s.map((i) => N.get(i)?.p).filter(Boolean);
      if (r.length > 3) out[role].push(r);
    }
  }
  return out;
}
const pip = (p, r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i],
      b = r[j];
    if (a[1] > p[1] != b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
const segD = (p, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    l = dx * dx + dz * dz;
  let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
};
const hash = (n) => {
  let x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const zones = [
  [48.1141, -1.6812, 95, 't'],
  [48.1112, -1.6838, 115, 't'],
  [48.1122, -1.6745, 85, 't'],
  [48.1127, -1.6799, 40, 't'],
  [48.1115, -1.679, 190, 's'],
].map((z) => [...P(z[0], z[1]), z[2], z[3]]);
// buildings
const out = {
  b: [],
  roads: [],
  rails: [],
  water: [],
  ground: [],
  green: [],
  trees: [],
  cross: [],
  named: {},
  B,
};
const src = [];
const used = new Set();
for (const rel of R)
  if (rel.tags?.building) {
    const g = rings(rel);
    for (const o of g.outer) src.push({ id: rel.id, t: rel.tags, o, h: g.inner.filter((i) => pip(i[0], o)) });
    // « outline » : le contour général d'un bâtiment décrit en plusieurs volumes, à garder tel quel
    rel.members.forEach((m) => m.role != 'outline' && used.add(m.ref));
  }
for (const w of W.values())
  if (w.tags?.building && !used.has(w.id) && w.nodes[0] == w.nodes.at(-1))
    src.push({ id: w.id, t: w.tags, o: pts(w), h: [] });
let roofFail = 0;
for (const s of src) {
  const t = s.t;
  if (+t.layer < 0 || t.location == 'underground' || /roof|houseboat|no/.test(t.building)) continue;
  let o = clean(s.o);
  if (o.length < 3) continue;
  let A = area(o);
  if (Math.abs(A) < 8) continue;
  if (A < 0) o.reverse();
  A = Math.abs(A);
  const c = [o.reduce((a, p) => a + p[0], 0) / o.length, o.reduce((a, p) => a + p[1], 0) / o.length];
  if (!inB(c) || (A < 15 && !dansG(c))) continue;
  const hs = s.h
    .map(clean)
    .filter((r) => r.length > 2 && Math.abs(area(r)) > 6)
    .map((r) => (area(r) > 0 ? r.reverse() : r));
  const r = hash(s.id % 99991),
    r2 = hash((s.id % 7919) + 3);
  const dc = Math.hypot(...c);
  let L = +t['building:levels'] || 0;
  if (!L && t.height) L = Math.max(1, Math.round((parseFloat(t.height) - 3) / 3));
  if (!L) L = A < 45 ? 1 : A < 90 ? 2 + ((r * 2) | 0) : dc < 500 ? 3 + ((r * 2.4) | 0) : 2 + ((r * 3) | 0);
  const neuf = c[0] < -639 || c[0] > 1048 || c[1] < -590 || c[1] > 545,
    sansL = !+t['building:levels'] && !t.height;
  if (neuf && sansL) {
    if (A > 2500) L = 1 + ((r * 2) | 0);
    else if (A < 140 || t.building == 'house') L = Math.min(L, 2);
  }
  let k = null;
  for (const z of zones)
    if (Math.hypot(c[0] - z[0], c[1] - z[1]) < z[2]) {
      if (z[3] == 't') {
        if (r2 < 0.78) {
          k = 'timber';
          break;
        }
      } else {
        k = r2 < 0.75 ? 'stone' : 'plaster';
        break;
      }
    }
  if (!k)
    k =
      L >= 6 || A > 1500
        ? 'modern'
        : r2 < 0.45
          ? 'plaster'
          : r2 < 0.62
            ? 'stone'
            : r2 < 0.8
              ? 'brick'
              : 'modern';
  if (k == 'timber') {
    if (A > 520) k = 'stone';
    else L = Math.min(Math.max(L, 3), 4);
  }
  if (/church|cathedral|chapel/.test(t.building) || /glise|asilique|hapelle|Notre-Dame/.test(t.name || '')) {
    k = 'church';
    L = A > 700 ? 5 : A > 250 ? 4 : 3;
  }
  const nm = t.name || '';
  if (/Parlement de Bretagne/.test(nm)) {
    k = 'grand';
    L = 4;
  }
  if (/Hôtel-de-Ville de R|Palais du Commerce|Opéra de R|Palais Saint-Georges|Musée des Beaux/.test(nm)) {
    k = 'grand';
    L = nm[0] == 'O' ? 4 : 3;
  }
  if (/Mordelaise|Duchesne/.test(nm)) {
    k = 'church';
    L = 3;
  }
  let roof = null;
  const flatR = (k == 'modern' && (A > 200 || L > 5)) || t['roof:shape'] == 'flat';
  if (!flatR) {
    const quad = o.length == 4 && !hs.length;
    if (quad && A < 260 && k != 'grand') {
      const l = (i) => Math.hypot(o[i][0] - o[(i + 1) % 4][0], o[i][1] - o[(i + 1) % 4][1]);
      const e = l(0) + l(2) < l(1) + l(3) ? 0 : 1;
      const m = (i) => [(o[i][0] + o[(i + 1) % 4][0]) / 2, (o[i][1] + o[(i + 1) % 4][1]) / 2];
      const w = (l(e) + l(e + 2)) / 2 / 2;
      const v = [...o.map((p) => [...p, 0]), [...m(e), w], [...m((e + 2) % 4), w]];
      const a = e,
        b = (e + 1) % 4,
        cc = (e + 2) % 4,
        dd = (e + 3) % 4;
      roof = {
        v,
        f: [
          [a, b, 4],
          [b, cc, 5, 4],
          [cc, dd, 5],
          [dd, a, 4, 5],
        ],
        g: 1,
      };
    } else
      try {
        const rr = [[...o, o[0]], ...hs.map((h) => [...h, h[0]])];
        const sk = SB.buildFromPolygon(rr);
        if (sk?.polygons?.length) roof = { v: sk.vertices, f: sk.polygons };
      } catch (e) {}
    if (!roof) roofFail++;
  }
  const b = { o: flat(o), k, l: L };
  if (hs.length) b.h = hs.map(flat);
  if (roof) {
    b.rv = roof.v.map((v) => v.map(r1)).flat();
    b.rf = roof.f;
  }
  if (nm) b.n = nm;
  out.b.push(b);
  if (
    nm &&
    /Parlement de B|Opéra|Hôtel-de-V|Cathédrale|Mordelaise|Commerce|Criée|Saint-Georges|Bonne-Nouv|Sauveur|Saint-Germain|Jacobins/.test(
      nm,
    )
  )
    out.named[nm] = { c: c.map(r1), A: Math.round(A), o: flat(o) };
}
// water
let ww = [];
for (const w of W.values())
  if (w.tags?.natural == 'water' && w.nodes[0] == w.nodes.at(-1)) {
    const p = pts(w);
    if (p.length > 3 && p.some(inB)) ww.push([p]);
  }
for (const rel of R)
  if (rel.tags?.natural == 'water') {
    const g = rings(rel);
    for (const o of g.outer) ww.push([[...o, o[0]]]);
    out.inn = g.inner.length;
  }
const PAD = 900,
  rect = [
    [
      [B[0] - PAD, B[1] - PAD],
      [B[2] + PAD, B[1] - PAD],
      [B[2] + PAD, B[3] + PAD],
      [B[0] - PAD, B[3] + PAD],
      [B[0] - PAD, B[1] - PAD],
    ],
  ];
const q = (ps) => ps.map((r) => r.map((p) => [r1(p[0]), r1(p[1])]));
let isl = [];
for (const rel of R) if (rel.tags?.natural == 'water') isl.push(...rings(rel).inner.map((r) => [r]));
let wu = pc.intersection(pc.union(...ww.map(q)), rect);
if (isl.length) wu = pc.difference(wu, ...isl.map(q));
out.water = wu.map((p) => p.map((r) => flat(open(r))));
out.ground = pc.difference(rect, wu).map((p) => p.map((r) => flat(open(r))));
// roads
const WD = {
  motorway: 10.5,
  trunk: 10.5,
  motorway_link: 5.5,
  trunk_link: 5.5,
  secondary_link: 5.5,
  tertiary_link: 5.5,
  primary: 9,
  secondary: 8,
  tertiary: 7,
  primary_link: 6,
  residential: 5.5,
  unclassified: 6,
  living_street: 5,
  service: 3.6,
  busway: 6.5,
  pedestrian: 6,
  footway: 2,
  cycleway: 2.2,
  path: 1.6,
  steps: 2.4,
};
// escaliers et passerelles intérieurs des Champs Libres, et l'allée qui finit dans leur porte
const DEDANS = new Set([413469067, 510721377, 510721378, 510721379, 510721380, 510721385, 625759541]);
for (const w of W.values()) {
  const t = w.tags || {};
  const h = t.highway;
  if (
    DEDANS.has(w.id) ||
    !WD[h] ||
    (t.area == 'yes' && h != 'pedestrian') ||
    t.indoor == 'yes' ||
    +t.layer < 0 ||
    +t.level < 0 ||
    (t.tunnel && t.tunnel != 'building_passage' && !/ary|resid|unclass/.test(h))
  )
    continue;
  const p = pts(w);
  if (p.length < 2 || !p.some(inB)) continue;
  if (
    !p.some(dansG) &&
    (/sidewalk|crossing/.test(t.footway || '') || /parking_aisle|driveway/.test(t.service || ''))
  )
    continue;
  if (t.area == 'yes' || (h == 'pedestrian' && w.nodes[0] == w.nodes.at(-1))) {
    out.green.push({ k: 'plaza', p: flat(open(p)), n: t.name });
    continue;
  }
  let wd = WD[h];
  if (+t.lanes > 1 && /ary|trunk|motorway/.test(h) && !/link/.test(h)) wd = Math.min(14, +t.lanes * 3.2);
  if (parseFloat(t.width)) wd = Math.min(16, parseFloat(t.width));
  const o = {
    k:
      h == 'unclassified'
        ? 'residential'
        : /^(motorway|trunk)$/.test(h)
          ? 'primary'
          : /_link/.test(h)
            ? 'primary_link'
            : h,
    w: wd,
    p: flat(p),
    i: w.nodes.map((i) => i),
  };
  if (t.name) o.n = t.name;
  if (t.oneway == 'yes' || /^motorway/.test(h) || t.junction == 'roundabout') o.o = 1;
  if (t.oneway == '-1') o.o = -1;
  if (t.bridge) o.b = 1;
  if (t.tunnel) o.t = 1;
  if (/no|private/.test(t.access || '') || t.service == 'parking_aisle' || t.motor_vehicle == 'no') o.x = 1;
  out.roads.push(o);
  if (/ary|resid|living/.test(h))
    for (let i = 1; i < w.nodes.length - 1; i++) {
      const n = N.get(w.nodes[i]);
      if (n?.t?.highway == 'crossing') {
        const a = p[i - 1],
          b = p[i + 1];
        if (a && b)
          out.cross.push([r1(n.p[0]), r1(n.p[1]), +Math.atan2(b[0] - a[0], b[1] - a[1]).toFixed(2), wd]);
      }
    }
}
for (const w of W.values()) {
  const t = w.tags || {};
  if (t.railway != 'rail' || t.tunnel || +t.layer < 0) continue;
  const p = pts(w);
  if (p.length > 1 && p.some(inB)) out.rails.push(flat(p));
}
for (const r of out.roads) delete r.i;
const gk = (t) =>
  /park|garden/.test(t.leisure || '')
    ? 'park'
    : t.leisure == 'pitch'
      ? /soccer|rugby|football|baseball|archery|cricket/.test(t.sport || '') &&
        !/tartan|asphalt|concrete|clay/.test(t.surface || '')
        ? 'grass'
        : 'pitch'
      : /grass|forest/.test(t.landuse || '')
        ? 'grass'
        : t.place == 'square'
          ? 'plaza'
          : t.landuse == 'railway'
            ? 'rail'
            : /meadow|farmland/.test(t.landuse || '') || t.natural == 'wood'
              ? 'grass'
              : null;
for (const w of W.values()) {
  const k = w.tags && gk(w.tags);
  if (k && w.nodes[0] == w.nodes.at(-1)) {
    const p = open(pts(w));
    if (p.length > 2 && p.some(inB)) out.green.push({ k, p: flat(p), n: w.tags.name });
  }
}
for (const rel of R) {
  const k = gk(rel.tags || {});
  if (k)
    for (const o of rings(rel).outer)
      if (o.some(inB)) out.green.push({ k, p: flat(open(o)), n: rel.tags.name });
}
for (const n of N.values()) {
  if (!inB(n.p) || !n.t) continue;
  const t = n.t;
  if (t.natural == 'tree') out.trees.push(...n.p.map(r1));
}
// plan commun (rues, eau, parcs) et un fichier de bâtiments par secteur de 1024 m ; coordonnées en décimètres, par différences
const dl = (a) => {
  const o = [];
  let x = 0,
    z = 0;
  for (let i = 0; i < a.length; i += 2) {
    const X = Math.round(a[i] * 10),
      Z = Math.round(a[i + 1] * 10);
    o.push(X - x, Z - z);
    x = X;
    z = Z;
  }
  return o;
};
const S = {},
  SQ = 1024,
  sec = (x, z) => (S[Math.floor(x / SQ) + '_' + Math.floor(z / SQ)] ||= { b: [], trees: [], spots: [] });
for (const b of out.b) {
  const X = b.o.filter((v, i) => i % 2 == 0),
    Z = b.o.filter((v, i) => i % 2);
  sec((Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Z) + Math.max(...Z)) / 2).b.push(b);
}
for (let i = 0; i < out.trees.length; i += 2)
  sec(out.trees[i], out.trees[i + 1]).trees.push(out.trees[i], out.trees[i + 1]);
// « spots » (les commerces) est rempli ensuite par tools/commerces.mjs
fs.rmSync('data/secteurs', { recursive: true, force: true });
fs.mkdirSync('data/secteurs');
for (const k in S) fs.writeFileSync(`data/secteurs/${k}.json`, JSON.stringify(S[k]));
const plan = {
  B,
  lim: flat(lim),
  sect: Object.keys(S),
  roads: out.roads.map((r) => ({ ...r, p: dl(r.p) })),
  rails: out.rails.map(dl),
  water: out.water.map((p) => p.map(dl)),
  ground: out.ground.map((p) => p.map(dl)),
  green: out.green.map((g) => ({ k: g.k, p: dl(g.p), n: g.n })),
  cross: out.cross,
};
fs.writeFileSync('data/plan.json', JSON.stringify(plan));
const T = Object.keys(S)
  .map((k) => (fs.statSync(`data/secteurs/${k}.json`).size / 1024) | 0)
  .sort((a, b) => a - b);
const kk = {};
out.b.forEach((b) => (kk[b.k] = (kk[b.k] || 0) + 1));
console.log({
  b: out.b.length,
  kk,
  roofFail,
  roads: out.roads.length,
  pts: out.roads.reduce((a, r) => a + r.p.length / 2, 0),
  rails: out.rails.length,
  water: out.water.length,
  eauPts: out.water.reduce((a, p) => a + p.reduce((b, r) => b + r.length / 2, 0), 0),
  ground: out.ground.length,
  green: out.green.length,
  trees: out.trees.length / 2,
  cross: out.cross.length,
  B,
  lim: lim.length,
  plan: (fs.statSync('data/plan.json').size / 1024) | 0,
  secteurs: T.length,
  mediane: T[T.length >> 1],
  max: T.at(-1),
  total: T.reduce((a, b) => a + b),
});
