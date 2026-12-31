/**
 * La construction d'un bâtiment ordinaire : murs, fenêtres, vitrines, corniche, toit, lucarnes, cheminées.
 */
import * as THREE from 'three';
import { rng } from '../image/textures.js';
import { PALETTES, lin, BLANC, vec2 } from './outils.js';
import { customOf } from '../lieux/surmesure.js';
import { ROOF } from './travees.js';
import { boiteArrondie } from '../commun/geo.js';
import type { Point, Batiment, Point3, Teinte } from '../commun/types.js';
import type { Sac } from './sac.js';
import type { Ville } from './ville.js';

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const batiments = {
  /**
   * Pour chaque commerce du plan, trouve le mur donnant sur la rue le plus proche et en fait une vitrine.
   * commerces : [x, z, est un bar ?] ; secteur : secteur.
   */
  devantures(this: Ville, commerces: any[], secteur: any) {
    secteur.vitrines = [];
    for (const [x, z, bar] of commerces) {
      const voisins = [...(this.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40)) || [])];
      let mur = null,
        distance = 9;
      for (const e of voisins)
        for (let i = 0; i < e.r.length; i++) {
          const a = e.r[i],
            b = e.r[(i + 1) % e.r.length],
            longueur = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (longueur < 3.2) continue;
          const nx = (b[1] - a[1]) / longueur,
            nz = -(b[0] - a[0]) / longueur,
            devantX = (a[0] + b[0]) / 2 + nx * 2,
            devantZ = (a[1] + b[1]) / 2 + nz * 2;
          const d = this.sd(x, z, { ax: a[0], az: a[1], bx: b[0], bz: b[1] });
          if (d < distance && !this.inBuilding(devantX, devantZ)) {
            distance = d;
            mur = [a, b, nx, nz, longueur];
          }
        }
      if (mur) {
        const e = mur[0].join();
        if (!this.shopEdges.has(e)) secteur.vitrines.push(e);
        this.shopEdges.add(e);
        if (bar) this.tuile(...(mur[0] as Point)).terr.push(mur);
      }
    }
  },

  /**
   * Construit un bâtiment entier : murs, corniche, toit, lucarnes, cheminées.
   * Le hasard part de la position du bâtiment : la ville est donc la même à chaque partie.
   */
  building(this: Ville, batiment: Batiment) {
    const R = rng((batiment.bb[0] * 73 + batiment.bb[1] * 131) | 0),
      famille = batiment.k,
      cx = (batiment.bb[0] + batiment.bb[2]) / 2,
      cz = (batiment.bb[1] + batiment.bb[3]) / 2;
    const palette = PALETTES[famille],
      teinte = lin(palette[(R() * palette.length) | 0], 0.93 + R() * 0.12),
      teinteBas = teinte.map((v) => v * 0.86);
    const grand = famille == 'grand',
      eglise = famille == 'church',
      hautEtage = grand ? 5 : 3,
      hautRez = eglise || grand ? 0 : 3.7,
      etages = grand ? Math.max(2, Math.min(batiment.l, 3)) : eglise ? 0 : batiment.l - 1,
      surMesure = customOf(batiment),
      hauteur = (batiment.H = surMesure
        ? surMesure.H
        : eglise
          ? 5 + batiment.l * 2.4
          : hautRez + etages * hautEtage + 0.3);
    const matiereEtage =
        famille == 'timber'
          ? 'timber' + ((R() * 4) | 0)
          : famille == 'plaster'
            ? 'plaster' + ((R() * 2) | 0)
            : famille,
      matiereRez = famille == 'modern' ? 'g_modern' : R() < 0.5 ? 'g_stone0' : 'g_stone1';
    const seed = (R() * 4) | 0;
    /** Monte les murs d'un contour. cour : vrai pour une cour intérieure. */
    const murs = (contour: Point[], cour: boolean) => {
      const n = contour.length,
        cotes = contour.map((a, i) => {
          const c = contour[(i + 1) % n],
            dx = c[0] - a[0],
            dz = c[1] - a[1],
            L = Math.hypot(dx, dz) || 1e-6,
            nx = dz / L,
            nz = -dx / L;
          return {
            a,
            c,
            L,
            nx,
            nz,
            free: cour || !this.inBuilding((a[0] + c[0]) / 2 + nx * 0.9, (a[1] + c[1]) / 2 + nz * 0.9),
          };
        });
      // contour décalé vers la rue, sauf du côté des murs mitoyens
      const ring = (avancee: number): Point[] =>
        contour.map((p, i): Point => {
          const e = cotes[(i + n - 1) % n],
            f = cotes[i],
            q = e.free ? avancee : 0,
            s = f.free ? avancee : 0,
            D = e.nx * f.nz - e.nz * f.nx;
          if (Math.abs(D) < 0.35) {
            const m = Math.max(q, s);
            return [p[0] + f.nx * m, p[1] + f.nz * m];
          }
          return [p[0] + (q * f.nz - s * e.nz) / D, p[1] + (s * e.nx - q * f.nx) / D];
        });

      // Les maisons à pans de bois avancent un peu plus à chaque étage : c'est l'encorbellement.
      const encorbellement = famille == 'timber' && !cour,
        hautNiveau = etages ? (hauteur - hautRez) / etages : 0,
        niveaux = encorbellement ? Array.from({ length: etages }, (_, f) => ring(0.2 + 0.17 * f)) : null;
      /** Quadrilatère : quatre coins p, une normale nn, quatre points de texture uv, une teinte c. */
      const quad = (sac: Sac, coins: Point3[], normale: Point3, uv: Point[], teinteCoin: Teinte) => {
        const s = sac.v(...coins[0], ...normale, ...uv[0], teinteCoin);
        for (let q = 1; q < 4; q++) sac.v(...coins[q], ...normale, ...uv[q], teinteCoin);
        sac.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
      };

      // Un passage par côté du contour.
      for (let i = 0; i < n; i++) {
        const { a, c, L, nx, nz, free } = cotes[i];
        if (L < 0.05 || surMesure) continue;
        const N: Point3 = [nx, 0, nz],
          rel = free && !cour;
        /**
         * Pan de mur vertical entre A et C, de y0 à y1. Les u et v disent quelle partie de la texture montrer.
         */
        const pan = (
          matiere: string,
          A: Point,
          C: Point,
          y0: number,
          y1: number,
          u0: number,
          u1: number,
          v0: number,
          v1: number,
          c0: Teinte,
          c1: Teinte,
        ) =>
          quad(
            this.buf(cx, cz, matiere),
            [
              [C[0], y0, C[1]],
              [A[0], y0, A[1]],
              [A[0], y1, A[1]],
              [C[0], y1, C[1]],
            ],
            N,
            [
              [u0, v0],
              [u1, v0],
              [u1, v1],
              [u0, v1],
            ],
            c1,
          );
        // volumes : la travée t part de c (à gauche vu de la rue)
        const travees = (
          matiere: string,
          A: Point,
          C: Point,
          nombre: number,
          y: number,
          haut: number,
          modele: (t: number) => number,
          rangee: number,
        ) => {
          if (!rel) return;
          for (let t = 0; t < nombre; t++) {
            const part = (t + 0.5) / nombre;
            this.relief.bay(
              matiere,
              modele(t),
              rangee,
              C[0] + (A[0] - C[0]) * part,
              y,
              C[1] + (A[1] - C[1]) * part,
              nx,
              nz,
              Math.hypot(A[0] - C[0], A[1] - C[1]) / nombre,
              haut,
              teinte,
            );
          }
        };

        // Chaînes d'angle en pierre, là où deux façades libres se rencontrent.
        const nx2 = cotes[(i + 1) % n];
        if (
          rel &&
          nx2.free &&
          L > 1.5 &&
          nx2.L > 1.5 &&
          /stone|plaster|brick/.test(famille) &&
          Math.abs(nx * nx2.nx + nz * nx2.nz) < 0.35 &&
          nx * nx2.nz - nz * nx2.nx > 0
        ) {
          this.relief.corner(c[0], 0, c[1], [nx, nz], [nx2.nx, nx2.nz], hautRez, teinte);
          for (let f = 0; f < etages; f++)
            this.relief.corner(
              c[0],
              hautRez + f * hautNiveau,
              c[1],
              [nx, nz],
              [nx2.nx, nx2.nz],
              hautNiveau,
              teinte,
            );
        }
        if (eglise) {
          const nb = L < 3.5 ? 0 : Math.max(1, Math.round(L / 6));
          pan('church', a, c, 0, hauteur, 0, nb ? nb / 2 : 0.06, 0, 1, teinteBas, teinte);
          travees('church', a, c, nb, 0, hauteur, () => 0, 0);
          continue;
        }
        const nb = L < 1.5 ? 0 : Math.max(1, Math.round(L / (grand ? 3.6 : 2.7))),
          s0 = (seed + i) % 4,
          u0 = nb ? s0 / 4 : 0,
          u1 = nb ? u0 + nb / 4 : 0.02,
          col4 = (t: number) => (s0 + t) % 4;

        // Grands édifices : une seule matière du sol au toit.
        if (grand) {
          pan('grand', a, c, 0, hauteur, u0, u1, 0, hauteur / 10, teinteBas, teinte);
          for (let f = 0; f < etages; f++) travees('grand', a, c, nb, f * 5, 5, col4, 0);
          continue;
        }

        // Rez-de-chaussée : vitrine si un commerce est là, sinon mur ordinaire.
        if (!cour && this.shopEdges.has(a.join())) {
          const ns = Math.max(1, Math.round(L / 5.4)),
            s = (R() * 8) | 0;
          pan('g_shop', a, c, 0, hautRez, s / 8, (s + ns) / 8, 0, 1, BLANC, BLANC);
          if (rel)
            for (let e = 0; e < ns; e++) {
              const w = (e + 0.5) / ns;
              this.relief.bay(
                'g_shop',
                (s + e) % 8,
                0,
                c[0] + (a[0] - c[0]) * w,
                0,
                c[1] + (a[1] - c[1]) * w,
                nx,
                nz,
                L / ns,
                hautRez,
                BLANC,
              );
            }
        } else {
          pan(matiereRez, a, c, 0, hautRez, u0, u1, 0, 1, teinteBas, teinte);
          travees(matiereRez, a, c, nb, 0, hautRez, col4, 0);
        }
        const r0 = seed % 3;

        // Étages, un par un.
        for (let f = 0; f < etages; f++) {
          const P = niveaux?.[f],
            A = P ? P[i] : a,
            C = P ? P[(i + 1) % n] : c,
            y = hautRez + f * hautNiveau,
            v = (r0 + f) / 3;
          pan(matiereEtage, A, C, y, y + hautNiveau, u0, u1, v, v + 1 / 3, teinte, teinte);
          travees(matiereEtage, A, C, nb, y, hautNiveau, col4, 2 - ((r0 + f) % 3));
          if (P && free) {
            const O = f ? niveaux[f - 1] : contour,
              A0 = O[i],
              C0 = O[(i + 1) % n];
            quad(
              this.buf(cx, cz, 'trim'),
              [
                [C0[0], y, C0[1]],
                [A0[0], y, A0[1]],
                [A[0], y, A[1]],
                [C[0], y, C[1]],
              ],
              [0, -1, 0],
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
              ],
              lin('#8a4a2c'),
            );
          }
        }
      }
      if (surMesure) return;
      // corniche et avant-toit
      const off = encorbellement
          ? 0.2 + 0.17 * (etages - 1) + 0.42
          : grand
            ? 0.85
            : famille == 'modern'
              ? 0.2
              : 0.55,
        hh = grand ? 0.8 : 0.34,
        B = this.buf(cx, cz, 'trim'),
        P = ring(off),
        TT = famille == 'timber' ? lin('#a5522e') : teinte,
        y1 = hauteur + 0.04,
        y0 = y1 - hh,
        S = this.buf(cx, cz, batiment.rv ? 'slate' : 'trim'),
        drop = batiment.rv ? 0.22 : 0;
      for (let i = 0; i < n; i++) {
        const { a: ai, c: ci, nx, nz, free } = cotes[i],
          a = P[i],
          c = P[(i + 1) % n],
          L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (L < 0.05) continue;
        quad(
          B,
          [
            [c[0], y0 - drop, c[1]],
            [a[0], y0 - drop, a[1]],
            [a[0], y1 - drop, a[1]],
            [c[0], y1 - drop, c[1]],
          ],
          [nx, 0, nz],
          [
            [0, 0],
            [L / 2, 0],
            [L / 2, 0.3],
            [0, 0.3],
          ],
          TT,
        );
        quad(
          B,
          [
            [ci[0], y0 - 0.15, ci[1]],
            [ai[0], y0 - 0.15, ai[1]],
            [a[0], y0 - drop, a[1]],
            [c[0], y0 - drop, c[1]],
          ],
          [0, -1, 0],
          [
            [0, 0],
            [L / 2, 0],
            [L / 2, 0.2],
            [0, 0.2],
          ],
          TT,
        );
        quad(
          S,
          [
            [c[0], y1 - drop, c[1]],
            [a[0], y1 - drop, a[1]],
            [ai[0], y1 + 0.06, ai[1]],
            [ci[0], y1 + 0.06, ci[1]],
          ],
          [nx * 0.3, 0.95, nz * 0.3],
          [
            [0, 0],
            [L / 4, 0],
            [L / 4, 0.2],
            [0, 0.2],
          ],
          batiment.rv ? BLANC : TT,
        );
      }
    };
    if (surMesure?.open) return;
    murs(batiment.r, false);
    batiment.hr.forEach((h) => murs(h, true));
    if (surMesure && surMesure.rise == null) {
      batiment.top = hauteur + 8;
      return;
    }

    // Toit en pente. rv donne les sommets et leur distance au bord : plus c'est loin du bord, plus c'est haut.
    if (batiment.rv) {
      const B = this.buf(cx, cz, 'slate'),
        v: any[] = [];
      let recul = 0;
      for (let i = 0; i < batiment.rv.length; i += 3) {
        v.push([batiment.rv[i], batiment.rv[i + 1], batiment.rv[i + 2]]);
        recul = Math.max(recul, batiment.rv[i + 2]);
      }
      const pente = surMesure
          ? surMesure.rise / recul
          : ROOF *
            Math.min(
              eglise ? 1.25 : grand ? 1.1 : famille == 'timber' ? 1.15 : 0.95,
              (grand || eglise ? 12 : 7) / Math.max(recul, 1),
            ),
        teinteToit = lin(['#ffffff', '#dfe6ff', '#ffe3e0', '#d8fff2'][(R() * 4) | 0]);
      batiment.top = hauteur + recul * pente;
      for (const f of batiment.rf) {
        let q = f.map((i) => v[i]);
        if (q.length < 3) continue;

        // Bas du pan : les sommets posés sur le mur. Il donne la direction de l'égout.
        const base = q.filter((p) => p[2] < 0.02);
        const y = (p: number[]) => hauteur + p[2] * pente;
        const e = base.length > 1 ? [base[0], base[base.length - 1]] : [q[0], q[1]];
        let ex = e[1][0] - e[0][0],
          ez = e[1][1] - e[0][1];
        const el = Math.hypot(ex, ez) || 1;
        ex /= el;
        ez /= el;
        const P = q.map((p) => new THREE.Vector3(p[0], y(p), p[1]));
        const nn = new THREE.Vector3();
        for (let i = 0; i < P.length; i++) {
          const a = P[i],
            c = P[(i + 1) % P.length];
          nn.x += (a.y - c.y) * (a.z + c.z);
          nn.y += (a.z - c.z) * (a.x + c.x);
          nn.z += (a.x - c.x) * (a.y + c.y);
        }

        // La normale est la somme des produits en croix des côtés (méthode de Newell).
        nn.normalize();
        if (nn.y < 0) nn.negate();
        if (nn.y < 0.06) {
          // pignon vertical
          const W = this.buf(cx, cz, 'trim'),
            gx = nn.x,
            gz = nn.z;
          const s = q.map((p) => W.v(p[0], y(p), p[1], gx, 0, gz, p[0] / 4, p[2] / 4, teinte));
          for (const o of [
            [0, 1, 2],
            [0, 2, 1],
          ])
            W.i.push(...o.map((i) => s[i]));
          continue;
        }
        const tri = THREE.ShapeUtils.triangulateShape(
            q.map((p) => vec2(p[0], p[1])),
            [],
          ),
          s0 = Math.hypot(1, pente);
        const s = q.map((p) =>
          B.v(p[0], y(p), p[1], nn.x, nn.y, nn.z, (p[0] * ex + p[1] * ez) / 4, (p[2] * s0) / 4, teinteToit),
        );
        for (const t of tri) {
          const [a, c, d] = t.map((i) => q[i]);
          // Signe de l'aire : tourne chaque triangle vers le ciel, sinon il serait invisible.
          const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
          const o = cr < 0 ? t : [t[0], t[2], t[1]];
          B.i.push(...o.map((i) => s[i]));
        }
        // lucarnes
        if (!eglise && base.length > 1 && el > 5 && recul > 2.6 && batiment.l > 2 && R() < 0.8) {
          const nd = Math.min(5, Math.floor(el / 4.2));
          const hx = -ez,
            hz = ex;
          const mid = q.reduce((a, p): Point => [a[0] + p[0] / q.length, a[1] + p[1] / q.length], [0, 0]);
          const sgn = (mid[0] - e[0][0]) * hx + (mid[1] - e[0][1]) * hz > 0 ? 1 : -1;
          for (let i = 0; i < nd; i++) {
            const t = ((i + 0.5) / nd) * el,
              x = e[0][0] + ex * t + hx * sgn * 0.55,
              z = e[0][1] + ez * t + hz * sgn * 0.55;
            this.dormer(
              cx,
              cz,
              x,
              z,
              hx * sgn,
              hz * sgn,
              hauteur + 0.5 * pente,
              surMesure ? surMesure.dorm : 1.05 + (grand ? 0.5 : 0),
              teinte,
            );
          }
        }
      }
      // cheminées
      const sommets = v.filter((p) => p[2] > recul * 0.7);
      if (!eglise && sommets.length)
        for (let i = 0; i < (batiment.l > 2 ? 2 : 1); i++) {
          const p = sommets[(R() * sommets.length) | 0];
          this.box(
            cx,
            cz,
            'trim',
            p[0],
            hauteur + p[2] * pente + 0.7,
            p[1],
            0.9 + R() * 0.5,
            2.3,
            0.8,
            R() * 3,
            lin('#e2734a'),
          );
          this.box(
            cx,
            cz,
            'trim',
            p[0],
            hauteur + p[2] * pente + 1.9,
            p[1],
            1.35,
            0.3,
            1.15,
            0,
            lin('#ffe6b8'),
          );
        }
    } else {
      const B = this.buf(cx, cz, 'flatroof'),
        pts = [...batiment.r, ...batiment.hr.flat()],
        tri = THREE.ShapeUtils.triangulateShape(
          batiment.r.map((p) => vec2(...p)),
          batiment.hr.map((h) => h.map((p) => vec2(...p))),
        );
      const s = pts.map((p) => B.v(p[0], hauteur - 0.25, p[1], 0, 1, 0, p[0] / 3, p[1] / 3, [1, 1, 1]));
      for (const t of tri) {
        const [a, c, d] = t.map((i) => pts[i]);
        const cr = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
        B.i.push(...(cr < 0 ? t : [t[0], t[2], t[1]]).map((i) => s[i]));
      }
      batiment.top = hauteur;
      if (batiment.l > 3)
        this.box(
          cx,
          cz,
          'trim',
          batiment.r[0][0] * 0.3 + cx * 0.7,
          hauteur + 0.9,
          batiment.r[0][1] * 0.3 + cz * 0.7,
          3,
          2.4,
          3,
          0,
          teinte,
        );
    }
  },

  /** Pose une lucarne (petite fenêtre de toit) tournée vers (hx, hz). */
  dormer(
    this: Ville,
    cx: number,
    cz: number,
    x: number,
    z: number,
    hx: number,
    hz: number,
    y: number,
    largeur: number,
    teinte: Teinte,
  ) {
    const B = this.buf(cx, cz, 'dormer'),
      S = this.buf(cx, cz, 'slate'),
      rx = -hz,
      rz = hx,
      h = 1.6,
      d = 2.2,
      h2 = largeur / 2;
    const P = (s: number, u: number, f: number) => [
      x + rx * s * h2 + hx * f,
      y + u,
      z + rz * s * h2 + hz * f,
    ];
    const quad = (b: any, a: any[], n: number[], uv: any[], c: number[]) => {
      const s = b.p.length / 3;
      a.forEach((p: any, i: any) => b.v(...p, ...n, ...uv[i], c));
      b.i.push(s, s + 1, s + 2, s, s + 2, s + 3, s + 2, s + 1, s, s + 3, s + 2, s);
    };
    quad(
      B,
      [P(-1, 0, 0), P(1, 0, 0), P(1, h, 0), P(-1, h, 0)],
      [-hx, 0, -hz],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      teinte,
    );
    for (const s of [-1, 1])
      quad(
        S,
        [P(s, 0, 0), P(s, 0, d), P(s, h, d), P(s, h, 0)],
        [rx * s, 0, rz * s],
        [
          [0, 0],
          [0.4, 0],
          [0.4, 0.4],
          [0, 0.4],
        ],
        [1, 1, 1],
      );
    for (const s of [-1, 1])
      quad(
        S,
        [P(s * 1.2, h - 0.1, -0.2), P(s * 1.2, h - 0.1, d), P(0, h + 0.65, d + 0.5), P(0, h + 0.65, -0.2)],
        [rx * s * 0.6, 0.8, rz * s * 0.6],
        [
          [0, 0],
          [0.5, 0],
          [0.5, 0.25],
          [0, 0.25],
        ],
        [1, 1, 1],
      );
    quad(
      B,
      [P(-1.1, h - 0.1, -0.02), P(1.1, h - 0.1, -0.02), P(0, h + 0.6, -0.02), P(0, h + 0.6, -0.02)],
      [-hx, 0, -hz],
      [
        [0.02, 0.02],
        [0.1, 0.02],
        [0.05, 0.08],
        [0.05, 0.08],
      ],
      teinte,
    );
  },

  /** Ajoute une boîte de w × h × d mètres, tournée de a radians. */
  box(
    this: Ville,
    cx: number,
    cz: number,
    matiere: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle: number,
    teinte: Teinte,
  ) {
    const g = boiteArrondie(w, h, d);
    g.rotateY(angle);
    g.translate(x, y, z);
    this.geo(cx, cz, matiere, g, teinte);
  },

  /** Verse une forme Three.js dans le sac du secteur (cx, cz). */
  geo(this: Ville, cx: number, cz: number, matiere: string, forme: THREE.BufferGeometry, teinte: Teinte) {
    const B = this.buf(cx, cz, matiere),
      p = forme.attributes.position,
      n = forme.attributes.normal,
      u = forme.attributes.uv,
      s = B.p.length / 3;
    for (let i = 0; i < p.count; i++)
      B.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), u.getX(i), u.getY(i), teinte);
    if (forme.index) for (const i of forme.index.array) B.i.push(s + i);
    else for (let i = 0; i < p.count; i++) B.i.push(s + i);
  },
};

/** Type de ces méthodes, pour que Ville les connaisse. */
export type BatimentsVille = typeof batiments;
