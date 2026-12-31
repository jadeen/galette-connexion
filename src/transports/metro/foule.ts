/**
 * Les voyageurs qui attendent, montent et descendent.
 */
import { PETIT } from '../../image/qualite.js';
import { HH, tourMin } from './lignes.js';
import type { Metro } from './metro.js';

/** Méthodes de Metro : « this » est le métro. Elles lui sont ajoutées à la fin de metro.ts. */
export const foule = {
  // ---------- voyageurs ----------
  peuple(this: Metro) {
    const S = this.st;
    if (!S || S.q.air) return;
    const N = PETIT ? 4 : 9,
      ser = (this.rames || []).some((r) => r.L == S.q.l);
    void N;
    this.gens.forEach((g, i) => {
      g.on = ser;
      g.S = S;
      this.place(g, i);
    });
  },

  // les voyageurs sont créés un par un, bien avant qu'on descende
  recrute(this: Metro, dt: number) {
    if (this.gens.length >= (PETIT ? 4 : 9) || (this.tr = (this.tr ?? 1) - dt) > 0) return;
    this.tr = 0.7;
    const g: any = { p: this.passant(this.gens.length * 11 + 4) };
    g.p.m.visible = false;
    g.on = 0;
    this.gens.push(g);
    if (this.st && !this.st.q.air) {
      g.on = 1;
      g.S = this.st;
      this.place(g, this.gens.length - 1);
    }
  },

  /** Installe un voyageur sur un quai. */
  place(this: Metro, voyageur: any, rang: number) {
    const S = this.st;
    voyageur.c = S.cotes[rang % S.cotes.length];
    voyageur.u = ((rang * 7.3) % 40) - 20;
    voyageur.v = voyageur.c * (S.E + 1.2 + ((rang * 0.77) % 1.6));
    if (Math.abs(voyageur.u) < 19 && Math.abs(voyageur.u) > 9 && Math.abs(voyageur.v) > S.V - 2.6)
      voyageur.v = voyageur.c * (S.E + 1.3);
    if (S.piliers?.some((p: number[]) => Math.abs(p[0] - voyageur.u) < 0.9 && p[1] * voyageur.v > 0))
      voyageur.v = voyageur.c * (S.E + 1.2);
    voyageur.y = 0;
    voyageur.p.yaw = Math.random() * 6;
    voyageur.but = null;
    voyageur.p.mode = 'walk';
  },

  /** Fait vivre les voyageurs : attendre, monter, descendre, s'asseoir. */
  foule(this: Metro, dt: number) {
    const station = this.st,
      joueur = this.P();
    if (this.r) {
      const r = this.r;
      this.gens.forEach((g, i) => {
        const v = g.p.m;
        v.visible = i < 4 && !r.fin;
        if (!v.visible) return;
        const T = r.L.T,
          Pt = T.P,
          a = (i % 2 ? 1 : -1) * (T.Lc / 2 + (i < 2 ? (Pt[1] + Pt[2]) / 2 : (Pt[0] + Pt[1]) / 2)),
          w = (i % 4 < 2 ? 1 : -1) * (T.W / 2 - 0.34),
          m = this.monde(r, a, w);
        Object.assign(g.p, {
          x: m[0],
          z: m[1],
          y: r.L.h(r.s + a) - 0.06,
          v: 0,
          mode: 'sit',
          yaw: Math.atan2(m[2][2], m[2][3]) + (w > 0 ? Math.PI / 2 : -Math.PI / 2),
        });
        g.p.net(2);
        g.p.pose(dt);
      });
      this.enRame = 1;
      return;
    }
    if (this.enRame && station) {
      this.enRame = 0;
      this.peuple();
    }
    if (!station || station.q.air) {
      for (const g of this.gens) g.p.m.visible = false;
      return;
    }
    this.gens.forEach((g, i) => {
      animeVoyageur({ metro: this, g, dt, i, station, joueur });
    });
  },
};

/** Ce que les étapes de foule se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageFoule {
  metro?: Metro;
  g?: any;
  dt?: number;
  i?: number;
  station?: any;
  joueur?: any;
}

/** Un voyageur : il attend, marche vers son but, monte ou s’en va. */
function animeVoyageur({ metro, g, dt, i, station, joueur }: PartageFoule) {
  const p = g.p;
  p.m.visible = !!g.on && !g.cache;
  if (!g.on) return;
  if (g.cache) {
    if ((g.cache -= dt) <= 0) {
      g.cache = 0;
      metro.place(g, i);
      const k = station.sorties.length ? station.sorties[i % station.sorties.length] : null,
        W = station.V - 1.2,
        c = g.c;
      if (k && k.s == c) {
        const H = k.acc.chemin.map((p: any) => station.loc(...p)),
          a = station.loc(joueur.x, joueur.z);
        if (Math.hypot(a[0] - H[1][0], a[1] - H[1][1]) < 14) {
          g.cache = 2;
          return;
        }
        const f = [g.u, g.v];
        [g.u, g.v] = H[1];
        g.y = metro.solSous(station, g.u, g.v, HH + 1) ?? HH;
        g.but = [...H.slice(2), [10, c * W], [18.8, c * W], [19.4, c * (station.E + 1.5)], f];
      }
    }
    return;
  }
  const r = (metro.rames || []).find(
    (r) => r.L == station.q.l && r.arr == station.q.i && r.cote == g.c && r.o > 0.7 && !r.fin,
  );
  if (r && !g.but && Math.abs(g.y) < 0.1 && i % 3) {
    const d = station.P.reduce((a: number, b: number) => (Math.abs(b - g.u) < Math.abs(a - g.u) ? b : a));
    if (Math.abs(d - g.u) < 7) {
      g.but = [
        [d, g.c * (station.E + 0.9)],
        [d, g.c * (station.E - 0.9)],
      ];
      g.monte = 1;
    }
  }
  if (g.monte && !station.o[g.c]) {
    g.monte = 0;
    g.but = null;
    if (Math.abs(g.v) < station.E + 0.3) g.v = g.c * (station.E + 1);
  }
  if (g.but) {
    const n = g.but[0],
      du = n[0] - g.u,
      dv = n[1] - g.v,
      d = Math.hypot(du, dv),
      v = 1.5;
    if (d < 0.15) {
      g.but.shift();
      if (!g.but.length) {
        g.but = null;
        if (g.monte) {
          g.monte = 0;
          g.cache = 14 + i * 3;
        }
      }
    } else {
      g.u += (du / d) * Math.min(d, v * dt);
      g.v += (dv / d) * Math.min(d, v * dt);
      p.v = v;
      const y = metro.solSous(station, g.u, g.v, g.y + 0.3);
      if (y !== null) g.y = y;
      const [x, z] = station.glo(g.u, g.v);
      p.yaw += tourMin(Math.atan2(x - p.x, z - p.z) - p.yaw) * Math.min(1, dt * 7);
    }
  } else p.v = 0;
  const [x, z] = station.glo(g.u, g.v);
  p.x = x;
  p.z = z;
  p.y = g.y + station.q.y0;
  const D = Math.hypot(x - joueur.x, z - joueur.z);
  p.vise = D < 3 ? joueur : null;
  if (D < 0.6 && D > 0.01 && Math.abs(joueur.y - p.y) < 1) {
    joueur.x += ((joueur.x - x) / D) * (0.6 - D);
    joueur.z += ((joueur.z - z) / D) * (0.6 - D);
  }
  p.net(D);
  if (D < 45) p.pose(dt);
}

/** Type de ces méthodes, pour que Metro les connaisse. */
export type FouleMetro = typeof foule;
