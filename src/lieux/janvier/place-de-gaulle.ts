/**
 * L'esplanade Charles-de-Gaulle : ses hauts mâts d'acier rouillé, ses kiosques bruns, la verrière du métro et les
 * cubes de granit du cours des Alliés. Le sol gris et ses deux disques clairs sont dessinés dans ville/sols.ts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit } from '../kit.js';
import { decale, Path, paths, rvb } from '../contours.js';
import { lames, oriente, poteaux } from './volumes.js';
import { toon } from '../../image/textures.js';
import { boiteArrondie } from '../../commun/geo.js';
import type { Batiment, Point } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

const ROUILLE = 0x8a5140,
  BRUN = rvb('#6b4a3e'),
  SOMBRE = rvb('#3a3b46'),
  GRIS = rvb('#c9ced4'),
  MENTHE = rvb('#7fd0b4');

/** Coins nord-ouest des quatre kiosques et des trois boutiques de la verrière. */
const KIOSQUES = [
    [186.9, 520.9],
    [196.5, 556.2],
    [202.3, 583.4],
    [209.6, 616.1],
  ],
  BOUTIQUES = [
    [216.7, 659],
    [203.5, 655.3],
    [213.1, 651.8],
  ];

export function placeDeGaulle(city: City) {
  const au = ([x, z]: number[]) =>
    city.D.b.find((b) => b.bb && Math.abs(b.bb[0] - x) < 0.4 && Math.abs(b.bb[1] - z) < 0.4);
  const K = new Kit(city, 212, 620, true);
  for (const c of KIOSQUES) kiosque(K, au(c));
  for (const c of BOUTIQUES) boutique(K, au(c));
  verriere(city, K);
  mats(city);
  cubesDeGranit(city);
  lampadaires(city);
}

/** Un kiosque : une boîte brune à claire-voie sous un toit plat. */
function kiosque(K: Kit, b: Batiment) {
  if (!b) return;
  const contour = oriente(b.r);
  for (const mur of paths(contour)) {
    K.wall(mur, 0, mur.L, 0, { h: 3, m: 'uni', c: BRUN.map((v) => v * 0.7) });
    lames(K, mur, 0.1, mur.L - 0.1, 0.32, 0.1, 2.8, 0.15, 0.1, BRUN);
  }
  K.band(contour, 2.95, 0.25, 0.35, 'uni', SOMBRE);
  K.cap(contour, 3.18, 'uni', [], rvb('#8b8f8a'));
  b.top = 3.2;
}

/** Une petite boutique vitrée, sous la verrière. */
function boutique(K: Kit, b: Batiment) {
  if (!b) return;
  const contour = oriente(b.r);
  for (const mur of paths(contour)) {
    K.wall(mur, 0, mur.L, 0, { h: 3.1, m: 'baie', c: [1.3, 1.4, 1.45] });
    if (mur.L > 2) poteaux(K, mur, 0.05, mur.L - 0.05, 1.5, 0, 3.1, 0.09, 0.14, GRIS);
  }
  K.band(contour, 2.6, 0.5, 0.16, 'uni', MENTHE);
  K.cap(contour, 3.08, 'uni', [], GRIS);
  b.top = 3.1;
}

/** La grande verrière bombée qui couvre l'entrée du métro et les boutiques. */
function verriere(city: City, K: Kit) {
  const axe = new Path([
      [209.5, 637.5],
      [218.5, 668.5],
    ]),
    DEMI = 9.5,
    N = 10,
    TRAVEES = 7,
    // l'arc, d'un bord à l'autre : il s'envole vers la place, à l'est
    arc = (s: number, k: number) => {
      const u = (k / N) * 2 - 1,
        f = axe.frame(s);
      return [
        f.o[0] + f.n[0] * u * DEMI,
        4.6 + 2.3 * (1 - u * u) + Math.sin((s / axe.L) * Math.PI) * 0.7,
        f.o[1] + f.n[1] * u * DEMI,
      ];
    };
  const points: number[] = [],
    faces: number[] = [];
  for (let i = 0; i <= TRAVEES; i++) {
    const s = (i / TRAVEES) * axe.L;
    for (let k = 0; k <= N; k++) {
      points.push(...arc(s, k));
      if (i < TRAVEES && k < N) {
        const q = i * (N + 1) + k;
        faces.push(q, q + 1, q + N + 2, q, q + N + 2, q + N + 1);
      }
      if (k < N) K.beam(arc(s, k), arc(s, k + 1), 0.16, 0.2, GRIS);
      if (i < TRAVEES && k % 2 == 0) K.beam(arc(s, k), arc(s + axe.L / TRAVEES, k), 0.08, 0.1, GRIS);
    }
    if (i % 2)
      for (const k of [1, N - 1]) {
        const [x, y, z] = arc(s, k),
          o = { x, z };
        if (city.push(o, 0.5) || surSentier(city, x, z, 0)) continue; // ni dans une boutique, ni sur un chemin
        K.cyl(x, z, 0.13, 0.13, 0, y, 'uni', GRIS, 10);
        city.addCirc(x, z, 0.2);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  const vitrage = new THREE.Mesh(
    g,
    toon({ color: 0xbfe6e4, transparent: true, opacity: 0.42, side: 2, roughness: 0.2, depthWrite: false }),
  );
  vitrage.renderOrder = 2;
  city.mailles(vitrage);
}

/** Les mâts d'éclairage : deux montants et des barreaux, comme une échelle de vingt mètres. */
function mats(city: City) {
  const L = [
    [214, 556],
    [250, 548.5],
    [287, 541],
    [224, 597],
    [298, 588],
    [262, 640],
    [303, 633],
  ].map(([x, z]) => {
    city.addCirc(x, z, 0.55);
    return [x, 0, z, -0.21, 1];
  });
  const boite = (w: number, h: number, d: number, x: number, y: number, z: number) =>
      boiteArrondie(w, h, d).translate(x, y, z),
    acier = [
      boite(0.22, 20, 0.3, -0.42, 10, 0),
      boite(0.22, 20, 0.3, 0.42, 10, 0),
      boite(1.3, 0.4, 0.9, 0, 0.2, 0),
    ];
  for (let y = 1.4; y < 20; y += 1.25) acier.push(boite(0.75, 0.12, 0.12, 0, y, 0));
  const projecteurs = [],
    optiques = [];
  for (const cote of [-1, 1])
    for (const x of [-0.95, 0, 0.95]) {
      const place = (g: THREE.BufferGeometry) => g.rotateX(cote * 0.5).translate(x, 20.1, cote * 0.55);
      projecteurs.push(place(boiteArrondie(0.62, 0.5, 0.42)));
      optiques.push(place(boiteArrondie(0.5, 0.38, 0.06).translate(0, 0, cote * 0.22)));
    }
  city.inst(mergeGeometries(acier), toon({ color: ROUILLE, roughness: 0.9 }), L);
  city.inst(mergeGeometries(projecteurs), toon({ color: 0x3a3b46, roughness: 0.6 }), L);
  city.inst(mergeGeometries(optiques), city.M.lamp, L, false);
}

/** Le point est-il sur un sentier piéton ? On n'y pose rien : les passants buteraient dessus. */
const surSentier = (city: City, x: number, z: number, marge = 0.9): boolean =>
  city.D.roads.some(
    (r) =>
      /foot|path|steps|service|pedestrian/.test(r.k) &&
      r.pts.some((b, i) => {
        if (!i) return false;
        const a = r.pts[i - 1],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < r.w / 2 + marge;
      }),
  );

/** Les cubes de granit qui bordent le trottoir sud du cours des Alliés. */
function cubesDeGranit(city: City) {
  const bord = new Path([
      [368.9, 651.9],
      [311.8, 664.4],
      [243, 679.2],
    ]),
    L: number[][] = [];
  for (let s = 1; s < bord.L; s += 3.1) {
    const [x, z] = bord.at(s);
    if (surSentier(city, x, z)) continue;
    L.push([x, 0.24, z, -0.21, 1]);
    city.addCirc(x, z, 0.32);
  }
  city.inst(boiteArrondie(0.46, 0.52, 0.46), toon({ color: 0xc9c5c9, roughness: 0.9 }), L);
}

/** Les lampadaires en soucoupe, près du métro. */
function lampadaires(city: City) {
  const L: number[][] = [];
  for (const [x, z] of [
    [229, 612],
    [233, 634],
    [214, 603],
  ] as Point[]) {
    const o = city.free(x, z, 0.5);
    while (surSentier(city, o.x, o.z, 0)) o.x += 0.5;
    L.push([o.x, 0, o.z, 0, 1]);
    city.addCirc(o.x, o.z, 0.2);
  }
  city.inst(
    mergeGeometries([
      new THREE.CylinderGeometry(0.06, 0.09, 5.4, 8).translate(0, 2.7, 0),
      new THREE.CylinderGeometry(0.95, 0.8, 0.09, 20).translate(0, 5.55, 0),
    ]),
    toon({ color: 0x3f4753, roughness: 0.6 }),
    L,
  );
  city.inst(new THREE.CylinderGeometry(0.72, 0.4, 0.1, 20).translate(0, 5.45, 0), city.M.lamp, L, false);
}
