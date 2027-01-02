/**
 * Le boulevard de Chézy et la rue de Dinan, le long du canal.
 *
 * D'après les photos de rue Panoramax (2018 à 2023). Même principe que la place de la République : SPECS (plan.ts)
 * reconnaît chaque bâtiment à son centre et lui donne un style, qui est une fonction d'immeubles.ts.
 *
 * prepare() passe avant la ville, chezyBuild() pose le décor, chezyLife() plante arbres et lampadaires.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  MURET,
  longe,
  PISTE,
  BERGE,
  ALLEE,
  PISTE_SUD,
  ligne,
  BRIQUE,
  SOMBRE,
  CLAIR,
  berge,
  chezyD,
} from './plan.js';
import { Path, rvb } from '../contours.js';
import { Kit } from '../kit.js';
import { rng, toon } from '../../image/textures.js';
import { boiteArrondie } from '../../commun/geo.js';
import type { City } from '../../ville/ville.js';
import type { Point } from '../../commun/types.js';

// muret et garde-corps entre le passage bas et le boulevard
function muret(city: City) {
  for (let i = 1; i < MURET.length; i++) {
    const a = MURET[i - 1],
      b = MURET[i],
      P = new Path([a, b]),
      K = new Kit(city, ...a),
      f = P.frame(P.L / 2),
      n = Math.round(P.L / 2);
    K.box(f, P.L, 0.45, 0.3, 0, 0, 0, 'uni', rvb('#a9a498'));
    for (let k = 0; k < n; k++) {
      const u = P.at((k / n) * P.L),
        v = P.at(((k + 1) / n) * P.L);
      K.quad(
        'rail',
        [
          [u[0], 0.45, u[1]],
          [v[0], 0.45, v[1]],
          [v[0], 1.4, v[1]],
          [u[0], 1.4, u[1]],
        ],
        [f.n[0], 0, f.n[1]],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        [1, 1, 1],
      );
    }
    city.addSeg(...a, ...b, 1.4, 1);
  }
}

// mur de clôture en schiste, ouvert là où passe un chemin
function mur(city: City, trace: Point[], haut: number) {
  const roads = city.D.roads.filter((r) => !r.t),
    coupe = (a: Point, b: Point) => {
      const o = [];
      for (const r of roads)
        for (let i = 1; i < r.pts.length; i++) {
          const p = r.pts[i - 1],
            q = r.pts[i],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            ex = q[0] - p[0],
            ez = q[1] - p[1],
            den = dx * ez - dz * ex;
          if (Math.abs(den) < 1e-6) continue;
          const t = ((p[0] - a[0]) * ez - (p[1] - a[1]) * ex) / den,
            w = ((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / den;
          if (t >= -0.02 && t <= 1.02 && w >= 0 && w <= 1) o.push([t * Math.hypot(dx, dz), r.w / 2 + 1]);
        }
      return o.sort((p, q) => p[0] - q[0]);
    };
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1],
      b = trace[i],
      P = new Path([a, b]),
      K = new Kit(city, ...a),
      f = P.frame(P.L / 2);
    let s = 0;
    const bout = (s0: number, s1: number) => {
      if (s1 - s0 < 0.8) return;
      const u = P.at(s0),
        v = P.at(s1),
        o = (p: number[], d: number): Point => [p[0] + f.n[0] * d, p[1] + f.n[1] * d];
      for (const [p, q] of [
        [o(u, 0.22), o(v, 0.22)],
        [o(v, -0.22), o(u, -0.22)],
      ])
        K.wall(new Path([p, q]), 0, s1 - s0, 0, { h: haut, m: 'schiste' });
      const m = P.frame((s0 + s1) / 2);
      K.box(m, s1 - s0 + 0.1, 0.14, 0.62, 0, haut, 0, 'granit', [0.9, 0.9, 0.9]);
      for (const e of [-1, 1])
        K.box(m, 0.16, haut, 0.46, e * ((s1 - s0) / 2), 0, 0, 'granit', [0.85, 0.85, 0.85]);
      city.addSeg(...u, ...v, haut);
    };
    for (const [t, w] of coupe(a, b)) {
      bout(s, t - w);
      s = Math.max(s, t + w);
    }
    bout(s, P.L);
  }
}

// après la chaussée : bâtiments, revêtements, murs
export function chezyBuild(city: City) {
  for (const b of city.D.b)
    if (b.cu?.gen)
      b.cu.gen(
        new Kit(city, (b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2),
        city,
        b.r.slice().reverse(),
        b.cu,
        b,
      );
  city.layer('_voie', 'asphalt', 4, 0.055);
  city.M._voie.color.set('#ffe3c0');
  city.layer('_herbe', 'grass', 3, 0.045);
  city.poly('_herbe', [...longe(PISTE, 1.3), ...BERGE.slice().reverse()], [], 5);
  city.ribbon('_voie', PISTE, 2.6, 5);
  city.ribbon('_voie', ALLEE, 2.2, 5);
  city.layer('_beton', 'kerb', 4, 0.055);
  city.M._beton.color.set('#c2bdb2');
  city.ribbon('_beton', longe(PISTE_SUD, 0.3), 3, 4);
  muret(city);
  const V = longe(
    ligne([
      [-556.7, -322.7],
      [-559.5, -335],
      [-560.4, -350],
      [-559.3, -362.2],
      [-556.5, -375.3],
      [-551.7, -388],
      [-542, -412],
    ]),
    -4.1,
  );
  city.ribbon('_herbe', V, 1.7, 5, false); // accotement planté devant les immeubles
  const schiste = new Path(
    [
      [-385.8, -278.9],
      [-395, -241.5],
    ].map(([x, z]): Point => [x - 0.16, z - 0.04]),
  );
  new Kit(city, -390, -260).facade(schiste, 10, [
    {
      h: 6.6,
      m: 'schiste',
      op: () => ({
        w: 1.3,
        h: 3.2,
        y: 1.8,
        r: 0.65,
        d: 0.14,
        f: 0.16,
        fm: 'uni',
        fc: BRIQUE,
        g: 'uni',
        gc: SOMBRE,
        sill: 0,
      }),
    },
    { h: 0.6, m: 'uni', c: CLAIR },
  ]);
  mur(
    city,
    [
      [-385.4, -279.6],
      [-381, -300],
      [-375.2, -320],
      [-361, -357],
      [-339, -356.6],
      [-329.6, -354],
    ],
    3.3,
  );
  mur(
    city,
    [
      [-326, -417.6],
      [-338.6, -416.8],
      [-346, -397.6],
      [-355, -373.2],
      [-339.4, -369.4],
    ],
    3.1,
  );
  mur(
    city,
    [
      [-310.4, -517],
      [-312.3, -508.7],
      [-314.8, -497.2],
    ],
    2.9,
  );
}

// mobilier : platanes, haies, lampadaires, bordure de la piste
export function chezyLife(city: City) {
  const R = rng(1838),
    peinture = (c: THREE.ColorRepresentation, o: any = {}) => toon({ color: c, roughness: 0.8, ...o }),
    libre = (x: number, z: number, r: number) =>
      !city.inBuilding(x, z) && !city.inWater(x, z) && !city.onRoad(x, z, r),
    /** Appelle fn tous les d mètres le long d'une ligne. */
    avance = (p: Point[], d: number, fn: (...a: any[]) => any) => {
      const P = new Path(p);
      for (let s = d / 2; s < P.L; s += d) fn(P.frame(s), s);
    };
  const A: any[] = [[], []],
    T: any[] = [],
    H: any[] = [[], []],
    B: any[] = [],
    L: any[] = [],
    C: any[] = [];
  const platane = (x: number, z: number, s: number) => {
    const l = [x, 0, z, R() * 6, s];
    T.push(l);
    A[R() < 0.5 ? 0 : 1].push(l);
    city.addCirc(x, z, 0.4);
  };
  const milieu = PISTE.slice(0, -3).map((p, i): Point => {
    let b = null,
      d = 1e9;
    for (let k = 1; k < ALLEE.length; k++) {
      const a = ALLEE[k - 1],
        c = ALLEE[k],
        dx = c[0] - a[0],
        dz = c[1] - a[1],
        t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))),
        q = [a[0] + dx * t, a[1] + dz * t],
        e = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (e < d) {
        d = e;
        b = q;
      }
    }
    return [p[0] * 0.5 + b[0] * 0.5, p[1] * 0.5 + b[1] * 0.5];
  });
  avance(milieu.slice(1), 9.5, ({ o }) => platane(o[0] + R() * 0.5, o[1] + R() - 0.5, 1.65 + R() * 0.4)); // rangée de platanes
  for (const p of city.waterP)
    for (const r of p)
      for (let i = 0; i < r.length; i++) {
        const a = r[i],
          c = r[(i + 1) % r.length],
          l = Math.hypot(c[0] - a[0], c[1] - a[1]);
        for (let d = R(); d < l; d += 1.5) {
          const x = a[0] + ((c[0] - a[0]) * d) / l,
            z = a[1] + ((c[1] - a[1]) * d) / l;
          if (berge(city, x, z) != 'haie' || city.onRoad(x, z, 2.5, 1)) continue;
          const n = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l],
            s = city.inWater(x + n[0] * 0.6, z + n[1] * 0.6) ? -1 : 1,
            k = 0.55 + R() * 0.5;
          if (R() < 0.12) continue;
          H[R() < 0.5 ? 0 : 1].push([x + n[0] * s * 0.5, -0.15, z + n[1] * s * 0.5, R() * 6, k]);
          if (R() < 0.07 && libre(x + n[0] * s * 1.2, z + n[1] * s * 1.2, 1.3))
            platane(x + n[0] * s * 1.2, z + n[1] * s * 1.2, 0.9 + R() * 0.5);
        }
      }
  const { tronc, poteau, crown } = city.arbre;
  city.inst(tronc, city.M.platane, T, true, 160, [tronc, poteau]);
  for (const [l, ...c] of [
    [A[0], 5, 52, 2.1, 2.3, 5.6],
    [A[1], 9, 46, 1.9, 2.6, 5.6],
    [H[0], 12, 26, 1, 0.8, 0.9],
    [H[1], 14, 24, 0.9, 1.1, 1.1],
  ])
    city.inst(crown(...c), city.M.leaf0, l, true, 80, [crown(...c, 1), crown(...c, 0)]);
  const pres = (x: number, z: number) =>
    city.D.cross.some((c) => Math.hypot(c[0] - x, c[1] - z) < 6) ||
    city.D.roads.some(
      (r) =>
        !/Chézy|Saint-Cast/.test(r.n) &&
        /ary|resid|living|service|unclass/.test(r.k) &&
        r.pts.some(
          (p, i) =>
            i &&
            city.sd(x, z, { ax: r.pts[i - 1][0], az: r.pts[i - 1][1], bx: p[0], bz: p[1] }) < r.w / 2 + 2,
        ),
    );
  bordures(avance, city, pres, B, peinture);
  eclairage(avance, city, L, peinture);
  avance(
    longe(
      ligne([
        [-556.7, -322.7],
        [-559.5, -335],
        [-560.4, -350],
        [-559.3, -362.2],
        [-556.5, -375.3],
        [-551.7, -388],
        [-542, -412],
      ]),
      -4.3,
    ),
    4.5,
    ({ o }) => {
      C.push([o[0], 0, o[1], R(), 1]);
    },
  );
  city.inst(boiteArrondie(0.28, 0.45, 0.28).translate(0, 0.22, 0), peinture(0x9c968a), C);
}

/** Les bordures de pierre le long des pistes. */
function bordures(
  avance: (p: Point[], d: number, fn: (...a: any[]) => any) => void,
  city: City,
  pres: (x: number, z: number) => boolean,
  B: any[],
  peinture: (c: THREE.ColorRepresentation, o?: any) => THREE.MeshStandardMaterial,
) {
  const bord = (p: Point[], d: number) =>
    avance(longe(p, d), 2, ({ o, t }) => {
      if (chezyD(city, ...(o as Point)) > 2.45 && !pres(...(o as Point)))
        B.push([o[0], 0, o[1], Math.atan2(-t[1], t[0]), 1]);
    });
  bord(PISTE, -1.35);
  bord(PISTE_SUD, -1.4);
  city.inst(boiteArrondie(2.02, 0.2, 0.34).translate(0, 0.12, 0), peinture(0xb9b4a8), B);
}

/** Les lampadaires des pistes et de l’allée. */
function eclairage(
  avance: (p: Point[], d: number, fn: (...a: any[]) => any) => void,
  city: City,
  L: any[],
  peinture: (c: THREE.ColorRepresentation, o?: any) => THREE.MeshStandardMaterial,
) {
  const lampadaire = (p: Point[], d: number, e: number) =>
    avance(longe(p, d), e, ({ o, n }) => {
      if (city.inWater(...(o as Point)) || city.inBuilding(...(o as Point))) return;
      const s = chezyD(city, o[0] + n[0], o[1] + n[1]) < chezyD(city, ...(o as Point)) ? 1 : -1;
      L.push([o[0], 0, o[1], Math.atan2(n[0] * s, n[1] * s), 1]);
      city.addCirc(...(o as Point), 0.14);
    });
  lampadaire(PISTE.slice(0, -3), 1.9, 27);
  lampadaire(MURET, 0, 27);
  const bras = new THREE.TorusGeometry(1.3, 0.045, 6, 12, Math.PI * 0.5)
    .rotateY(-Math.PI / 2)
    .translate(0, 7.2, 1.3);
  city.inst(
    mergeGeometries([
      new THREE.CylinderGeometry(0.06, 0.11, 7.2, 8).translate(0, 3.6, 0),
      bras,
      new THREE.CylinderGeometry(0.2, 0.1, 0.14, 10).translate(0, 8.45, 1.5),
    ]),
    peinture(0x7f858a, { metalness: 0.5, roughness: 0.5 }),
    L,
  );
  city.inst(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10).translate(0, 8.36, 1.5), city.M.lamp, L, false);
  city.lamps.push(...L);
}
