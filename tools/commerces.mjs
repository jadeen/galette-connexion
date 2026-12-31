// Commerces de Rennes : export OpenStreetMap (non inclus) → liste « spots » de chaque data/secteurs/*.json
//
// L'export data/brut/commerces.json vient d'Overpass, avec « out tags geom » sur les étiquettes shop, amenity
// (restaurant, bar, pharmacy, bank…) et office. Chaque commerce est posé sur un mur qui donne sur la rue,
// et rangé dans le même fichier que son bâtiment : [x, z, métier, nom].
import fs from 'fs';

const LAT = 48.1113,
  LON = -1.68,
  KY = 111320,
  KX = KY * Math.cos((LAT * Math.PI) / 180),
  P = (lat, lon) => [(lon - LON) * KX, -(lat - LAT) * KY],
  DIR = 'data/secteurs/';

// Le numéro du métier est sa place dans cette liste. Même ordre que METIERS, dans src/ville/commerces.ts.
const METIERS = [
  ['boutique', null],
  ['boulangerie', /^(bakery|pastry|chocolate|confectionery)$/],
  ['restaurant', /^restaurant$/],
  ['bar', /^(bar|pub|nightclub|biergarten)$/],
  ['café', /^(cafe|ice_cream|tea|coffee)$/],
  ['pharmacie', /^pharmacy$/],
  ['coiffeur', /^(hairdresser|beauty|cosmetics|massage|tattoo|perfumery|nail_salon|hairdresser_supply)$/],
  [
    'vêtements',
    /^(clothes|shoes|fashion_accessories|boutique|bag|leather|fabric|sewing|second_hand|charity)$/,
  ],
  [
    'librairie',
    /^(books|newsagent|tobacco|music|games|toys|stationery|comics|copyshop|art|frame|musical_instrument|cinema|video_games|e-cigarette|collector|hobby|craft)$/,
  ],
  ['fleuriste', /^(florist|garden_centre|plant_nursery)$/],
  ['bijouterie', /^(jewelry|optician|watches|hearing_aids|gold_buyer|antiques|gift)$/],
  ['épicerie', /^(convenience|supermarket|greengrocer|frozen_food|health_food|farm|general|wholesale|food)$/],
  ['bouche', /^(butcher|deli|cheese|wine|alcohol|seafood|spices|beverages|pasta)$/],
  [
    'agence',
    /^(bank|post_office|travel_agency|estate_agent|insurance|employment_agency|travel_agent|funeral_directors|laundry|dry_cleaning|ticket|mobile_phone|telecommunication|computer|electronics|bureau_de_change|money_transfer|medical_supply|money_lender|lottery|bookmaker)$/,
  ],
  ['restauration rapide', /^fast_food$/],
  [
    'atelier',
    /^(car|car_repair|car_parts|motorcycle|motorcycle_repair|bicycle|tyres|gas|storage_rental|rental|tool_hire|trade|scooter)$/,
  ],
  [
    'maison',
    /^(furniture|interior_decoration|kitchen|doityourself|hardware|paint|bed|bathroom_furnishing|electrical|lighting|carpet|curtain|flooring|tiles|houseware|household_linen|fireplace|doors|glaziery|appliance|candles|locksmith)$/,
  ],
  ['vide', /^vacant$/],
];

/** Étiquettes OpenStreetMap → numéro du métier, ou -1 si ce n'est pas un commerce sur rue. */
function metier(t) {
  const k =
    t.shop && t.shop != 'yes'
      ? t.shop
      : /^(restaurant|bar|cafe|fast_food|pharmacy|bank|pub|ice_cream|post_office|cinema|nightclub|biergarten)$/.test(
            t.amenity || '',
          )
        ? t.amenity
        : /^(estate_agent|insurance|employment_agency|travel_agent)$/.test(t.office || '')
          ? t.office
          : t.shop;
  if (!k || k == 'no') return -1;
  // « coiffeur;beauté » : la première étiquette suffit
  const i = METIERS.findIndex(([, re]) => re?.test(k.split(';')[0]));
  return i < 0 ? 0 : i;
}

/** Nom à écrire sur l'enseigne : sans la ville ni les précisions entre parenthèses, et pas trop long. */
function nom(t) {
  // une poste ou une agence de quartier porte sur sa façade le nom de l'enseigne, pas celui du quartier
  const enseigne =
    t.amenity == 'post_office' ? 'La Poste' : t.amenity == 'bank' ? t.brand || t.name : t.name || t.brand;
  let n = (enseigne || '')
    .replace(/\s*\(.*?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  n = n.replace(/\s*[-–|,]?\s*Rennes(\s+(Centre|Nord|Sud|Est|Ouest))?$/i, (m) =>
    n.length - m.length > 3 && /[-–|,]/.test(m) ? '' : m,
  );
  if (n.length > 26) n = n.split(/\s+[-–|:]\s+/)[0];
  return n.length > 34 ? n.slice(0, 33).replace(/\s\S*$/, '') + '…' : n;
}

// ---------- la ville : murs des bâtiments et rues ----------
const S = {},
  murs = new Map(),
  bat = new Map(),
  rues = new Map(),
  C = 24;
const range = (grille, a, b, v) => {
  for (let i = Math.floor(Math.min(a[0], b[0]) / C); i <= Math.max(a[0], b[0]) / C; i++)
    for (let j = Math.floor(Math.min(a[1], b[1]) / C); j <= Math.max(a[1], b[1]) / C; j++) {
      const k = i + '_' + j;
      grille.has(k) ? grille.get(k).push(v) : grille.set(k, [v]);
    }
};
const autour = (grille, x, z, r) => {
  const o = new Set();
  for (let i = Math.floor((x - r) / C); i <= (x + r) / C; i++)
    for (let j = Math.floor((z - r) / C); j <= (z + r) / C; j++)
      for (const v of grille.get(i + '_' + j) || []) o.add(v);
  return o;
};
const paires = (a) => a.reduce((o, v, i) => (i % 2 ? o.at(-1).push(v) : o.push([v]), o), []);
const dedans = (x, z, c) => {
  let d = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++)
    if (
      c[i][1] > z != c[j][1] > z &&
      x < ((c[j][0] - c[i][0]) * (z - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]
    )
      d = !d;
  return d;
};
/** Distance de (x, z) au segment a-b, et place du point le plus proche (0 à 1). */
const dist = (x, z, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t];
};
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
  const k = f.slice(0, -5);
  S[k] = JSON.parse(fs.readFileSync(DIR + f));
  for (const b of S[k].b) {
    const r = paires(b.o);
    if (r.length < 3) continue;
    const aire = r.reduce(
        (s, p, i) => s + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1],
        0,
      ),
      X = r.map((p) => p[0]),
      Z = r.map((p) => p[1]);
    range(bat, [Math.min(...X), Math.min(...Z)], [Math.max(...X), Math.max(...Z)], r);
    for (let i = 0; i < r.length; i++) {
      const a = r[i],
        c = r[(i + 1) % r.length],
        L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L < 3.2) continue;
      const s = Math.sign(aire) / L;
      range(murs, a, c, { a, c, L, k, n: [(c[1] - a[1]) * s, -(c[0] - a[0]) * s], pris: 0, r });
    }
  }
}
for (const q of JSON.parse(fs.readFileSync('data/plan.json')).roads) {
  if (/service|track|steps|path|cycleway/.test(q.k)) continue;
  let x = 0,
    z = 0;
  const p = paires(q.p).map(([a, b]) => [(x += a) / 10, (z += b) / 10]);
  for (let i = 1; i < p.length; i++)
    range(rues, p[i - 1], p[i], { a: p[i - 1], b: p[i], n: q.n, pied: q.k == 'footway' });
}
const libre = (m) => {
  if (m.libre === undefined) {
    const x = (m.a[0] + m.c[0]) / 2 + m.n[0] * 2,
      z = (m.a[1] + m.c[1]) / 2 + m.n[1] * 2;
    m.libre = ![...autour(bat, x, z, 1)].some((r) => dedans(x, z, r));
  }
  return m.libre;
};
/** À quel point ce mur donne-t-il sur la rue ? Petit = bien. rue : nom de la rue de l'adresse. */
const versRue = (m, rue) => {
  const x = (m.a[0] + m.c[0]) / 2 + m.n[0] * 1.5,
    z = (m.a[1] + m.c[1]) / 2 + m.n[1] * 1.5;
  let d = 40;
  for (const s of autour(rues, x, z, 40)) {
    const e = dist(x, z, s.a, s.b)[0] + (s.pied ? 5 : 0) + (rue && s.n && s.n != rue ? 6 : 0);
    // une rue derrière le mur ne compte pas
    const mx = (s.a[0] + s.b[0]) / 2 - x,
      mz = (s.a[1] + s.b[1]) / 2 - z;
    if (e < d && (e < 6 || mx * m.n[0] + mz * m.n[1] > 0)) d = e;
  }
  return d;
};

// ---------- chaque commerce cherche son mur ----------
const E = JSON.parse(fs.readFileSync('data/brut/commerces.json')).elements,
  vus = new Set(),
  liste = [],
  bilan = { lus: E.length, places: 0, sansMur: 0, sansNom: 0, doublons: 0, metiers: {} };
for (const e of E) {
  const t = e.tags || {},
    m = metier(t);
  if (m < 0) continue;
  const n = m == 17 ? '' : nom(t);
  if (!n && m != 17) bilan.sansNom++;
  const geo = e.geometry?.map((g) => P(g.lat, g.lon)),
    c = geo
      ? [geo.reduce((s, p) => s + p[0], 0) / geo.length, geo.reduce((s, p) => s + p[1], 0) / geo.length]
      : e.bounds
        ? P((e.bounds.minlat + e.bounds.maxlat) / 2, (e.bounds.minlon + e.bounds.maxlon) / 2)
        : P(e.lat, e.lon),
    cle = n.toLowerCase() + '|' + Math.round(c[0] / 25) + '|' + Math.round(c[1] / 25);
  if (n && vus.has(cle)) {
    bilan.doublons++;
    continue;
  }
  vus.add(cle);
  // un commerce dessiné comme un bâtiment entier : on regarde ses propres murs
  const candidats = [];
  for (const w of geo ? new Set(geo.flatMap((p) => [...autour(murs, ...p, 3)])) : autour(murs, ...c, 12)) {
    const mx = (w.a[0] + w.c[0]) / 2,
      mz = (w.a[1] + w.c[1]) / 2,
      [d, u] = geo
        ? [Math.min(...geo.map((p, i) => (i ? dist(mx, mz, geo[i - 1], p)[0] : 99))), 0.5]
        : dist(...c, w.a, w.c);
    if (d > (geo ? 1.5 : 9) || !libre(w)) continue;
    candidats.push([d + versRue(w, t['addr:street']) * 0.35 - (geo ? Math.min(w.L, 30) * 0.12 : 0), w, u]);
  }
  candidats.sort((a, b) => a[0] - b[0]);
  if (candidats.length) liste.push({ candidats, m, n });
  else {
    bilan.sansMur++;
    if (process.argv[2]) console.log(n, c.map(Math.round), 'aucun mur');
  }
}
liste.sort((a, b) => a.candidats[0][0] - b.candidats[0][0]);
for (const k in S) S[k].spots = [];
for (const { candidats, m, n } of liste) {
  // une devanture demande près de trois mètres ; si le mur est plein, on essaie le suivant
  const q = candidats.find(([, w]) => (w.pris + 1) * 2.9 <= w.L + 0.6);
  if (!q) {
    bilan.sansMur++;
    if (process.argv[2]) console.log(n, 'mur plein');
    continue;
  }
  const [, w, u] = q,
    t = Math.max(1.3 / w.L, Math.min(1 - 1.3 / w.L, u)),
    r1 = (v) => Math.round(v * 10) / 10;
  w.pris++;
  S[w.k].spots.push([r1(w.a[0] + (w.c[0] - w.a[0]) * t), r1(w.a[1] + (w.c[1] - w.a[1]) * t), m, n]);
  bilan.places++;
  bilan.metiers[METIERS[m][0]] = (bilan.metiers[METIERS[m][0]] || 0) + 1;
}
for (const k in S) {
  S[k].spots.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  fs.writeFileSync(`${DIR}${k}.json`, JSON.stringify(S[k]));
}
console.log(bilan);
