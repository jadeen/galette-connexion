/**
 * Le hall des Champs Libres : on y entre à pied par trois portes, au nord, à l'est et au sud.
 *
 * Tout y est posé dans un repère (u, v) : u mètres vers l'est le long de la façade sud, v mètres vers le nord.
 * Les deux grands objets du hall traversent son plafond et se voient aussi de la rue : la pyramide de verre de la
 * bibliothèque et la tour de zinc de l'Espace des sciences.
 */
import * as THREE from 'three';
import { Kit } from '../kit.js';
import { decale, Path, paths, rvb } from '../contours.js';
import { ecrit, oriente } from './volumes.js';
import { mk, rng, tex, toon } from '../../image/textures.js';
import { boiteArrondie } from '../../commun/geo.js';
import { inside } from '../../ville/outils.js';
import type { Point, Repere, Teinte } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

/** Hauteurs, en mètres : bas et haut du coffre de pierre, sommet de la bibliothèque, faux plafond du hall. */
export const BAS = 4.6,
  HAUT = 12,
  SOMMET = 25;
const PLAFOND = 7.4,
  NUIT = 11.7; // plafond noir, au-dessus des trémies

/** Du repère du hall à celui de la ville. */
const place = (u: number, v: number): Point => [
  348.2 + 0.9775 * u - 0.2111 * v,
  723.9 - 0.2111 * u - 0.9775 * v,
];
const VERS_EST: Point = [0.9775, -0.2111],
  VERS_NORD: Point = [-0.2111, -0.9775];

/** Le coffre de pierre, vu du ciel. */
export const COFFRE = oriente([
  [336.8, 671.8],
  [442.1, 648.9],
  [453.5, 701.2],
  [348.1, 724.2],
]);

/** Le hall, entre les vitres du nord et le long mur de schiste du sud. */
export const HALL = oriente([
  [339.4, 676.6],
  [351.9, 673.9],
  [352.8, 678.3],
  [357.7, 679.5],
  [369.5, 672.5],
  [379.3, 670.3],
  [378.7, 667.4],
  [388.5, 665.2],
  [389.2, 668.1],
  [425.5, 660.1],
  [425.1, 657.9],
  [441.6, 654.3],
  [447, 684.3],
  place(104.9, 13),
  place(17, 13),
  place(17, 0),
  place(0, 0),
  [344.4, 706.9],
]);

/** Les réserves et les bureaux, derrière le mur de schiste : fermés au public. */
export const RESERVES = oriente([
  [447, 684.3],
  [449.6, 683.7],
  [453.3, 701.2],
  place(17, 0),
  place(17, 13),
  place(104.9, 13),
]);

const TOIT = oriente([
  [392, 666.5],
  [382.4, 685.8],
  [398.3, 697.9],
  [426.5, 693.4],
  [440.5, 688],
  [438.4, 673.6],
  [429.5, 656.5],
  [414.8, 657.3],
  [403, 661],
]);
/** Contour de la bibliothèque à la hauteur y : une pyramide posée sur sa pointe, de plus en plus large. */
export const pyramide = (y: number): Point[] => {
  const k = 0.55 + (0.45 * y) / SOMMET,
    t = 1 - y / SOMMET;
  return TOIT.map(([x, z]): Point => [412 + (x - 412) * k - t, 677 + (z - 677) * k + 1.2 * t]);
};

/** La tour de l'Espace des sciences : centre, et rayon à la hauteur y. */
const TOUR = [366, 686.6],
  rayon = (y: number) => 8.8 - y * 0.07;
const cercle = (x: number, z: number, r: number | ((a: number) => number), n = 40): Point[] =>
  oriente(
    Array.from({ length: n }, (_, i): Point => {
      const a = (i / n) * 2 * Math.PI,
        q = typeof r == 'number' ? r : r(a);
      return [x + Math.cos(a) * q, z + Math.sin(a) * q];
    }),
  );

/** La mezzanine : un disque de béton, atteint par un escalier. */
const MEZZANINE = { u: 40, v: 15.4, r: 4, y: 3.3 };
/** La grande table ronde, à la fois banc, table et scène. */
const TABLE = place(47.5, 24.4);
/** Où sont les portes, et leur largeur. */
const PORTES: [Point, number][] = [
  [[382, 666.7], 2.8],
  [[446.72, 682.8], 2.2],
  [place(13.2, 0), 2.8],
];

const BLANC = rvb('#f1f0ec'),
  GRIS = rvb('#c9c6c6'),
  NOIR = rvb('#26242c'),
  ACIER = rvb('#a9adb5'),
  CHENE = rvb('#d9a86c'),
  TERRE = rvb('#d8c39a'),
  BRUN = rvb('#7d5a50'),
  FEUILLE = rvb('#4c9a4a'),
  BETON = rvb('#d5d1cb');

/** Sous le débord du coffre, la caméra reste sous la pierre. */
export const sousCoffre = (city: City, x: number, z: number): number =>
  city.salles?.length &&
  x > 336 &&
  x < 454 &&
  z > 648 &&
  z < 725 &&
  inside(x, z, COFFRE) &&
  !inside(x, z, HALL)
    ? BAS - 0.35
    : 99;

/** Hauteur libre pour la caméra, à l'intérieur. */
function plafond(x: number, z: number): number {
  if (!inside(x, z, HALL)) return BAS - 0.35;
  const [a, b] = place(MEZZANINE.u, MEZZANINE.v);
  return Math.hypot(x - a, z - b) < MEZZANINE.r + 0.4 ? MEZZANINE.y - 0.45 : PLAFOND - 0.3;
}

/** Construit le hall, son décor et ses obstacles. */
export function hall(city: City) {
  // sous un toit, rien ne reçoit le soleil : l'intérieur est rangé à part, sans ombre à calculer
  const K = new Kit(city, 395, 686, true);
  K.prefixe = 'int_';
  for (const nom of ['uni', 'schiste', 'slate']) city.M['int_' + nom] = city.M[nom];
  city.salles = [{ contour: HALL, x0: 338, x1: 452, z0: 653, z1: 725, nom: 'Les Champs Libres', plafond }];
  city.layer('_hall', 'kerb', 4, 0.05);
  Object.assign(city.M._hall, { map: tex(dalles()), normalMap: null, bumpMap: null, roughness: 0.4 });
  city.M._hall.color.set('#ffffff');
  city.poly('_hall', HALL, [], 4.8);
  const vitres: Face[] = [];
  parois(city, K, vitres);
  plafonds(K, vitres);
  bibliotheque(city, K, vitres);
  tour(city, K);
  mezzanine(city, K, vitres);
  mobilier(city, K);
  panneauxEtAffiches(city);
  nappe(city, vitres, verre(city, 0.2));
  for (const [u, v] of [
    [60, 21],
    [46, 40],
    [80, 38],
    [96, 22],
    [28, 18],
    [8, 34],
    [8, 10],
    [36, 34],
  ]) {
    const [x, z] = place(u, v);
    city.lamps.push([x, 4, z, 0, 1]); // la nuit, le hall reste éclairé
  }
}

/** Image de grandes dalles de granit sombre, quatre sur quatre. */
function dalles() {
  const c = mk(512, 512),
    g = c.getContext('2d'),
    R = rng(12);
  for (let i = 0; i < 16; i++) {
    const k = 104 + R() * 16;
    g.fillStyle = `rgb(${k + 10},${k},${k - 14})`;
    g.fillRect((i % 4) * 128, (i >> 2) * 128, 128, 128);
    g.strokeStyle = 'rgba(40,34,36,.55)';
    g.lineWidth = 2;
    g.strokeRect((i % 4) * 128, (i >> 2) * 128, 128, 128);
  }
  return c;
}

/** Une facette plane : quatre points, une normale, et au choix une teinte et une part d'image. */
interface Face {
  p: number[][];
  n: number[];
  c?: Teinte;
  uv?: number[];
}

/** Assemble des facettes en un seul objet : vitres, affiches, livres. uv : [gauche, bas, droite, haut]. */
function nappe(city: City, faces: Face[], matiere: THREE.Material) {
  const P: number[] = [],
    N: number[] = [],
    C: number[] = [],
    U: number[] = [],
    I: number[] = [];
  for (const { p, n, c = [1, 1, 1], uv = [0, 0, 1, 1] } of faces) {
    const k = P.length / 3,
      [a, b, d] = p,
      u = b.map((v, i) => v - a[i]),
      w = d.map((v, i) => v - a[i]),
      sens =
        (u[1] * w[2] - u[2] * w[1]) * n[0] +
        (u[2] * w[0] - u[0] * w[2]) * n[1] +
        (u[0] * w[1] - u[1] * w[0]) * n[2];
    for (const q of p) {
      P.push(...q);
      N.push(...n);
      C.push(...c);
    }
    U.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    I.push(...(sens > 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeBoundingSphere();
  const objet = new THREE.Mesh(g, matiere);
  if (matiere.transparent) objet.renderOrder = 2;
  city.mailles(objet);
}

/** Verre teinté par ses facettes. La nuit, il prend la couleur chaude des lampes du hall. */
function verre(city: City, opacite: number) {
  const lueur = mk(4, 4),
    g = lueur.getContext('2d');
  g.fillStyle = '#c98a4a';
  g.fillRect(0, 0, 4, 4);
  return (city.M['verre' + opacite] = toon({
    vertexColors: true,
    transparent: true,
    opacity: opacite,
    side: 2,
    depthWrite: false,
    roughness: 0.3,
    emissive: 0xffffff,
    emissiveMap: tex(lueur),
    emissiveIntensity: 0,
  }));
}

/** Matière d'une image collée. Elle s'éclaire un peu la nuit. */
function imprime(city: City, nom: string, toile: any) {
  const image = tex(toile);
  return (city.M[nom] = toon({
    map: image,
    transparent: true,
    roughness: 0.8,
    emissive: 0xffffff,
    emissiveMap: image,
    emissiveIntensity: 0,
  }));
}

/** Facette verticale devant un repère : l × h mètres, centrée en u, bas en y, avancée de o. */
const affiche = (f: Repere, l: number, h: number, u: number, y: number, o: number, uv?: number[]): Face => {
  const p = (a: number, b: number) => [f.o[0] + f.t[0] * a + f.n[0] * o, b, f.o[1] + f.t[1] * a + f.n[1] * o];
  return {
    p: [p(u - l / 2, y), p(u + l / 2, y), p(u + l / 2, y + h), p(u - l / 2, y + h)],
    n: [f.n[0], 0, f.n[1]],
    uv,
  };
};

/** Repère au point (u, v), tourné vers la direction n. */
const repere = (u: number, v: number, n: Point): Repere => ({ o: place(u, v), n, t: [n[1], -n[0]] });

/** Le même mur, vu de l'intérieur, à e mètres devant. */
const envers = (mur: Path, e: number): Path => {
  const f = mur.frame(mur.L / 2),
    // un peu plus long que le mur, pour fermer les angles
    p = mur.p.map((q, i): Point => {
      const d = i ? e * 1.4 : -e * 1.4;
      return [q[0] - f.n[0] * e + f.t[0] * d, q[1] - f.n[1] * e + f.t[1] * d];
    });
  return new Path(p.reverse());
};

/** Les murs : du verre vers la rue, du schiste au sud ; et les portes, ouvertes. */
function parois(city: City, K: Kit, vitres: Face[]) {
  HALL.forEach((a, i) => {
    const b = HALL[(i + 1) % HALL.length],
      mur = new Path([a, b]),
      f = mur.frame(mur.L / 2),
      dedans = envers(mur, 0.06),
      cloison = inside(f.o[0] + f.n[0] * 0.3, f.o[1] + f.n[1] * 0.3, RESERVES);
    // au-dessus des vitres, un mur clair, puis le noir au-delà du faux plafond
    if (!cloison) K.wall(dedans, 0, dedans.L, BAS, { h: PLAFOND - BAS, m: 'uni', c: GRIS });
    K.wall(dedans, 0, dedans.L, PLAFOND, { h: NUIT - PLAFOND, m: 'uni', c: NOIR });
    if (cloison) {
      K.wall(dedans, 0, dedans.L, 0, { h: PLAFOND, m: 'schiste', c: rvb('#d8b8ac') });
      for (const y of [2.5, 3.9, 5.3, 6.7])
        K.box(dedans.frame(mur.L / 2), mur.L, 0.12, 0.14, 0, y, 0.05, 'uni', TERRE);
      city.addSeg(a[0], a[1], b[0], b[1], HAUT);
      return;
    }
    // la porte éventuelle de ce mur : de p0 à p1
    let p0 = mur.L,
      p1 = mur.L;
    for (const [[x, z], l] of PORTES) {
      const s = (x - a[0]) * f.t[0] + (z - a[1]) * f.t[1];
      if (s > 0 && s < mur.L && Math.abs((x - a[0]) * f.n[0] + (z - a[1]) * f.n[1]) < 0.6)
        [p0, p1] = [s - l / 2, s + l / 2];
    }
    for (const [s0, s1] of [
      [0, p0],
      [p1, mur.L],
    ]) {
      if (s1 - s0 < 0.05) continue;
      const A = mur.at(s0),
        B = mur.at(s1),
        n = Math.max(1, Math.round((s1 - s0) / 3.6));
      vitres.push(affiche(mur.frame((s0 + s1) / 2), s1 - s0, BAS, 0, 0, 0));
      for (let k = 0; k <= n; k++)
        K.box(mur.frame(s0 + ((s1 - s0) * k) / n), 0.14, BAS, 0.22, 0, 0, 0, 'uni', BRUN);
      K.box(mur.frame((s0 + s1) / 2), s1 - s0, 0.16, 0.2, 0, 0, 0, 'uni', BRUN);
      city.addSeg(A[0], A[1], B[0], B[1], HAUT);
    }
    K.box(f, mur.L, 0.12, 0.2, 0, 2.7, 0, 'uni', BRUN);
    if (p1 == p0) return;
    const m = mur.frame((p0 + p1) / 2),
      l = p1 - p0;
    vitres.push(affiche(m, l, BAS - 2.8, 0, 2.8, 0));
    // les deux vantaux, coulissés de côté
    for (const s of [-1, 1]) vitres.push(affiche(m, l / 2, 2.65, (s * l * 3) / 4, 0.03, -0.14));
    K.box(m, l, 0.04, 1.6, 0, 0.03, 0.9, 'uni', NOIR); // paillasson
    // un potelet au milieu du passage : on entre à pied, pas en voiture
    const q = [m.o[0] + m.n[0] * 0.5, m.o[1] + m.n[1] * 0.5];
    K.cyl(q[0], q[1], 0.09, 0.08, 0, 0.95, 'uni', NOIR);
    city.addCirc(q[0], q[1], 0.1);
  });
  for (const mur of [RESERVES]) K.solid(mur, HAUT);
  // les colonnes blanches
  for (const [u, v] of [
    [88, 26],
    [98, 34],
    [22, 19],
    [6, 28],
    [70, 43],
    [8, 14.5],
  ]) {
    const [x, z] = place(u, v);
    K.cyl(x, z, 0.36, 0.36, 0, PLAFOND, 'uni', BETON, 16);
    city.addCirc(x, z, 0.4);
  }
}

/** Le faux plafond clair, percé de trois trémies ; au-dessus, tout est noir. */
function plafonds(K: Kit, vitres: Face[]) {
  const trous = [
    oriente(decale(pyramide(PLAFOND), 0.9)),
    // autour de la tour : plus large vers le hall que vers la rue
    cercle(TOUR[0], TOUR[1], (a) => 9.1 + 2 * Math.max(0, Math.cos(a - 0.5)), 18),
    oriente([place(44.4, 13.3), place(51.5, 13.3), place(51.5, 16.9), place(44.4, 16.9)]),
  ];
  K.cap(HALL, PLAFOND, 'uni', trous, GRIS, -1);
  K.cap(HALL, NUIT, 'uni', [], NOIR, -1);
  for (const trou of trous)
    trou.forEach((a, i) => {
      const b = trou[(i + 1) % trou.length],
        mur = new Path([b, a]);
      K.wall(mur, 0, mur.L, PLAFOND, { h: 0.6, m: 'uni', c: BLANC });
      vitres.push(affiche(mur.frame(mur.L / 2), mur.L, 0.9, 0, PLAFOND + 0.6, 0));
      K.box(mur.frame(mur.L / 2), mur.L, 0.06, 0.06, 0, PLAFOND + 1.5, 0, 'uni', ACIER);
    });
  // les spots
  const spots: number[][] = [];
  for (let u = 4; u < 104; u += 6.5)
    for (let v = 3; v < 47; v += 6) {
      const [x, z] = place(u + (v % 4), v);
      if (inside(x, z, decale(HALL, -0.8)) && !trous.some((t) => inside(x, z, decale(t, 0.5))))
        spots.push([x, PLAFOND - 0.02, z, 0, 1]);
    }
  K.c.inst(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), K.c.M.lamp, spots, false);
}

const VITRAIL = ['#e2502f', '#f0c419', '#1f7a4d', '#1f78c8', '#d8322f', '#f08a24'].map((c) => rvb(c));

/** La bibliothèque : des vitres penchées, des carreaux de couleur, et derrière, des étages de livres. */
function bibliotheque(city: City, K: Kit, vitres: Face[]) {
  const R = rng(2006),
    couleurs: Face[] = [],
    lettres: Face[] = [],
    livres: Face[] = [],
    rangs = [0.15, 2.1, 3.1, 4.05, 4.5, 5.5, 6.5, 8, 9.8, NUIT],
    facade = TOIT.map((p, i) => [i, Math.hypot(p[0] - 392, p[1] - 666.5) + Math.hypot(TOIT[(i + 1) % 9][0] - 382.4, TOIT[(i + 1) % 9][1] - 685.8)]).sort((a, b) => a[1] - b[1])[0][0]; // prettier-ignore
  TOIT.forEach((_, i) => {
    const j = (i + 1) % TOIT.length,
      point = (u: number, y: number, o = 0) => {
        const C = pyramide(y),
          l = Math.hypot(C[j][0] - C[i][0], C[j][1] - C[i][1]);
        return [
          C[i][0] + (C[j][0] - C[i][0]) * u - ((C[j][1] - C[i][1]) / l) * o,
          y,
          C[i][1] + (C[j][1] - C[i][1]) * u + ((C[j][0] - C[i][0]) / l) * o,
        ];
      },
      a = point(0, 0),
      b = point(1, 0),
      long = Math.hypot(b[0] - a[0], b[2] - a[2]),
      n = Math.max(1, Math.round(long / 2)),
      N = [(-(b[2] - a[2]) / long) * 0.93, -0.36, ((b[0] - a[0]) / long) * 0.93];
    for (let k = 0; k < n; k++) {
      K.beam(point(k / n, 0), point(k / n, NUIT), k ? 0.16 : 0.3, k ? 0.3 : 0.4, BLANC);
      for (let r = 0; r < rangs.length - 1; r++) {
        const [y0, y1] = [rangs[r] + 0.03, rangs[r + 1] - 0.03],
          carre = (o: number, m = 0) => [
            point((k + m) / n, y0, o),
            point((k + 1 - m) / n, y0, o),
            point((k + 1 - m) / n, y1, o),
            point((k + m) / n, y1, o),
          ],
          vive = r == 1 || r == 2 || r == 4 || r == 5;
        if (r == 3) continue; // la tranche du plancher
        if (vive && (r == 4 || r == 2 || R() < 0.6))
          couleurs.push({ p: carre(0), n: N, c: VITRAIL[(R() * 6) | 0] });
        else vitres.push({ p: carre(0), n: N, c: [1, 0.97, 0.9] });
        // « Biblio » sur un rang, « thèque » sur l'autre, comme sur la vraie façade
        const lettre = i == facade && k < 6 ? (r == 4 ? k : r == 2 ? k + 6 : -1) : -1;
        if (lettre >= 0)
          lettres.push({ p: carre(0.05, 0.22), n: N, uv: [lettre / 12, 0, (lettre + 1) / 12, 1] });
      }
    }
  });
  for (const y of rangs) if (y != 4.5 && y < NUIT) K.band(pyramide(y), y - 0.03, 0.06, 0.03, 'uni', NOIR);
  // les planchers, et les livres rangés contre les vitres
  for (const y of [4.05, 8]) {
    K.band(pyramide(y), y, 0.45, 0.08, 'uni', BLANC);
    K.cap(decale(pyramide(y), -0.1), y, 'uni', [], BLANC, -1);
    K.cap(decale(pyramide(y), -0.1), y + 0.45, 'uni', [], CHENE);
  }
  K.cap(decale(pyramide(0), -0.1), 0.12, 'uni', [], rvb('#b98f63'));
  K.solid(pyramide(1), HAUT);
  for (const [y, r] of [
    [0.12, 0.62],
    [0.12, 0.3],
    [4.5, 0.7],
  ]) {
    const C = pyramide(y);
    C.forEach((p, i) => {
      const vers = (q: Point): Point => [411 + (q[0] - 411) * r, 678.2 + (q[1] - 678.2) * r],
        mur = new Path([vers(p), vers(C[(i + 1) % C.length])]);
      if (mur.L < 2.4) return;
      const f = mur.frame(mur.L / 2);
      K.box(f, mur.L - 0.8, 2.3, 0.4, 0, y, -0.22, 'uni', CHENE);
      const l = mur.L - 1;
      livres.push(affiche(f, l, 2.1, 0, y + 0.1, 0.02, [0, 0, l / 4, 1]));
    });
  }
  nappe(city, livres, imprime(city, 'livres', etageres()));
  nappe(city, couleurs, verre(city, 0.78));
  const c = mk(1536, 128),
    g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.font = '900 104px Figtree,Arial,sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...'Bibliothèque'].forEach((l, i) => g.fillText(l, i * 128 + 64, 68));
  nappe(city, lettres, imprime(city, 'lettres', c));
}

/** Image de quatre rangées de livres. Elle se répète en largeur. */
function etageres() {
  const c = mk(512, 256),
    g = c.getContext('2d'),
    R = rng(35);
  g.fillStyle = '#6b4a33';
  g.fillRect(0, 0, 512, 256);
  for (let r = 0; r < 4; r++)
    for (let x = 4; x < 502;) {
      const l = 6 + R() * 9,
        h = 38 + R() * 16;
      if (R() < 0.92) {
        g.fillStyle = ['#c8472f', '#e8b13a', '#2f6f9f', '#3f8f5a', '#efe6d2', '#7a4a86', '#d97b3a'][
          (R() * 7) | 0
        ];
        g.fillRect(x, r * 64 + 60 - h, l - 1, h);
      }
      x += l;
    }
  return c;
}

/** La tour écaillée de zinc, son guichet rond et son enseigne penchée. */
function tour(city: City, K: Kit) {
  const [x, z] = TOUR,
    H = 10.6,
    zinc = [0.62, 0.5, 0.36]; // la teinte des écailles est bleue : on la ramène au gris;
  K.slope(cercle(x, z, rayon(0)), 0, cercle(x, z, rayon(H)), H, 'slate', zinc, 3);
  K.solid(cercle(x, z, rayon(0), 24), HAUT);
  // l'entrée, sombre, tournée vers la porte nord
  const n: Point = [0.93, -0.37],
    f: Repere = { o: [x + n[0] * rayon(0), z + n[1] * rayon(0)], n, t: [n[1], -n[0]] };
  K.box(f, 4.6, 3.1, 1.2, 0, 0, -0.42, 'uni', NOIR);
  for (const s of [-1, 1]) K.box(f, 0.3, 3.2, 1.4, s * 2.4, 0, -0.4, 'uni', ACIER);
  K.box(f, 5.2, 1.9, 0.35, 0, 3.15, 0.1, 'uni', ACIER);
  const g = place(37.2, 35.2);
  K.cyl(g[0], g[1], 1.25, 1.35, 0, 1, 'uni', NOIR, 26);
  K.cyl(g[0], g[1], 1.6, 1.6, 1, 0.08, 'uni', BLANC, 26);
  K.cyl(g[0], g[1], 0.75, 0.75, 1.08, 0.3, 'uni', BLANC, 26);
  city.addCirc(g[0], g[1], 1.6);
}

/** La mezzanine ronde et ses deux escaliers. Ils sont fermés : le jeu ne connaît que le rez-de-chaussée. */
function mezzanine(city: City, K: Kit, vitres: Face[]) {
  const { u, v, r, y } = MEZZANINE,
    [x, z] = place(u, v),
    bord = cercle(x, z, r - 0.05, 28);
  K.cyl(x, z, r * 0.45, r, y - 0.35, 0.35, 'uni', TERRE, 40);
  K.cyl(x, z, r, r, y, 0.22, 'uni', BETON, 40);
  bord.forEach((a, i) => {
    const b = bord[(i + 1) % bord.length],
      mur = new Path([a, b]),
      m = mur.frame(mur.L / 2),
      du = (m.o[0] - x) * VERS_EST[0] + (m.o[1] - z) * VERS_EST[1],
      dv = (m.o[0] - x) * VERS_NORD[0] + (m.o[1] - z) * VERS_NORD[1];
    if (Math.abs(dv + 0.2) < 1 && Math.abs(du) > 3) return; // l'arrivée des escaliers
    vitres.push(affiche(m, mur.L, 0.95, 0, y + 0.22, 0));
    K.box(m, mur.L, 0.06, 0.06, 0, y + 1.15, 0, 'uni', ACIER);
  });
  for (const [a, b] of [
    [u + 0.8, v + 1.2],
    [u + 1, v - 1.5],
  ]) {
    const q = place(a, b);
    K.cyl(q[0], q[1], 0.17, 0.17, 0, y - 0.2, 'uni', BLANC, 12);
    city.addCirc(q[0], q[1], 0.22);
  }
  escalier(K, vitres, 28.6, 0, u - r + 0.3, y + 0.2, v - 0.2);
  escalier(K, vitres, u + r - 0.3, y + 0.2, 51, PLAFOND + 0.5, v - 0.2);
  // on ne passe pas sous l'escalier
  const c = [place(28.4, v - 1.3), place(36.4, v - 1.3), place(36.4, v + 0.9), place(28.4, v + 0.9)];
  c.forEach((p, i) => city.addSeg(p[0], p[1], c[(i + 1) % 4][0], c[(i + 1) % 4][1], 3));
  // la chaînette
  const poteau = (a: number) => {
    const q = place(28, v - 0.2 + a);
    K.cyl(q[0], q[1], 0.05, 0.05, 0, 1, 'uni', ACIER, 8);
    K.cyl(q[0], q[1], 0.17, 0.17, 0, 0.05, 'uni', ACIER, 12);
    return [q[0], 0.92, q[1]];
  };
  K.beam(poteau(-0.9), poteau(0.9), 0.05, 0.07, rvb('#d8322f'));
}

/** Une volée droite, d'ouest en est, de (u0, y0) à (u1, y1). */
function escalier(K: Kit, vitres: Face[], u0: number, y0: number, u1: number, y1: number, v: number) {
  const n = Math.round((y1 - y0) / 0.19),
    milieu = repere((u0 + u1) / 2, v, VERS_NORD),
    p = (u: number, w: number, y: number) => {
      const q = place(u, v + w);
      return [q[0], y, q[1]];
    };
  for (let i = 0; i < n; i++) {
    const u = u0 + ((u1 - u0) * (i + 0.5)) / n;
    K.box(repere(u, v, VERS_NORD), 0.32, 0.06, 1.7, 0, y0 + ((y1 - y0) * (i + 1)) / n - 0.06, 0, 'uni', GRIS);
  }
  for (const s of [-0.9, 0.9]) {
    K.beam(p(u0, s, y0 + 0.02), p(u1, s, y1 - 0.1), 0.08, 0.34, ACIER);
    K.beam(p(u0, s, y0 + 1), p(u1, s, y1 + 0.9), 0.05, 0.05, ACIER);
    vitres.push({
      p: [p(u0, s, y0 + 0.2), p(u1, s, y1 + 0.1), p(u1, s, y1 + 0.9), p(u0, s, y0 + 1)],
      n: [milieu.n[0], 0, milieu.n[1]],
    });
  }
}

/** Billetterie, table ronde, bancs, plantes et café. */
function mobilier(city: City, K: Kit) {
  // la billetterie : un comptoir blanc, puis une table de chêne
  for (let i = 0; i < 4; i++) {
    const f = repere(55.5 + i * 2.5, 15.6, VERS_NORD);
    K.box(f, 2.4, 1.02, 0.75, 0, 0, 0, 'uni', i == 3 ? CHENE : BLANC);
    K.box(f, 2.46, 0.07, 0.95, 0, 1.02, 0, 'uni', i == 3 ? CHENE.map((v) => v * 0.85) : BLANC);
    if (i != 2) K.box(f, 0.6, 0.38, 0.06, 0.5, 1.12, -0.1, 'uni', NOIR);
  }
  mur(city, 54.2, 15.6, 64.3, 15.6, 0.5);

  // la grande table ronde, sur son socle de terre
  const [x, z] = TABLE;
  K.cyl(x, z, 3.2, 3.2, 0, 0.42, 'uni', TERRE, 44);
  K.cyl(x, z, 3.45, 3.45, 0.42, 0.12, 'uni', CHENE, 44);
  city.addCirc(x, z, 3.45);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.4,
      n: Point = [Math.cos(a), Math.sin(a)];
    K.box(
      { o: [x + n[0] * 2.4, z + n[1] * 2.4], n, t: [n[1], -n[0]] },
      1.3,
      0.42,
      0.5,
      0,
      0.54,
      0,
      'uni',
      BLANC,
    );
  }
  // son mât, où pendent des plaques
  K.cyl(x, z, 0.07, 0.05, 0.5, 5.6, 'uni', ACIER, 10);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05,
      y = 3.4 + (i % 3) * 1.05,
      n: Point = [Math.cos(a), Math.sin(a)],
      bout = [x + n[0] * 1.5, y, z + n[1] * 1.5];
    K.beam([x, y, z], bout, 0.05, 0.05, ACIER);
    K.box({ o: [bout[0], bout[2]], n, t: [n[1], -n[0]] }, 0.8, 0.95, 0.05, 0, y - 1, 0, 'uni', VITRAIL[i]);
  }

  // devant les vitres du nord, de longues tables et des cubes de terre crue
  for (const u of [62, 72, 82]) {
    const f = repere(u, 44.6, VERS_NORD);
    K.box(f, 5.4, 0.09, 0.8, 0, 0.72, 0, 'uni', CHENE);
    for (const s of [-1.9, 0.2, 2.1]) K.box(f, 0.45, 0.72, 0.5, s, 0, 0, 'uni', BRUN);
    for (const s of [-1.6, 0.5, 1.9]) K.box(f, 0.7, 0.45, 0.5, s, 0, -0.95, 'uni', TERRE);
    mur(city, u - 2.6, 44.4, u + 2.6, 44.4, 0.7);
  }

  // les plantes, dans leurs paniers
  const R = rng(7);
  for (const [u, v] of [
    [53, 14.4],
    [66.5, 14.4],
    [27, 14.2],
    [19, 14.4],
    [75, 14.4],
    [100, 17],
    [3, 45],
    [49, 44],
    [15.7, 1.5],
    [2, 13],
  ]) {
    const q = place(u, v);
    K.cyl(q[0], q[1], 0.26, 0.34, 0, 0.6, 'uni', rvb('#c79a62'), 14);
    for (let i = 0; i < 8; i++) {
      const g = new THREE.SphereGeometry(1, 7, 5).scale(0.13, 0.5 + R() * 0.25, 0.035);
      g.translate(0, 0.5, 0)
        .rotateX(0.25 + R() * 0.6)
        .rotateY(i * 0.8 + R() * 0.4);
      g.translate(q[0], 0.55, q[1]);
      K.put(
        'uni',
        g,
        FEUILLE.map((c) => c * (0.8 + R() * 0.45)),
      );
    }
    city.addCirc(q[0], q[1], 0.4);
  }

  // le café, dans l'angle sud-ouest
  const bar = repere(1.2, 6, VERS_EST);
  K.box(bar, 6, 1.05, 0.7, 0, 0, 0.5, 'uni', rvb('#8a3f3a'));
  K.box(bar, 6.2, 0.08, 0.95, 0, 1.05, 0.5, 'uni', CHENE);
  K.box(bar, 0.9, 0.55, 0.5, 1.4, 1.13, 0.5, 'uni', ACIER);
  mur(city, 1.9, 2.9, 1.9, 9.1, 0.5);
  const tables: number[][] = [],
    chaises: number[][] = [];
  for (const [u, v] of [
    [5.2, 3.4],
    [8.4, 2.4],
    [5.4, 7.6],
    [8.6, 6],
    [5.4, 11.4],
  ]) {
    const q = place(u, v);
    tables.push([q[0], 0, q[1], 0, 1]);
    city.addCirc(q[0], q[1], 0.5);
    for (const s of [-1, 1]) {
      const c = place(u, v + s * 0.75);
      chaises.push([c[0], 0, c[1], Math.atan2(VERS_NORD[0] * -s, VERS_NORD[1] * -s), 1]);
      city.addCirc(c[0], c[1], 0.25);
    }
  }
  city.inst(
    new THREE.LatheGeometry(
      [
        [0, 0.76],
        [0.42, 0.76],
        [0.42, 0.71],
        [0.04, 0.7],
        [0.04, 0.05],
        [0.24, 0],
      ]
        .map((p) => new THREE.Vector2(p[0], p[1]))
        .reverse(),
      16,
    ),
    toon({ color: 0xd9a86c }),
    tables,
    false,
  );
  const dossier = boiteArrondie(0.4, 0.42, 0.05).translate(0, 0.68, -0.19);
  city.inst(
    boiteArrondie(0.42, 0.45, 0.42).translate(0, 0.225, 0),
    toon({ color: 0xc8472f }),
    chaises,
    false,
  );
  city.inst(dossier, toon({ color: 0xc8472f }), chaises, false);
}

/** Un obstacle bas et épais, de (u0, v0) à (u1, v1) : on bute à e mètres de sa ligne. */
function mur(city: City, u0: number, v0: number, u1: number, v1: number, e: number) {
  const l = Math.hypot(u1 - u0, v1 - v0),
    d = [((v1 - v0) / l) * e, (-(u1 - u0) / l) * e],
    c = [
      place(u0 + d[0], v0 + d[1]),
      place(u1 + d[0], v1 + d[1]),
      place(u1 - d[0], v1 - d[1]),
      place(u0 - d[0], v0 - d[1]),
    ];
  c.forEach((p, i) => city.addSeg(p[0], p[1], c[(i + 1) % 4][0], c[(i + 1) % 4][1], 1.1));
}

/** Tout ce qui se lit : une seule image, découpée en bandes. */
function panneauxEtAffiches(city: City) {
  const textes: [string, string, string | null, number][] = [
      ['BIENVENUE  ·  ACCUEIL', '#2c2a30', '#f6f4ee', 0.62],
      ['BILLETTERIE', '#2c2a30', '#f6f4ee', 0.62],
      ['Espace des sciences', '#ffffff', '#5a6fa8', 0.62],
      ['Musée de Bretagne', '#ffffff', null, 0.7],
      ['Café des Champs Libres', '#ffffff', null, 0.66],
      ['Salle de conférences', '#ffffff', '#3a3b46', 0.62],
      ['Étages fermés', '#ffffff', '#d8322f', 0.62],
      ['Bibliothèque', '#ffffff', '#1f7a4d', 0.62],
    ],
    n = textes.length,
    c = mk(1024, 128 * n),
    g = c.getContext('2d'),
    faces: Face[] = [],
    pose = (i: number, f: Repere, l: number, y: number, o: number) =>
      faces.push(affiche(f, l, l / 8, 0, y, o, [0, 1 - (i + 1) / n, 1, 1 - i / n]));
  textes.forEach(([t, encre, fond, taille], i) =>
    g.drawImage(ecrit(t, 8, 1, encre, fond, taille), 0, i * 128),
  );
  pose(0, repere(63, 13, VERS_NORD), 5, 4.35, 0.2);
  pose(1, repere(57.6, 13, VERS_NORD), 5, 4.35, 0.2);
  const e: Point = [0.93, -0.37];
  pose(2, { o: [TOUR[0] + e[0] * 8.8, TOUR[1] + e[1] * 8.8], n: e, t: [e[1], -e[0]] }, 5, 3.78, 0.3);
  pose(3, repere(24, 13, VERS_NORD), 7.5, 5.55, 0.2);
  pose(4, repere(0, 6, VERS_EST), 6.4, 3.1, 0.3);
  pose(5, repere(1.4, 21.5, VERS_EST), 5, 2.95, 0.35);
  pose(6, repere(28, 15.2, [-0.9775, 0.2111]), 1.3, 1.05, 0.06);
  nappe(city, faces, imprime(city, 'panneauxHall', c));
}

/** Celles et ceux qui animent le hall : le personnel à son poste, et des visiteurs qui vont d'une porte à l'autre. */
export function gensDuHall(city: City): any[] {
  if (!city.salles?.length) return [];
  const poste = (u: number, v: number, n: Point, apron: string, who: string, line: string) => {
      const [x, z] = place(u, v);
      return { x, z, yaw: Math.atan2(n[0], n[1]), apron, who, line, portee: 45 };
    },
    dehors = [381.4, 659] as Point,
    seuil = [382.6, 670.5] as Point,
    est = [450.5, 681.6] as Point,
    boucles: Point[][] = [
      [dehors, seuil, place(44, 32), place(37, 21.5), place(44, 32), seuil],
      [est, place(99, 20.5), place(80, 19), place(60, 18.6), place(80, 20.5), place(99, 21)],
      [place(13.2, -4), place(13.2, 4), place(13, 16), place(24, 21), place(13, 16), place(13.2, 4)],
      [seuil, place(60, 40.5), place(82, 41), place(97, 40), place(82, 41), place(60, 40.5)],
    ];
  return [
    poste(59, 14.4, VERS_NORD, '#2f6f9f', 'Accueil', 'Bienvenue aux Champs Libres ! Musée, sciences, bibliothèque : tout part de ce hall.'), // prettier-ignore
    poste(35.4, 34.3, VERS_NORD, '#5a6fa8', 'Espace des sciences', 'Le planétarium est juste au-dessus de votre tête. La prochaine étoile, c’est vous.'), // prettier-ignore
    poste(
      0.8,
      6,
      VERS_EST,
      '#8a3f3a',
      'Café',
      'Un café, une galette ? Non, la saucisse, c’est place des Lices.',
    ),
    ...boucles.flatMap((loop, k) =>
      [0, 3].map((i) => ({ loop, i, off: (i ? -0.4 : 0.4) * (k ? 1 : 0.8), sp: 0.85 + k * 0.1, portee: 45 })),
    ),
  ];
}
