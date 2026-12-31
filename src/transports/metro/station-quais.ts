/**
 * Le niveau des quais d'une station : voies, murs, façades vitrées, piliers et escaliers.
 */
import * as THREE from 'three';
import { matiere, panneau, rond } from './catalogue.js';
import { LQ, VOIE, HH, entre } from './lignes.js';
import { rng } from '../../image/textures.js';
import { colorie } from './formes.js';
import type { Lot } from './formes.js';
import type { LigneMetro, Paire } from '../../commun/types.js';
import type { Station } from './station.js';
import type { ArretMetro } from '../../commun/types.js';

/** Méthodes de Station : « this » est la station. Elles lui sont ajoutées à la fin de station.ts. */
export const quais = {
  /** Station souterraine : fosse des voies, salle des billets, couloirs, plafond et lumières. */
  dessous(
    this: Station,
    lot: Lot,
    decor: any,
    ligne: LigneMetro,
    bordQuai: number,
    muraille: number,
    carreaux: any,
    plein: any,
    plat: any,
    pente: any,
  ) {
    const { q, P } = this,
      HC = this.HC,
      s1 = this.vm,
      uni = decor.uni,
      mh = matiere(decor.haut, decor.c),
      n1 = decor.niv == 1,
      G = muraille - 2.6;
    void P;
    fosses({ station: this, lot, uni, bordQuai, decor, mh, muraille, HC, plein, ligne });
    // salle des billets, ou galeries et passerelle
    const dalle = (u0: number, u1: number, v0: number, v1: number) => {
        lot.sol(carreaux, u0, u1, v0, v1, HH).b(u0, u1, v0, v1, HH - 0.36, HH - 0.02, '#b9b5ad');
        plat(u0, u1, v0, v1, HH);
        plein(u0, u1, v0, v1, HH - 0.36, HH - 0.3);
      },
      /** Garde-corps autour d'une ouverture. */
      garde = (u0: number, u1: number, v0: number, v1: number) => {
        lot
          .b(u0, u1, v0, v1, HH, HH + 1.02, '#fff', lot.v)
          .b(u0 - 0.03, u1 + 0.03, v0 - 0.03, v1 + 0.03, HH + 1.02, HH + 1.08, '#d8dadc', lot.l);
        plein(u0, u1, v0, v1, HH - 0.3, HH + 1.1);
      };
    galeries({ station: this, n1, dalle, G, muraille, garde, uni, decor, lot, bordQuai, plein, s1, HC });
    ouvreCouloirs({ station: this, lot, mh, muraille, HC, plein, q });
    plafond({ station: this, decor, lot, s1, muraille, HC, plein, uni, bordQuai });
    decorDesQuais({ station: this, decor, bordQuai, HC, lot, plein, n1, muraille });
    equipements({ station: this, uni, muraille, n1, decor, lot, plein, ligne, q });
  },
};

/** Ce que les étapes de dessous se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageDessous {
  station?: Station;
  lot?: Lot;
  uni?: any;
  bordQuai?: number;
  decor?: any;
  mh?: any;
  muraille?: number;
  HC?: number;
  plein?: any;
  ligne?: LigneMetro;
  n1?: boolean;
  dalle?: (u0: number, u1: number, v0: number, v1: number) => void;
  G?: number;
  /** Garde-corps autour d'une ouverture. */
  garde?: (u0: number, u1: number, v0: number, v1: number) => void;
  s1?: number;
  q?: ArretMetro;
}

/** La fosse des voies et les bouches des tunnels. */
function fosses({ station, lot, uni, bordQuai, decor, mh, muraille, HC, plein, ligne }: PartageDessous) {
  // fosse, voies, tunnels
  lot.b(-LQ, LQ, uni ? 0.1 : -bordQuai, bordQuai, -1.2, -1.02, '#5a5650');
  for (const s of station.cotes)
    for (const v of [s * VOIE - 0.75, s * VOIE + 0.55]) lot.b(-LQ, LQ, v, v + 0.2, -1.02, -0.9, '#8f8b84');
  for (const u of [-LQ, LQ]) {
    lot
      .mur(
        decor.tranchee && u > 0 ? matiere('granit', '#c6beb0') : mh,
        u,
        uni ? 0.1 : -muraille,
        u,
        muraille,
        3,
        HC,
      )
      .b(u - 0.1, u + 0.1, 4.05, muraille, -1.1, 3.02, '#6e6a66');
    if (!uni) lot.b(u - 0.1, u + 0.1, -muraille, -4.05, -1.1, 3.02, '#6e6a66');
    plein(u - 0.15, u + 0.15, -muraille, muraille, -2, HC);
    lot.b(u - 0.12, u + 0.12, uni ? 0.1 : -4.05, 4.05, 2.9, 3.05, ligne.c, lot.l);
  }
  if (uni) {
    lot.mur(matiere(decor.mur, decor.c), -LQ, 0.1, LQ, 0.1, -1.1, HH).mur(mh, -LQ, 0.1, LQ, 0.1, HH, HC);
    plein(-LQ, LQ, 0, 0.12, -2, HC);
  }
}

/** Les galeries et la passerelle au-dessus des quais. */
function galeries({
  station,
  n1,
  dalle,
  G,
  muraille,
  garde,
  uni,
  decor,
  lot,
  bordQuai,
  plein,
  s1,
  HC,
}: PartageDessous) {
  if (n1) {
    for (const s of station.cotes) {
      const r = (a: number, b: number): Paire => (s > 0 ? [a, b] : [-b, -a]);
      dalle(-10, 10, ...r(G, muraille));
      for (const [a, b] of [
        [-10, -1.7],
        [1.7, 10],
      ])
        garde(a, b, ...r(G, G + 0.05));
      for (const u of [-10, 10]) garde(u - 0.025, u + 0.025, ...r(G, muraille - 2.2));
    }
    if (!uni) {
      dalle(-1.7, 1.7, -G, G);
      for (const u of [-1.7, 1.7]) garde(u - 0.025, u + 0.025, -G, G);
    }
  } else if (decor.tranchee) station.salle(lot, decor, bordQuai, muraille, dalle, plein);
  else {
    dalle(-10, 10, s1, muraille);
    for (const u of [-10, 10]) garde(u - 0.025, u + 0.025, uni ? 0.1 : -(muraille - 2.2), muraille - 2.2);
    for (const v of uni ? [3.2] : [-2.6, 2.6])
      for (const u of [-6, 0, 6])
        lot.b(u - 1.6, u + 1.6, v - 0.09, v + 0.09, HC - 0.5, HC - 0.42, '#fff3dc', lot.e);
  }
}

/** Les murs du fond, percés à l’arrivée de chaque couloir. */
function ouvreCouloirs({ station, lot, mh, muraille, HC, plein, q }: PartageDessous) {
  // ouvertures vers les couloirs : une par vraie bouche, plus la correspondance
  station.cotes.forEach((s) => {
    const r = (a: number, b: number): Paire => (s > 0 ? [a, b] : [-b, -a]);
    let prev = -LQ;
    const mur = (a: number, b: number) => {
      if (b - a < 0.02) return;
      lot.mur(mh, a, s * muraille, b, s * muraille, HH - 0.4, HC, 0);
      plein(a, b, ...r(muraille, muraille + 0.3), 0, HC);
    };
    for (const o of station.M.ouvertures(q)
      .filter((o: any) => o.s == s)
      .sort((a: any, b: any) => a.u - b.u)) {
      const { u, w } = o;
      mur(prev, u - w);
      prev = u + w;
      lot
        .mur(mh, u - w, s * muraille, u + w, s * muraille, HH + 2.9, HC)
        .b(u - w, u + w, ...r(muraille - 0.02, muraille + 0.14), HH + 2.68, HH + 2.92, '#a9a49b')
        .b(u - w, u + w, ...r(muraille - 0.04, muraille + 0.06), HH - 0.4, HH, '#b9b5ad');
      plein(u - w, u + w, ...r(muraille, muraille + 0.3), HH + 2.9, HC);
      plein(u - w, u + w, ...r(muraille, muraille + 0.3), 0, HH - 0.4);
      const pn = o.vers
        ? panneau(768, 128, '#1d2430', [['Correspondance', 58, '#fff', 66, 330, 'center', 800]], {
            apres: (g: any) => rond(g, 660, 64, 46, o.vers.l.c, o.vers.l.n),
          })
        : panneau(768, 128, '#ffd23f', [
            [`Sortie ${o.no} · ${o.rue}`, 58, '#1d1d1f', 66, 384, 'center', 800],
          ]);
      station.jette.push(pn);
      lot.pan(pn.m, 3, 0.5, u, s * (muraille - 0.06), HH + 3.2, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      if (!o.vers) station.sorties.push({ u, v: s * (muraille + 3.2), s, acc: o.acc, rue: o.rue, no: o.no });
    }
    mur(prev, LQ);
  });
}

/** Le plafond et la lumière propres à chaque station : étoiles, verrière, caissons, tubes, vitrail. */
function plafond({ station, decor, lot, s1, muraille, HC, plein, uni, bordQuai }: PartageDessous) {
  // plafond et lumière
  const cb = decor.ciel == 'bois' ? matiere('bois', '#d9a469') : null;
  if (cb) lot.sol(cb, -LQ, LQ, s1, muraille, HC, 1);
  else
    lot.b(
      -LQ,
      LQ,
      s1,
      muraille,
      HC,
      HC + 0.2,
      decor.ciel == 'etoiles' ? '#1c2438' : decor.mur == 'grotte' ? '#a88a6c' : '#d6d2ca',
    );
  plein(-LQ, LQ, -muraille, muraille, HC - 0.1, HC + 0.4);
  if (decor.ciel == 'etoiles') {
    const R = rng(7);
    for (let i = 0; i < 260; i++) {
      const u = (R() * 2 - 1) * 26,
        v = entre(s1, muraille, R()),
        t = 0.02 + R() * 0.035;
      lot.b(u - t, u + t, v - t, v + t, HC - 0.03, HC, R() < 0.8 ? '#fffbe8' : '#a8d0ff', lot.e);
    }
  }
  if (decor.ciel == 'verriere') {
    station.jour = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(uni ? 6 : 9, 15).rotateX(Math.PI / 2), station.jour);
    m.position.set(uni ? -4 : 0, HC - 0.02, 0);
    station.g.add(m);
    for (let i = -5; i <= 5; i++)
      lot.b(
        i * 1.5 - 0.05,
        i * 1.5 + 0.05,
        uni ? 1 : -4.5,
        uni ? 7 : 4.5,
        HC - 0.3,
        HC - 0.03,
        '#8f959b',
        lot.l,
      );
    for (let i = -3; i <= 3; i++)
      if (!uni || i > -3)
        lot.b(
          -7.5,
          7.5,
          i * 1.5 + (uni ? 4 : 0) - 0.04,
          i * 1.5 + (uni ? 4 : 0) + 0.04,
          HC - 0.2,
          HC - 0.03,
          '#8f959b',
          lot.l,
        );
  }
  if (decor.ciel == 'caissons')
    for (let u = -26; u <= 26; u += 2.6) lot.b(u - 0.16, u + 0.16, s1, muraille, HC - 0.7, HC, '#c3b59e');
  if (decor.ciel == 'caissons')
    for (let v = -7.5; v <= 7.5; v += 2.5) lot.b(-LQ, LQ, v - 0.14, v + 0.14, HC - 0.6, HC, '#bcae97');
  if (decor.ciel == 'tubes') {
    const R = rng(3);
    for (let i = 0; i < 16; i++) {
      const u = -25 + i * 3.3,
        v = (R() * 2 - 1) * 5;
      lot
        .b(
          u - 1.4,
          u + 1.4,
          v - 0.06,
          v + 0.06,
          HC - 1.2 - R() * 0.8,
          HC - 1.08 - R() * 0.7,
          '#fff2d6',
          lot.e,
        )
        .b(u - 1.2, u - 1.17, v - 0.02, v + 0.02, HC - 1.4, HC, '#333');
    }
  }
  if (decor.ciel == 'vitrail') {
    const K = ['#ff5a4a', '#ffb52e', '#46b9ff', '#5fd06a', '#c45aff', '#ffe25a'];
    for (const s of station.cotes)
      for (let i = 0; i < 44; i++) {
        const u = -26.5 + i * 1.22;
        if (Math.abs(u) < 10.4) continue;
        lot.b(
          u,
          u + 0.07,
          s > 0 ? bordQuai - 0.4 : -muraille + 0.4,
          s > 0 ? muraille - 0.4 : -bordQuai + 0.4,
          HC - 1.9,
          HC - 0.7,
          K[i % 6],
          lot.e,
        );
      }
  }
}

/** Colonnes, parois, ligne verte et jardin. */
function decorDesQuais({ station, decor, bordQuai, HC, lot, plein, n1, muraille }: PartageDessous) {
  if (decor.cols) {
    const m = decor.cols === 'mosaique' ? matiere('mosaique', '#1f58a8') : null;
    for (const u of [-12.2, -24, 12.2, 24])
      for (const s of station.cotes) {
        const v = s * (bordQuai + 1.1);
        if (Math.abs(u) == 12.2 && 0) continue;
        if (m) {
          const g = new THREE.CylinderGeometry(0.42, 0.42, HC, 20);
          const a = g.attributes.uv;
          for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * 0.66, (a.getY(i) * HC) / 4);
          if (!lot.t.has(m)) lot.t.set(m, []);
          lot.t.get(m).push(g.toNonIndexed().translate(-v, HC / 2, u));
        } else lot.cyl(u, v, 0, HC, 0.42, decor.ciel == 'vitrail' ? '#f1eee8' : '#bdb9b1', lot.l, 24);
        plein(u - 0.4, u + 0.4, v - 0.4, v + 0.4, 0, HC);
      }
    if (m) {
      const l = lot.t.get(m);
      lot.t.set(
        m,
        l.map((g) => (g.index ? g.toNonIndexed() : g)),
      );
    }
  }
  if (!decor.tranchee)
    for (const s of station.cotes) {
      for (const u of [-23, -18, 18, 23])
        lot.b(
          u - 1.7,
          u + 1.7,
          s * (bordQuai + 2.6) - 0.07,
          s * (bordQuai + 2.6) + 0.07,
          HC - 1.2,
          HC - 1.12,
          '#fff1d8',
          lot.e,
        );
      for (const u of [-7, 0, 7])
        if (!n1)
          lot.b(
            u - 1.7,
            u + 1.7,
            s * (bordQuai + 2) - 0.07,
            s * (bordQuai + 2) + 0.07,
            HH - 0.4,
            HH - 0.365,
            '#fff1d8',
            lot.e,
          );
    }
  if (decor.verte) {
    station.ligneV = new THREE.MeshBasicMaterial({ color: 0x2cff6a, toneMapped: false });
    for (const s of station.cotes) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, LQ * 2), station.ligneV);
      m.position.set(-s * (muraille - 0.33), 1.15, 0);
      station.g.add(m);
    }
  }
  if (decor.jardin) {
    for (const s of station.cotes) {
      const r = (a: number, b: number): Paire => (s > 0 ? [a, b] : [-b, -a]);
      lot.b(-26, -20, ...r(muraille - 0.32, muraille - 0.28), 0.1, 3.2, '#d9f2ff', lot.e);
      const R = rng(s + 5);
      for (let i = 0; i < 9; i++)
        lot.p.push(
          colorie(
            new THREE.IcosahedronGeometry(0.18 + R() * 0.3, 1)
              .scale(1, 0.7, 1)
              .translate(-s * (muraille - 0.5 - R() * 0.5), 0.12, -25.5 + R() * 5),
            ['#8d8a84', '#a6a29a', '#6f9a55'][(R() * 3) | 0],
          ),
        );
      plein(-26, -20, ...r(muraille - 1.2, muraille), 0, 3);
    }
  }
}

/** Distributeurs, valideurs, plan de ligne et plaque d'architecte. */
function equipements({ station, uni, muraille, n1, decor, lot, plein, ligne, q }: PartageDessous) {
  // salle : distributeurs, valideurs, plan de ligne, plaque d'architecte
  const z = uni ? 0.1 : -muraille;
  for (const u of n1 || decor.tranchee ? [] : [-1.2, 1.2]) {
    const v = uni ? 0.55 : 0;
    lot
      .b(u - 0.45, u + 0.45, v - 0.35, v + 0.35, HH, HH + 1.85, '#d8323c', lot.l, 1)
      .b(u - 0.3, u + 0.3, v + 0.35, v + 0.37, HH + 1.05, HH + 1.5, '#bfe8ff', lot.e);
    plein(u - 0.45, u + 0.45, v - 0.35, v + 0.35, HH, HH + 1.9);
  }
  for (const s of station.cotes)
    for (const k of [-1, 1])
      for (const d of [0.5, 1.7]) {
        const u = k * 9.1,
          v = s * (muraille - d);
        lot
          .b(u - 0.1, u + 0.1, v - 0.14, v + 0.14, HH, HH + 1.05, '#e9ecee', lot.l, 1)
          .b(
            u - 0.11 * k - 0.01,
            u - 0.11 * k + 0.01,
            v - 0.09,
            v + 0.09,
            HH + 0.72,
            HH + 0.95,
            '#48e07a',
            lot.e,
          );
      }
  void z;
  const pl = panneau(1024, 512, '#fffaf0', [], {
    apres: (g: any) => {
      g.fillStyle = ligne.c;
      g.fillRect(0, 0, 1024, 14);
      rond(g, 70, 84, 40, ligne.c, ligne.n);
      g.textAlign = 'left';
      g.fillStyle = '#2a2320';
      g.font = '800 54px Figtree,"Trebuchet MS",sans-serif';
      g.fillText(q.n.replace(/ - /g, ' – '), 132, 86, 860);
      g.font = '500 38px Figtree,"Trebuchet MS",sans-serif';
      let y = 170,
        l = '';
      for (const m of decor.txt.split(' ')) {
        if (g.measureText(l + m).width > 900) {
          g.fillText(l, 50, y);
          y += 50;
          l = '';
        }
        l += m + ' ';
      }
      g.fillText(l, 50, y);
      g.font = '700 32px Figtree,"Trebuchet MS",sans-serif';
      g.fillStyle = '#8a4a58';
      if (decor.arch) g.fillText('Architectes : ' + decor.arch, 50, y + 74, 930);
      if (decor.prof)
        g.fillText(`Quais à ${String(decor.prof).replace('.', ',')} m sous la surface`, 50, y + 122, 930);
    },
  });
  pl.ecrit('#fffaf0', []);
  station.jette.push(pl);
  for (const s of station.cotes)
    lot.pan(
      pl.m,
      2.4,
      1.2,
      decor.tranchee
        ? -6.5
        : station.sorties.some((e: any) => e.s == s && Math.abs(e.u) < 3)
          ? 3.2
          : 2.6 * (station.sorties.some((e: any) => e.s == s && e.u == 5) ? 0 : 1),
      s * (muraille - 0.05),
      HH + 1.65,
      s > 0 ? Math.PI / 2 : -Math.PI / 2,
    );
}

/** Type de ces méthodes, pour que Station les connaisse. */
export type QuaisStation = typeof quais;
