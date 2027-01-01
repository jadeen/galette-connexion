/**
 * La boîte à outils des façades faites main : panneau percé, corniche, colonne, fronton, balustrade, pan de toit.
 *
 * Un « repère de façade » f contient : o, un point du mur ; t, la direction du mur ; n, la direction de la rue.
 * Kit sert à tous les fichiers de lieux/.
 */
import * as THREE from 'three';
import { rng } from '../image/textures.js';
import { BLANC, TUF, Path, rvb, contour, vec2, PIERRE, decale, GRANIT } from './contours.js';
import { boiteArrondie } from '../commun/geo.js';
import type { City } from '../ville/ville.js';
import type { Hasard, Teinte, Repere, Ouverture, Point, Point3, Etage } from '../commun/types.js';

/**
 * Boîte à outils pour bâtir une façade. Tout ce qu'elle produit va dans les sacs de la ville (ville/sac.ts).
 */
export class Kit {
  /** La ville. */
  c: City;
  cx: number;
  cz: number;
  R: Hasard;
  /** « int_ » pour un intérieur : ses surfaces sont rangées à part, et ne portent pas d'ombre (voir ville.ts). */
  prefixe = '';
  /** Les pièces de moins de 20 cm ont des arêtes nettes : l'arrondi ne s'y voit pas, et coûte quatre fois plus. */
  net: boolean;

  constructor(city: City, cx: number, cz: number, net = false) {
    this.c = city;
    this.net = net;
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
    const B = this.c.buf(this.cx, this.cz, this.prefixe + matiere),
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
    this.c.geo(this.cx, this.cz, this.prefixe + matiere, forme, teinte);
  }
  /** Boîte aux arêtes douces, ou nettes si la pièce est trop fine pour qu'on voie la différence. */
  bloc(w: number, h: number, d: number): THREE.BufferGeometry {
    return this.net && Math.min(w, h, d) < 0.2 ? new THREE.BoxGeometry(w, h, d) : boiteArrondie(w, h, d);
  }
  /**
   * Pierre en relief, collée au mur : une face et quatre bords en biais, sans dos. 10 triangles au lieu de 44.
   * u : place le long du mur ; y : bas ; d : saillie.
   */
  plaque(f: Repere, w: number, h: number, d: number, u: number, y: number, matiere: string, teinte: Teinte) {
    const c = Math.min(0.05, w / 4, h / 4),
      p = (a: number, b: number, o: number) => [
        f.o[0] + f.t[0] * (u + a) + f.n[0] * o,
        y + h / 2 + b,
        f.o[1] + f.t[1] * (u + a) + f.n[1] * o,
      ],
      coins = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ],
      face = coins.map(([a, b]) => p(a * (w / 2 - c), b * (h / 2 - c), d)),
      pied = coins.map(([a, b]) => p((a * w) / 2, (b * h) / 2, 0)),
      uv = (q: number[]): Point => [(q[0] + q[2]) / 4, q[1] / 4];
    this.quad(matiere, face, [f.n[0], 0, f.n[1]], face.map(uv), teinte);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        a = (coins[i][0] + coins[j][0]) * 0.35,
        b = (coins[i][1] + coins[j][1]) * 0.35,
        bord = [pied[i], pied[j], face[j], face[i]];
      this.quad(
        matiere,
        bord,
        [f.n[0] * 0.7 + f.t[0] * a, b, f.n[1] * 0.7 + f.t[1] * a],
        bord.map(uv),
        teinte,
      );
    }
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
    const g = this.bloc(w, h, d);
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
          this.plaque(
            g,
            bw,
            bh,
            rough ? 0.1 : 0.075,
            u,
            v,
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
    vitreEtEncadre({
      kit: this,
      ouverture,
      trou,
      point,
      profondeur,
      N,
      uv,
      y0,
      t,
      matiereCadre,
      saillie,
      teinteCadre,
      cadre,
    });
    garnitOuverture({
      kit: this,
      a,
      t,
      milieu,
      n,
      ouverture,
      encadrement,
      y0,
      matiereCadre,
      teinteCadre,
      point,
      N,
    });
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
    this.put(matiere, this.bloc(w, h, D.length()).applyMatrix4(o.matrix), teinte);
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

/** Ce que les étapes de panel se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartagePanel {
  kit?: Kit;
  ouverture?: Ouverture;
  trou?: Point[];
  point?: (u: number, v: number, d?: number) => number[];
  profondeur?: number;
  N?: number[];
  uv?: (q: number[]) => Point;
  y0?: number;
  t?: Point;
  matiereCadre?: string;
  saillie?: 0.17;
  teinteCadre?: Teinte;
  cadre?: Point[];
  a?: Point;
  milieu?: number;
  n?: Point;
  encadrement?: number;
}

/** Le vitrage en retrait, l’épaisseur du mur autour du trou, puis l’encadrement en saillie. */
function vitreEtEncadre({
  kit,
  ouverture,
  trou,
  point,
  profondeur,
  N,
  uv,
  y0,
  t,
  matiereCadre,
  saillie,
  teinteCadre,
  cadre,
}: PartagePanel) {
  // Le vitrage, en retrait.
  if (ouverture.g != 'vide')
    kit.tris(
      ouverture.g || (kit.R() < 0.45 ? 'vitre0' : 'vitre1'),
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
    kit.quad(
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
    kit.quad(
      matiereCadre,
      [point(...p, saillie), point(...q, saillie), point(...Q0, saillie), point(...P0, saillie)],
      N,
      [p, q, Q0, P0].map(uv),
      teinteCadre,
    );
    kit.quad(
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
}

/** Les garnitures : appui, clé d’arc, garde-corps et fronton. */
function garnitOuverture({
  kit,
  a,
  t,
  milieu,
  n,
  ouverture,
  encadrement,
  y0,
  matiereCadre,
  teinteCadre,
  point,
  N,
}: PartagePanel) {
  const f: Repere = { o: [a[0] + t[0] * milieu, a[1] + t[1] * milieu], t, n };
  if (ouverture.sill !== 0 && ouverture.y > 0.3)
    kit.box(f, ouverture.w + encadrement * 2 + 0.2, 0.16, 0.36, 0, y0 - 0.16, 0.1, matiereCadre, teinteCadre);
  if (ouverture.r && ouverture.key)
    kit.box(f, 0.36, 0.6, 0.28, 0, y0 + ouverture.h - 0.1, 0.1, matiereCadre, teinteCadre);
  if (ouverture.rail) {
    const H = ouverture.rail,
      w2 = ouverture.w / 2 + 0.12;
    kit.quad(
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
    kit.box(f, k, 0.2, 0.4, 0, y2, 0.15, matiereCadre, teinteCadre);
    kit.fronton(f, k, k * 0.24, 0.34, 0, y2 + 0.2, 0, matiereCadre, teinteCadre, ouverture.ped == 'arc');
  }
}
