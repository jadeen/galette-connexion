/**
 * Le réseau des rues, et la recherche du chemin le plus court d'un carrefour à un autre.
 */
import type { Graphe, Point, Noeud } from '../commun/types.js';
import type { Ville } from './ville.js';

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const chemins = {
  /**
   * Fabrique les deux réseaux où l'on cherche un chemin : celui des voitures et celui des piétons.
   * Deux rues qui partagent un point y partagent un croisement ; on ne garde que la partie reliée au centre.
   */
  graphs(this: Ville) {
    const id = (p: number[]) => Math.round(p[0] * 10) * 262144 + Math.round(p[1] * 10),
      drive = /ary|resid|living|unclass/,
      mkG = () => ({ n: new Map() });
    this.car = mkG();
    this.ped = mkG();
    const add = (g: Graphe, i: any, p: Point): Noeud => {
      if (!g.n.has(i)) g.n.set(i, { x: p[0], z: p[1], e: [] });
      return g.n.get(i);
    };
    for (const r of this.D.roads) {
      const D = drive.test(r.k) && !r.x,
        W = !/ary$|_link|cycle|busway/.test(r.k) && !r.x;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1],
          b = r.pts[i],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 0.01) continue;
        if (D) {
          const A = add(this.car, id(a), a),
            B = add(this.car, id(b), b);
          const o = r.o || 0;
          A.e.push({ t: B, l, r, ok: o >= 0 });
          B.e.push({ t: A, l, r, ok: o <= 0 });
        }
        if (W) {
          const A = add(this.ped, id(a), a),
            B = add(this.ped, id(b), b);
          A.e.push({ t: B, l, r, ok: true });
          B.e.push({ t: A, l, r, ok: true });
        }
      }
    }
    for (const g of [this.car, this.ped]) {
      // garde la plus grande composante
      let best: any[] = [];
      const seen = new Set();
      for (const s of g.n.values()) {
        if (seen.has(s)) continue;
        const c = [s];
        seen.add(s);
        for (let i = 0; i < c.length; i++)
          for (const e of c[i].e)
            if (!seen.has(e.t)) {
              seen.add(e.t);
              c.push(e.t);
            }
        if (c.length > best.length) best = c;
      }
      g.list = best;
      g.n = null;
    }
  },

  // carrefours à une distance donnée, tirés au sort
  /**
   * Tire au sort un croisement situé entre a et b mètres du point. Sert à faire naître voitures et passants.
   */
  carrefour(this: Ville, graphe: Graphe, x: number, z: number, mini: number, maxi: number): Noeud {
    const S = 64;
    if (!graphe.cases) {
      graphe.cases = new Map();
      for (const n of graphe.list) {
        const k = Math.floor(n.x / S) * 10007 + Math.floor(n.z / S);
        if (!graphe.cases.has(k)) graphe.cases.set(k, []);
        graphe.cases.get(k).push(n);
      }
    }
    for (let i = 0; i < 30; i++) {
      const t = Math.random() * 6.2832,
        d = Math.sqrt(mini * mini + Math.random() * (maxi * maxi - mini * mini)),
        l = graphe.cases.get(
          Math.floor((x + Math.cos(t) * d) / S) * 10007 + Math.floor((z + Math.sin(t) * d) / S),
        );
      if (!l) continue;
      const n = l[(Math.random() * l.length) | 0],
        e = Math.hypot(n.x - x, n.z - z);
      if (e > mini && e < maxi && n.e.some((e) => e.ok)) return n;
    }
    return null;
  },

  /** Croisement le plus proche du point. */
  nearest(this: Ville, graphe: Graphe, x: number, z: number): Noeud {
    let b = null,
      d = 1e9;
    for (const n of graphe.list) {
      const q = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (q < d) {
        d = q;
        b = n;
      }
    }
    return b;
  },

  /**
   * Plus court chemin entre deux points, par la méthode A* (« A étoile ») : on explore d'abord les
   * croisements dont la distance déjà faite, plus la distance à vol d'oiseau restante, est la plus petite.
   * Renvoie la liste des points à suivre, ou null.
   */
  route(
    this: Ville,
    graphe: Graphe,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    sensUnique: boolean = false,
  ): any {
    const a = this.nearest(graphe, x1, z1),
      t = this.nearest(graphe, x0, z0),
      dist = new Map([[a, 0]]),
      prev = new Map(),
      heap = [[0, a]]; // recherche A* depuis l'arrivée
    /** Tas : range un croisement de sorte que le plus prometteur soit toujours en tête. */
    const pushH = (v: any) => {
        heap.push(v);
        let i = heap.length - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      /** Tas : retire le croisement le plus prometteur. */
      pop = () => {
        const r = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          let i = 0;
          for (;;) {
            let c = 2 * i + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[i][0] <= heap[c][0]) break;
            [heap[c], heap[i]] = [heap[i], heap[c]];
            i = c;
          }
        }
        return r;
      };
    const done = new Set();
    while (heap.length) {
      const [, n] = pop() as [number, Noeud];
      if (done.has(n)) continue;
      done.add(n);
      if (n == t) break;
      for (const e of n.e) {
        const d = dist.get(n) + e.l;
        if (d < (dist.get(e.t) ?? 1e9)) {
          dist.set(e.t, d);
          prev.set(e.t, n);
          pushH([d + Math.hypot(e.t.x - t.x, e.t.z - t.z), e.t]);
        }
      }
    }
    const o = [];
    let n = t;
    while (n) {
      o.push([n.x, n.z]);
      n = prev.get(n);
    }
    return o;
  },
};

/** Type de ces méthodes, pour que Ville les connaisse. */
export type CheminsVille = typeof chemins;
