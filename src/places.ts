/**
 * Les monuments faits main : Mairie, Opéra, Parlement de Bretagne, halles Martenot, hôtel du Molant.
 *
 * Le reste de la ville est déduit du plan. Ici, chaque façade est au contraire décrite travée par travée,
 * d'après photos : on dit « à 5 m du sol, douze fenêtres en arc de 1,4 m sur 3, avec fronton ».
 *
 * Path découpe le contour d'un bâtiment en façades, et Kit est la boîte à outils qui les bâtit
 * (panneau percé, corniche, colonne, fronton, balustrade, pan de toit). Kit sert aussi à République,
 * à Chézy et à la gare.
 *
 * Les façades se lisent de gauche à droite, vues de la rue ; x va vers l'est, z vers le sud.
 * Un « repère de façade » f contient : o, un point du mur ; t, la direction du mur ; n, la direction de la rue.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mk, tex, rng, toon } from './textures.js';
import { boiteArrondie } from './geo.js';
import type { City } from './city.js';
import type { Point3, Batiment, Couleur, Etage, Hasard, Ouverture, Point, Repere, Teinte } from './types.js';

const vec2 = (p: number[]): THREE.Vector2 => new THREE.Vector2(p[0], p[1]);
/** Couleur CSS → teinte, éclaircie ou assombrie par k. */
export const rvb = (couleur: Couleur, force: number = 1): Teinte => {
  const c = new THREE.Color(couleur);
  return [c.r * force, c.g * force, c.b * force];
};
const BLANC = [1, 1, 1],
  TUF = rvb('#efe4cd'),
  GRANIT = rvb('#ffffff'),
  FER = rvb('#7d9a98'),
  NOIR = rvb('#1b1e22'),
  PIERRE = rvb('#e2d3b4');

// H : hauteur des murs ; rise : hauteur du toit (null = toit fait à la main) ; dorm : largeur des lucarnes
const SUR_MESURE: any[] = [
  { re: /Hôtel-de-Ville de R/, H: 15.2, rise: 6.5, dorm: 1.1 },
  { re: /Opéra de R/, H: 13.4, rise: 4.2, dorm: 1.2 },
  { re: /Parlement de Bretagne$/, only: 'grand', H: 15.2, rise: null },
  { re: /Palais du Commerce/, H: 16.3, rise: null, open: true },
  { re: /^Halles Martenot/, H: 6, rise: null, open: true },
  { re: /Hôtel du Molant/, H: 9.2, rise: 7, dorm: 1.7 },
];
/** Réglages d'un bâtiment fait sur mesure, ou undefined si c'est un bâtiment ordinaire. */
export const customOf = (batiment: Batiment): any =>
  batiment.cu ||
  (batiment.n && SUR_MESURE.find((c) => c.re.test(batiment.n) && (!c.only || c.only == batiment.k)));

/** Une façade vue du ciel : une ligne que l'on parcourt en mètres. */
export class Path {
  /** Points de la ligne. */
  p: Point[];
  /** Distance de chaque point depuis le début. */
  c: number[];
  /** Longueur totale. */
  L: number;

  constructor(points: Point[]) {
    this.p = points;
    this.c = [0];
    for (let i = 1; i < points.length; i++)
      this.c.push(
        this.c[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
      );
    this.L = this.c.at(-1);
  }
  /** Point situé à s mètres du début. */
  at(s: number): Point {
    let i = 1;
    while (i < this.p.length - 1 && this.c[i] < s) i++;
    const a = this.p[i - 1],
      b = this.p[i],
      t = (s - this.c[i - 1]) / (this.c[i] - this.c[i - 1]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  /** Repère de façade à s mètres du début. */
  frame(s: number, ecart: number = 0.3): Repere {
    const a = this.at(Math.max(0, s - ecart)),
      b = this.at(Math.min(this.L, s + ecart)),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      t: Point = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    return { o: this.at(s), t, n: [-t[1], t[0]] };
  }
}
// coupe un contour fermé en façades, aux angles de plus de 25°
export function paths(contour: Point[]): Path[] {
  const n = contour.length,
    direction = (i: number) => {
      const a = contour[i % n],
        b = contour[(i + 1) % n];
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    },
    angles: number[] = [];
  for (let i = 0; i < n; i++) {
    const q = direction(i) - direction(i + n - 1);
    if (Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > 0.43) angles.push(i);
  }
  return angles.map((s, k) => {
    const e = angles[(k + 1) % angles.length] + (k + 1 == angles.length ? n : 0),
      o = [];
    for (let i = s; i <= e; i++) o.push(contour[i % n]);
    return new Path(o);
  });
}
// décale un contour fermé vers l'extérieur
export const decale = (contour: Point[], distance: number): Point[] =>
  contour.map((p, i): Point => {
    const n = contour.length,
      a = contour[(i + n - 1) % n],
      b = contour[(i + 1) % n],
      l1 = Math.hypot(p[0] - a[0], p[1] - a[1]),
      l2 = Math.hypot(b[0] - p[0], b[1] - p[1]),
      n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1],
      n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2],
      k = Math.max(0.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + ((n1[0] + n2[0]) / k) * distance, p[1] + ((n1[1] + n2[1]) / k) * distance];
  });
const rect = (x0: number, z0: number, x1: number, z1: number): Point[] => [
  [x0, z1],
  [x1, z1],
  [x1, z0],
  [x0, z0],
];

// contour d'une ouverture (r : flèche de l'arc) et le même élargi de b
function contour(largeur: number, hauteur: number, y: number, fleche: number, bord: number = 0): Point[] {
  const x = largeur / 2,
    o: Point[] = [
      [-x - bord, y],
      [x + bord, y],
    ];
  if (!fleche) return [...o, [x + bord, y + hauteur + bord], [-x - bord, y + hauteur + bord] as Point];
  const R = (x * x + fleche * fleche) / (2 * fleche),
    cy = y + hauteur - R,
    a0 = Math.atan2(y + hauteur - fleche - cy, x),
    n = 10;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((Math.PI - 2 * a0) * i) / n;
    o.push([Math.cos(a) * (R + bord), cy + Math.sin(a) * (R + bord)]);
  }
  return o;
}

/**
 * Boîte à outils pour bâtir une façade. Tout ce qu'elle produit va dans les sacs de la ville (city.ts).
 */
export class Kit {
  /** La ville. */
  c: City;
  cx: number;
  cz: number;
  R: Hasard;

  constructor(city: City, cx: number, cz: number) {
    this.c = city;
    this.cx = cx;
    this.cz = cz;
    this.R = rng((cx * 31 + cz) | 0);
  }
  // triangles orientés selon la normale N
  tris(
    matiere: string,
    points: number[][],
    triangles: number[][],
    normale: number[],
    uv: number[][],
    teinte: Teinte,
  ) {
    const B = this.c.buf(this.cx, this.cz, matiere),
      numeros = points.map((p, i) =>
        B.v(p[0], p[1], p[2], normale[0], normale[1], normale[2], uv[i][0], uv[i][1], teinte),
      );
    for (const [i, j, k] of triangles) {
      const a = points[i],
        b = points[j],
        d = points[k],
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
        sens =
          (u[1] * v[2] - u[2] * v[1]) * normale[0] +
          (u[2] * v[0] - u[0] * v[2]) * normale[1] +
          (u[0] * v[1] - u[1] * v[0]) * normale[2];
      B.i.push(numeros[i], numeros[sens < 0 ? k : j], numeros[sens < 0 ? j : k]);
    }
  }
  /** Quadrilatère. */
  quad(matiere: string, points: number[][], normale: number[], uv: number[][], teinte: Teinte) {
    this.tris(
      matiere,
      points,
      [
        [0, 1, 2],
        [0, 2, 3],
      ],
      normale,
      uv,
      teinte,
    );
  }
  put(matiere: string, forme: THREE.BufferGeometry, teinte: Teinte = BLANC) {
    this.c.geo(this.cx, this.cz, matiere, forme, teinte);
  }
  // boîte posée contre un mur : w le long du mur, d en saillie
  /** u : place le long du mur ; y : hauteur ; o : avancée vers la rue. */
  box(
    repere: Repere,
    w: number,
    h: number,
    d: number,
    u: number,
    y: number,
    o: number,
    matiere: string,
    teinte: Teinte,
  ) {
    const g = boiteArrondie(w, h, d);
    g.rotateY(Math.atan2(repere.n[0], repere.n[1]));
    g.translate(
      repere.o[0] + repere.t[0] * u + repere.n[0] * o,
      y + h / 2,
      repere.o[1] + repere.t[1] * u + repere.n[1] * o,
    );
    this.put(matiere, g, teinte);
  }
  cyl(
    x: number,
    z: number,
    r0: number,
    r1: number,
    y: number,
    h: number,
    matiere: string,
    teinte: Teinte,
    cotes: number = 12,
  ) {
    this.put(matiere, new THREE.CylinderGeometry(r1, r0, h, cotes).translate(x, y + h / 2, z), teinte);
  }
  /** Colonne avec sa base et son chapiteau. */
  column(
    x: number,
    z: number,
    rayon: number,
    y: number,
    hauteur: number,
    teinte: Teinte = TUF,
    matiere: string = 'uni',
  ) {
    this.cyl(x, z, rayon, rayon * 0.85, y + rayon * 0.6, hauteur - rayon * 1.4, matiere, teinte, 14);
    this.cyl(x, z, rayon * 1.35, rayon * 1.2, y, rayon * 0.6, matiere, teinte, 14);
    this.cyl(x, z, rayon * 0.9, rayon * 1.35, y + hauteur - rayon * 0.8, rayon * 0.8, matiere, teinte, 14);
  }
  // panneau de mur entre deux points, avec ouverture éventuelle
  /**
   * L'ouverture op se décrit ainsi : w, h, y (taille et hauteur d'appui), r (flèche de l'arc), g (matière du vitrage,
   * « vide » pour rien), d (profondeur), f (largeur de l'encadrement), fm et fc (sa matière, sa teinte),
   * sill (appui), key (clé d'arc), rail (garde-corps), ped (fronton).
   */
  panel(
    facade: Path,
    s0: number,
    s1: number,
    y: number,
    hauteur: number,
    matiere: string,
    teinte: Teinte,
    ouverture?: Ouverture,
  ) {
    if (s1 - s0 < 0.02) return;
    const a = facade.at(s0),
      b = facade.at(s1),
      largeur = Math.hypot(b[0] - a[0], b[1] - a[1]),
      t: Point = [(b[0] - a[0]) / largeur, (b[1] - a[1]) / largeur],
      n: Point = [-t[1], t[0]],
      N = [n[0], 0, n[1]],
      milieu = largeur / 2,
      point = (u: number, v: number, d: number = 0) => [
        a[0] + t[0] * (u + milieu) + n[0] * d,
        v,
        a[1] + t[1] * (u + milieu) + n[1] * d,
      ],
      uv = (q: number[]): Point => [(s0 + q[0] + milieu) / 4, q[1] / 4],
      out = [
        [-milieu, y],
        [milieu, y],
        [milieu, y + hauteur],
        [-milieu, y + hauteur],
      ];

    // Mur plein : la pierre reçoit quelques blocs en relief.
    if (!ouverture) {
      if (/granit|tuf|schiste/.test(matiere) && hauteur > 0.9) {
        const rough = matiere == 'schiste',
          k = Math.min(60, ((largeur * hauteur) / (rough ? 1.1 : 3.2)) | 0),
          g: Repere = { o: [a[0], a[1]], t, n };
        for (let i = 0; i < k; i++) {
          const bw = rough ? 0.3 + this.R() * 0.35 : 0.74,
            bh = rough ? 0.2 : 0.29;
          if (largeur < bw + 0.1) break;
          const u = bw / 2 + this.R() * (largeur - bw),
            v =
              y +
              0.1 +
              Math.floor((this.R() * (hauteur - bh - 0.1)) / (rough ? 0.25 : 1 / 3)) * (rough ? 0.25 : 1 / 3);
          this.box(
            g,
            bw,
            bh,
            0.14,
            u,
            v,
            rough ? 0.03 : 0.005,
            rough ? 'uni' : matiere,
            rough
              ? rvb(['#b98a72', '#96697a', '#c79a78', '#a27f8a'][(this.R() * 4) | 0])
              : teinte.map((q) => q * (0.92 + this.R() * 0.16)),
          );
        }
      }
      return this.quad(
        matiere,
        out.map((q) => point(...(q as Point))),
        N,
        out.map(uv),
        teinte,
      );
    }

    // Mur percé : on découpe le trou dans le panneau.
    const trou = contour(ouverture.w, ouverture.h, y + ouverture.y, ouverture.r || 0),
      all = [...out, ...trou];
    this.tris(
      matiere,
      all.map((q) => point(...(q as Point))),
      THREE.ShapeUtils.triangulateShape(out.map(vec2), [trou.map(vec2)]),
      N,
      all.map(uv),
      teinte,
    );
    const profondeur = ouverture.d ?? 0.42,
      encadrement = ouverture.f ?? 0.22,
      saillie = 0.17,
      cadre = contour(ouverture.w, ouverture.h, y + ouverture.y, ouverture.r || 0, encadrement),
      matiereCadre = ouverture.fm || 'uni',
      teinteCadre = ouverture.fc || PIERRE; // vitrage, embrasure, encadrement
    const y0 = y + ouverture.y;

    // Le vitrage, en retrait.
    if (ouverture.g != 'vide')
      this.tris(
        ouverture.g || (this.R() < 0.45 ? 'vitre0' : 'vitre1'),
        trou.map((q) => point(q[0], q[1], -profondeur)),
        THREE.ShapeUtils.triangulateShape(trou.map(vec2), []),
        N,
        trou.map((q) =>
          ouverture.g == 'uni' || ouverture.g == 'tuf'
            ? uv(q)
            : [q[0] / ouverture.w + 0.5, (q[1] - y0) / ouverture.h],
        ),
        ouverture.gc || BLANC,
      );

    // L'épaisseur du mur autour du trou, puis l'encadrement en saillie.
    for (let i = 0; i < trou.length; i++) {
      const j = (i + 1) % trou.length,
        p = trou[i],
        q = trou[j],
        e = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        nu = -(q[1] - p[1]) / e,
        nv = (q[0] - p[0]) / e,
        M = [t[0] * nu, nv, t[1] * nu],
        M2 = M.map((v) => -v);
      this.quad(
        matiereCadre,
        [
          point(p[0], p[1], saillie),
          point(q[0], q[1], saillie),
          point(q[0], q[1], -profondeur),
          point(p[0], p[1], -profondeur),
        ],
        M,
        [
          [0, 0],
          [e / 4, 0],
          [e / 4, 0.1],
          [0, 0.1],
        ],
        teinteCadre.map((v) => v * 0.8),
      );
      if (!i) continue;
      const P0 = cadre[i],
        Q0 = cadre[j];
      this.quad(
        matiereCadre,
        [point(...p, saillie), point(...q, saillie), point(...Q0, saillie), point(...P0, saillie)],
        N,
        [p, q, Q0, P0].map(uv),
        teinteCadre,
      );
      this.quad(
        matiereCadre,
        [point(...P0, saillie), point(...Q0, saillie), point(...Q0, 0), point(...P0, 0)],
        M2,
        [
          [0, 0],
          [e / 4, 0],
          [e / 4, 0.1],
          [0, 0.1],
        ],
        teinteCadre,
      );
    }
    const f: Repere = { o: [a[0] + t[0] * milieu, a[1] + t[1] * milieu], t, n };
    if (ouverture.sill !== 0 && ouverture.y > 0.3)
      this.box(
        f,
        ouverture.w + encadrement * 2 + 0.2,
        0.16,
        0.36,
        0,
        y0 - 0.16,
        0.1,
        matiereCadre,
        teinteCadre,
      );
    if (ouverture.r && ouverture.key)
      this.box(f, 0.36, 0.6, 0.28, 0, y0 + ouverture.h - 0.1, 0.1, matiereCadre, teinteCadre);
    if (ouverture.rail) {
      const H = ouverture.rail,
        w2 = ouverture.w / 2 + 0.12;
      this.quad(
        'rail',
        [point(-w2, y0, 0.2), point(w2, y0, 0.2), point(w2, y0 + H, 0.2), point(-w2, y0 + H, 0.2)],
        N,
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        BLANC,
      );
    }
    if (ouverture.ped) {
      const k = ouverture.w + encadrement * 2 + 0.5,
        y2 = y0 + ouverture.h + encadrement + 0.12;
      this.box(f, k, 0.2, 0.4, 0, y2, 0.15, matiereCadre, teinteCadre);
      this.fronton(f, k, k * 0.24, 0.34, 0, y2 + 0.2, 0, matiereCadre, teinteCadre, ouverture.ped == 'arc');
    }
  }
  /** Fronton triangulaire, ou en arc. */
  fronton(
    repere: Repere,
    w: number,
    h: number,
    d: number,
    u: number,
    y: number,
    o: number,
    matiere: string,
    teinte: Teinte,
    arc?: any,
  ) {
    const s = new THREE.Shape();
    if (arc) contour(w, h, 0, h - 0.01).forEach((q, i) => (i ? s.lineTo(...q) : s.moveTo(...q)));
    else {
      s.moveTo(-w / 2, 0);
      s.lineTo(w / 2, 0);
      s.lineTo(0, h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.rotateY(Math.atan2(repere.n[0], repere.n[1]));
    g.translate(
      repere.o[0] + repere.t[0] * u + repere.n[0] * o,
      y,
      repere.o[1] + repere.t[1] * u + repere.n[1] * o,
    );
    this.put(matiere, g, teinte);
    if (w < 4.5) return; // tympan en creux et relief sculpté
    const k = 0.74,
      P = (q: number[]) => [
        repere.o[0] + repere.t[0] * (u + q[0]) + repere.n[0] * (o + d + 0.02),
        y + q[1],
        repere.o[1] + repere.t[1] * (u + q[0]) + repere.n[1] * (o + d + 0.02),
      ],
      T = arc
        ? contour(w * k, h * k, h * 0.12, h * k - 0.01)
        : [
            [(-w / 2) * k, h * 0.1],
            [(w / 2) * k, h * 0.1],
            [0, h * (0.1 + k)],
          ];
    this.tris(
      matiere,
      T.map(P),
      THREE.ShapeUtils.triangulateShape(T.map(vec2), []),
      [repere.n[0], 0, repere.n[1]],
      T,
      teinte.map((v) => v * 0.62),
    );
    for (const [a, b, e] of [
      [0, 0.4, 0.24],
      [-0.1, 0.28, 0.15],
      [0.1, 0.28, 0.15],
      [-0.19, 0.2, 0.1],
      [0.19, 0.2, 0.1],
    ]) {
      const q = P([a * w, h * b]);
      this.put(
        matiere,
        new THREE.SphereGeometry(h * e, 10, 7)
          .scale(1, 1, 0.5)
          .rotateY(Math.atan2(repere.n[0], repere.n[1]))
          .translate(...(q as Point3)),
        teinte,
      );
    }
  }
  // façade : travées régulières, un étage par entrée de « lv »
  /** Un étage est { h : hauteur, m : matière, c : teinte, op(i, n) : ouverture de la travée i sur n }. */
  facade(mur: Path, travees: number, etages: Etage[], y: number = 0) {
    for (const l of etages) {
      const pas = mur.L / Math.max(1, travees);
      let fait = 0;
      for (let i = 0; i < travees; i++) {
        const ouverture = l.op?.(i, travees),
          demi = ouverture ? Math.min(pas / 2 - 0.02, ouverture.w / 2 + (ouverture.f ?? 0.22) + 0.04) : 0,
          milieu = (i + 0.5) * pas;
        if (!ouverture) continue;
        this.wall(mur, fait, milieu - demi, y, l);
        this.panel(mur, milieu - demi, milieu + demi, y, l.h, l.m, l.c || BLANC, ouverture);
        fait = milieu + demi;
      }
      this.wall(mur, fait, mur.L, y, l);
      y += l.h;
    }
  }
  wall(mur: Path, a: number, b: number, y: number, etage: Etage) {
    const cut = [a, ...mur.c.filter((s) => s > a + 0.05 && s < b - 0.05), b];
    for (let i = 1; i < cut.length; i++)
      this.panel(mur, cut[i - 1], cut[i], y, etage.h, etage.m, etage.c || BLANC);
  }
  // moulure continue autour d'un contour fermé
  /** avancee : avancée de la moulure. */
  band(
    contour: Point[],
    y: number,
    h: number,
    avancee: number,
    matiere: string = 'uni',
    teinte: Teinte = PIERRE,
  ) {
    const A = decale(contour, avancee),
      n = contour.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        a = A[i],
        b = A[j],
        p = contour[i],
        q = contour[j],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.02) continue;
      const N = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l],
        uv = [
          [0, 0],
          [l / 4, 0],
          [l / 4, h / 4],
          [0, h / 4],
        ];
      this.quad(
        matiere,
        [
          [a[0], y, a[1]],
          [b[0], y, b[1]],
          [b[0], y + h, b[1]],
          [a[0], y + h, a[1]],
        ],
        N,
        uv,
        teinte,
      );
      this.quad(
        matiere,
        [
          [a[0], y + h, a[1]],
          [b[0], y + h, b[1]],
          [q[0], y + h, q[1]],
          [p[0], y + h, p[1]],
        ],
        [0, 1, 0],
        uv,
        teinte,
      );
      this.quad(
        matiere,
        [
          [a[0], y, a[1]],
          [b[0], y, b[1]],
          [q[0], y, q[1]],
          [p[0], y, p[1]],
        ],
        [0, -1, 0],
        uv,
        teinte.map((v) => v * 0.7),
      );
    }
  }
  // pan de toit entre deux contours de même nombre de points
  /** A à la hauteur ya, B à la hauteur yb. dessous : dessine aussi le dessous. */
  slope(
    A: Point[],
    ya: number,
    B: Point[],
    yb: number,
    matiere: string,
    teinte: Teinte = BLANC,
    motif: number = 4,
    dessous: any = false,
  ) {
    const n = A.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        a = A[i],
        b = A[j],
        p = B[i],
        q = B[j],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
        nx = -t[1],
        nz = t[0],
        run = (a[0] - p[0]) * nx + (a[1] - p[1]) * nz,
        dy = yb - ya,
        s = Math.hypot(run, dy) || 1,
        N = [(nx * dy) / s, Math.abs(run) / s, (nz * dy) / s].map((v) => (dessous ? -v : v)),
        u = (x: number[]) => ((x[0] - a[0]) * t[0] + (x[1] - a[1]) * t[1]) / motif;
      this.quad(
        matiere,
        [
          [a[0], ya, a[1]],
          [b[0], ya, b[1]],
          [q[0], yb, q[1]],
          [p[0], yb, p[1]],
        ],
        N,
        [
          [u(a), 0],
          [u(b), 0],
          [u(q), s / motif],
          [u(p), s / motif],
        ],
        teinte,
      );
    }
  }
  /** Couvercle horizontal, troué si besoin. */
  cap(
    contour: Point[],
    y: number,
    matiere: string,
    trou: Point[][] = [],
    teinte: Teinte = BLANC,
    haut: number = 1,
  ) {
    const all = [...contour, ...trou.flat()];
    this.tris(
      matiere,
      all.map((p) => [p[0], y, p[1]]),
      THREE.ShapeUtils.triangulateShape(
        contour.map(vec2),
        trou.map((h) => h.map(vec2)),
      ),
      [0, haut, 0],
      all.map((p): Point => [p[0] / 4, p[1] / 4]),
      teinte,
    );
  }
  // poutre entre deux points de l'espace
  beam(a: number[], b: number[], w: number, h: number, teinte: Teinte, matiere: string = 'uni') {
    const A = new THREE.Vector3(...a),
      D = new THREE.Vector3(...b).sub(A),
      o = new THREE.Object3D();
    o.position.copy(A).addScaledVector(D, 0.5);
    o.lookAt(new THREE.Vector3(...b));
    o.updateMatrix();
    this.put(matiere, boiteArrondie(w, h, D.length()).applyMatrix4(o.matrix), teinte);
  }
  balustrade(a: Point, b: Point, y: number, teinte: Teinte = PIERRE, ph: any = 0) {
    // garde-corps de pierre à balustres
    const P = new Path([a, b]),
      L = P.L,
      f = P.frame(L / 2),
      bay = Math.max(1, Math.round(L / 3.6));
    if (ph) this.box(f, L, ph, 0.5, 0, y, 0, 'granit', GRANIT);
    y += ph;
    this.box(f, L, 0.16, 0.42, 0, y, 0, 'uni', teinte);
    this.box(f, L, 0.16, 0.46, 0, y + 0.84, 0, 'uni', teinte);
    for (let i = 0; i <= bay; i++) this.box(f, 0.5, 1.04, 0.5, -L / 2 + (i * L) / bay, y, 0, 'uni', teinte);
    const g = new THREE.LatheGeometry(
      [
        [0.06, 0],
        [0.12, 0.2],
        [0.05, 0.52],
        [0.09, 0.68],
      ].map(vec2),
      5,
    );
    for (let i = 0; i < bay; i++)
      for (let k = 1, n = Math.round(L / bay / 0.42); k < n; k++) {
        const q = P.at(((i + k / n) * L) / bay);
        this.put('uni', g.clone().translate(q[0], y + 0.16, q[1]), teinte);
      }
  }
  /** Bande verticale texturée, comme une grille : le motif se répète tous les k mètres. */
  strip(matiere: string, a: Point, b: Point, y: number, h: number, pas: number) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.quad(
      matiere,
      [
        [a[0], y, a[1]],
        [b[0], y, b[1]],
        [b[0], y + h, b[1]],
        [a[0], y + h, a[1]],
      ],
      [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l],
      [
        [0, 0],
        [Math.round(l / pas), 0],
        [Math.round(l / pas), 1],
        [0, 1],
      ],
      BLANC,
    );
  }
  /** Rend un contour infranchissable, jusqu'à la hauteur H. */
  solid(contour: Point[], hauteur: number) {
    const e = { r: contour, h: [] as Point[][] },
      xs = contour.map((p) => p[0]),
      zs = contour.map((p) => p[1]);
    contour.forEach((p, i) => {
      const q = contour[(i + 1) % contour.length];
      this.c.addSeg(p[0], p[1], q[0], q[1], hauteur);
    });
    for (let i = Math.floor(Math.min(...xs) / 40); i <= Math.floor(Math.max(...xs) / 40); i++)
      for (let j = Math.floor(Math.min(...zs) / 40); j <= Math.floor(Math.max(...zs) / 40); j++) {
        const k = i * 10007 + j;
        if (!this.c.bgrid.has(k)) this.c.bgrid.set(k, []);
        this.c.bgrid.get(k).push(e);
      }
  }
  /** Forme tournée comme sur un tour de potier : pts donne le profil [rayon, hauteur]. */
  lathe(
    matiere: string,
    x: number,
    z: number,
    profil: number[][],
    teinte: Teinte = BLANC,
    cotes: number = 28,
  ) {
    this.put(matiere, new THREE.LatheGeometry(profil.map(vec2), cotes).translate(x, 0, z), teinte);
  }
}
const statue = (ailes: any) =>
  mergeGeometries([
    new THREE.LatheGeometry(
      [
        [0.42, 0],
        [0.36, 0.5],
        [0.24, 1.05],
        [0.3, 1.4],
        [0.12, 1.62],
        [0.001, 1.64],
      ].map(vec2),
      10,
    ),
    new THREE.SphereGeometry(0.17, 10, 8).translate(0, 1.8, 0),
    new THREE.CapsuleGeometry(0.075, 0.7, 3, 6).translate(0, 0.38, 0).rotateZ(-0.7).translate(0.24, 1.4, 0),
    new THREE.CapsuleGeometry(0.075, 0.5, 3, 6).rotateZ(0.5).translate(-0.32, 1.15, 0.06),
    ...(ailes
      ? [-1, 1].map((s) =>
          new THREE.ConeGeometry(0.28, 1.3, 4)
            .scale(1, 1, 0.25)
            .rotateZ(-s * 0.75)
            .translate(s * 0.5, 1.55, -0.2),
        )
      : []),
  ]);
/** Points d'un arc d'ellipse, de l'angle a0 à l'angle a1. */
const arc = (cx: number, cz: number, rx: number, rz: number, a0: number, a1: number, n: number): Point[] =>
  Array.from({ length: n + 1 }, (_, i): Point => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + rx * Math.sin(a), cz + rz * Math.cos(a)];
  });
const QUART = Math.PI / 2;

/** Hôtel de Ville : deux ailes concaves autour d'une niche vide et de la tour de l'horloge. */
function mairie(city: City) {
  const K = new Kit(city, 0, -7),
    S = arc(6.9, -1.5, -7.7, 8.8, 0, QUART, 10),
    N = arc(6.4, -12.3, -7.4, -8.8, QUART, 0, 10); // les deux ailes concaves
  const ring: Point[] = [
    [12.6, 35],
    [12.6, 9.2],
    [6.9, 9.2],
    ...S,
    ...N,
    [6.4, -23.2],
    [11, -23.2],
    [10.6, -47.4],
    [-15.2, -47.6],
    [-15, -36.8],
    [-9.2, -36.8],
    [-9.1, -27.2],
    [-14.8, -27.2],
    [-13.8, 11.5],
    [-10, 11.4],
    [-9.7, 24],
    [-13.5, 24],
    [-13.2, 35.2],
  ];
  for (const P of paths(ring)) {
    const f = P.frame(P.L / 2),
      main = f.n[0] > 0.9 && P.L > 20 && P.p.length == 2,
      n = P.L < 2.6 ? 0 : Math.max(1, Math.round(P.L / 4.4)),
      /** Travée masquée par la tour. */
      cachee = (i: number) => {
        const q = P.at(((i + 0.5) * P.L) / n);
        return f.n[0] > 0.5 && Math.abs(q[1] + 6.9) < 7.4 && q[0] < 5;
      },
      centrale = (i: number) => main && i == n >> 1;
    K.facade(P, n, [
      {
        h: 6.2,
        m: 'granit',
        op: (i) =>
          cachee(i)
            ? null
            : centrale(i)
              ? { w: 2.1, h: 3.9, y: 0.12, g: 'porte', fc: PIERRE, sill: 0 }
              : { w: 2, h: 4.5, y: 0.55, r: 0.98, fm: 'granit', fc: GRANIT, key: 1 },
      },
      {
        h: 5.7,
        m: 'tuf',
        c: TUF,
        op: (i) =>
          cachee(i)
            ? null
            : { w: 1.75, h: 4.2, y: 0.5, r: centrale(i) ? 0.87 : 0.16, rail: 1, key: 1, fc: TUF },
      },
      {
        h: 3.3,
        m: 'tuf',
        c: TUF,
        op: (i) => (cachee(i) ? null : { w: 1.55, h: 2, y: 0.55, r: 0.24, rail: 0.5, fc: TUF, key: 1 }),
      },
    ]);
    if (P.L > 4)
      for (const s of [0.5, P.L - 0.5]) K.box(P.frame(s), 0.9, 8.7, 0.14, 0, 6.5, 0.05, 'tuf', TUF); // chaînes d'angle
    if (main) {
      for (const u of [-2.3, -1.55, 1.55, 2.3]) {
        K.column(f.o[0] + f.t[0] * u + f.n[0] * 0.75, f.o[1] + f.t[1] * u + f.n[1] * 0.75, 0.27, 0, 5.7);
        K.column(f.o[0] + f.t[0] * u + f.n[0] * 0.3, f.o[1] + f.t[1] * u + f.n[1] * 0.3, 0.24, 6.5, 4.7);
      }
      K.box(f, 5.8, 0.5, 1.7, 0, 5.7, 0.75, 'uni', PIERRE);
      K.strip(
        'rail',
        [f.o[0] + f.t[0] * -2.9 + f.n[0] * 1.55, f.o[1] + f.t[1] * -2.9 + f.n[1] * 1.55],
        [f.o[0] + f.t[0] * 2.9 + f.n[0] * 1.55, f.o[1] + f.t[1] * 2.9 + f.n[1] * 1.55],
        6.2,
        1,
        2,
      );
      K.box(f, 5.8, 0.4, 0.9, 0, 11.2, 0.3, 'uni', PIERRE);
      K.fronton(f, 5.8, 1.5, 0.7, 0, 11.6, 0, 'uni', PIERRE);
      for (const u of [-1, 1]) {
        const g = new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6).rotateX(0.7).translate(0, 8.4, 1.7);
        g.rotateY(Math.atan2(f.n[0], f.n[1])).translate(f.o[0] + f.t[0] * u, 0, f.o[1] + f.t[1] * u);
        K.put('uni', g, rvb('#d8d4c8'));
      }
    }
  }
  K.band(ring, 0, 0.5, 0.12, 'granit', GRANIT);
  K.band(ring, 6.05, 0.35, 0.28);
  K.band(ring, 11.75, 0.24, 0.16);
  K.band(ring, 14.6, 0.35, 0.35);
  K.band(ring, 14.95, 0.32, 0.75);
  // corps central : grande niche vide, colonnes jumelées, fronton
  const x = 1.3,
    z0 = -1.3,
    z1 = -12.5,
    zc = (z0 + z1) / 2,
    P = new Path([
      [x, z0],
      [x, z1],
    ]),
    f = P.frame(P.L / 2),
    Bk: Point[] = [
      [x, z0],
      [x, z1],
      [-7, z1],
      [-7, z0],
    ];
  K.solid(
    [
      [x, z0],
      [x, z1],
      [-3, z1],
      [-3, z0],
    ],
    17,
  );
  K.facade(P, 1, [
    {
      h: 16.6,
      m: 'tuf',
      c: TUF,
      op: () => ({
        w: 3.5,
        h: 9.4,
        y: 1.4,
        r: 1.74,
        d: 1.1,
        g: 'tuf',
        gc: rvb('#fffdf6'),
        f: 0.34,
        fc: TUF,
        sill: 0,
      }),
    },
  ]);
  for (const q of paths(Bk).slice(1)) K.wall(q, 0, q.L, 0, { h: 16.6, m: 'tuf', c: TUF });
  for (let i = 0; i < 6; i++)
    K.cyl(
      x - 0.95,
      zc - 1.35 + i * 0.54,
      0.1,
      0.03,
      2,
      7.4 - Math.abs(i - 2.5) * 0.5,
      'uni',
      rvb('#fffdf4'),
      6,
    ); // drapé de la niche
  K.box(f, 4.4, 1.1, 1.3, 0, 0.3, 0.4, 'granit', GRANIT);
  for (const s of [-1, 1]) {
    K.box(f, 3.1, 7.6, 0.9, s * 3.95, 0, 0.3, 'granit', GRANIT);
    K.box(f, 3.3, 0.35, 1.2, s * 3.95, 7.6, 0.35, 'uni', PIERRE);
    for (const u of [3.1, 4.75]) K.column(x + 0.42, zc + s * u, 0.42, 7.95, 6.4);
  }
  K.box(f, 3.2, 1.1, 0.4, 0, 11.4, 0.1, 'uni', TUF);
  K.fronton(f, 3.6, 0.9, 0.5, 0, 12.5, 0, 'uni', PIERRE, 1);
  K.band(Bk, 14.35, 0.8, 0.85);
  K.band(Bk, 15.15, 0.4, 1.15);
  K.fronton(f, 13.2, 2.7, 1.5, 0, 15.55, -0.6, 'uni', PIERRE);
  K.cap(decale(Bk, 0.6), 16.7, 'zinc');
  // tour de l'horloge
  const X = -3.2,
    Z = zc;
  K.lathe(
    'tuf',
    X,
    Z,
    [
      [4.35, 15],
      [4.35, 17.4],
      [4, 17.6],
      [4, 24.6],
    ].map(([a, b]): Point => [a, b]),
    TUF,
    32,
  );
  K.lathe(
    'uni',
    X,
    Z,
    [
      [4.1, 24.3],
      [4.35, 24.5],
      [4.4, 24.9],
      [4.85, 25.1],
      [4.85, 25.5],
      [2.9, 25.7],
    ],
    PIERRE,
    32,
  );
  K.lathe(
    'uni',
    X,
    Z,
    [
      [4.36, 17.3],
      [4.6, 17.4],
      [4.6, 17.7],
      [4, 17.8],
    ],
    PIERRE,
    32,
  );
  const ouv = (r: any, a: any, w: any, h: any, y: any, m: any, c: any, b: any) => {
    const F = { n: [Math.sin(a), Math.cos(a)], t: [Math.cos(a), -Math.sin(a)] },
      g = (B: number, o: number, mm: string, cc: number[]) => {
        const C = contour(w, h, y, w / 2 - 0.01, B);
        K.tris(
          mm,
          C.map((q) => [X + F.n[0] * (r + o) + F.t[0] * q[0], q[1], Z + F.n[1] * (r + o) + F.t[1] * q[0]]),
          THREE.ShapeUtils.triangulateShape(C.map(vec2), []),
          [F.n[0], 0, F.n[1]],
          C.map((q): Point => [q[0] / w + 0.5, (q[1] - y) / h]),
          cc,
        );
      };
    if (b) g(b, 0.02, 'uni', c);
    g(0, 0.06, m, m == 'uni' ? NOIR : BLANC);
  };
  for (let i = 0; i < 4; i++) {
    const a = i * QUART;
    ouv(4, a, 2.1, 5.9, 18, 'uni', PIERRE, 0.3);
    for (const s of [-1, 1])
      for (const d of [0.5, 0.72]) {
        const q = a + s * d;
        K.column(X + Math.sin(q) * 4.1, Z + Math.cos(q) * 4.1, 0.24, 17.8, 6.5);
      }
  }
  const c = mk(256, 256),
    g = c.getContext('2d');
  g.fillStyle = '#c9a552';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#33567f';
  g.beginPath();
  g.arc(128, 128, 116, 0, 7);
  g.fill();
  g.strokeStyle = '#f0e2b4';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(128, 128, 82, 0, 7);
  g.stroke();
  g.fillStyle = '#f6e9bd';
  g.font = '700 25px Georgia,serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => {
    g.save();
    g.translate(128, 128);
    g.rotate((i * Math.PI) / 6);
    g.fillText(t, 0, -98);
    g.restore();
  });
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.strokeStyle = '#f6e9bd';
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(90, 100);
  g.moveTo(128, 128);
  g.lineTo(148, 58);
  g.stroke();
  const cm = toon({
    map: tex(c),
    emissiveMap: tex(c),
    emissive: 0xffffff,
    emissiveIntensity: 0,
    roughness: 0.6,
  });
  city.M.clock = cm;
  for (let i = 0; i < 4; i++) {
    const a = i * QUART;
    K.put(
      'uni',
      new THREE.CylinderGeometry(1.5, 1.5, 0.5, 28)
        .rotateX(QUART)
        .translate(0, 21.9, 4)
        .rotateY(a)
        .translate(X, 0, Z),
      PIERRE,
    );
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.32, 32), cm);
    m.position.set(X + Math.sin(a) * 4.27, 21.9, Z + Math.cos(a) * 4.27);
    m.rotation.y = a;
    city.group.add(m);
  }
  K.lathe(
    'slate',
    X,
    Z,
    [
      [3.7, 25.6],
      [3.5, 26.2],
      [3, 26.9],
      [2.95, 31],
      [3.5, 31.3],
      [3.5, 31.6],
      [3.1, 32.2],
      [3, 32.8],
      [2.5, 34],
      [1.6, 34.9],
      [1, 35.2],
    ],
    rvb('#e4eaf2'),
    24,
  );
  for (let i = 0; i < 8; i++) ouv(2.97, (i * Math.PI) / 4, 1.15, 3, 27.4, 'uni', rvb('#5a6672'), 0.14);
  K.lathe(
    'slate',
    X,
    Z,
    [
      [1, 35.1],
      [1, 35.5],
      [0.75, 35.7],
      [0.75, 36.6],
      [1.15, 36.8],
      [1.1, 37.2],
      [0.45, 38],
      [0.2, 38.5],
    ],
    BLANC,
    12,
  );
  K.lathe(
    'or',
    X,
    Z,
    [
      [0.2, 38.4],
      [0.3, 38.7],
      [0.08, 39],
      [0.05, 42],
      [0, 42.1],
    ],
    BLANC,
    8,
  );
  K.put('or', new THREE.SphereGeometry(0.28, 12, 8).translate(X, 40.2, Z));
}

/** Opéra : une façade ronde qui répond au creux de la Mairie. */
function opera(city: City) {
  const K = new Kit(city, 104, -7),
    cx = 96.6,
    cz = -7,
    R = 16,
    A = arc(cx, cz, -R, -R, 0, Math.PI, 36),
    ring: Point[] = [...A, [96.2, 31.7], [128, 30.8], [127.8, -22.6], [128.6, -44.3], [96.6, -45.5]];
  for (const P of paths(ring)) {
    if (P.p.length > 9) {
      const n = 9;
      K.facade(P, n, [
        {
          h: 7.2,
          m: 'tuf',
          c: PIERRE,
          op: () => ({ w: 3.1, h: 5.7, y: 0.35, r: 1.54, f: 0.3, key: 1, fc: PIERRE, sill: 0 }),
        },
        {
          h: 7.6,
          m: 'tuf',
          c: PIERRE,
          op: () => ({ w: 3, h: 5.7, y: 0.9, r: 1.49, f: 0.3, key: 1, rail: 0.9, fc: PIERRE }),
        },
      ]);
      for (let i = 0; i <= n; i++) {
        const f = P.frame((P.L * i) / n);
        for (const [y, h] of [
          [0.3, 6.3],
          [7.9, 6.2],
        ])
          K.column(f.o[0] + f.n[0] * 0.32, f.o[1] + f.n[1] * 0.32, 0.4, y, h, PIERRE);
        if (i && i < n)
          K.put(
            'uni',
            statue(false)
              .scale(1.25, 1.25, 1.25)
              .rotateY(Math.atan2(f.n[0], f.n[1]))
              .translate(f.o[0] + f.n[0] * 0.55, 15.2, f.o[1] + f.n[1] * 0.55),
            rvb('#fff1d6'),
          );
      }
      continue;
    }
    const west = P.frame(P.L / 2).n[0] < -0.9;
    K.facade(P, Math.round(P.L / 4.4), [
      {
        h: 5,
        m: 'tuf',
        c: PIERRE,
        op: () =>
          west
            ? {
                w: 2.9,
                h: 4.2,
                y: 0,
                r: 1.44,
                d: 1.6,
                g: 'uni',
                gc: rvb('#3a3631'),
                f: 0.2,
                fc: PIERRE,
                sill: 0,
              }
            : { w: 2, h: 3.6, y: 0.5, r: 0.9, fc: PIERRE },
      },
      { h: 4.3, m: 'tuf', c: TUF, op: () => ({ w: 1.4, h: 2.5, y: 0.9, rail: 0.8, fc: PIERRE }) },
      { h: 4.1, m: 'tuf', c: TUF, op: () => ({ w: 1.4, h: 2.2, y: 0.9, fc: PIERRE }) },
    ]);
  }
  K.band(ring, 4.9, 0.3, 0.25);
  K.band(ring, 12.95, 0.5, 0.6);
  const full = arc(cx, cz, -R, -R, 0, Math.PI * 2, 72).slice(0, -1),
    F = paths(ring).find((p) => p.p.length > 9);
  K.band(
    A.concat([
      [cx + 2, 9],
      [cx + 2, -23],
    ]),
    6.7,
    0.5,
    0.75,
  );
  K.band(
    A.concat([
      [cx + 2, 9],
      [cx + 2, -23],
    ]),
    0,
    0.3,
    1.1,
    'granit',
    GRANIT,
  );
  K.band(full, 14.4, 0.4, 0.6);
  K.band(full, 14.8, 0.4, 1);
  const D = new Path([...full, full[0]]);
  K.wall(D, F.L, D.L, 13, { h: 1.9, m: 'tuf', c: PIERRE });
  K.wall(D, 0, D.L, 14.8, { h: 3.3, m: 'tuf', c: PIERRE });
  K.band(full, 17.8, 0.4, 0.35);
  K.slope(decale(full, 0.3), 18.2, decale(full, -11), 20.6, 'zinc');
  K.cap(decale(full, -11), 20.6, 'zinc');
}

/** Parlement de Bretagne : granit en bas, tuffeau en haut, grand toit d'ardoise. */
function parlement(city: City) {
  const K = new Kit(city, 162, -165),
    zP = -137.3,
    zC = -146.4,
    x0 = 130.8,
    x1 = 144.2,
    x2 = 180.2,
    x3 = 193.8,
    zN = -201.2,
    ring: Point[] = [
      [x0, zP],
      [x1, zP],
      [x1, zC],
      [x2, zC],
      [x2, zP],
      [x3, zP],
      [x3, zN],
      [x0, zN],
    ],
    court: Point[] = [
      [149.5, -185.9],
      [175.3, -185.9],
      [175.3, -166.4],
      [149.5, -166.4],
    ];
  const L0 = 6.2,
    L1 = 8.2,
    pilastre = (P: any, s: number, w: number = 0.62) => {
      const f = P.frame(s);
      K.box(f, w, 6.7, 0.2, 0, 7.15, 0.08, 'uni', TUF);
      K.box(f, w + 0.2, 0.45, 0.3, 0, 13.4, 0.1, 'uni', TUF);
      K.box(f, w + 0.24, 0.85, 0.34, 0, 6.5, 0.1, 'uni', TUF);
    };
  for (const P of paths(ring)) {
    const f = P.frame(P.L / 2),
      south = f.n[1] > 0.9,
      mid = south && P.L > 30,
      n = mid ? 7 : P.L < 10 ? 1 : P.L < 16 ? 2 : Math.round(P.L / 5.2),
      door = (i: number) => mid && i == 3;
    K.facade(P, n, [
      {
        h: L0,
        m: 'granit',
        op: (i) =>
          door(i)
            ? { w: 2.1, h: 4, y: 0.1, r: 1, g: 'porte', fc: TUF, sill: 0, f: 0.3 }
            : mid
              ? { w: 1.8, h: 3.2, y: 1.2, r: 0.2, fc: rvb('#d9cbb0') }
              : { w: 1.8, h: 1.9, y: 2, r: 0.55, fc: rvb('#d9cbb0') },
      },
      {
        h: L1,
        m: 'tuf',
        c: TUF,
        op: (i) =>
          mid
            ? { w: 2.3, h: 5.2, y: 0.95, r: 1.14, f: 0.28, key: 1, fc: TUF, rail: door(i) ? 1 : 0 }
            : { w: 1.9, h: 4.1, y: 1.3, ped: 'tri', fc: TUF },
      },
    ]);
    if (mid) {
      for (let i = 1; i < 7; i++) for (const d of [-0.5, 0.5]) pilastre(P, (P.L * i) / 7 + d);
      for (const u of [-1.95, 1.95]) {
        K.box(f, 1.7, 5.9, 0.5, u, 0, 0.2, 'tuf', TUF);
        K.box(f, 1, 2.6, 0.1, u, 1.8, 0.47, 'uni', PIERRE);
        for (const d of [-0.38, 0.38]) K.column(f.o[0] + u + d, f.o[1] + 0.5, 0.27, 6.5, 7.3);
      }
      K.box(f, 5.8, 0.9, 1, 0, 13.8, 0.3, 'uni', TUF);
      K.box(f, 5.2, 3.4, 1.1, 0, 14.7, 0.1, 'tuf', TUF);
      K.box(f, 2.7, 2.1, 0.14, 0, 15.3, 0.7, 'uni', PIERRE);
      for (const u of [-2.3, 2.3]) K.box(f, 0.5, 3.2, 0.25, u, 14.8, 0.7, 'uni', TUF);
      K.box(f, 5.9, 0.35, 1.7, 0, 18.1, 0.1, 'uni', PIERRE);
      K.fronton(f, 5.9, 1.35, 1.5, 0, 18.45, -0.65, 'uni', PIERRE, 1);
    } else {
      pilastre(P, 0.5, 0.9);
      pilastre(P, P.L - 0.5, 0.9);
      if (n > 1) for (let i = 1; i < n; i++) pilastre(P, (P.L * i) / n);
    }
  }
  K.band(ring, 0, 0.6, 0.15, 'granit', GRANIT);
  K.band(ring, L0 - 0.1, 0.45, 0.3, 'uni', TUF);
  K.band(ring, 13.85, 0.3, 0.3, 'uni', TUF);
  K.band(ring, 14.2, 0.6, 0.22, 'uni', TUF);
  K.band(ring, 14.8, 0.4, 0.85, 'uni', TUF);
  const dn = paths(ring);
  for (const P of dn)
    if (P.frame(P.L / 2).n[1] > -0.9)
      for (let s = 0.4; s < P.L - 0.2; s += 0.8)
        K.box(P.frame(s), 0.28, 0.26, 0.34, 0, 14.56, 0.4, 'uni', TUF); // modillons
  for (const P of paths(court))
    K.facade(P, Math.round(P.L / 4), [
      {
        h: L0,
        m: 'granit',
        op: () => ({ w: 2.5, h: 4.6, y: 0, r: 1.24, fm: 'granit', fc: GRANIT, sill: 0 }),
      },
      { h: 9, m: 'tuf', c: TUF, op: () => ({ w: 1.7, h: 4, y: 1.4, fc: TUF }) },
    ]);
  const b = decale(ring, 0.35);
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
  ]) {
    if (i == 2) {
      const m = (b[2][0] + b[3][0]) / 2;
      K.balustrade(b[2], [m - 2.7, b[2][1]], 15.2, TUF);
      K.balustrade([m + 2.7, b[2][1]], b[3], 15.2, TUF);
    } else K.balustrade(b[i], b[j], 15.2, TUF);
  }
  K.cap(ring, 15.22, 'zinc', [court]); // grands combles d'ardoise et crêtes dorées
  const A = rect(x0 + 0.5, zN + 0.5, x3 - 0.5, zC - 0.6),
    T = rect(x0 + 6.3, zN + 6.3, x3 - 6.3, zC - 6.4),
    a = decale(court, 0),
    t: Point[] = decale(court, -4);
  K.slope(A, 15.2, T, 23.6, 'slate', rvb('#c6c4c2'));
  K.slope(a, 15.2, t, 23.6, 'slate', rvb('#c6c4c2'));
  K.cap(T, 23.6, 'zinc', [t]);
  K.band(T, 23.45, 0.3, 0.15, 'uni', rvb('#aeb6ba'));
  T.forEach((p, i) => K.strip('crete', p, T[(i + 1) % 4], 23.75, 0.75, 0.75));
  for (const [u, v] of [
    [x0, x1],
    [x2, x3],
  ]) {
    const E = rect(u + 0.5, -154, v - 0.5, zP - 0.5),
      F = rect(u + 4.1, -149.4, v - 4.1, zP - 4.6);
    K.slope(E, 15.2, F, 26.2, 'slate', rvb('#c6c4c2'));
    K.cap(F, 26.2, 'zinc');
    K.band(F, 26.05, 0.3, 0.18, 'uni', rvb('#aeb6ba'));
    F.forEach((p, i) => K.strip('crete', p, F[(i + 1) % 4], 26.35, 0.75, 0.75));
    for (const [x, s] of [
      [u + 4.3, 1],
      [v - 4.3, -1],
    ]) {
      K.cyl(x, zP - 4.9, 0.5, 0.4, 26.2, 0.7, 'or', BLANC);
      K.put(
        'or',
        statue(true)
          .scale(s * 1.35, 1.35, 1.35)
          .translate(x, 26.9, zP - 4.9),
      );
    }
  }
  // terrasse : balustrades basses de part et d'autre de l'entrée, parterres
  for (const [u, v] of [
    [131, 145.5],
    [179, 193.5],
  ]) {
    K.balustrade([u, -114.2], [v, -114.2], 0, PIERRE, 0.5);
    city.addSeg(u, -114.2, v, -114.2, 1.4, 1);
  }
  for (const x of [145.8, 157, 167.6, 178.7]) {
    K.cyl(x, -114.2, 0.55, 0.5, 0, 1.7, 'granit', GRANIT, 4);
    K.cyl(x, -114.2, 0.3, 0.62, 1.7, 0.55, 'uni', PIERRE, 12);
    K.put('leaf0', new THREE.SphereGeometry(0.55, 8, 6).translate(x, 2.45, -114.2), rvb('#cfe0a8'));
    city.addCirc(x, -114.2, 0.6);
  }
  city.parl = { x: 162.3, z: -128 };
}

const PORTE = 1.95; // demi-largeur des grandes portes
/** Halles Martenot : brique, fonte et verre. On y entre, donc murs, portes et charpente sont complets. */
function halles(city: City) {
  city.halls = [];
  city.layer('_halle', 'kerb', 3, 0.045);
  city.M._halle.color.set('#b8ae9c');
  for (const b of city.D.b) {
    if (!/^Halles Martenot/.test(b.n || '')) continue;
    const ring = b.r.slice().reverse(),
      cx = (b.bb[0] + b.bb[2]) / 2,
      cz = (b.bb[1] + b.bb[3]) / 2,
      K = new Kit(city, cx, cz),
      fer2 = FER.map((v) => v * 0.7),
      bois = rvb('#dccfb2');
    const sides = paths(ring),
      lg = sides.reduce((a, p) => (p.L > a.L ? p : a)),
      F = lg.frame(lg.L / 2),
      hall: any = {
        r: b.r,
        x: cx,
        z: cz,
        t: F.t,
        n: F.n,
        L: lg.L / 2,
        W: sides.find((p) => Math.abs(p.L - lg.L) > 3).L / 2,
      };
    city.halls.push(hall);
    const place = (u: number, v: number): Point => [
      cx + F.t[0] * u + F.n[0] * v,
      cz + F.t[1] * u + F.n[1] * v,
    ];
    for (const P of sides) {
      const n = Math.round(P.L / 4.9) | 1,
        bw = P.L / n,
        c = P.L / 2,
        f0 = P.frame(c),
        interieur = (s: number, d: number = 0.3): Point => {
          const q = P.at(s);
          return [q[0] - f0.n[0] * d, q[1] - f0.n[1] * d];
        },
        Q = new Path([interieur(P.L), interieur(0)]);
      for (const [a, e] of [
        [0, c - PORTE],
        [c + PORTE, P.L],
      ]) {
        for (const [y, h, m] of [
          [0, 0.55, 'granit'],
          [0.55, 2.3, 'briques'],
        ] as [number, number, string][]) {
          K.wall(P, a, e, y, { h, m });
          K.wall(Q, P.L - e, P.L - a, y, { h, m });
        }
        for (const d of [0, 0.3]) {
          const p = interieur(a, d),
            q = interieur(e, d);
          city.addSeg(p[0], p[1], q[0], q[1], 14);
        }
      }
      K.wall(P, 0, P.L, 2.85, { h: 2.25, m: 'verriere' });
      K.wall(P, 0, P.L, 5.1, { h: 1, m: 'uni', c: fer2 });
      K.wall(Q, 0, P.L, 5.1, { h: 1, m: 'uni', c: fer2 });
      K.box(f0, P.L, 0.14, 0.42, 0, 2.8, -0.13, 'uni', FER);
      for (let i = 0; i <= n; i++) {
        const f = P.frame(i * bw);
        K.column(f.o[0] + f.n[0] * 0.16, f.o[1] + f.n[1] * 0.16, 0.17, 0.55, 4.75, FER);
        K.box(f, 0.5, 0.55, 0.5, 0, 0, 0.16, 'granit', GRANIT);
        K.box(f, 0.12, 0.5, 1.3, 0, 5.3, 0.75, 'uni', FER);
        if (i == n) break;
        const m = P.frame((i + 0.5) * bw),
          big = i == n >> 1,
          g = (o: number, t: number[], N: number[], w: number, h: number, x0: number) =>
            K.quad(
              'grille',
              [
                [0, 0],
                [w, 0],
                [w, h],
                [0, h],
              ].map((q) => [
                m.o[0] + m.t[0] * (x0 + t[0] * q[0]) + m.n[0] * (o + t[1] * q[0]),
                q[1] + 0.03,
                m.o[1] + m.t[1] * (x0 + t[0] * q[0]) + m.n[1] * (o + t[1] * q[0]),
              ]),
              N,
              [
                [0, 0],
                [w / 1.5, 0],
                [w / 1.5, 1],
                [0, 1],
              ],
              BLANC,
            );
        if (big) {
          for (const s of [-1, 1]) {
            K.box(m, 0.16, 2.85, 0.46, s * PORTE, 0, -0.13, 'uni', FER);
            for (const k of [-1, 1])
              g(-0.35, [0, -1], [m.t[0] * k, 0, m.t[1] * k], 1.85, 2.7, s * (PORTE - 0.02));
            const p = [
              m.o[0] + m.t[0] * s * PORTE - m.n[0] * 0.3,
              m.o[1] + m.t[1] * s * PORTE - m.n[1] * 0.3,
            ];
            city.addSeg(p[0], p[1], p[0] - m.n[0] * 1.9, p[1] - m.n[1] * 1.9, 2.8, 1);
          }
          for (const s of [-0.65, 0.65]) {
            const x = m.o[0] + m.n[0] * 0.3 + m.t[0] * s,
              z = m.o[1] + m.n[1] * 0.3 + m.t[1] * s;
            K.cyl(x, z, 0.1, 0.08, 0, 0.95, 'uni', NOIR);
            city.addCirc(x, z, 0.12);
          }
        } // portes ouvertes et potelets
        else if (i % 2 == 1) {
          K.box(m, 1.74, 2.85, 0.12, 0, 0, 0.02, 'uni', FER);
          K.box(m, 1.74, 2.85, 0.1, 0, 0, -0.32, 'uni', FER);
          g(0.1, [1, 0], [m.n[0], 0, m.n[1]], 1.5, 2.75, -0.75);
          g(-0.39, [1, 0], [-m.n[0], 0, -m.n[1]], 1.5, 2.75, -0.75);
        }
        for (const k of [-1, 0, 1]) K.box(m, 0.09, 0.34, 1.1, (k * bw) / 4, 5.55, 0.6, 'uni', FER);
        K.box(m, bw, 0.16, 0.16, 0, 4.98, 0.1, 'uni', FER);
      }
    }
    const e = decale(ring, 1.6),
      i1 = decale(ring, -8),
      i2 = decale(ring, -7),
      i3 = decale(ring, -15.2),
      gris = rvb('#a9b4b5');
    K.band(decale(ring, 0.02), 5.9, 0.32, 1.58, 'uni', gris);
    K.slope(e, 6.22, i1, 8.9, 'zinc');
    K.slope(decale(ring, -0.05), 6.1, i1, 8.78, 'uni', bois, 4, true);
    for (const P of paths(i1)) {
      K.facade(P, 0, [{ h: 1.9, m: 'verriere' }], 8.9);
      const n = Math.round(P.L / 3),
        f = P.frame(P.L / 2);
      for (let i = 0; i <= n; i++) K.box(P.frame((P.L * i) / n), 0.16, 1.9, 0.16, 0, 8.9, 0.02, 'uni', FER);
      K.box(f, P.L, 0.4, 0.24, 0, 8.45, 0, 'uni', FER);
    }
    K.band(i1, 10.75, 0.3, 1, 'uni', gris);
    K.slope(i2, 11.05, i3, 13.2, 'zinc');
    K.slope(decale(i1, 0.05), 10.9, i3, 13.08, 'uni', bois, 4, true);
    K.cap(i3, 13.2, 'zinc');
    K.cap(i3, 13.08, 'uni', [], bois, -1);
    for (const p of i3)
      K.lathe(
        'uni',
        p[0],
        p[1],
        [
          [0.12, 13],
          [0.18, 13.4],
          [0.05, 13.7],
          [0, 14.4],
        ],
        FER,
        6,
      );
    b.top = 13.2;
    // charpente de fonte : poteaux, entraits et arbalétriers
    const U = hall.L - 8,
      V = hall.W - 8,
      n = Math.round((2 * U) / 6);
    hall.U = U;
    hall.V = V;
    for (let i = 0; i <= n; i++) {
      const u = -U + (2 * U * i) / n,
        p = (v: number, y: number) => {
          const q = place(u, v);
          return [q[0], y, q[1]];
        };
      for (const s of [-1, 1]) {
        const q = place(u, s * V);
        K.column(q[0], q[1], 0.16, 0, 8.6, FER);
        K.box({ o: q, t: F.t, n: F.n }, 0.5, 0.3, 0.5, 0, 0, 0, 'granit', GRANIT);
        city.addCirc(q[0], q[1], 0.26);
        K.beam(p(s * (hall.W - 0.2), 5.9), p(s * V, 8.5), 0.12, 0.26, FER);
        K.beam(p(s * (hall.W - 0.2), 5.5), p(s * V, 6.9), 0.07, 0.12, FER);
        if (i && i < n) K.beam(p(s * V, 10.75), p(s * 0.8, 12.95), 0.12, 0.24, FER);
        K.beam(p(s * V, 7.3), p(s * (V - 1.6), 8.6), 0.09, 0.12, FER);
      }
      K.beam(p(-V, 8.65), p(V, 8.65), 0.12, 0.3, FER);
      if (i && i < n) K.beam(p(0, 8.7), p(0, 13), 0.09, 0.09, FER);
    }
    city.poly('_halle', decale(b.r, -0.02), [], 3);
  }
}
// repère local d'une halle : u en long, v en large
const local = (halle: any, x: number, z: number): Point => [
  (x - halle.x) * halle.t[0] + (z - halle.z) * halle.t[1],
  (x - halle.x) * halle.n[0] + (z - halle.z) * halle.n[1],
];
/** Halle dans laquelle se trouve le point, ou undefined. */
export const hallAt = (city: City, x: number, z: number) =>
  city.halls.find((h) => {
    const [u, v] = local(h, x, z);
    return Math.abs(u) < h.L && Math.abs(v) < h.W;
  });
/** Hauteur sous le toit d'une halle, pour y garder la caméra. */
export const plafond = (halle: any, x: number, z: number): number => {
  const [u, v] = local(halle, x, z),
    d = Math.min(halle.L - Math.abs(u), halle.W - Math.abs(v));
  return d > 8.3 ? 10.6 : 5.6 + Math.max(0, d) * 0.3;
};

function molant(city: City) {
  const b = city.D.b.find((q) => /Hôtel du Molant/.test(q.n || ''));
  if (!b) return;
  const cx = (b.bb[0] + b.bb[2]) / 2,
    cz = (b.bb[1] + b.bb[3]) / 2,
    K = new Kit(city, cx, cz),
    cr = rvb('#efe3c8'),
    ring = b.r.slice().reverse(),
    g = rvb('#e9dcc6');
  const rs = [ring, ...b.hr.map((h) => h.slice().reverse())];
  for (const r of rs)
    for (const P of paths(r)) {
      const n = P.L < 3 ? 0 : Math.max(1, Math.round(P.L / 4.6));
      K.facade(P, n, [
        { h: 0.9, m: 'granit' },
        {
          h: 4.3,
          m: 'uni',
          c: cr,
          op: (i) =>
            r == ring && P.L > 25 && i == n >> 1
              ? { w: 1.7, h: 3, y: 0, g: 'porte', fm: 'granit', fc: g, f: 0.4, sill: 0 }
              : { w: 1.5, h: 2.5, y: 0.7, fm: 'granit', fc: g, f: 0.36 },
        },
        { h: 4, m: 'uni', c: cr, op: () => ({ w: 1.5, h: 2.5, y: 0.75, f: 0.3, fc: TUF }) },
      ]);
    }
  K.band(ring, 5.15, 0.22, 0.14);
  K.band(ring, 8.85, 0.4, 0.45);
  for (const P of paths(ring))
    if (P.L > 25)
      for (const s of [0.2, 0.8]) {
        const f = P.frame(P.L * s);
        K.box(f, 1.1, 7, 1.6, 0, 9.4, -3.2, 'uni', rvb('#c9b48f'));
        K.box(f, 1.3, 0.3, 1.8, 0, 16.4, -3.2, 'uni', rvb('#b98a66'));
      }
}

export function monuments(city: City) {
  mairie(city);
  opera(city);
  parlement(city);
  halles(city);
  molant(city);
}

// marché couvert : [enseigne, tablier du vendeur, réplique]
const METIERS = [
  [
    'LÉGUMES',
    '#3f6b46',
    'Cocos de Paimpol, artichauts, tout vient de la région. Les carottes, elles, viennent en chantant.',
  ],
  [
    'FROMAGES',
    '#e9dfc6',
    'Ce fromage-là, on l’emballe deux fois. Pas pour le protéger lui. Pour vous protéger, vous.',
  ],
  ['POISSONS', '#2d557c', 'Pêché cette nuit ! Regardez-le, il a l’œil plus vif que le mien.'],
  ['CIDRE', '#6d4a2c', 'Brut ou doux ? Attention, il y a une mauvaise réponse.'],
  ['FLEURS', '#7a4a7a', 'Des tulipes pour vous faire pardonner ? Prenez deux bouquets, on ne sait jamais.'],
  ['PAIN', '#efe6d2', 'La miche est encore tiède. Le boulanger aussi, il est debout depuis deux heures.'],
  ['HUÎTRES', '#2f6f78', 'Des creuses de Cancale. Avec un citron, et surtout pas de question.'],
  ['MIEL', '#c98f22', 'Miel de sarrasin. Les abeilles ont le permis de travailler le samedi.'],
  ['VOLAILLES', '#a5322c', 'Un poulet coucou de Rennes ! Une célébrité locale, un peu plate en interview.'],
  ['GALETTES', '#24262b', 'Blé noir, eau, sel. Celui qui ajoute du lait, je le raccompagne à la porte.'],
];
/** Modèles des étals : une forme par métier, recopiée ensuite. */
function etals() {
  // marchandises, une géométrie et une matière par métier
  const g = (l: any[]) => mergeGeometries(l.map((q: any) => (q.index ? q.toNonIndexed() : q))),
    repete = (nx: number, nz: number, f: (x: number, z: number, i: number, k: number) => any) => {
      const o = [];
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++)
          o.push(f(-1.25 + (2.5 * (i + 0.5)) / nx, -0.12 + (0.7 * (k + 0.5)) / nz, i, k));
      return g(o);
    },
    cy = (r: number, r2: number, h: number, s: number, x: number, y: number, z: number) =>
      new THREE.CylinderGeometry(r, r2, h, s).translate(x, y, z),
    sp = (r: number, x: number, y: number, z: number, a = 1, b = 1, c = 1) =>
      new THREE.SphereGeometry(r, 8, 6).scale(a, b, c).translate(x, y, z),
    Y = 0.86;
  return [
    [repete(9, 3, (x, z, i) => sp(0.11, x, Y + 0.09, z, 1, 0.8 + (i % 3) * 0.25, 1)), '#6f9a3c'],
    [repete(5, 2, (x, z, i, k) => cy(0.2, 0.2, 0.13 + ((i + k) % 2) * 0.1, 16, x, Y + 0.09, z)), '#e6bf62'],
    [
      repete(7, 2, (x, z) => sp(0.09, x, Y + 0.07, z, 1, 0.6, 2.4)),
      '#a9bcc8',
      { metalness: 0.45, roughness: 0.3 },
    ],
    [repete(10, 2, (x, z) => cy(0.025, 0.055, 0.34, 8, x, Y + 0.17, z)), '#2f4a2a', { roughness: 0.15 }],
    [
      repete(8, 3, (x, z, i, k) =>
        new THREE.IcosahedronGeometry(0.13, 0).translate(x, Y + 0.26 + (k % 2) * 0.08, z),
      ),
      '#d65a86',
    ],
    [repete(6, 2, (x, z) => sp(0.13, x, Y + 0.08, z, 0.8, 0.6, 1.5)), '#b87b3c'],
    [repete(9, 4, (x, z, i) => sp(0.075, x, Y + 0.04, z, 1, 0.45, 1.3)), '#8d8f88'],
    [repete(9, 2, (x, z) => cy(0.075, 0.075, 0.17, 10, x, Y + 0.09, z)), '#d8931f', { roughness: 0.2 }],
    [repete(6, 2, (x, z) => sp(0.13, x, Y + 0.1, z, 0.9, 0.75, 1.25)), '#e3b894'],
    [repete(4, 2, (x, z, i) => cy(0.24, 0.24, 0.06 + (i % 2) * 0.05, 18, x, Y + 0.05, z)), '#8a6034'],
  ];
}
/** Installe les étals, les vendeurs et les clients dans les halles. */
function marcheCouvert(city: City, couleur: any, boite: any) {
  const by = METIERS.map((): any[] => []),
    all = [],
    lampes = [],
    R = rng(1871);
  city.folk = [];
  let k = 0;
  for (const h of city.halls) {
    const place = (u: number, v: number): Point => [
      h.x + h.t[0] * u + h.n[0] * v,
      h.z + h.t[1] * u + h.n[1] * v,
    ];
    let q = 0;
    for (const [v, s] of [
      [4, -1],
      [-4, 1],
      [h.W - 2.9, -1],
      [2.9 - h.W, 1],
    ])
      for (const d of [-1, 1])
        for (let u = 4.6; u + 1.5 < h.L - 3.4; u += 4.1) {
          // s : côté des clients
          const p = place(u * d, v),
            yaw = Math.atan2(h.n[0] * s, h.n[1] * s),
            m = (k++ * 3) % METIERS.length,
            l = [p[0], 0, p[1], yaw, 1];
          by[m].push(l);
          all.push(l);
          for (const x of [-0.95, 0, 0.95])
            city.addCirc(p[0] + Math.cos(yaw) * x, p[1] - Math.sin(yaw) * x, 0.62);
          if (q++ % 3 != 2) {
            const w = place(u * d + (R() - 0.5), v - s * 1.15);
            city.folk.push({
              x: w[0],
              z: w[1],
              yaw,
              apron: METIERS[m][1],
              who: METIERS[m][0],
              line: METIERS[m][2],
            });
          }
        }
    const e = h.L - 2,
      w = h.W - 5.6;
    for (const sg of [1, -1])
      for (let i = 0; i < 4; i++) {
        const loop = (
          [
            [-e + 0.5, 0],
            [0, 0],
            [e - 0.5, 0],
            [e, w * sg],
            [0, w * sg],
            [-e, w * sg],
          ] as [number, number][]
        ).map((c) => place(...c));
        city.folk.push({
          loop,
          i: (i * 2 + (sg > 0 ? 0 : 1)) % 6,
          off: (R() - 0.5) * 1.4,
          sp: 0.8 + R() * 0.5,
        });
      }
    for (const v of [-1, 0, 1])
      for (let u = -h.L + 6; u <= h.L - 5; u += (h.L * 2 - 12) / 4) {
        const p = place(u, v * (h.W - 5.6));
        lampes.push([p[0], v ? 4.4 : 5.4, p[1], 0, 1]);
      }
  }
  city.inst(
    mergeGeometries([
      boite(2.9, 0.06, 1.15, 0, 0.82, 0.22),
      boite(2.9, 0.8, 0.04, 0, 0.41, 0.78),
      boite(0.04, 0.8, 1, -1.43, 0.41, 0.22),
      boite(0.04, 0.8, 1, 1.43, 0.41, 0.22),
    ]),
    couleur(0xb89468),
    all,
  );
  city.inst(
    mergeGeometries(
      [-1.4, 1.4].map((x) => new THREE.CylinderGeometry(0.025, 0.025, 2.55, 5).translate(x, 1.27, -0.3)),
    ),
    couleur(0x3b4745, { metalness: 0.5 }),
    all,
  );
  etals().forEach(([g, c, o], i) => {
    if (!by[i].length) return;
    city.inst(g, couleur(c, o), by[i]);
    city.inst(
      mergeGeometries([
        boite(2.96, 0.3, 0.03, 0, 0.72, 0.82),
        boite(2.96, 0.02, 0.3, 0, 0.86, 0.68),
        ...Array.from({ length: 8 }, (_, a) =>
          new THREE.CylinderGeometry(0.18, 0.18, 0.03, 12)
            .rotateX(QUART)
            .translate(-1.3 + a * 0.371, 0.57, 0.82),
        ),
      ]),
      couleur(METIERS[i][1], { roughness: 0.95 }),
      by[i],
    );
    if (METIERS[i][0] == 'FLEURS')
      city.inst(
        mergeGeometries(
          Array.from({ length: 24 }, (_, a) =>
            new THREE.CylinderGeometry(0.09, 0.06, 0.24, 7).translate(
              -1.25 + (2.5 * ((a >> 2) + 0.5)) / 6,
              0.98,
              -0.12 + (0.7 * ((a % 4) + 0.5)) / 4,
            ),
          ),
        ),
        couleur(0x4d7a3d),
        by[i],
      );
    const cv = mk(512, 96),
      x = cv.getContext('2d');
    x.fillStyle = METIERS[i][1];
    x.fillRect(0, 0, 512, 96);
    const clair = /^#(e|f)/.test(METIERS[i][1]);
    x.fillStyle = x.strokeStyle = clair ? '#3a2c1e' : '#fdf3da';
    x.lineWidth = 4;
    x.strokeRect(8, 8, 496, 80);
    x.font = '700 58px Georgia,serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(METIERS[i][0], 256, 51, 460);
    const t = tex(cv);
    city.inst(
      mergeGeometries([
        new THREE.PlaneGeometry(2.7, 0.5).translate(0, 2.35, -0.27),
        new THREE.PlaneGeometry(2.7, 0.5).rotateY(Math.PI).translate(0, 2.35, -0.33),
      ]),
      toon({ map: t, roughness: 0.8 }),
      by[i],
      false,
    );
  });
  city.inst(
    mergeGeometries([
      new THREE.CylinderGeometry(0.06, 0.34, 0.24, 14, 1, true).translate(0, 0.12, 0),
      new THREE.CylinderGeometry(0.012, 0.012, 1.6, 4).translate(0, 1, 0),
    ]),
    couleur(0x24413b, { side: 2, metalness: 0.4 }),
    lampes,
    false,
  );
  city.inst(new THREE.SphereGeometry(0.11, 10, 8), city.M.lamp, lampes, false);
  return lampes;
}

// marché du samedi autour des halles et lampadaires à deux lanternes sur les places
export function placesLife(city: City) {
  const R = rng(1622),
    peinture = (c: THREE.ColorRepresentation, o: any = {}) => toon({ color: c, roughness: 0.8, ...o }),
    boite = (w: number, h: number, d: number, x: number, y: number, z: number) =>
      boiteArrondie(w, h, d).translate(x, y, z);
  const libre = (x: number, z: number, r: number, marge: number) => {
    const o = { x, z };
    return !city.inBuilding(x, z) && !city.onRoad(x, z, marge) && !city.push(o, r);
  };
  const st: any[] = [],
    cs = ['#b5352e', '#2f6b4a', '#2b5b8c', '#d99a2b'],
    by = cs.map((): any[] => []);
  for (const b of city.D.b)
    if (/^Halles Martenot/.test(b.n || ''))
      for (const d of [5.2, 10.6, 16])
        for (const P of paths(decale(b.r.slice().reverse(), d)))
          for (let s = 3; s < P.L - 3; s += 4.2) {
            const f = P.frame(s),
              [x, z] = f.o;
            if (
              Math.abs(s - P.L / 2) < 4.2 ||
              hallAt(city, x, z) ||
              Math.hypot(x + 316, z + 158) < 17 ||
              st.length > 44 ||
              st.some((q) => Math.hypot(q[0] - x, q[2] - z) < 3.9) ||
              !libre(x, z, 1.7, 2.3)
            )
              continue;
            const l = [x, 0, z, Math.atan2(f.n[0], f.n[1]), 1];
            st.push(l);
            by[(R() * 4) | 0].push(l);
          }
  for (const l of st)
    for (const u of [-0.9, 0.9]) city.addCirc(l[0] + Math.cos(l[3]) * u, l[2] - Math.sin(l[3]) * u, 0.75);
  if (st.length) {
    const poles = [
      [-1.5, -1],
      [1.5, -1],
      [-1.5, 1],
      [1.5, 1],
    ].map(([x, z]) => new THREE.CylinderGeometry(0.03, 0.03, 2.3, 5).translate(x, 1.15, z));
    city.inst(mergeGeometries(poles), peinture(0xc9ccce, { metalness: 0.5, roughness: 0.4 }), st);
    city.inst(
      mergeGeometries([boite(2.9, 0.06, 1.1, 0, 0.82, 0.25), boite(2.9, 0.75, 0.03, 0, 0.42, 0.78)]),
      peinture(0xd9cdb2),
      st,
    );
    by.forEach((l, i) => {
      if (!l.length) return;
      const c = mk(256, 32),
        g = c.getContext('2d');
      for (let k = 0; k < 8; k++) {
        g.fillStyle = k % 2 ? '#f4eedd' : cs[i];
        g.fillRect(k * 32, 0, 32, 32);
      }
      const roof = mergeGeometries([
        new THREE.PlaneGeometry(3.4, 1.5).rotateX(-QUART + 0.3).translate(0, 2.45, 0.68),
        new THREE.PlaneGeometry(3.4, 1.5).rotateX(-QUART - 0.3).translate(0, 2.45, -0.68),
        new THREE.PlaneGeometry(3.4, 0.3).translate(0, 2.1, 1.4),
        new THREE.PlaneGeometry(3.4, 0.3).rotateY(Math.PI).translate(0, 2.1, -1.4),
      ]);
      city.inst(roof, toon({ map: tex(c), side: 2, roughness: 0.9 }), l);
    });
    const goods = [0xc8402f, 0xe08a2c, 0x5f8f3a, 0xe3c65a, 0x7a4a7a].map((c, i): [any, number] => [
      peinture(c),
      i,
    ]);
    for (const [m, i] of goods) {
      const g = [];
      for (let a = 0; a < 5; a++)
        for (let q = 0; q < 2; q++)
          g.push(
            new THREE.IcosahedronGeometry(0.1, 0).translate(
              -1.16 + i * 0.56 + (a % 3) * 0.16,
              1.02 + (a > 2 ? 0.1 : 0),
              0.02 + q * 0.34 + (a > 2 ? 0.08 : 0),
            ),
          );
      city.inst(mergeGeometries(g), m, st);
    }
    city.inst(
      mergeGeometries([0, 1, 2, 3, 4].map((i) => boite(0.52, 0.12, 0.75, -1.12 + i * 0.56, 0.91, 0.2))),
      peinture(0xa9834f),
      st,
    );
  }
  const L = [];
  for (const [x, z] of [
    [24, 28],
    [24, -42],
    [44, 28],
    [44, -42],
    [70, 24],
    [70, -40],
    [136, -118],
    [188, -118],
    [149, -132],
    [176, -132],
    [-345, -152],
    [-325, -165],
    [-270, -196],
    [-300, -90],
    [-262, -122],
  ]) {
    const o = city.free(x, z, 0.7);
    if (!libre(o.x, o.z, 0.6, 1) || city.lamps.some((q) => Math.hypot(q[0] - o.x, q[2] - o.z) < 6)) continue;
    L.push([o.x, 0, o.z, R() * 3, 1]);
    city.addCirc(o.x, o.z, 0.2);
  }
  const arm = (s: number) => [
    new THREE.TorusGeometry(0.42, 0.035, 5, 10, Math.PI).translate(s * 0.42, 4.7, 0),
    new THREE.CylinderGeometry(0.3, 0.05, 0.1, 6).translate(s * 0.84, 4.72, 0),
    new THREE.ConeGeometry(0.3, 0.28, 6).translate(s * 0.84, 4.68, 0),
  ];
  city.inst(
    mergeGeometries([
      new THREE.CylinderGeometry(0.06, 0.1, 4.9, 8).translate(0, 2.45, 0),
      new THREE.CylinderGeometry(0.16, 0.24, 1, 8).translate(0, 0.5, 0),
      new THREE.SphereGeometry(0.1, 8, 6).translate(0, 4.95, 0),
      ...arm(1),
      ...arm(-1),
    ]),
    peinture(0x1f3a34, { metalness: 0.5, roughness: 0.5 }),
    L,
  );
  city.inst(
    mergeGeometries(
      [-1, 1].map((s) => new THREE.CylinderGeometry(0.22, 0.12, 0.56, 6).translate(s * 0.84, 4.3, 0)),
    ),
    city.M.lamp,
    L,
    false,
  );
  city.lamps.push(...marcheCouvert(city, peinture, boite));
}
