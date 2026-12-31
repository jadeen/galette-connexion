/**
 * Le joueur dans le métro : marcher, monter dans une rame, descendre, et la caméra sous terre.
 */
import { tourMin, HV, LQ, borne, TOUTES, entre } from './lignes.js';
import { p0 } from './metro.js';
import type { Metro } from './metro.js';

/** Méthodes de Metro : « this » est le métro. Elles lui sont ajoutées à la fin de metro.ts. */
export const voyageur = {
  // ---------- déplacements ----------
  /**
   * Déplace le joueur dans une station. touches : touches ; doigt : manette tactile ; camCap : cap de la caméra.
   */
  marche(this: Metro, dt: number, touches: any, doigt: any, camCap: number) {
    const joueur = this.P(),
      station = this.st,
      train = this.r;
    let fx =
        (touches.KeyW || touches.ArrowUp ? 1 : 0) - (touches.KeyS || touches.ArrowDown ? 1 : 0) + doigt.y,
      sx =
        (touches.KeyA || touches.ArrowLeft ? 1 : 0) - (touches.KeyD || touches.ArrowRight ? 1 : 0) + doigt.x;
    const force = Math.min(1, Math.hypot(fx, sx)),
      court = (touches.ShiftLeft || touches.ShiftRight || Math.hypot(doigt.x, doigt.y) > 0.93) && !train,
      voulue = force ? (court ? 6 : 2.4 * Math.max(0.45, force)) : 0;
    joueur.v += (voulue - joueur.v) * Math.min(1, dt * (force ? 8 : 12));
    if (force) joueur.yaw += tourMin(camCap + Math.atan2(sx, fx) - joueur.yaw) * Math.min(1, dt * 11);
    const mx = Math.sin(joueur.yaw) * joueur.v * dt,
      mz = Math.cos(joueur.yaw) * joueur.v * dt;
    joueur.mode = 'walk';
    if (train) return this.abord(dt, mx, mz);
    if (!station) return;
    let [u, v] = station.loc(joueur.x + mx, joueur.z + mz);
    const base = station.q.y0,
      y = joueur.y - base,
      o = { u, v };
    this.tient(station, o, y);
    if (touches.Space && joueur.sol) {
      joueur.vy = 4.6;
      joueur.sol = 0;
    }
    if (this.bonS != station) {
      this.bonS = station;
      this.bon = null;
    }
    let sol = this.solSous(station, o.u, o.v, y);
    if (sol === null) {
      [o.u, o.v] = this.bon || [0, station.E + 2];
      sol = this.solSous(station, o.u, o.v, y) ?? 0;
    } else this.bon = [o.u, o.v];
    if (station.mecanique) {
      o.u += (station.q.air ? 1 : 1) * 0.55 * dt * (station.q.air ? 1 : 1);
    } // l'escalier mécanique monte tout seul
    joueur.vy = (joueur.vy || 0) - 14 * dt;
    let ny = y + joueur.vy * dt;
    if (ny <= sol || (joueur.sol && ny - sol < 0.5)) {
      ny = sol;
      joueur.vy = 0;
      joueur.sol = 1;
    } else joueur.sol = 0;
    if (!joueur.sol && ny - sol > 0.1) joueur.mode = 'air';
    joueur.y = ny + base;
    [joueur.x, joueur.z] = station.glo(o.u, o.v);
    // monter à bord
    if (ny > -0.4 && ny < 1)
      for (const q of this.rames || [])
        if (
          q.L == station.q.l &&
          q.arr == station.q.i &&
          q.o > 0.6 &&
          q.cote * o.v < station.E - 0.02 &&
          q.cote * o.v > 0
        ) {
          this.r = q;
          this.st = null;
          this.a = o.u;
          this.w = o.v - q.v;
          this.prec = station.q;
          this.dit = null;
          this.sfx.blip();
          if (q.fin) this.toast('Terminus : cette rame ne prend plus de voyageurs.');
          else this.toast(`Ligne ${q.L.n}, direction ${q.L.st[q.p?.mt?.I.at(-1) ?? q.q.p.mt.I.at(-1)].n}`);
          return;
        }
    if (station.q.air && ny < -HV + 0.1 && (Math.abs(o.u) > LQ + 1 || Math.abs(o.v) > station.V + 0.6)) {
      this.st = null;
      joueur.y = 0;
    }
  },

  /**
   * Déplace le joueur dans une rame. Il a sa place dans le train (a, w), et c'est le train qui l'emporte.
   */
  abord(this: Metro, dt: number, mx: number, mz: number) {
    const train = this.r,
      joueur = this.P(),
      p = train.L.axe(train.s + this.a),
      T = train.L.T,
      W = T.W / 2;
    if (!this.rames.includes(train)) return this.debarque(train);
    if (train.fin && train.reste > 10.5 && train.o > 0.6) {
      const T = train.L.T,
        Q = [-1, 1]
          .flatMap((k) => T.P.map((q: number) => k * (T.Lc / 2 + q)))
          .reduce((x, y) => (Math.abs(y - this.a) < Math.abs(x - this.a) ? y : x)),
        da = borne(Q - this.a, -2.6 * dt, 2.6 * dt),
        dw = Math.abs(Q - this.a) < 0.3 ? train.cote * 2.2 * dt : 0;
      mx = p0(train)[0] * da - p0(train)[1] * dw;
      mz = p0(train)[1] * da + p0(train)[0] * dw;
    }
    /* au terminus, on descend avec tout le monde */ let a = this.a + mx * p[2] + mz * p[3],
      w = this.w + mx * -p[3] + mz * p[2];
    const Pt = [-1, 1].flatMap((k) => T.P.map((q: number) => k * (T.Lc / 2 + q))),
      porte = Pt.find((q) => Math.abs(a - q) < 0.5),
      c = train.cote,
      ouvert = train.o > 0.6 && porte !== undefined;
    const large = Pt.some((q) => Math.abs(a - q) < 0.85) ? W - 0.3 : W - 0.62;
    if (!T.ouvert && Math.abs(a) < 0.35 && this.a) a = Math.sign(this.a) * 0.35;
    a = borne(a, -T.Lc + 0.45, T.Lc - 0.45);
    w = borne(w, c < 0 && ouvert ? -9 : -large, c > 0 && ouvert ? 9 : large);
    if (Math.abs(w) > W - 0.3) a = borne(a, porte - 0.45, porte + 0.45);
    this.a = a;
    this.w = w;
    const g = this.monde(train, a, w);
    joueur.x = g[0];
    joueur.z = g[1];
    joueur.y = train.L.h(train.s + a);
    const cap = Math.atan2(p[2], p[3]);
    if (this.cap !== undefined && train == this.capR) {
      const d = tourMin(cap - this.cap);
      joueur.yaw += d;
      this.tourne(d);
    }
    this.cap = cap;
    this.capR = train;
    if (train.arr >= 0 && c * w > W + 0.28) {
      this.st = this.station(train.L.st[train.arr]);
      this.r = null;
      this.salue = this.st;
      return;
    }
    // annonces
    if (train.arr >= 0) {
      if (this.dit != 'A' + train.arr) {
        this.dit = 'A' + train.arr;
        this.prec = train.L.st[train.arr];
      }
      if (train.fin && this.dit2 != train) {
        this.dit2 = train;
        this.say('Terminus. Tout le monde descend.', 1.1);
        this.toast('Terminus, tout le monde descend.', 5);
      }
      if (train.fin && train.o < 0.1 && train.vit > 0.3) this.debarque(train);
    } else if (train.prox) {
      const d = Math.abs(train.prox.s - train.s),
        n = train.prox.n.replace(/ - .*/, '').replace('J.F.', 'John Fitzgerald');
      if (d > 190 && this.dit != 'P' + train.prox.i) {
        this.dit = 'P' + train.prox.i;
        this.sfx.gong();
        this.say('Prochaine station, ' + n + '.', 1.1);
        this.toast('Prochaine station : ' + train.prox.n.replace(/ - /g, '-'));
      } else if (d < 120 && this.dit != 'B' + train.prox.i) {
        this.dit = 'B' + train.prox.i;
        this.say(n + '.', 1.1);
        const au = TOUTES.find((o) => o.n == train.prox.n && o.l != train.L);
        if (au) this.toast(`${train.prox.n} : correspondance ligne ${au.l.n}`);
      }
    }
  },

  /** Dépose le joueur sur le quai. */
  debarque(this: Metro, train: any) {
    const q = train.arr >= 0 ? train.L.st[train.arr] : this.prec || train.L.st[0],
      S = this.station(q),
      P = this.P(),
      c = S.cotes.includes(train.cote) ? train.cote : 1;
    [P.x, P.z] = S.glo(4, c * (S.E + 2));
    this.st = this.salue = S;
    this.r = null;
    P.y = q.y0;
    P.v = 0;
  },

  /**
   * Caméra du métro : elle recule tant que le chemin est vide, et passe à hauteur d'yeux si la place manque.
   */
  camera(this: Metro, cam: any, camCap: number, camPente: number, camRecul: number, hauteur: number = 1.3) {
    const joueur = this.P(),
      train = this.r,
      bx = -Math.sin(camCap) * Math.cos(camPente),
      bz = -Math.cos(camCap) * Math.cos(camPente),
      by = Math.sin(camPente);
    this.lim = entre(this.t0 ? (this.lim ?? camRecul) : camRecul, 4.6, 0.06);
    this.t0 = 1;
    let recul = train ? 2.6 : Math.min(camRecul, this.lim);
    if (train) {
      const p = train.L.axe(train.s + this.a),
        T = train.L.T,
        da = bx * p[2] + bz * p[3],
        dw = bx * -p[3] + bz * p[2],
        sortie = (ou: number, pas: number, bord: number): number =>
          pas > 1e-4 ? (bord - ou) / pas : pas < -1e-4 ? (-bord - ou) / pas : 9;
      recul = Math.max(
        0.05,
        Math.min(
          recul,
          sortie(this.w, dw, T.W / 2 - 0.16),
          sortie(this.a, da, T.Lc - 0.25),
          by > 0 ? (2.05 - hauteur) / by : 9,
          by < 0 ? (0.35 - hauteur) / by : 9,
        ),
      );
      if (!T.ouvert) {
        const m = -this.a / (da || 1e-6);
        if (m > 0) recul = Math.min(recul, Math.max(0.05, m - 0.15));
      }
    } else if (this.st) {
      const S = this.st,
        q = S.q,
        [u, v] = S.loc(joueur.x, joueur.z),
        y = joueur.y - q.y0 + hauteur;
      recul = Math.min(recul, S.rayon([u, v, y], [bx * q.tx + bz * q.tz, bx * -q.tz + bz * q.tx, by], recul));
      if (S.acces) {
        const F = S.acces,
          vide = (x: number, Y: number, z: number): boolean => {
            const [a, b] = S.loc(x, z);
            return (
              (Math.abs(a) < LQ && b > S.vm && Math.abs(b) < S.V + 0.02 && Y < S.q.y0 + S.HC) ||
              F.some((f: any) => f.vide(x, Y, z))
            );
          };
        for (let t = 0.25; t < recul + 0.12; t += 0.08)
          if (!vide(joueur.x + bx * t, joueur.y + hauteur + by * t, joueur.z + bz * t)) {
            recul = t - 0.06;
            break;
          }
      }
      recul = Math.max(0.2, recul - 0.12);
    }
    this.cr = recul < (this.cr ?? recul) ? recul : entre(this.cr ?? recul, recul, 0.12);
    cam.position.set(
      joueur.x + bx * this.cr,
      joueur.y + hauteur + by * this.cr + 0.1,
      joueur.z + bz * this.cr,
    );
    cam.lookAt(joueur.x, joueur.y + hauteur + 0.1, joueur.z);
    this.recule(this.cr);
    if (this.cr < 0.8) {
      cam.position.set(joueur.x, joueur.y + 1.42, joueur.z);
      cam.lookAt(joueur.x - bx, joueur.y + 1.42 - by, joueur.z - bz);
    }
    joueur.m.visible = this.cr > 0.8;
    for (const g of this.gens)
      if (g.p.m.visible && Math.hypot(g.p.x - cam.position.x, g.p.z - cam.position.z) < 0.85)
        g.p.m.visible = false;
  },
};

/** Type de ces méthodes, pour que Metro les connaisse. */
export type VoyageurMetro = typeof voyageur;
