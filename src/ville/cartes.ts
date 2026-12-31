/**
 * Le dessin du plan de Rennes, vu du ciel, pour les cartes du jeu.
 */
import { PETIT } from '../image/qualite.js';
import { mk } from '../image/textures.js';
import { pair } from './outils.js';
import { TQ } from './quartiers.js';
import { customOf } from '../lieux/surmesure.js';
import type { Pinceau, Rue, Batiment, Point } from '../commun/types.js';
import type { Ville } from './ville.js';

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const cartes = {
  // carte de toute la ville, sans les bâtiments
  map(this: Ville) {
    const bornes = this.D.B,
      echelle = (this.mk = PETIT ? 0.3 : 0.4),
      toile = (this.mapc = mk((bornes[2] - bornes[0]) * echelle, (bornes[3] - bornes[1]) * echelle)),
      pinceau = toile.getContext('2d');
    pinceau.scale(echelle, echelle);
    pinceau.translate(-bornes[0], -bornes[1]);
    const limite = pair(this.D.lim);
    pinceau.fillStyle = '#c4c3b4';
    pinceau.fillRect(bornes[0], bornes[1], 2e4, 2e4);
    pinceau.fillStyle = '#d9d3c5';
    pinceau.beginPath();
    limite.forEach((p, i) => (i ? pinceau.lineTo(...p) : pinceau.moveTo(...p)));
    pinceau.closePath();
    pinceau.fill();
    this.trace(pinceau, this.D.green, this.waterP, this.D.roads, this.voies, [], 1.6);
    pinceau.strokeStyle = '#a3485a';
    pinceau.lineWidth = 14;
    pinceau.setLineDash([60, 34]);
    pinceau.beginPath();
    limite.forEach((p, i) => (i ? pinceau.lineTo(...p) : pinceau.moveTo(...p)));
    pinceau.closePath();
    pinceau.stroke();
  },

  // carte détaillée autour du joueur, redessinée quand il s'éloigne
  /**
   * cote : côté du carré montré, en mètres ; px : taille de l'image ; nom : où la garder d'une fois sur l'autre.
   */
  plan(
    this: Ville,
    x: number,
    z: number,
    cote: number = 760,
    px: number = cote * (PETIT ? 1.25 : 2),
    nom: string = 'pl',
  ): any {
    const carte = ((this as any)[nom] ||= { c: mk(px, px), n: -1 });
    if (carte.n == this.neufs && carte.d == cote && Math.hypot(carte.cx - x, carte.cz - z) < cote * 0.22)
      return carte;
    const echelle = carte.c.width / cote,
      pinceau = carte.c.getContext('2d'),
      x0 = x - cote / 2,
      z0 = z - cote / 2,
      carres: any[] = [];
    Object.assign(carte, { cx: x, cz: z, x: x0, z: z0, d: cote, n: this.neufs });
    pinceau.setTransform(echelle, 0, 0, echelle, -x0 * echelle, -z0 * echelle);
    pinceau.fillStyle = '#d9d3c5';
    pinceau.fillRect(x0, z0, cote, cote);
    for (let i = Math.floor(x0 / TQ); i <= (x0 + cote) / TQ; i++)
      for (let j = Math.floor(z0 / TQ); j <= (z0 + cote) / TQ; j++) {
        const t = this.tuiles.get(i * 1000 + j);
        if (t) carres.push(t);
      }
    const tous = (k: string): any[] => [...new Set(carres.flatMap((t) => [...t[k]]))],
      vu = (b: number[]): boolean => b[0] < x0 + cote && b[2] > x0 && b[1] < z0 + cote && b[3] > z0;
    this.trace(
      pinceau,
      [...this.grands.filter((q) => vu([q.pts.x0, q.pts.z0, q.pts.x1, q.pts.z1])), ...tous('green')],
      this.waterP.filter((q) => vu(q.bb)),
      tous('roads'),
      tous('rails'),
      tous('b'),
      1,
    );
    return carte;
  },

  /** Dessine une carte avec le pinceau g. gros : épaissit les traits quand la carte est petite. */
  trace(
    this: Ville,
    pinceau: Pinceau,
    vert: any[],
    eau: any[],
    rues: Rue[],
    rails: any[],
    batiments: Batiment[],
    gros: number,
  ) {
    const remplit = (contours: Point[][]) => {
        pinceau.beginPath();
        for (const q of contours) {
          q.forEach((p, i) => (i ? pinceau.lineTo(...p) : pinceau.moveTo(...p)));
          pinceau.closePath();
        }
        pinceau.fill('evenodd');
      },
      trait = (ligne: Point[]) => ligne.forEach((q, i) => (i ? pinceau.lineTo(...q) : pinceau.moveTo(...q)));
    for (const q of vert) {
      pinceau.fillStyle = q.k == 'plaza' ? '#eadfc6' : q.k == 'rail' ? '#c9c2b8' : '#a9c98a';
      remplit([q.pts]);
    }
    pinceau.fillStyle = '#6fa3c4';
    for (const p of eau) remplit(p);
    pinceau.lineCap = pinceau.lineJoin = 'round';
    for (const [re, col, x] of [
      [/foot|path|steps/, '#efe9da', 0],
      [/ped|living/, '#fdf6e2', 2],
      [/resid|service/, '#fff', 1.5],
      [/ary/, '#f6cf6a', 2],
    ] as [RegExp, string, number][]) {
      if (gros > 1 && x == 0) continue;
      pinceau.strokeStyle = col;
      const w = new Map();
      for (const r of rues)
        if (re.test(r.k) && !(gros > 1 && r.k == 'service')) {
          if (!w.has(r.w)) w.set(r.w, []);
          w.get(r.w).push(r);
        }
      for (const [l, L] of w) {
        pinceau.lineWidth = (l * 0.8 + x) * (col == '#f6cf6a' ? gros * 1.3 : gros);
        pinceau.beginPath();
        for (const r of L) trait(r.pts);
        pinceau.stroke();
      }
    }
    pinceau.strokeStyle = '#8d8a92';
    pinceau.lineWidth = 1.2 * gros;
    pinceau.beginPath();
    for (const r of rails) trait(r);
    pinceau.stroke();
    for (const b of batiments) {
      if (b.cu?.nu) continue;
      pinceau.fillStyle = customOf(b)?.open
        ? '#e6c79a'
        : b.n && /grand|church/.test(b.k)
          ? '#a88f78'
          : '#bdb3a3';
      remplit([b.r, ...b.hr]);
    }
  },
};

/** Type de ces méthodes, pour que Ville les connaisse. */
export type CartesVille = typeof cartes;
