/**
 * Viaducs, rampes et tunnels, et la position des rames d'après l'horaire.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIGNES, LQ, VOIE, entre, borne, adouci } from './lignes.js';
import { Lot, colorie, mat } from './formes.js';
import { face } from './couloirs.js';
import { heure } from '../star.js';
import { PETIT } from '../../image/qualite.js';
import { Rame } from './rame.js';
import type { Metro } from './metro.js';

/** Méthodes de Metro : « this » est le métro. Elles lui sont ajoutées à la fin de metro.ts. */
export const voies = {
  /** Tablier et piles des viaducs : une travée de 8 m, recopiée tout le long. */
  viaducs(this: Metro) {
    const M = [],
      P = [],
      o = new THREE.Object3D();
    for (const l of LIGNES)
      for (const [a, b] of l.air) {
        const fin = b < l.S1 ? b + 104 : b - 20,
          deb = a > l.S0 ? a - 104 : a + 20;
        let n = 0;
        for (let s = deb; s < fin; s += 8, n++) {
          if (l.st.some((q) => q.air && Math.abs(q.s - s - 4) < LQ)) continue;
          const p = l.axe(s + 4),
            h = l.h(s + 4),
            h1 = l.h(s + 8),
            h0 = l.h(s);
          o.position.set(p[0], h, p[1]);
          o.rotation.set(-Math.atan2(h1 - h0, 8), Math.atan2(p[2], p[3]), 0, 'YXZ');
          o.scale.set(1, 1, 1.03);
          o.updateMatrix();
          M.push(o.matrix.clone());
          if (n % 3 == 1 && h > 2.6) {
            o.rotation.x = 0;
            o.position.y = 0;
            o.scale.set(1, h - 1.5, 1);
            o.updateMatrix();
            P.push(o.matrix.clone());
            this.city.addCirc(p[0], p[1], 0.95);
          }
        }
      }
    const D = new Lot();
    D.b(-4, 4, -4, 4, -1.5, -1.05, '#b7b3ab')
      .b(-4, 4, -2.2, 2.2, -2, -1.5, '#aaa69e')
      .b(-4, 4, -4.15, -3.95, -1.5, 0.25, '#c6c2ba')
      .b(-4, 4, 3.95, 4.15, -1.5, 0.25, '#c6c2ba');
    for (const s of [-1, 1]) {
      for (const v of [s * VOIE - 0.75, s * VOIE + 0.55]) D.b(-4, 4, v, v + 0.2, -1.05, -0.92, '#8f8b84');
      D.b(-0.04, 0.04, s * 4.05 - 0.03, s * 4.05 + 0.03, 0.25, 0.85, '#8d9399').b(
        -4,
        4,
        s * 4.05 - 0.03,
        s * 4.05 + 0.03,
        0.8,
        0.86,
        '#8d9399',
      );
    }
    const pil = colorie(new THREE.CylinderGeometry(1, 0.85, 1, 20).translate(0, 0.5, 0), '#bdb9b1');
    this.via = (
      [
        [mergeGeometries(D.p), M],
        [pil, P],
      ] as [any, THREE.Matrix4[]][]
    ).map(([g, l]) => {
      const m = new THREE.InstancedMesh(g, mat, l.length);
      l.forEach((q: THREE.Matrix4, i: number) => m.setMatrixAt(i, q));
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      this.scene.add(m);
      return m;
    });
  },

  // rampes : la tranchée où la ligne passe du viaduc au tunnel
  rampes(this: Metro) {
    this.pentes = [];
    const B = new Lot();
    for (const l of LIGNES)
      for (const [a, b] of l.air)
        for (const [ok, s0, k] of [
          [b < l.S1, b, 1],
          [a > l.S0, a, -1],
        ] as [boolean, number, number][]) {
          if (!ok) continue;
          const s1 = s0 + k * 52,
            s2 = s0 + k * 105,
            p = l.axe(s1),
            q = l.axe(s2),
            L = Math.hypot(q[0] - p[0], q[1] - p[1]),
            d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
          this.pentes.push({ o: p, d, L, l: 4.5 });
          const P = (s: number, w: number, y: number) => {
            const r = l.axe(s);
            return [r[0] - r[3] * w, y, r[1] + r[2] * w];
          };
          for (let i = 0; i < 14; i++) {
            const u = entre(s1, s2, i / 14),
              v = entre(s1, s2, (i + 1) / 14);
            for (const w of [-1, 1]) {
              const D = P((u + v) / 2, 0, -1);
              face(
                B,
                colorie,
                i % 2 ? '#c9c4ba' : '#c1bcb1',
                [P(u, w * 4.4, -7), P(v, w * 4.4, -7), P(v, w * 4.4, 1), P(u, w * 4.4, 1)],
                D,
              );
              face(
                B,
                colorie,
                '#b7b2a8',
                [P(u, w * 4.8, 0), P(v, w * 4.8, 0), P(v, w * 4.8, 1), P(u, w * 4.8, 1)],
                P((u + v) / 2, w * 9, 0),
              );
              face(
                B,
                colorie,
                '#ddd8cd',
                [P(u, w * 4.4, 1), P(v, w * 4.4, 1), P(v, w * 4.8, 1), P(u, w * 4.8, 1)],
                P(u, w * 4.6, 5),
              );
              const A = P(u, w * 4.8, 0),
                C = P(v, w * 4.8, 0);
              this.city.addSeg(A[0], A[2], C[0], C[2], 1.2, 1);
            }
          }
          const E = P(s2 - k, 0, -1);
          face(
            B,
            colorie,
            '#b7b2a8',
            [P(s2, -4.4, -1.8), P(s2, 4.4, -1.8), P(s2, 4.4, 1), P(s2, -4.4, 1)],
            E,
          );
          face(
            B,
            colorie,
            '#b7b2a8',
            [
              P(s2 + k * 0.4, -4.8, 0),
              P(s2 + k * 0.4, 4.8, 0),
              P(s2 + k * 0.4, 4.8, 1),
              P(s2 + k * 0.4, -4.8, 1),
            ],
            P(s2 + k * 5, 0, 0),
          );
          face(
            B,
            colorie,
            '#ddd8cd',
            [P(s2, -4.8, 1), P(s2, 4.8, 1), P(s2 + k * 0.4, 4.8, 1), P(s2 + k * 0.4, -4.8, 1)],
            P(s2, 0, 9),
          );
          const A = P(s2, -4.8, 0),
            C = P(s2, 4.8, 0);
          this.city.addSeg(A[0], A[2], C[0], C[2], 1.2, 1);
        }
    if (B.p.length) {
      const m = new THREE.Mesh(mergeGeometries(B.p), mat);
      m.receiveShadow = true;
      this.scene.add(m);
    }
  },

  // ---------- rames : l'horaire officiel, à la seconde ----------
  /** Calcule où est chaque train à cet instant, d'après les horaires officiels de star.ts. */
  horaires(this: Metro) {
    const S = this.star;
    if (!S.R) return;
    if (!this.arr) {
      this.arr = new Map();
      for (const p of S.R.par) {
        const L = LIGNES.find((l) => S.R.lignes[p.l].m && l.n == S.R.lignes[p.l].n);
        if (!L) continue;
        const I = p.s.map((a: any) => {
          const q = S.R.arrets[a];
          return L.st.reduce((x, y) =>
            Math.hypot(y.x - q.x, y.z - q.z) < Math.hypot(x.x - q.x, x.z - q.z) ? y : x,
          ).i;
        });
        p.mt = { L, I, dir: Math.sign(I.at(-1) - I[0]) };
        p.s.forEach((a: any, k: number) => {
          if (k < p.s.length - 1) this.arr.set(L.n + p.mt.dir + '_' + I[k], S.R.arrets[a]);
        });
      }
    }
    const t = heure.now();
    this.rames = [];
    for (const q of S.actives || [])
      if (q.l.m && q.p.mt) {
        const r = this.etat(q, t);
        if (r) this.rames.push(r);
      }
  },

  /**
   * Position, vitesse et portes d'un train à l'instant t. En gare, il freine, ouvre, ferme et repart ;
   * entre deux gares, il avance régulièrement.
   */
  etat(this: Metro, course: any, instant: number) {
    const { L, I, dir } = course.p.mt,
      lieu = this.star.lieu(course, instant),
      heures = course.p.a,
      dernier = I.length - 1,
      train = (course.r ||= { q: course, L, dir, cote: L.n == 'a' && 0 ? 1 : dir });
    const abscisse = (i: any) => L.st[I[i]].s;
    let s,
      ouverture = 0;
    train.arr = -1;
    if (lieu.quai >= 0) {
      const i = lieu.quai;
      s = abscisse(i);
      train.arr = I[i];
      train.k = i;
      if (i == 0) {
        const depuis = lieu.f;
        if (depuis > 22) s -= dir * (depuis - 22) ** 2 * 0.12;
        else ouverture = Math.min(22 - depuis, depuis - 2);
      } else if (i == dernier) {
        if (lieu.d > 18) s += dir * (lieu.d - 18) ** 2 * 0.3;
        else ouverture = Math.min(lieu.d - 0.5, 16.5 - lieu.d);
      } else ouverture = Math.min(lieu.d - 0.5, lieu.f - 1.5);
    } else {
      const part = (lieu.s - heures[lieu.i]) / (heures[lieu.i + 1] - heures[lieu.i] || 1);
      s = entre(abscisse(lieu.i), abscisse(lieu.i + 1), part);
      train.k = lieu.i;
    }
    train.fin = train.arr >= 0 && train.k == dernier;
    train.vit =
      train.t && instant > train.t && instant - train.t < 1
        ? Math.abs(s - train.s) / (instant - train.t)
        : train.vit || 0;
    train.t = instant;
    train.s = s;
    train.h = L.h(s);
    train.reste = lieu.quai >= 0 ? lieu.d : 0;
    train.o = borne(ouverture, 0, 1);
    train.dehors = L.dehors(s) && L.dehors(s + 13) && L.dehors(s - 13);
    const uni = L.n == 'a' ? adouci((150 - s) / 105) : 0;
    train.v = dir * VOIE;
    train.cote = dir;
    if (uni && dir < 0) {
      train.v = entre(-VOIE, VOIE, uni);
      if (uni > 0.99) train.cote = 1;
    }
    train.prox = train.arr >= 0 ? null : L.st[I[Math.min(dernier, train.k + 1)]];
    return train;
  },

  /** Point de la ville où se trouve la place (a, w) d'une rame. */
  monde(this: Metro, train: any, long: number, travers: number): any {
    const p = train.L.axe(train.s + long);
    return [p[0] - p[3] * (train.v + travers), p[1] + p[2] * (train.v + travers), p];
  },

  /** Prête les quelques modèles de rames aux trains les plus proches du joueur. */
  dessine(this: Metro) {
    const P = this.P(),
      vus: any[] = [];
    for (const r of this.rames || []) {
      const p = r.L.axe(r.s),
        d = Math.hypot(p[0] - P.x, p[1] - P.z);
      if (
        r == this.r ||
        (this.on && r.L == this.L && d < 230) ||
        (!this.sous && r.h > -8 && d < (PETIT ? 330 : 620))
      )
        vus.push([r == this.r ? -1 : d, r]);
    }
    vus.sort((a, b) => a[0] - b[0]);
    vus.length = Math.min(vus.length, PETIT ? 3 : 5);
    const pris = new Set();
    for (const [, r] of vus) {
      let m =
        this.pool.find((q) => q.r == r) ||
        this.pool.find((q) => q.L == r.L && !vus.some((v) => v[1] == q.r) && !pris.has(q));
      if (!m) this.pool.push((m = new Rame(r.L)));
      m.r = r;
      pris.add(m);
      if (!m.g.parent) this.salles.add(m.g);
      m.g.visible = true;
      m.pose(r);
    }
    for (const m of this.pool)
      if (!pris.has(m)) {
        m.g.visible = false;
        m.r = null;
      }
  },

  /** Quarante-six anneaux de tunnel suivent le voyageur : le tunnel semble infini. */
  tunnel(this: Metro) {
    const v = this.on && !(this.st && this.st.q.air);
    this.tun.visible = this.tunL.visible = v;
    if (!v) return;
    const L = this.L,
      k0 = Math.round(this.s / 6),
      c = L.n + k0;
    if (c == this.tk) return;
    this.tk = c;
    const o = new THREE.Object3D();
    o.rotation.order = 'YXZ';
    let n = 0;
    for (let i = -23; i < 23; i++) {
      const s = (k0 + i) * 6,
        h = L.h(s);
      if (h > -4.7 || L.st.some((q: any) => !q.air && Math.abs(q.s - s) < LQ + 2.5)) continue;
      const p = L.axe(s),
        q = L.st.reduce((x: any, y: any) => (Math.abs(y.s - s) < Math.abs(x.s - s) ? y : x)),
        d = Math.abs(q.s - s);
      o.position.set(p[0], h, p[1]);
      o.rotation.set(-Math.atan2(L.h(s + 3) - L.h(s - 3), 6), Math.atan2(p[2], p[3]), 0);
      o.scale.set(1, 1, d < LQ + 7 ? 1.3 : 1.06);
      o.updateMatrix();
      this.tun.setMatrixAt(n, o.matrix);
      this.tunL.setMatrixAt(n++, o.matrix);
    }
    this.tun.count = this.tunL.count = n;
    this.tun.instanceMatrix.needsUpdate = this.tunL.instanceMatrix.needsUpdate = true;
  },
};

/** Type de ces méthodes, pour que Metro les connaisse. */
export type VoiesMetro = typeof voies;
