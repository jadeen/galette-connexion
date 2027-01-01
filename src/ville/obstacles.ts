/**
 * Ce qui arrête le joueur : murs, arbres, eau. Répond à des questions simples : suis-je dans un mur ? dans quelle rue ?
 *
 * Les obstacles sont rangés par cases, pour ne regarder que ceux qui sont proches.
 */
import { CASE, inside } from './outils.js';
import { TQ } from './quartiers.js';
import { hallAt } from '../lieux/halles.js';
import { fosse } from '../transports/metro/tranchee.js';
import type { Segment, Point } from '../commun/types.js';
import type { City, Ville } from './ville.js';

/** Méthodes de Ville : « this » est la ville. Elles lui sont ajoutées à la fin de ville.ts. */
export const obstacles = {
  /** Ajoute un obstacle droit de A vers B, rangé dans toutes les cases qu'il traverse. */
  addSeg(this: Ville, ax: number, az: number, bx: number, bz: number, h?: number, kind: number = 0): Segment {
    const obstacle = { ax, az, bx, bz, h, kind, q: this.qs },
      longueur = Math.hypot(bx - ax, bz - az),
      pas = this.grid.pas || 12,
      etapes = Math.ceil(longueur / 0.5) || 1;
    let derniere = null;
    for (let i = 0; i <= etapes; i++) {
      const x = ax + ((bx - ax) * i) / etapes,
        z = az + ((bz - az) * i) / etapes,
        numeroCase = Math.floor(x / pas) * 10007 + Math.floor(z / pas);
      if (numeroCase != derniere) {
        derniere = numeroCase;
        if (!this.grid.has(numeroCase)) this.grid.set(numeroCase, []);
        this.grid.get(numeroCase).push(obstacle);
      }
    }
    return obstacle;
  },

  /** Ajoute un obstacle rond (tronc, poteau, colonne). */
  addCirc(this: Ville, x: number, z: number, r: number): void {
    const k = Math.floor(x / CASE) * 10007 + Math.floor(z / CASE);
    if (!this.circ.has(k)) this.circ.set(k, []);
    this.circ.get(k).push([x, z, r, this.qs]);
  },

  /** Appelle fn pour chaque élément d'une grille situé à moins de r du point. */
  near(
    this: Ville,
    grille: Map<number, any[]> & { pas?: number },
    x: number,
    z: number,
    rayon: number,
    action: (s: any) => void,
  ): void {
    const G = grille.pas || 12;
    for (let i = Math.floor((x - rayon) / G); i <= Math.floor((x + rayon) / G); i++)
      for (let j = Math.floor((z - rayon) / G); j <= Math.floor((z + rayon) / G); j++) {
        const contenu = grille.get(i * 10007 + j);
        if (contenu) for (const element of contenu) action(element);
      }
  },

  // repousse un cercle hors des murs ; renvoie le vecteur normal du choc
  /**
   * Repousse hors des murs un cercle de rayon r, posé en o. Modifie o, et dit s'il a touché quelque chose.
   * y : hauteur des pieds, pour passer au-dessus des obstacles bas.
   */
  push(this: Ville, o: any, r: number, y: number = 0): any {
    let hit = null;
    for (let it = 0; it < 2; it++) {
      this.near(this.grid, o.x, o.z, r + 1, (s) => {
        if (y > s.h || (s.seuil && o.trou)) return;
        const dx = s.bx - s.ax,
          dz = s.bz - s.az,
          l = dx * dx + dz * dz;
        let t = l ? ((o.x - s.ax) * dx + (o.z - s.az) * dz) / l : 0;
        t = Math.max(0, Math.min(1, t));
        const px = o.x - s.ax - t * dx,
          pz = o.z - s.az - t * dz,
          d = Math.hypot(px, pz);
        if (d < r && d > 1e-5) {
          o.x += (px / d) * (r - d);
          o.z += (pz / d) * (r - d);
          hit = [px / d, pz / d];
        }
      });
      this.near(this.circ, o.x, o.z, r + 2, (c) => {
        const px = o.x - c[0],
          pz = o.z - c[1],
          d = Math.hypot(px, pz),
          q = r + c[2];
        if (d < q && d > 1e-5) {
          o.x += (px / d) * (q - d);
          o.z += (pz / d) * (q - d);
          hit = [px / d, pz / d];
        }
      });
    }
    return hit;
  },

  // distance libre le long d'un rayon horizontal
  /**
   * Distance libre depuis (x, z) dans la direction (dx, dz), au plus max.
   * Sert à rapprocher la caméra quand un mur la gêne. y0 : hauteur de départ ; dy : pente du regard.
   */
  ray(
    this: Ville,
    x: number,
    z: number,
    dx: number,
    dz: number,
    max: number,
    y0: number = 1.6,
    dy: number = 0,
  ): number {
    let best = max;
    const seen = new Set();
    for (let t = 0; t <= max + CASE; t += CASE / 2)
      this.near(this.grid, x + dx * t, z + dz * t, CASE / 4, (s) => {
        if (seen.has(s) || s.kind) return;
        seen.add(s);
        const ex = s.bx - s.ax,
          ez = s.bz - s.az,
          den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-6) return;
        const qx = s.ax - x,
          qz = s.az - z,
          u = (qx * ez - qz * ex) / den,
          w = (qx * dz - qz * dx) / den;
        if (u > 0 && u < best && w >= 0 && w <= 1 && y0 + dy * u < s.h) best = u;
      });
    return best;
  },

  /** Le point est-il dans un bâtiment (cours intérieures exclues) ? */
  inBuilding(this: Ville, x: number, z: number): boolean {
    const l = this.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40));
    return !!l && l.some((b) => inside(x, z, b.r) && !b.h.some((h: Point[]) => inside(x, z, h)));
  },

  /** Le point est-il dans l'eau, ailleurs que sur un pont ? */
  inWater(this: Ville, x: number, z: number): boolean {
    if (!this.eau.has(Math.floor(x / TQ) * 1000 + Math.floor(z / TQ))) return false;
    for (const p of this.waterP)
      if (
        x > p.bb[0] &&
        x < p.bb[2] &&
        z > p.bb[1] &&
        z < p.bb[3] &&
        inside(x, z, p[0]) &&
        !p.slice(1).some((h: Point[]) => inside(x, z, h))
      )
        return !this.onRoad(x, z, 1.4, 1);
    return false;
  },

  /** Le point est-il sur une rue, à pad mètres près ? Avec br, ne regarde que les ponts. */
  onRoad(this: Ville, x: number, z: number, marge: number, pont?: any): boolean {
    let oui = false;
    this.near(this.rgrid, x, z, 12, (s) => {
      if (!oui && (!pont || s.b) && this.sd(x, z, s) < s.w / 2 + marge) oui = true;
    });
    return oui;
  },

  /** Distance du point (x, z) au segment s. */
  sd(this: Ville, x: number, z: number, s: { ax: number; az: number; bx: number; bz: number }): number {
    const dx = s.bx - s.ax,
      dz = s.bz - s.az,
      carre = dx * dx + dz * dz;
    let t = carre ? ((x - s.ax) * dx + (z - s.az) * dz) / carre : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(x - s.ax - t * dx, z - s.az - t * dz);
  },

  /** Nom de la rue la plus proche, ou null. */
  street(this: Ville, x: number, z: number): string | null {
    const salle = hallAt(this as any as City, x, z);
    if (salle) return salle.nom || 'Halles Martenot';
    let meilleure = 40,
      nom = null;
    this.near(this.rgrid, x, z, 30, (s) => {
      if (!s.n) return;
      const d = this.sd(x, z, s);
      if (d < meilleure) {
        meilleure = d;
        nom = s.n;
      }
    });
    return nom;
  },

  /** Cherche en spirale, autour de (x, z), un endroit où l'on peut poser quelqu'un. */
  free(this: Ville, x: number, z: number, rayon: number = 1.2): any {
    this.autour(x, z);
    for (let k = 0; k < 400; k++) {
      const angle = k * 2.4,
        ecart = Math.sqrt(k) * 1.6,
        X = x + Math.cos(angle) * ecart,
        Z = z + Math.sin(angle) * ecart;
      if (this.inBuilding(X, Z) || this.inWater(X, Z) || fosse(X, Z, 0.6)) continue;
      const essai = { x: X, z: Z };
      if (!this.push(essai, rayon)) return essai;
    }
    return { x, z };
  },

  /** Le point est-il sur une rue assez large pour que des voitures y passent ? */
  carNear(this: Ville, x: number, z: number): boolean {
    let oui = false;
    this.near(this.rgrid, x, z, 8, (s) => {
      if (s.w > 6.4 && this.sd(x, z, s) < s.w / 2 + 0.8) oui = true;
    });
    return oui;
  },
};

/** Type de ces méthodes, pour que Ville les connaisse. */
export type ObstaclesVille = typeof obstacles;
