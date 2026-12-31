/**
 * Les entrées du métro : escaliers et couloirs entre la rue et chaque station.
 */
import * as THREE from 'three';
import {
  RAYON,
  LC,
  accesFosse,
  videFosse,
  escalierRue,
  chaine,
  SALLE,
  seuil as seuilSalle,
  LE,
  batitCouloirs,
  rep as repere,
  marge,
  HP,
  yEsc,
  solDe,
} from './couloirs.js';
import { TR, tranchee } from './tranchee.js';
import { ACCES } from './acces.js';
import { TOUTES, HH, entre, LQ } from './lignes.js';
import { Lot, colorie, sousTerre, mat, lisse, lueur, vitre } from './formes.js';
import { matiere, panneau, rond } from './catalogue.js';
import { carrelage } from './station.js';
import { geoBouche } from './bouche.js';
import { boiteArrondie } from '../../commun/geo.js';
import { lisseGris } from './metro.js';
import type { ArretMetro, Point, LigneMetro } from '../../commun/types.js';
import type { Metro } from './metro.js';

/** Méthodes de Metro : « this » est le métro. Elles lui sont ajoutées à la fin de metro.ts. */
export const entrees = {
  /**
   * Tous les chemins vers une station : un par bouche, plus la correspondance avec l'autre ligne.
   * Chaque chemin est une suite de formes simples (rectangles et ronds) décrites dans couloirs.ts.
   * Il porte aussi vide(x, y, z), qui dit si la caméra peut passer par ce point.
   */
  accesDe(this: Metro, fiche: ArretMetro): any[] {
    if (fiche.acces) return fiche.acces;
    const chemins: any[] = (fiche.acces = []),
      largeurQuai = this.largeur(fiche),
      vers = (quelle: any, cote: number, u: number): Point => {
        const a = this.glo(quelle, u, cote * (this.largeur(quelle) + 3.4)),
          b = this.glo(quelle, u, cote * this.largeur(quelle)),
          d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
      },
      cap = (a: Point, b: Point): number => Math.atan2(b[0] - a[0], b[1] - a[1]),
      retrait = Math.sqrt(RAYON * RAYON - LC * LC);
    let numero = 0;
    for (const b of this.bouches.filter((b) => b.s == fiche)) {
      let a: any;
      const rue = fiche.D.tranchee
        ? b.pose.s > 0
          ? 'Rue de Nemours'
          : 'Rue Maréchal Joffre'
        : this.city.street(b.x0, b.z0) || fiche.n;

      // République : une grande fosse à ciel ouvert.
      if (b.pose.x0) {
        const s = b.pose.s,
          D = Math.abs((b.pose.x0 - fiche.x) * -fiche.tz + (TR.z - fiche.z) * fiche.tx) - largeurQuai;
        a = {
          b,
          s,
          u: 0,
          w: TR.hw,
          D,
          formes: accesFosse(s, D),
          fin: TR.L,
          chemin: [
            [b.pose.x0 - s * (TR.L - 1), TR.z + 0.3],
            [b.pose.x0 - s * 4, TR.z + 0.3],
            this.glo(fiche, 0, s * (largeurQuai - 1.2)),
          ],
          vide: (x: number, y: number, z: number) =>
            videFosse(s, x, y, z) || this.libre(a.formes.slice(1), x, y, z),
        };
      } else {
        // Ailleurs : un escalier sous la rue, puis un couloir tracé d'avance (acces.ts).
        const A = b.A,
          esc = escalierRue(A),
          d = vers(fiche, A.s, A.u),
          [ronds, bandes] = chaine(A.pts, SALLE, SALLE),
          entree = seuilSalle(A.pts.at(-1), d, SALLE);
        entree.court = [retrait, 3.4];
        const P = A.pts,
          h = Math.atan2(d[0], d[1]);
        a = {
          b,
          s: A.s,
          u: A.u,
          w: LC,
          formes: [esc, ...ronds, ...bandes, entree],
          ronds,
          bandes: [...bandes, entree],
          ouv: P.map((p: Point, i: number) => [
            i ? [cap(p, P[i - 1]), LC] : [A.yaw, LE],
            i < P.length - 1 ? [cap(p, P[i + 1]), LC] : [h, LC],
          ]),
          fin: 2.5,
          chemin: [[A.x + esc.d[0], A.z + esc.d[1]], ...P, this.glo(fiche, A.u, A.s * (largeurQuai - 1.2))],
          vide: (x: number, y: number, z: number) => this.videBouche(a, x, y, z),
        };
      }
      a.rue = rue;
      a.no = ++numero;
      b.acc = a;
      chemins.push(a);
    }
    const corres = ACCES['corr ' + fiche.n];
    if (corres) {
      let lien = this.lies.get(fiche.n);
      const [qa, qb] = ['a', 'b'].map((n) =>
        TOUTES.find((chemins) => chemins.n == fiche.n && chemins.l.n == n),
      );
      if (!lien) {
        const ya = qa.y0 + HH,
          yb = qb.y0 + HH,
          [ronds, bandes] = chaine(corres.pts, ya, yb),
          versA = vers(qa, ...(corres.a as Point)),
          versB = vers(qb, ...(corres.b as Point)),
          seuilA = seuilSalle(corres.pts[0], versA, ya),
          seuilB = seuilSalle(corres.pts.at(-1), versB, yb),
          P = corres.pts;
        seuilA.court = seuilB.court = [retrait, 3.4];
        lien = {
          formes: [...ronds, ...bandes, seuilA, seuilB],
          ronds,
          bandes: [...bandes, seuilA, seuilB],
          ouv: P.map((p: Point, i: number) => [
            i ? [cap(p, P[i - 1]), LC] : [Math.atan2(...versA), LC],
            i < P.length - 1 ? [cap(p, P[i + 1]), LC] : [Math.atan2(...versB), LC],
          ]),
          mi: (ya + yb) / 2,
        };
        this.lies.set(fiche.n, lien);
      }
      const moi = fiche == qa ? corres.a : corres.b;
      chemins.push({
        ...lien,
        s: moi[0],
        u: moi[1],
        w: LC,
        vers: fiche == qa ? qb : qa,
        haut: fiche == qa,
        vide: (x: number, y: number, z: number) => this.libre(lien.formes, x, y, z),
      });
    }
    return chemins;
  },

  /** Trous à laisser dans les murs d'une station pour ses couloirs. */
  ouvertures(this: Metro, fiche: ArretMetro) {
    return this.accesDe(fiche).map((a) => ({
      s: a.s,
      u: a.u,
      w: a.w,
      no: a.no,
      rue: a.rue,
      vers: a.vers,
      acc: a,
    }));
  },

  batitAcces(this: Metro, station: any, acces: any) {
    if (!acces.ronds || (acces.vers && !acces.haut)) return;
    const q = station.q,
      D = q.D,
      o = acces.ronds[0].o,
      B = new Lot(),
      g = new THREE.Group(),
      n = /grotte|froisse|or$|bois|orange/.test(D.haut) ? 'beton' : D.haut;
    batitCouloirs(
      B,
      colorie,
      o,
      acces.ronds,
      acces.bandes,
      acces.ouv,
      matiere(n, n == 'beton' ? '#cfc8bc' : D.c),
      carrelage('#c9c7c2'),
      q.l.c,
    );
    B.monte(g, 0, 1);
    for (const m of g.children as THREE.Mesh[]) if (m.material == sousTerre(mat)) m.castShadow = true;
    g.position.set(o[0], 0, o[1]);
    station.voies.add(g);
  },

  /** La caméra peut-elle être ici, autour d'une bouche : dehors, dans l'escalier ou dans le couloir ? */
  videBouche(this: Metro, acces: any, x: number, y: number, z: number) {
    const [long, travers] = repere(acces.formes[0], x, z),
      toit = acces.b.s.D.toit || 'nu',
      ecart = Math.abs(travers);
    if (y > -0.28 && (long > -2.42 || y > 1.1)) {
      if (
        long > 2.55
          ? y < 0.25
          : ecart > 1 && ecart < 1.55 && long > -2.95 && y < (toit == 'pierre' ? 2.95 : 1.12)
      )
        return false;
      if (long < 2.55 && ecart >= 1.55 && y < 0.25) return false;
      const volume = (
        {
          verre: [2.6, 3, 1.75, -3, 3.1],
          bloc: [3.05, 3.75, 1.85, -3.7, 1.35],
          pierre: [2.55, 3.3, 1.75, -3.1, 2.8],
        } as Record<string, number[]>
      )[toit as string];
      if (
        volume &&
        y > volume[0] &&
        y < volume[1] &&
        ecart < volume[2] &&
        long > volume[3] &&
        long < volume[4]
      )
        return false;
      if (toit == 'bloc' && y < 3.7 && long < -2.4 && long > -3.75 && ecart < 1.65) return false;
      return Math.abs(long) < 14 && ecart < 14 && !(y > 0.5 && this.city.inBuilding(x, z));
    }
    if (marge(acces.formes[0], x, z) > 0.13) {
      const plafond =
        long > -2.5
          ? 99
          : long > -4.5
            ? -0.3
            : long > -7
              ? entre(SALLE + HP, -0.3, (long + 7) / 2.5)
              : SALLE + HP;
      if (y > yEsc(long) + 0.16 && y < plafond - 0.13) return true;
    }
    return this.libre(acces.formes.slice(1), x, y, z);
  },

  // sol sous un point (hauteur locale à la station), couloirs et escaliers compris
  solSous(this: Metro, station: any, u: number, v: number, y: number) {
    let sol =
      v > station.vm - 0.1 && Math.abs(v) < station.V + 0.06 && Math.abs(u) < LQ + 0.3
        ? station.sol(u, v, y)
        : null;
    if (station.acces) {
      const [x, z] = station.glo(u, v);
      for (const a of station.acces)
        for (const forme of a.formes)
          if (marge(forme, x, z) > -0.06) {
            const haut = solDe(forme, x, z) - station.q.y0;
            if (haut <= y + 0.62 && haut > y - 3 && (sol === null || haut > sol)) {
              sol = haut;
              station.mecanique = 0;
            }
          }
    }
    return sol;
  },

  // ---------- surface ----------
  /** Construit les bouches proches, retire les lointaines. */
  poseBouches(this: Metro) {
    const joueur = this.P();
    for (const b of this.bouches) {
      const d = Math.hypot(b.x0 - joueur.x, b.z0 - joueur.z);
      if (d > 420 && b.g) {
        b.g.removeFromParent();
        b.sg.libere();
        b.g = null;
      } else if (d < 300 && !b.g && !this.city.attente(b.x0, b.z0)) {
        this.batitBouche(b);
        this.percer();
        return;
      }
    }
    this.percer();
  },

  enseigne(this: Metro, ligne: LigneMetro) {
    return panneau(900, 110, '#ffd23f', [['Métro République', 66, '#1d1d1f', 58, 500, 'center', 800]], {
      apres: (c: any) => {
        rond(c, 60, 55, 38, '#1f3a8a', 'm');
        rond(c, 145, 55, 38, ligne.c, 'a');
      },
    });
  },

  batitFosse(this: Metro, bouche: any) {
    const { x0, s } = bouche.pose,
      B = new Lot(),
      W = new Lot(),
      g = (bouche.g = new THREE.Group());
    tranchee(
      B,
      W,
      colorie,
      s,
      0,
      -TR.H,
      Math.abs((x0 - bouche.s.x) * -bouche.s.tz + (TR.z - bouche.s.z) * bouche.s.tx) -
        this.largeur(bouche.s) -
        0.02,
    );
    const e = this.enseigne(bouche.s.l);
    B.pan(e.m, 5.2, 0.62, 0, s * 0.17, 3.22 - TR.H, (-s * Math.PI) / 2);
    B.monte(g, 1);
    W.monte(g, 0, 1);
    for (const m of g.children as THREE.Mesh[]) if (m.material == sousTerre(mat)) m.castShadow = true;
    g.position.set(x0, 0, TR.z);
    this.scene.add(g);
    bouche.sg = {
      libere() {
        e.libere();
        g.traverse((m: any) => m.isMesh && m.geometry.dispose());
      },
    };
    if (bouche.mur) return;
    bouche.mur = 1;
    const versVille = (l: number, d: number): Point => [x0 - s * d, TR.z + l],
      { hw, L, l0 } = TR,
      mur = (p: any, q: any, h: number = 1.2) =>
        this.city.addSeg(...versVille(...(p as Point)), ...versVille(...(q as Point)), h, 1);
    mur([hw + 0.1, -0.2], [hw + 0.1, L]);
    mur([-hw - 0.1, -0.2], [-hw - 0.1, L]);
    mur([-hw, -0.2], [hw, -0.2]);
    mur([-hw, L], [l0 - 0.08, L]);
    mur([l0 - 0.08, 0], [l0 - 0.08, L]);
    mur([l0, L + 0.1], [hw, L + 0.1], 0.5).seuil = true;
  },

  /** Construit une bouche vue de la rue : trémie, abri, totem, ascenseur. */
  batitBouche(this: Metro, bouche: any) {
    if (bouche.pose.x0) return this.batitFosse(bouche);
    const T = bouche.s.D.toit || 'nu',
      G = geoBouche()[T],
      g = (bouche.g = new THREE.Group());
    for (const [k, m] of [
      ['p', mat],
      ['l', lisse],
      ['e', lueur],
      ['v', vitre],
    ] as [string, any][])
      if (G[k]) {
        const q = new THREE.Mesh(G[k], m);
        q.castShadow = k != 'v' && k != 'e';
        q.receiveShadow = true;
        g.add(q);
      }
    const L = bouche.tous;
    bouche.sg = panneau(
      256,
      640,
      '#2b323c',
      [
        ['métro', 74, '#fff', 70, 128, 'center', 800],
        [bouche.s.n.replace(/ - .*/, ''), 40, '#ffd23f', 560, 128, 'center', 800],
      ],
      {
        apres: (c: any) =>
          L.forEach((q: any, i: number) =>
            rond(c, 128, L.length > 1 ? 210 + i * 170 : 290, L.length > 1 ? 72 : 96, q.l.c, q.l.n),
          ),
      },
    );
    for (const s of [0, 1]) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.8), bouche.sg.m);
      q.position.set(1.75, 2.75, s ? 2.29 : 2.47);
      q.rotation.y = s * Math.PI;
      g.add(q);
    }
    const c = new THREE.Mesh(boiteArrondie(0.8, 1.9, 0.14), lisseGris);
    c.position.set(1.75, 2.75, 2.38);
    c.castShadow = true;
    g.add(c);
    g.position.set(bouche.pose.x, 0, bouche.pose.z);
    g.rotation.y = bouche.pose.yaw;
    this.scene.add(g);
    if (!bouche.mur) {
      bouche.mur = 1;
      const s = Math.sin(bouche.pose.yaw),
        k = Math.cos(bouche.pose.yaw),
        versVille = (u: number, v: number): Point => [
          bouche.pose.x + v * s + u * k,
          bouche.pose.z + v * k - u * s,
        ],
        q = [versVille(1.4, 2.6), versVille(1.4, -2.75), versVille(-1.4, -2.75), versVille(-1.4, 2.6)];
      for (let i = 0; i < 4; i++)
        this.city.addSeg(...q[i], ...q[(i + 1) % 4], i == 3 ? 0.5 : 1.2, 1).seuil =
          i == 3; /* le devant n'arrête que les véhicules */
    }
  },
};

/** Type de ces méthodes, pour que Metro les connaisse. */
export type EntreesMetro = typeof entrees;
