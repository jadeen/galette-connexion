/**
 * Passer de la rue au métro sans chargement : quelles stations construire, où percer le sol, que montrer.
 */
import { marge, solDe, rep as repere } from './couloirs.js';
import { LQ, borne, TOUTES, HH } from './lignes.js';
import { PETIT } from '../../image/qualite.js';
import { TROUS, TR } from './tranchee.js';
import type { ArretMetro } from '../../commun/types.js';
import type { Metro } from './metro.js';

/** Méthodes de Metro : « this » est le métro. Elles lui sont ajoutées à la fin de metro.ts. */
export const passage = {
  // garde le voyageur dans les murs
  /** On cherche la pièce où l'on est le plus à l'intérieur ; si l'on en déborde, on est ramené au bord. */
  tient(this: Metro, station: any, voyageur: any, y: number) {
    if (station.acces) {
      const [x, z] = station.glo(voyageur.u, voyageur.v),
        altitude = y + station.q.y0;
      let piece = null,
        meilleure = -9,
        bord;
      for (const a of station.acces)
        for (const f of a.formes) {
          const k = marge(f, x, z);
          if (k > meilleure && Math.abs(solDe(f, x, z) - altitude) < 2.2) {
            meilleure = k;
            piece = f;
          }
        }
      if (meilleure >= 0.33) return;
      if (
        !(
          voyageur.v > station.vm - 0.3 &&
          Math.abs(voyageur.v) < station.V + 0.06 &&
          Math.abs(voyageur.u) < LQ + 0.3
        ) &&
        piece
      ) {
        if (piece.t) {
          const d = Math.hypot(x - piece.o[0], z - piece.o[1]) || 1,
            r = Math.min(d, piece.R - 0.34) / d;
          bord = [piece.o[0] + (x - piece.o[0]) * r, piece.o[1] + (z - piece.o[1]) * r];
        } else {
          const [l, w] = repere(piece, x, z),
            L = borne(l, piece.l0 + 0.34, piece.l1 - 0.34),
            W = borne(w, piece.w0 + 0.34, piece.w1 - 0.34);
          bord = [piece.o[0] + piece.d[0] * L + piece.d[1] * W, piece.o[1] + piece.d[1] * L - piece.d[0] * W];
        }
        [voyageur.u, voyageur.v] = station.loc(...bord);
        return;
      }
    }
    station.pousse(voyageur, y);
    station.pousse(voyageur, y);
  },

  // on garde la station où l'on est, celles que le train approche, et les stations aériennes en vue
  veille(this: Metro) {
    const joueur = this.P(),
      veut = new Set<ArretMetro>();
    if (this.st) veut.add(this.st.q);
    if (this.r)
      for (const q of this.r.L.st)
        if (Math.abs(q.s - this.r.s) < 170 || (q == this.r.prox && Math.abs(q.s - this.r.s) < 420))
          veut.add(q);
    for (const q of TOUTES)
      if (q.air && Math.hypot(q.x - joueur.x, q.z - joueur.z) < (PETIT ? 380 : 700)) veut.add(q);
    if (!this.on)
      for (const b of this.bouches)
        if (Math.hypot(b.pose.x - joueur.x, b.pose.z - joueur.z) < 75) {
          veut.add(b.s);
          const c = this.accesDe(b.s).find((a) => a.vers);
          if (c) veut.add(c.vers);
        }
    /* et la station d'en face, en correspondance */ if (this.st?.acces)
      for (const a of this.st.acces) if (a.vers) veut.add(a.vers);
    for (const [q, S] of this.bati)
      if (!veut.has(q)) {
        S.libere();
        this.bati.delete(q);
      }

    // Une seule station construite à la fois, pour ne pas faire sauter l'image.
    let n = 0;
    for (const q of veut) if (!this.bati.has(q) && !n++) this.station(q);
  },

  /** Bouche de métro dans laquelle se trouve le joueur. */
  bouche(this: Metro, joueur: any = this.P()) {
    return this.bouches.find((b) => {
      if (!b.g || Math.abs(b.pose.x - joueur.x) + Math.abs(b.pose.z - joueur.z) > 22) return false;
      this.accesDe(b.s);
      const f = b.acc.formes[0];
      return marge(f, joueur.x, joueur.z) > 0 && repere(f, joueur.x, joueur.z)[0] < b.acc.fin;
    });
  },

  // La rue, les couloirs et les quais sont un seul décor : on change seulement de façon de marcher, en haut des marches ou au milieu de la correspondance.
  seuil(this: Metro) {
    const joueur = this.P(),
      station = this.st;
    if (this.r || this.passager()) return;

    // Dans la rue : est-on en train de descendre un escalier ?
    if (!station) {
      if (joueur.velo || joueur.y > 0.7) return;
      const b = this.bouche(joueur);
      if (!b) return;
      this.st = this.station(b.s);
      this.cr = this.recule();
      this.salue = null;
      if (joueur.y <= 0) {
        joueur.y = 0;
        joueur.vy = 0;
        joueur.sol = 1;
      }
      this.peuple();
      return;
    }
    if (station.q.air) return;

    // Dans une station : est-on remonté en haut, ou passé sur l'autre ligne ?
    for (const a of station.acces) {
      if (a.b) {
        const f = a.formes[0];
        if (
          marge(f, joueur.x, joueur.z) < 0 ||
          repere(f, joueur.x, joueur.z)[0] < a.fin + 0.04 ||
          joueur.y < -0.5
        )
          continue;
        this.st = null;
        joueur.y = Math.max(0, joueur.y);
        this.recule(this.cr ?? 3);
        return;
      }
      if (
        a.vers &&
        (a.haut ? joueur.y < a.mi - 0.1 : joueur.y > a.mi + 0.1) &&
        marge(
          a.formes.reduce((m: any, f: any) =>
            marge(f, joueur.x, joueur.z) > marge(m, joueur.x, joueur.z) ? f : m,
          ),
          joueur.x,
          joueur.z,
        ) > 0
      ) {
        this.st = this.station(a.vers);
        this.salue = null;
        this.peuple();
        return;
      }
    }
    if (this.salue != station && joueur.y < station.q.y0 + HH + 0.3) {
      this.salue = station;
      this.sfx.gong();
      this.toast(
        `${station.q.n.replace(/ - /g, '-')}${station.acces.some((a: any) => a.vers) ? ', ligne ' + station.q.l.n : ''} : ${station.q.D.txt}`,
        6,
      );
    }
  },

  // ce que voit la caméra : sous terre et loin des ouvertures, la ville n'est pas dessinée
  voit(this: Metro) {
    const oeil = this.cam.position,
      joueur = this.P();
    let neons = borne((-1.5 - oeil.y) / 2.5, 0, 1),
      cachee = false;
    if (this.r) cachee = this.r.h < -7.5;
    else if (this.st && !this.st.q.air) {
      cachee = true;
      for (const a of this.st.acces)
        if (a.b) {
          if (a.b.pose.x0) {
            const d = -a.b.pose.s * (oeil.x - a.b.pose.x0);
            neons = Math.min(neons, borne((1 - d) / 7, 0, 1));
            if (d > -24 && oeil.y > -6.3) cachee = false;
          } else {
            const f = a.formes[0],
              x = f.o[0] - f.d[0] * 7,
              z = f.o[1] - f.d[1] * 7;
            if (
              oeil.y > -2 ||
              (oeil.y > -6 && (marge(f, oeil.x, oeil.z) > -0.5 || Math.hypot(oeil.x - x, oeil.z - z) < 10))
            )
              cachee = false;
          }
        }
    }
    this.cache = cachee;
    this.fond = cachee && !this.r ? 1 : neons;
    for (const S of this.bati.values())
      if (!S.q.air) {
        const v =
          this.on ||
          S.acces.some((a: any) => a.b && Math.hypot(a.b.pose.x - joueur.x, a.b.pose.z - joueur.z) < 45);
        if (S.file) {
          // les pièces partent à la carte graphique une par une, pendant qu'on est encore loin
          if (S.neuf) S.neuf.frustumCulled = true;
          const pres =
              this.st == S ||
              S.acces.some((a: any) => a.b && Math.hypot(a.b.pose.x - joueur.x, a.b.pose.z - joueur.z) < 9),
            n = pres ? S.file.length : 1;
          for (let i = 0; i < n; i++) {
            S.neuf = S.file.pop();
            if (S.neuf) {
              S.neuf.visible = true;
              S.neuf.frustumCulled = pres;
            }
          }
          if (!S.neuf || pres) S.file = S.neuf = null;
          S.g.visible = S.voies.visible = true;
          continue;
        }
        S.g.visible = v;
        S.voies.visible = v;
      }
  },

  /** Donne à la carte graphique les six trous du sol les plus proches (voir perce dans tranchee.ts). */
  percer(this: Metro) {
    const joueur = this.P(),
      trous = [];
    for (const b of this.bouches)
      if (b.g && !b.pose.x0) {
        const f = b.pose;
        trous.push([
          Math.hypot(f.x - joueur.x, f.z - joueur.z),
          f.x,
          f.z,
          Math.sin(f.yaw),
          Math.cos(f.yaw),
          1.2,
          -2.6,
          2.5,
        ]);
      }
    for (const r of this.pentes)
      trous.push([
        Math.hypot(r.o[0] + (r.d[0] * r.L) / 2 - joueur.x, r.o[1] + (r.d[1] * r.L) / 2 - joueur.z) - 25,
        r.o[0],
        r.o[1],
        ...r.d,
        r.l,
        0,
        r.L,
      ]);
    trous.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < 6; i++) {
      const t = trous[i];
      if (t) {
        TROUS.a.value[i].set(t[1], t[2], t[3], t[4]);
        TROUS.b.value[i].set(t[5], t[6], t[7], 0);
      } else TROUS.b.value[i].set(0, 0, 0, 0);
    }
  },

  /** Place d'une des deux fosses de République. */
  cherche(this: Metro, bouche: any): any {
    const s = bouche.x0 < 61 ? 1 : -1,
      x0 = TR.x[s > 0 ? 0 : 1];
    return { x: x0 - s * (TR.L - 2.5), z: TR.z + TR.ax, yaw: (-s * Math.PI) / 2, x0, s };
  },
};

/** Type de ces méthodes, pour que Metro les connaisse. */
export type PassageMetro = typeof passage;
