// Réseau STAR : horaires officiels (GTFS, licence ODbL) → data/star/reseau.json + un fichier par jour (j0 = lundi … j6 = dimanche)
// node tools/star.mjs [dossier GTFS déjà décompressé]. Sans dossier : télécharge la version du jour.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import readline from 'readline';
const URL_GTFS = 'https://www.data.gouv.fr/api/1/datasets/r/0644f537-575e-4cce-9570-06165d6f3b27',
  GBFS = 'https://eu.ftp.opendatasoft.com/star/gbfs/';
let dir = process.argv[2];
if (!dir) {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'star-'));
  const z = path.join(dir, 'g.zip'),
    r = await fetch(URL_GTFS);
  if (!r.ok) throw Error('GTFS ' + r.status);
  fs.writeFileSync(z, Buffer.from(await r.arrayBuffer()));
  execFileSync('unzip', ['-qo', z, '-d', dir]);
}
const B = JSON.parse(fs.readFileSync('data/plan.json', 'utf8')).B,
  KX = 111320 * Math.cos((48.1113 * Math.PI) / 180),
  xz = (la, lo) => [(+lo + 1.68) * KX, (48.1113 - la) * 111200],
  dedans = (p, m = 0) => p[0] > B[0] - m && p[0] < B[2] + m && p[1] > B[1] - m && p[1] < B[3] + m;
const champs = (l) => {
  if (!l.includes('"')) return l.split(',');
  const o = [];
  let q = false,
    c = '';
  for (const ch of l) {
    if (ch == '"') q = !q;
    else if (ch == ',' && !q) {
      o.push(c);
      c = '';
    } else c += ch;
  }
  o.push(c);
  return o;
};
async function lis(f, fn) {
  let h = null;
  for await (const l of readline.createInterface({
    input: fs.createReadStream(path.join(dir, f + '.txt')),
    crlfDelay: Infinity,
  })) {
    if (!l) continue;
    const v = champs(l);
    if (!h) {
      h = Object.fromEntries(v.map((k, i) => [k.replace(/^\uFEFF/, ''), i]));
      continue;
    }
    fn(v, h);
  }
}
const sec = (t) => {
    const [a, b, c] = t.split(':');
    return a * 3600 + b * 60 + +c;
  },
  dl = (p) => {
    let x = 0,
      z = 0;
    const o = [];
    for (const q of p) {
      const a = Math.round(q[0] * 10),
        b = Math.round(q[1] * 10);
      o.push(a - x, b - z);
      x = a;
      z = b;
    }
    return o;
  };
const simple = (p, e) => {
  if (p.length < 3) return p;
  const k = new Uint8Array(p.length);
  k[0] = k[p.length - 1] = 1;
  const S = [[0, p.length - 1]];
  while (S.length) {
    const [a, b] = S.pop(),
      dx = p[b][0] - p[a][0],
      dz = p[b][1] - p[a][1],
      L = dx * dx + dz * dz;
    let m = e,
      n = -1;
    for (let i = a + 1; i < b; i++) {
      const t = L ? Math.max(0, Math.min(1, ((p[i][0] - p[a][0]) * dx + (p[i][1] - p[a][1]) * dz) / L)) : 0,
        d = Math.hypot(p[i][0] - p[a][0] - t * dx, p[i][1] - p[a][1] - t * dz);
      if (d > m) {
        m = d;
        n = i;
      }
    }
    if (n > 0) {
      k[n] = 1;
      S.push([a, n], [n, b]);
    }
  }
  return p.filter((_, i) => k[i]);
};

// les sept prochains jours couverts par le fichier : un par jour de semaine
let debut, fin;
await lis('feed_info', (v, h) => {
  debut = v[h.feed_start_date];
  fin = v[h.feed_end_date];
});
const D = (s) => new Date(Date.UTC(s.slice(0, 4), s.slice(4, 6) - 1, s.slice(6, 8), 12)),
  cle = (d) => d.toISOString().slice(0, 10).replace(/-/g, ''),
  auj = cle(new Date()),
  d0 = D(auj > debut && auj <= fin ? auj : debut),
  jours = [];
for (let i = 0; i < 7; i++) {
  const d = new Date(+d0 + i * 864e5);
  jours.push({ date: cle(d), j: (d.getUTCDay() + 6) % 7, S: new Set() });
}
const JK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
await lis('calendar', (v, h) => {
  for (const q of jours)
    if (v[h[JK[q.j]]] == '1' && v[h.start_date] <= q.date && v[h.end_date] >= q.date)
      q.S.add(v[h.service_id]);
});
await lis('calendar_dates', (v, h) => {
  for (const q of jours)
    if (v[h.date] == q.date)
      v[h.exception_type] == '1' ? q.S.add(v[h.service_id]) : q.S.delete(v[h.service_id]);
});
const actif = new Set(jours.flatMap((q) => [...q.S]));
const L = new Map(),
  lignes = [];
await lis('routes', (v, h) => {
  const l = {
    id: v[h.route_id],
    n: v[h.route_short_name],
    nom: v[h.route_long_name],
    c: '#' + (v[h.route_color] || '888888'),
    t: '#' + (v[h.route_text_color] || 'FFFFFF'),
    m: v[h.route_type] == '1' ? 1 : 0,
  };
  L.set(l.id, l);
});
const A = new Map();
await lis('stops', (v, h) => {
  if (v[h.location_type] == '1') return;
  A.set(v[h.stop_id], { id: v[h.stop_id], n: v[h.stop_name], p: xz(v[h.stop_lat], v[h.stop_lon]) });
});
const T = new Map();
await lis('trips', (v, h) => {
  if (!actif.has(v[h.service_id])) return;
  T.set(v[h.trip_id], {
    id: v[h.trip_id],
    l: v[h.route_id],
    s: v[h.service_id],
    d: v[h.trip_headsign],
    g: v[h.shape_id],
    a: [],
  });
});
await lis('stop_times', (v, h) => {
  const t = T.get(v[h.trip_id]);
  if (t)
    t.a.push([+v[h.stop_sequence], v[h.stop_id], sec(v[h.departure_time]), +v[h.shape_dist_traveled] || 0]);
});
const G = new Map();
{
  const util = new Set([...T.values()].map((t) => t.g));
  await lis('shapes', (v, h) => {
    const k = v[h.shape_id];
    if (!util.has(k)) return;
    if (!G.has(k)) G.set(k, []);
    G.get(k).push([...xz(v[h.shape_pt_lat], v[h.shape_pt_lon]), +v[h.shape_dist_traveled] || 0]);
  });
}

// parcours : une suite d'arrêts sur un tracé, coupée à ce que montre le jeu
const arrets = [],
  iA = new Map(),
  iL = new Map(),
  par = [],
  iP = new Map(),
  prof = [],
  iF = new Map(),
  J = jours.map(() => new Map());
const arret = (id) => {
    if (!iA.has(id)) {
      const a = A.get(id);
      iA.set(id, arrets.length);
      arrets.push([a.id.replace(/^7-/, ''), a.n, Math.round(a.p[0] * 10) / 10, Math.round(a.p[1] * 10) / 10]);
    }
    return iA.get(id);
  },
  ligne = (id) => {
    if (!iL.has(id)) {
      iL.set(id, lignes.length);
      lignes.push(L.get(id));
    }
    return iL.get(id);
  };
function parcours(t, a, b) {
  const k = [t.l, t.d, t.g, a, b, t.a.slice(a, b).map((q) => q[1])].join('|');
  if (iP.has(k)) return iP.get(k);
  const g = G.get(t.g),
    P = t.a.slice(a, b).map((q) => A.get(q[1]).p);
  let S = 0;
  const cum = g.map((p, i) => (i ? (S += Math.hypot(p[0] - g[i - 1][0], p[1] - g[i - 1][1])) : 0));
  // place de chaque arrêt sur le tracé, toujours en avançant
  let deb = 0;
  const at = P.map((p, n) => {
    const att = t.a[a + n][3],
      gm = g[g.length - 1][2] || 1;
    let best = 1e9,
      s = deb;
    for (let i = 1; i < g.length; i++) {
      if (cum[i] < deb - 0.1) continue;
      const p0 = g[i - 1],
        p1 = g[i],
        dx = p1[0] - p0[0],
        dz = p1[1] - p0[1],
        l = dx * dx + dz * dz || 1,
        u = Math.max(0, Math.min(1, ((p[0] - p0[0]) * dx + (p[1] - p0[1]) * dz) / l)),
        q = cum[i - 1] + u * (cum[i] - cum[i - 1]);
      if (q < deb) continue;
      const d =
        Math.hypot(p[0] - p0[0] - u * dx, p[1] - p0[1] - u * dz) + Math.abs(q - (att / gm) * S) * 0.08;
      if (d < best) {
        best = d;
        s = q;
      }
    }
    deb = s;
    return s;
  });
  const s0 = at[0],
    s1 = at[at.length - 1],
    pt = (s) => {
      let i = 1;
      while (i < g.length - 1 && cum[i] < s) i++;
      const u = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return [g[i - 1][0] + (g[i][0] - g[i - 1][0]) * u, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * u];
    };
  const bouts = at
      .map((s, i) =>
        i
          ? simple(
              [pt(at[i - 1]), ...g.filter((_, k) => cum[k] > at[i - 1] + 0.5 && cum[k] < s - 0.5), pt(s)],
              0.8,
            )
          : null,
      )
      .slice(1),
    tr = [bouts[0][0]],
    pos = [0];
  let q = 0;
  for (const e of bouts) {
    for (let i = 1; i < e.length; i++) {
      q += Math.hypot(e[i][0] - e[i - 1][0], e[i][1] - e[i - 1][1]);
      tr.push(e[i]);
    }
    pos.push(Math.round(q));
  }
  iP.set(k, par.length);
  par.push({ l: ligne(t.l), d: t.d, s: t.a.slice(a, b).map((q) => arret(q[1])), p: dl(tr), a: pos });
  return iP.get(k);
}
let nT = 0;
for (const t of T.values()) {
  t.a.sort((a, b) => a[0] - b[0]);
  const metro = L.get(t.l)?.m;
  let a = 0;
  if (!G.get(t.g) || t.a.length < 2) continue;
  while (a < t.a.length) {
    const ok = (i) => metro || dedans(A.get(t.a[i][1]).p);
    if (!ok(a)) {
      a++;
      continue;
    }
    let b = a;
    while (b < t.a.length && ok(b)) b++;
    if (b - a > 1) {
      const p = parcours(t, a, b),
        h0 = t.a[a][2],
        f = t.a.slice(a + 1, b).map((q, i) => q[2] - t.a[a + i][2]),
        k = f.join();
      if (!iF.has(k)) {
        iF.set(k, prof.length);
        prof.push(f);
      }
      const num = +(/-(\d+)$/.exec(t.id)?.[1] || 0);
      jours.forEach((q, j) => {
        if (!q.S.has(t.s)) return;
        const m = J[j];
        if (!m.has(p)) m.set(p, []);
        m.get(p).push([h0, iF.get(k), num]);
        nT++;
      });
    }
    a = b;
  }
}
// vélos en libre-service : emplacements, et dernier relevé en secours
let velos = [],
  releve = 0;
try {
  const [i, s] = await Promise.all(
      ['station_information', 'station_status'].map(async (f) => (await fetch(GBFS + f + '.json')).json()),
    ),
    m = new Map(s.data.stations.map((q) => [q.station_id, q]));
  releve = s.last_updated;
  velos = i.data.stations
    .map((q) => ({ q, p: xz(q.lat, q.lon), s: m.get(q.station_id) || {} }))
    .filter((v) => dedans(v.p))
    .map(({ q, p, s }) => [
      q.station_id,
      q.name,
      +p[0].toFixed(1),
      +p[1].toFixed(1),
      q.capacity,
      s.num_bikes_available ?? 0,
      s.num_docks_available ?? 0,
    ]);
} catch (e) {
  console.warn('vélos : relevé indisponible', e.message);
  try {
    ({ velos, releve } = JSON.parse(fs.readFileSync('data/star/reseau.json', 'utf8')));
  } catch (_) {}
}
fs.mkdirSync('data/star', { recursive: true });
fs.writeFileSync(
  'data/star/reseau.json',
  JSON.stringify({ jours: jours.map((q) => [q.j, q.date]), lignes, arrets, par, prof, velos, releve }),
);
jours.forEach((q, j) => {
  const o = {};
  for (const [p, l] of J[j]) {
    l.sort((a, b) => a[0] - b[0]);
    let h = 0,
      n = 0;
    o[p] = l.flatMap(([a, f, k]) => {
      const r = [a - h, f, k - n];
      h = a;
      n = k;
      return r;
    });
  }
  fs.writeFileSync(`data/star/j${q.j}.json`, JSON.stringify(o));
});
console.log({
  jours: jours.map((q) => q.date).join(' '),
  lignes: lignes.length,
  arrets: arrets.length,
  parcours: par.length,
  profils: prof.length,
  passages: nT,
  velos: velos.length,
  Mo: fs
    .readdirSync('data/star')
    .map((f) => f + ' ' + (fs.statSync('data/star/' + f).size / 1e6).toFixed(2))
    .join(', '),
});
