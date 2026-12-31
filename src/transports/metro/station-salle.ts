/**
 * Le haut d'une station : la salle des billets, et la gare aérienne des stations en viaduc.
 */
import * as THREE from 'three';
import { LQ, HH, entre, VOIE, HV } from './lignes.js';
import { carrelage } from './station.js';
import { panneau, rond, matiere } from './catalogue.js';
import { colorie } from './formes.js';
import type { Lot } from './formes.js';
import type { Paire, LigneMetro } from '../../commun/types.js';
import type { Station } from './station.js';
import type { ArretMetro } from '../../commun/types.js';

/** Méthodes de Station : « this » est la station. Elles lui sont ajoutées à la fin de station.ts. */
export const salles = {
  // ---------- République : la salle des billets couvre toute la station, les escaliers des quais s'ouvrent dans son sol ----------
  salle(this: Station, lot: Lot, decor: any, bordQuai: number, muraille: number, dalle: any, plein: any) {
    const HC = this.HC,
      q = this.q,
      T = muraille - 2.3,
      gris = '#8b9096',
      L = q.l,
      dir = (s: number) => (s > 0 ? L.st.at(-1).n : 'Kennedy');
    dalle(-10, 10, -muraille, muraille);
    for (const k of [-1, 1]) {
      const r = (a: number, b: number): Paire => (k > 0 ? [a, b] : [-b, -a]);
      dalle(...r(10, 18.6), -T, T);
      dalle(...r(18.6, LQ), -muraille, muraille);
    }
    const metal = carrelage('#bdb8ae');
    lot.sol(metal, -LQ, LQ, -T, T, HH - 0.37, 1);
    for (const s of [-1, 1])
      for (const [a, b] of [
        [-LQ, -18.6],
        [-10, 10],
        [18.6, LQ],
      ])
        lot.sol(metal, a, b, s > 0 ? T : -muraille, s > 0 ? muraille : -T, HH - 0.37, 1);
    // garde-corps d'inox à barreaudage serré
    const barre = (u0: number, v0: number, u1: number, v1: number) => {
      const l = Math.hypot(u1 - u0, v1 - v0),
        n = Math.round(l / 0.16);
      for (let i = 0; i <= n; i++) {
        const u = entre(u0, u1, i / n),
          v = entre(v0, v1, i / n),
          g = i % 9 == 0 || i == n,
          e = g ? 0.035 : 0.009;
        lot.b(u - e, u + e, v - e, v + e, HH + (g ? 0 : 0.12), HH + (g ? 1.02 : 0.82), gris, lot.l);
      }
      const o = 0.035,
        m = [Math.min(u0, u1) - o, Math.max(u0, u1) + o, Math.min(v0, v1) - o, Math.max(v0, v1) + o];
      lot
        .b(...(m as [number, number, number, number]), HH + 1, HH + 1.07, '#d9dde0', lot.l, 1)
        .b(...(m as [number, number, number, number]), HH + 0.8, HH + 0.83, gris, lot.l)
        .b(...(m as [number, number, number, number]), HH + 0.1, HH + 0.13, gris, lot.l);
      plein(...m, HH - 0.3, HH + 1.1);
    };
    const blanc = carrelage('#f3f1ea');
    this.piliers = [];
    for (const s of [-1, 1]) {
      coteDeSalle({ station: this, s, L, dir, barre, T, muraille, lot, blanc, bordQuai, HC, plein });
    }
    plafondEtBilletterie({ station: this, lot, muraille, HC, plein, q });
  },

  dessus(this: Station, lot: Lot, decor: any, ligne: LigneMetro, bordQuai: number, muraille: number) {
    // station aérienne : piles, tablier, auvent ; la salle est la rue elle-même
    lot.b(-LQ, LQ, -bordQuai, bordQuai, -1.45, -1.05, '#a7a49e');
    for (const s of [-1, 1])
      for (const v of [s * VOIE - 0.75, s * VOIE + 0.55]) lot.b(-LQ, LQ, v, v + 0.2, -1.05, -0.92, '#8f8b84');
    for (const u of [-24, -8, 8, 24]) {
      lot.b(u - 0.5, u + 0.5, -muraille + 0.6, muraille - 0.6, -1.95, -1.4, '#b7b3ab');
      for (const s of [-1, 1]) {
        lot.cyl(u, s * 4.6, -HV, -1.9, 0.5, '#bdb9b1', lot.p, 20);
        this.plein(u - 0.5, u + 0.5, s * 4.6 - 0.5, s * 4.6 + 0.5, -HV, -1.9);
      }
    }
    this.plein(-LQ, LQ, -muraille + 2.3, muraille - 2.3, -1.4, -0.55);
    for (const s of [-1, 1])
      this.plein(
        -9.9,
        9.9,
        s > 0 ? muraille - 2.3 : -muraille,
        s > 0 ? muraille : -muraille + 2.3,
        -1.4,
        -0.55,
      );
    this.plein(-LQ - 0.1, -LQ + 0.1, -muraille, muraille, -0.4, 3);
    this.plein(LQ - 0.1, LQ + 0.1, -muraille, muraille, -0.4, 3);
    const mv = matiere(decor.mur, decor.c),
      Y = 3.6;
    for (const s of [-1, 1]) {
      const r = (a: number, b: number): Paire => (s > 0 ? [a, b] : [-b, -a]);
      if (decor.bloc || decor.cocon) lot.mur(mv, -LQ, s * muraille, LQ, s * muraille, -0.6, 1);
      else
        lot.b(-LQ, LQ, ...r(muraille, muraille + 0.06), -0.5, 1, decor.boite ? '#8fb9c6' : '#cfd6d8', lot.l);
      lot.b(-LQ, LQ, ...r(muraille, muraille + 0.04), 1, 2.7, '#fff', lot.v);
      for (let u = -LQ; u <= LQ; u += 4.5)
        lot.b(u - 0.06, u + 0.06, ...r(muraille - 0.02, muraille + 0.14), -0.5, Y, '#8d9399', lot.l);
      for (const u of [-LQ, LQ]) lot.b(u - 0.03, u + 0.03, ...r(bordQuai, muraille), 0, 2.6, '#fff', lot.v);
    }
    if (decor.papillon)
      for (const s of [-1, 1])
        for (let k = 0; k < 8; k++) {
          const a = bordQuai - 0.6 + k * 0.85,
            y = 3.3 + (k / 8) ** 1.6 * 1.7;
          lot.b(
            -LQ - 2,
            LQ + 2,
            s > 0 ? a : -a - 0.9,
            s > 0 ? a + 0.9 : -a,
            y,
            y + 0.1,
            k % 2 ? '#eef2f4' : '#e3e8ea',
            lot.l,
          );
        }
    else if (decor.cocon)
      for (let k = 0; k < 19; k++) {
        const u = -LQ - 2 + k * 3.2,
          R = muraille + 1.6 + Math.sin((k / 18) * Math.PI) * 1.8,
          g = new THREE.TorusGeometry(R, 0.16, 6, 40, Math.PI * 1.24)
            .rotateZ(-Math.PI * 0.12)
            .rotateY(k % 2 ? 0.12 : -0.12)
            .scale(1, 0.72, 1)
            .translate(0, 0.4, u);
        lot.l.push(colorie(g, k % 2 ? '#dfe3e2' : '#c2c9c9'));
      }
    else {
      lot.b(
        -LQ - 1,
        LQ + 1,
        -muraille - 0.6,
        muraille + 0.6,
        Y,
        Y + 0.28,
        decor.bloc ? '#c3beb4' : decor.boite ? '#dfe8ea' : '#e6e8e8',
        lot.l,
      );
      if (decor.haut == 'bois')
        for (let i = 0; i < 26; i++)
          lot.b(
            -LQ,
            LQ,
            -muraille + (i * muraille) / 13,
            -muraille + (i * muraille) / 13 + 0.3,
            Y - 0.12,
            Y,
            i % 2 ? '#c98f55' : '#dba66b',
          );
      if (decor.bloc)
        for (const s of [-1, 1])
          lot.mur(mv, -LQ - 1, s * (muraille + 0.6), LQ + 1, s * (muraille + 0.6), 2.7, 6);
    }
    equipementsDuViaduc({ station: this, lot, bordQuai, muraille, ligne, Y, decor });
  },
};

/** Ce que les étapes de dessus se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageDessus {
  station?: Station;
  lot?: Lot;
  bordQuai?: number;
  muraille?: number;
  ligne?: LigneMetro;
  Y?: 3.6;
  decor?: any;
}

/** Les équipements des quais en plein air, et le nom de la station. */
function equipementsDuViaduc({ station, lot, bordQuai, muraille, ligne, Y, decor }: PartageDessus) {
  for (const s of [-1, 1])
    for (let u = -22; u <= 22; u += 8.8)
      lot.b(
        u - 1.5,
        u + 1.5,
        s * (bordQuai + 2.2) - 0.06,
        s * (bordQuai + 2.2) + 0.06,
        3.2,
        3.26,
        '#fff1d8',
        lot.e,
      );
  for (const s of [-1, 1])
    for (const k of [-1, 1]) {
      const u = k * 19.6,
        v = s * (muraille - 1.2);
      lot.b(u - 0.1, u + 0.1, v - 0.16, v + 0.16, -HV, -HV + 1.1, '#e9ecee', lot.l, 1);
    }
  const nom = panneau(1024, 200, ligne.c, [
    [station.q.n.replace(/ - /g, ' – '), 92, '#fff', 104, 512, 'center', 800],
  ]);
  station.jette.push(nom);
  for (const s of [-1, 1])
    lot.pan(
      nom.m,
      7,
      1.37,
      0,
      s * (muraille + 0.72),
      Y + (decor.papillon ? -2.3 : 0.9),
      s > 0 ? -Math.PI / 2 : Math.PI / 2,
    );
}

/** Ce que les étapes de salle se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageSalle {
  station?: Station;
  s?: number;
  L?: LigneMetro;
  dir?: (s: number) => string;
  barre?: (u0: number, v0: number, u1: number, v1: number) => void;
  T?: number;
  muraille?: number;
  lot?: Lot;
  blanc?: any;
  bordQuai?: number;
  HC?: number;
  plein?: any;
  q?: ArretMetro;
}

/** Un côté de la salle : garde-corps, piliers, éclairage, plans et portes de service. */
function coteDeSalle({
  station,
  s,
  L,
  dir,
  barre,
  T,
  muraille,
  lot,
  blanc,
  bordQuai,
  HC,
  plein,
}: PartageSalle) {
  const r = (a: number, b: number): Paire => (s > 0 ? [a, b] : [-b, -a]),
    /** Panneau jaune de direction. */
    jaune = (w: number, h: number, x: any, sup?: any) => {
      const e = panneau(
        (w * 200) | 0,
        (h * 200) | 0,
        '#ffd23f',
        [[x, h * 118, '#1d1d1f', h * 104, w * 100 + h * 95, 'center', 800, w * 200 - h * 230]],
        {
          apres: (g: any) => {
            rond(g, h * 95, h * 100, h * 62, '#1f3a8a', 'm');
            rond(g, h * 225, h * 100, h * 62, L.c, 'a');
            sup?.(g);
          },
        },
      );
      station.jette.push(e);
      return e.m;
    };
  const haut = jaune(2.2, 0.36, '↓ ' + dir(s)),
    porte = jaune(1.7, 0.3, dir(s));
  for (const k of [-1, 1]) {
    barre(k * 10, s * T, k * 18.6, s * T);
    barre(k * 18.6, s * T, k * 18.6, s * (muraille - 0.05));
    lot.mur(
      blanc,
      k > 0 ? 9.4 : -18.6,
      s * (muraille - 0.04),
      k > 0 ? 18.6 : -9.4,
      s * (muraille - 0.04),
      0,
      HH,
    );
    lot.b(k * 18.6 - 0.06, k * 18.6 + 0.06, ...r(T, muraille), HH - 0.75, HH, '#e9e6de');
    lot.pan(haut, 2.1, 0.36, k * 18.52, s * (muraille - 1.1), HH - 0.3, k > 0 ? Math.PI : 0);
  }
  for (const p of station.P)
    lot.pan(porte, 1.5, 0.27, p, s * (bordQuai + 0.16), 2.62, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  // gros piliers ronds de béton, du quai au plafond de la salle
  for (const u of [-22.8, -10.6, -4.6, 4.6, 10.6, 22.8]) {
    const v = s * (bordQuai + 2.5);
    lot
      .cyl(u, v, 0, HH - 0.36, 0.4, '#a59c8e', lot.p, 22)
      .cyl(u, v, 0.02, 0.24, 0.425, '#c9cdd0', lot.l, 22)
      .cyl(u, v, HH, HC, 0.4, '#aaa294', lot.p, 22)
      .cyl(u, v, HH + 0.02, HH + 0.2, 0.425, '#c9cdd0', lot.l, 22);
    plein(u - 0.36, u + 0.36, v - 0.36, v + 0.36, 0, HC);
    station.piliers.push([u, v]);
  }
  for (let i = 0; i < 19; i++)
    for (const v of [bordQuai + 1.15, muraille - 2.75]) {
      const u = -25.2 + i * 2.8;
      lot.b(u - 0.75, u + 0.75, ...r(v - 0.09, v + 0.09), HH - 0.42, HH - 0.385, '#fff3dc', lot.e);
      if (!i) lot.b(-LQ, LQ, ...r(v - 0.16, v + 0.16), HH - 0.39, HH - 0.37, '#6b655c');
    }
  for (const u of [-18.9, 18.9]) {
    lot.b(u - 0.02, u + 0.02, ...r(bordQuai + 2.35, bordQuai + 2.95), 2.55, 2.9, '#1f9d78', lot.e);
    for (const d of [-0.026, 0.026])
      lot.b(u + d - 0.003, u + d + 0.003, ...r(bordQuai + 2.5, bordQuai + 2.8), 2.63, 2.82, '#eafff6', lot.e);
  }
  // plans du réseau et portes de service
  for (const u of [-15.5, -14, 6.6, 8.1])
    if (Math.abs(u) < 10 || s > 0)
      lot
        .b(u - 0.62, u + 0.62, ...r(muraille - 0.07, muraille - 0.02), HH + 0.95, HH + 2.05, '#2456a6', lot.l)
        .b(u - 0.54, u + 0.54, ...r(muraille - 0.085, muraille - 0.06), HH + 1.03, HH + 1.88, '#f4efdf')
        .b(u - 0.4, u + 0.25, ...r(muraille - 0.09, muraille - 0.08), HH + 1.3, HH + 1.36, '#e2593b')
        .b(u - 0.1, u - 0.04, ...r(muraille - 0.09, muraille - 0.08), HH + 1.1, HH + 1.8, '#3fae5a');
}

/** Le plafond de béton, ses lignes de lumière, et la billetterie blanche. */
function plafondEtBilletterie({ station, lot, muraille, HC, plein, q }: PartageSalle) {
  // plafond de béton brut, lignes de lumière suspendues
  lot.sol(matiere('coffre', '#a59b8b'), -LQ, LQ, -muraille, muraille, HC - 0.02, 1);
  for (const v of [-5, 0, 5]) {
    lot.b(-LQ + 1, LQ - 1, v - 0.1, v + 0.1, HC - 0.78, HC - 0.7, '#5d5a55', lot.l);
    for (let i = 0; i < 24; i++) {
      const u = -24.7 + i * 2.15;
      lot.b(u - 0.62, u + 0.62, v - 0.075, v + 0.075, HC - 0.82, HC - 0.775, '#fff6e4', lot.e);
      if (i % 3 == 0) lot.b(u - 0.01, u + 0.01, v - 0.01, v + 0.01, HC - 0.7, HC, '#444');
    }
  }
  // billetterie blanche à dos bombé, écrans turquoise ; grand panneau turquoise suspendu
  for (const [u, v] of [
    [-13.5, 0],
    [13.5, 0],
  ]) {
    lot
      .b(u - 0.5, u + 0.5, v - 1.15, v + 1.15, HH, HH + 1.95, '#f4f3ef', lot.l, 1)
      .b(u - 0.54, u + 0.54, v - 1.2, v + 1.2, HH + 1.95, HH + 2.08, '#aab0b5', lot.l, 1)
      .b(u - 0.53, u + 0.53, v - 0.07, v + 0.07, HH + 0.05, HH + 1.95, '#d9dcde', lot.l);
    plein(u - 0.5, u + 0.5, v - 1.15, v + 1.15, HH, HH + 2.05);
    for (const f of [-1, 1])
      for (const w of [-0.6, 0.6]) {
        const x = u + f * 0.505;
        lot
          .b(x - 0.012, x + 0.012, v + w - 0.42, v + w + 0.42, HH + 1.5, HH + 1.78, '#35b4cf', lot.e)
          .b(x - 0.012, x + 0.012, v + w - 0.3, v + w + 0.12, HH + 1.08, HH + 1.4, '#22303c', lot.l)
          .b(x - 0.016, x + 0.016, v + w - 0.26, v + w + 0.08, HH + 1.12, HH + 1.36, '#a9ecff', lot.e)
          .b(x - 0.012, x + 0.012, v + w - 0.25, v + w + 0.25, HH + 0.55, HH + 0.62, '#33383e', lot.l);
      }
  }
  const e = panneau(1024, 160, '#2aa6c6', [[q.n, 96, '#fff', 84, 512, 'center', 800]]);
  station.jette.push(e);
  for (const k of [-1, 1]) {
    const u = k * 7.6;
    lot.b(u - 0.05, u + 0.05, -2.4, 2.4, HH + 2.55, HH + 3.3, '#1d86a2', lot.l);
    for (const v of [-1.8, 1.8]) lot.b(u - 0.02, u + 0.02, v - 0.02, v + 0.02, HH + 3.3, HC, '#777');
    for (const f of [0, 1]) lot.pan(e.m, 4.7, 0.73, u + (f ? -0.06 : 0.06), 0, HH + 2.925, f * Math.PI);
  }
}

/** Type de ces méthodes, pour que Station les connaisse. */
export type SallesStation = typeof salles;
