/**
 * Le sol : rues, trottoirs, places, parcs, quais et marquages, en couches superposées de quelques centimètres.
 */
import * as THREE from 'three';
import { vec2, inside, lin } from './outils.js';
import { perce, FOSSES } from '../transports/metro/tranchee.js';
import { delta } from './quartiers.js';
import { berge, parapet } from '../lieux/chezy/plan.js';
import type { Point } from '../commun/types.js';
import type { City, Ville } from './ville.js';

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const sols = {
  /**
   * Déclare une couche du sol. Les couches sont superposées à quelques centimètres ;
   * off leur donne une priorité, pour que la carte graphique ne les mélange pas.
   */
  layer(this: Ville, nom: string, matiere: string, rang: number, y: number) {
    this.M[nom] = this.M[matiere].clone();
    this.M[nom].polygonOffset = true;
    this.M[nom].polygonOffsetFactor = -rang * 0.5;
    this.M[nom].polygonOffsetUnits = -rang * 2;
    this.M[nom].vertexColors = false;
    this.ly = this.ly || {};
    this.ly[nom] = y;
  },

  /** Remplit un contour au sol, troué par holes. motif : taille du motif en mètres. */
  poly(this: Ville, nom: string, contour: Point[], trous: Point[][], motif: number) {
    const y = this.ly[nom],
      pts = [...contour, ...trous.flat()];
    let tri;
    try {
      tri = THREE.ShapeUtils.triangulateShape(
        contour.map((p) => vec2(...p)),
        trous.map((h) => h.map((p) => vec2(...p))),
      );
    } catch (e) {
      return;
    }
    const c = contour[0],
      B = this.buf(c[0], c[1], nom),
      k = pts.map((p) => B.v(p[0], y, p[1], 0, 1, 0, p[0] / motif, p[1] / motif, [1, 1, 1]));
    for (const t of tri) {
      const [a, b, d] = t.map((i) => pts[i]),
        cr = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
      B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => k[i]));
    }
  },

  /**
   * Ruban le long d'une ligne : une rue, un rail, un trait. largeur : largeur ; arrondi : arrondit les bouts.
   */
  ribbon(this: Ville, nom: string, ligne: Point[], largeur: number, motif: number, arrondi: boolean = true) {
    const y = this.ly[nom];
    for (let i = 0; i < ligne.length; i++) {
      const a = ligne[i],
        b = ligne[i + 1];
      if (!this.ici(a[0], a[1])) continue;
      const B = this.buf(a[0], a[1], nom),
        q = (x: number, z: number) => B.v(x, y, z, 0, 1, 0, x / motif, z / motif, [1, 1, 1]);
      if (arrondi || (i && b)) {
        const c = q(a[0], a[1]),
          n = largeur > 3 ? 12 : 7,
          r = [];
        for (let k = 0; k < n; k++)
          r.push(
            q(
              a[0] + (Math.cos((k / n) * 6.2832) * largeur) / 2,
              a[1] + (Math.sin((k / n) * 6.2832) * largeur) / 2,
            ),
          );
        for (let k = 0; k < n; k++) B.i.push(c, r[(k + 1) % n], r[k]);
      }
      if (b) {
        const dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1,
          nx = ((-dz / l) * largeur) / 2,
          nz = ((dx / l) * largeur) / 2;
        const k = q(a[0] + nx, a[1] + nz);
        q(b[0] + nx, b[1] + nz);
        q(b[0] - nx, b[1] - nz);
        q(a[0] - nx, a[1] - nz);
        B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
  },

  /** Liste des couches du sol, de la plus basse (terre) à la plus haute (marquage). */
  couches(this: Ville) {
    const couche = (n: string, m: string, o: number, y: number) => this.layer(n, m, o, y);
    couche('_g', 'ground', 0, 0);
    couche('_grass', 'grass', 1, 0.02);
    couche('_plaza', 'plaza', 2, 0.025);
    couche('_pitch', 'pitch', 2, 0.03);
    couche('_esplanade', 'asphalt', 2, 0.025);
    this.M._esplanade.color.setRGB(1.62, 1.62, 1.16); // enrobé gris clair
    couche('_disque', 'plaza', 2.6, 0.032);
    this.M._disque.color.setRGB(0.98, 1.08, 1.3); // dalles pâles
    couche('_sand', 'sand', 3, 0.035);
    couche('_ped', 'cobble', 3, 0.04);
    couche('_kerb', 'kerb', 4, 0.05);
    couche('_road', 'asphalt', 5, 0.06);
    this.M._road.color.set('#b9b6c8'); // plus sombre que le trottoir
    couche('_trottoir', 'ground', 1.5, 0.022);
    this.M._trottoir.color.setRGB(1.05, 1.16, 1.4); // dalles claires et grises
    couche('_bord', 'kerb', 0, 0);
    this.M._bord.color.set('#ccc8d4'); // granit
    couche('_mark', 'kerb', 7, 0.075);
    this.M._mark.color.set(0xffffff);
    this.M._mark.map = null;
    couche('_ballast', 'asphalt', 3, 0.04);
    this.M._ballast.color.set('#d8b79c');
    couche('_acier', 'kerb', 6, 0.1);
    this.M._acier.color.set('#b9c4d6');
    for (const n in this.ly) perce(this.M[n]);
  },

  // sol de toute la ville : terre, eau et grands parcs
  socle(this: Ville) {
    for (const piece of this.D.ground) {
      const r = delta(piece[0]);
      this.poly(
        '_g',
        r,
        [
          ...piece.slice(1).map(delta),
          ...FOSSES.filter((f) => inside(f[0], f[1], r)).map(([a, b, c, d]) => [
            [a, b],
            [c, b],
            [c, d],
            [a, d],
          ]),
        ] as Point[][],
        4.6,
      );
    } // sol percé aux accès du métro République
    this.sansJardin = [];
    this.grands = [];
    const parks: any[] = (this.parks = []);
    for (const g of this.D.green) {
      const piece = delta(g.p) as Point[] & { x0: number; x1: number; z0: number; z1: number },
        X = piece.map((q) => q[0]),
        Z = piece.map((q) => q[1]);
      Object.assign(piece, {
        x0: Math.min(...X),
        x1: Math.max(...X),
        z0: Math.min(...Z),
        z1: Math.max(...Z),
      });
      if (g.k == 'park') parks.push(piece);
      if (g.k != 'park' && g.k != 'grass') this.sansJardin.push(piece);
      g.pts = piece;
      if (Math.max(piece.x1 - piece.x0, piece.z1 - piece.z0) > 200) {
        this.vert(g);
        this.grands.push(g);
      } else this.tuile((piece.x0 + piece.x1) / 2, (piece.z0 + piece.z1) / 2).green.push(g);
    }
    this.ly._w = -2.4;
    this.M._w = this.M.water;
    for (const piece of this.waterP) this.poly('_w', piece[0], piece.slice(1), 14);
    this.poly(
      '_sand',
      [
        [141, -110],
        [182, -110],
        [182, -63],
        [141, -63],
      ],
      [],
      5,
    ); // allée sablée devant le Parlement
  },

  /** Dessine un espace vert, un terrain de sport ou une place, selon sa nature. */
  vert(this: Ville, espace: any) {
    if (espace.n == 'Esplanade Charles de Gaulle') return esplanade(this, espace.pts);
    this.poly(
      { park: '_grass', grass: '_grass', pitch: '_pitch', plaza: '_plaza', rail: '_ballast' }[
        espace.k as string
      ],
      espace.pts,
      [],
      espace.k == 'plaza' ? 6 : espace.k == 'pitch' ? 4 : 5,
    );
  },

  // sol d'un carré : rues, voies ferrées, passages piétons, ombres au pied des murs
  /** Les « yield » permettent d'étaler le travail sur plusieurs images. */
  *sol(this: Ville, carre: any): Generator<any> {
    let n = 0;
    for (const g of carre.green) this.vert(g);
    for (const [x, z, r] of carre.jardins)
      this.poly(
        '_grass',
        Array.from({ length: 14 }, (_, i): Point => {
          const a = (i / 14) * 6.2832,
            d = r * (1 + 0.16 * Math.sin(a * 3 + x));
          return [x + Math.cos(a) * d, z + Math.sin(a) * d];
        }),
        [],
        5,
      );
    yield;
    for (const r of carre.rails) {
      this.ribbon('_ballast', r, 3.6, 4);
      for (const s of [-0.72, 0.72])
        this.ribbon(
          '_acier',
          r.map((p: number[], i: number): Point => {
            const a = r[Math.max(0, i - 1)],
              b = r[Math.min(r.length - 1, i + 1)],
              l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            return [p[0] - ((b[1] - a[1]) / l) * s, p[1] + ((b[0] - a[0]) / l) * s];
          }),
          0.11,
          4,
          false,
        );
    }
    yield;
    const drive = /ary|resid|living|service|busway/;
    n = yield* chaussees(this, carre, drive, n);
    passagesPietons(this, carre);
    yield;
    ombresAuPied(this, carre);
  },

  // quais et garde-corps d'un carré
  /** Quais d'un carré : le mur qui descend vers l'eau, et le parapet là où l'on peut marcher. */
  rive(this: Ville, carre: any) {
    const neuf = !carre.rive;
    carre.rive = 1;
    for (const [a, c] of carre.rives) {
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const B = this.buf(a[0], a[1], 'quay'),
        nx = (c[1] - a[1]) / l,
        nz = -(c[0] - a[0]) / l;
      for (const s of [1, -1]) {
        const k = B.v(a[0], -3.5, a[1], nx * s, 0, nz * s, 0, 0, [0.8, 0.85, 0.75]);
        B.v(c[0], -3.5, c[1], nx * s, 0, nz * s, l / 4, 0, [0.8, 0.85, 0.75]);
        B.v(c[0], 0, c[1], nx * s, 0, nz * s, l / 4, 0.9, [1, 1, 1]);
        B.v(a[0], 0, a[1], nx * s, 0, nz * s, 0, 0.9, [1, 1, 1]);
        B.i.push(...(s < 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k + 2, k + 1, k, k + 3, k + 2, k]));
      }
      const n = Math.max(1, Math.round(l / 2));
      for (let j = 0; j < n; j++) {
        const f = (t: number): Point => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t],
          u = f(j / n),
          v = f((j + 1) / n),
          m = f((j + 0.5) / n);
        if (this.onRoad(m[0], m[1], 1.1, 1)) continue;
        const be = berge(this as any as City, m[0], m[1]);
        if (be) {
          if (be == 'mur') parapet(this as any as City, u, v);
          if (neuf) this.addSeg(u[0], u[1], v[0], v[1], be == 'mur' ? 0.9 : 1.5, 1);
          continue;
        }
        const Q = this.buf(a[0], a[1], 'rail'),
          k = Q.v(u[0], 0, u[1], nx, 0, nz, 0, 0, [1, 1, 1]);
        Q.v(v[0], 0, v[1], nx, 0, nz, 1, 0, [1, 1, 1]);
        Q.v(v[0], 1.05, v[1], nx, 0, nz, 1, 1, [1, 1, 1]);
        Q.v(u[0], 1.05, u[1], nx, 0, nz, 0, 1, [1, 1, 1]);
        Q.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
        if (neuf) this.addSeg(u[0], u[1], v[0], v[1], 0.8, 1);
      }
    }
  },
};

/** Les chaussées, leurs trottoirs et leurs marquages. */
function* chaussees(ville: Ville, carre: any, drive: RegExp, n: number): Generator<any> {
  for (const r of carre.roads) {
    if (r.t && !drive.test(r.k)) continue;
    if (r.k == 'pedestrian') ville.ribbon('_ped', r.pts, r.w + 1, 3.6);
    else if (r.k == 'living_street') ville.ribbon('_ped', r.pts, r.w + 1, 3.6);
    else if (drive.test(r.k)) {
      ville.ribbon('_kerb', r.pts, r.w + 0.5, 2);
      ville.ribbon('_road', r.pts, r.w, 5);
      ville.trottoir(r);
      if (/prim|second|tert/.test(r.k) && !r.o)
        for (let i = 1; i < r.pts.length; i++) {
          const a = r.pts[i - 1],
            b = r.pts[i],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let d = 2; d + 3 < l; d += 7) {
            const f = (t: number): Point => [a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l];
            ville.ribbon('_mark', [f(d), f(d + 3)], 0.14, 1, false);
          }
        }
    } else if (/footway|path|cycle/.test(r.k)) {
      const m = r.pts[r.pts.length >> 1];
      if ((r.parc ??= ville.auParc(m[0], m[1]))) ville.ribbon('_sand', r.pts, Math.max(2.4, r.w), 5);
    }
    if (r.b && ville.ici(...(r.pts[0] as Point)))
      for (const s of [-1, 1])
        for (let i = 1; i < r.pts.length; i++) {
          const a = r.pts[i - 1],
            b = r.pts[i],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 0.5) continue;
          ville.box(
            a[0],
            a[1],
            'quay',
            (a[0] + b[0]) / 2,
            -0.45,
            (a[1] + b[1]) / 2,
            l,
            0.85,
            r.w + 2,
            -Math.atan2(b[1] - a[1], b[0] - a[0]),
            lin('#fff'),
          );
          break;
        }
    if (++n % 12 == 0 || (/ary|resid/.test(r.k) && ville.cur)) yield;
  }
  return n;
}

/** Les passages piétons. */
function passagesPietons(ville: Ville, carre: any) {
  for (const [x, z, a, w] of carre.cross) {
    const n = Math.floor(w / 1);
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 1,
        px = x + Math.cos(a) * o,
        pz = z - Math.sin(a) * o;
      ville.ribbon(
        '_mark',
        [
          [px - Math.sin(a) * 1.4, pz - Math.cos(a) * 1.4],
          [px + Math.sin(a) * 1.4, pz + Math.cos(a) * 1.4],
        ],
        0.5,
        1,
        false,
      );
    }
  }
}

/** Le sol de l'esplanade Charles-de-Gaulle : de l'enrobé, et deux grands disques de dalles cernés de clair. */
function esplanade(ville: Ville, contour: Point[]) {
  ville.poly('_esplanade', contour, [], 6);
  const rond = (x: number, z: number, r: number): Point[] =>
    Array.from({ length: 56 }, (_, i): Point => {
      const a = (i / 56) * 2 * Math.PI;
      return [x + Math.cos(a) * r, z + Math.sin(a) * r];
    });
  // les joints pâles qui traversent la place
  const joint = (a: Point, b: Point) => ville.ribbon('_disque', [a, b], 0.22, 7, false);
  for (const [a, b] of [
    [
      [219, 536],
      [243, 659],
    ],
    [
      [282, 523],
      [306, 646],
    ],
    [
      [207, 577],
      [306, 556],
    ],
    [
      [217, 625],
      [317, 604],
    ],
  ] as Point[][])
    joint(a, b);
  for (const [x, z, r] of [
    [256, 571, 27],
    [262, 622, 16],
  ]) {
    ville.poly('_disque', rond(x, z, r), [], 7);
    ville.poly('_disque', rond(x, z, r + 1.6), [rond(x, z, r + 0.6)], 3);
  }
}

/** Une ombre douce au pied des murs. */
function ombresAuPied(ville: Ville, carre: any) {
  const P = [],
    C = [],
    I = [];
  for (const b of carre.b)
    if (!b.cu?.nu)
      for (const r of [b.r, ...b.hr])
        for (let i = 0; i < r.length; i++) {
          const a = r[i],
            c = r[(i + 1) % r.length],
            l = Math.hypot(c[0] - a[0], c[1] - a[1]);
          if (l < 0.6) continue;
          const nx = ((c[1] - a[1]) / l) * 1.5,
            nz = (-(c[0] - a[0]) / l) * 1.5,
            s = P.length / 3;
          P.push(c[0], 0.09, c[1], a[0], 0.09, a[1], a[0] + nx, 0.09, a[1] + nz, c[0] + nx, 0.09, c[1] + nz);
          C.push(0.12, 0.06, 0.25, 0.3, 0.12, 0.06, 0.25, 0.3, 0, 0, 0, 0, 0, 0, 0, 0);
          I.push(s, s + 1, s + 2, s, s + 2, s + 3);
        }
  if (!I.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
  g.setIndex(I);
  const m = new THREE.Mesh(
    g,
    (ville.ombre ||= perce(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: 2,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -20,
      }),
    )),
  );
  m.renderOrder = 1;
  ville.mailles(m);
}

/** Type de ces méthodes, pour que Ville les connaisse. */
export type SolsVille = typeof sols;
