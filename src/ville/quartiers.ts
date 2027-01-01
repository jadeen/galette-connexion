/**
 * Chargement de la ville par morceaux, autour du joueur.
 *
 * Rennes entière ne tiendrait ni en mémoire ni dans une image. Elle est donc découpée deux fois :
 * - en secteurs de 1024 m, qui sont les fichiers téléchargés en jouant (data/secteurs/) ;
 * - en carrés de 256 m, qui sont les morceaux construits puis effacés.
 * Les rues, l'eau et les parcs restent toujours en mémoire : la carte en a besoin.
 *
 * Construire un carré prend trop de temps pour une seule image. Les fonctions marquées d'une étoile
 * (« function* ») sont des générateurs : elles s'interrompent à chaque « yield » et reprennent à
 * l'image suivante. Le jeu avance ainsi le chantier de quelques millisecondes par image.
 */
import type { Ville } from './ville.js';
import { ecrisEnseignes } from './enseignes.js';
import { customOf } from '../lieux/surmesure.js';
import { niveau } from '../image/qualite.js';
import { rng } from '../image/textures.js';
import { fosse } from '../transports/metro/tranchee.js';
import { emprise } from '../transports/metro/lignes.js';
import { enBoule } from '../lieux/republique/place.js';
import type { Point } from '../commun/types.js';
import type { Hasard } from '../commun/types.js';

/** Côté d'un carré, puis d'un secteur, en mètres. */
export const TQ = 256,
  SQ = 1024;

/** Décode une liste de points : chacun est écrit par différence avec le précédent, en décimètres. */
export const delta = (valeurs: number[]): Point[] => {
  const o: Point[] = [];
  let x = 0,
    z = 0;
  for (let i = 0; i < valeurs.length; i += 2) o.push([(x += valeurs[i]) / 10, (z += valeurs[i + 1]) / 10]);
  return o;
}; // points écrits par différences, en décimètres
const BORD = 45; // un carré touche aux bâtiments voisins
/** Numéro du carré qui contient un point. */
export const cle = (x: number, z: number): number => Math.floor(x / TQ) * 1000 + Math.floor(z / TQ);
const loin = (carre: any, x: number, z: number): number =>
  Math.hypot(Math.max(carre.x - x, 0, x - carre.x - TQ), Math.max(carre.z - z, 0, z - carre.z - TQ)); // distance au carré

/**
 * Ajoute le chargement par morceaux à une classe de ville (c'est un « mixin » : une classe qui en complète une autre).
 */
export const Quartiers = <T extends new (...a: any[]) => any>(Base: T) =>
  class extends Base {
    /** Secteurs de bâtiments, par nom, et ceux qui viennent d'arriver. */
    sect: Map<string, any>;
    recus: any[];
    /** Dernier endroit autour duquel on a chargé la ville. */
    ou: number[] | null;
    /** Compteur qui change dès qu'un carré apparaît : la carte sait alors qu'elle doit être redessinée. */
    neufs: number;
    /** Carrés à construire, du plus proche au plus lointain. */
    file: any[];
    prochain: number;

    /**
     * Le carré qui contient un point, créé au besoin.
     * b : bâtiments ; roads : rues ; trees : arbres ; blocs : objets affichés ; pret : construit ou non.
     */
    tuile(x: number, z: number) {
      const k = cle(x, z);
      let t = this.tuiles.get(k);
      if (!t)
        this.tuiles.set(
          k,
          (t = {
            k,
            x: Math.floor(x / TQ) * TQ,
            z: Math.floor(z / TQ) * TQ,
            q: Math.floor(x / SQ) + '_' + Math.floor(z / SQ),
            rives: [],
            b: [],
            roads: new Set(),
            rails: new Set(),
            trees: [],
            cross: [],
            green: [],
            terr: [],
            lampes: [],
            blocs: [],
            noms: [],
            chunks: new Map(),
          }),
        );
      return t;
    }
    ici(x: number, z: number) {
      return !this.cur || cle(x, z) == this.cur.k;
    }
    // range chaque élément du plan dans son carré
    decouper() {
      const D = this.D,
        long = (p: any[], champ: string, r: any) => {
          for (let i = 1; i < p.length; i++) {
            const a = p[i - 1],
              b = p[i],
              n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 60) || 1;
            for (let k = 0; k <= n; k++)
              for (const dx of [-10, 10])
                for (const dz of [-10, 10])
                  this.tuile(a[0] + ((b[0] - a[0]) * k) / n + dx, a[1] + ((b[1] - a[1]) * k) / n + dz)[
                    champ
                  ].add(r);
          }
        };
      for (const r of D.roads) long(r.pts, 'roads', r);
      for (const r of this.voies) long(r, 'rails', r);
      for (const c of D.cross) this.tuile(c[0], c[1]).cross.push(c);
      this.eau = new Set();
      for (const p of this.waterP) {
        for (const r of p)
          for (let i = 0; i < r.length; i++) {
            const a = r[i],
              c = r[(i + 1) % r.length],
              n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 60) || 1;
            if (Math.hypot(c[0] - a[0], c[1] - a[1]) > 0.1) this.tuile(...(a as Point)).rives.push([a, c]);
            for (let k = 0; k <= n; k++)
              for (const e of [-8, 8])
                for (const f of [-8, 8])
                  this.eau.add(cle(a[0] + ((c[0] - a[0]) * k) / n + e, a[1] + ((c[1] - a[1]) * k) / n + f));
          }
        for (let x = Math.floor(p.bb[0] / TQ); x <= p.bb[2] / TQ; x++)
          for (let z = Math.floor(p.bb[1] / TQ); z <= p.bb[3] / TQ; z++)
            if (this.dans((x + 0.5) * TQ, (z + 0.5) * TQ, p[0])) this.eau.add(x * 1000 + z);
      }
    }
    // ---------- secteurs ----------
    secteurs(plan: any) {
      this.sect = new Map();
      for (const k of plan.sect) {
        const [i, j] = k.split('_').map(Number);
        this.sect.set(k, { k, x: i * SQ, z: j * SQ, etat: 0, essai: 0 });
      }
      this.recus = [];
    }
    // demande les secteurs proches, oublie les lointains
    demande(x: number, z: number, vue: number) {
      for (const s of this.sect.values()) {
        const d = Math.hypot(Math.max(s.x - x, 0, x - s.x - SQ), Math.max(s.z - z, 0, z - s.z - SQ));
        if (d > vue + 1500 && s.etat == 2 && !s.fixe) this.lache(s);
        if (d > vue + 650 || s.etat || performance.now() < s.essai) continue;
        s.etat = 1;
        fetch(`data/secteurs/${s.k}.json?v=${VERSION}`)
          .then((r) => {
            if (!r.ok) throw r.status;
            return r.json();
          })
          .then((D) => this.recus.push(this.installe(s, D)))
          .catch(() => {
            s.etat = 0;
            s.essai = performance.now() + 4000;
          });
      }
    }
    /** Range les bâtiments, commerces et arbres d'un secteur qui vient d'arriver. */
    *installe(secteur: any, contenu: any): Generator<any> {
      let n = 0;
      for (const b of contenu.b) {
        this.contour(b, secteur.k);
        if (++n % 40 == 0) yield;
      }
      this.devantures(contenu.spots, secteur);
      for (let i = 0; i < contenu.trees.length; i += 2)
        this.tuile(contenu.trees[i], contenu.trees[i + 1]).trees.push([
          contenu.trees[i],
          contenu.trees[i + 1],
        ]);
      secteur.etat = 2;
      this.ou = null;
      this.neufs = (this.neufs || 0) + 1;
    }
    /** Oublie un secteur lointain et tout ce qu'il avait apporté. */
    lache(secteur: any) {
      secteur.etat = 0;
      for (const e of secteur.vitrines || []) this.shopEdges.delete(e);
      secteur.vitrines = null;
      for (const t of this.tuiles.values())
        if (t.q == secteur.k) {
          this.oublie(t);
          Object.assign(t, { b: [], trees: [], terr: [], lampes: [], murs: 0, pose: 0, T: null, A: null });
        }
      const vider = (grille: Map<number, any[]>, pas: number, proprietaire: (e: any) => string) => {
        for (let i = Math.floor((secteur.x - 90) / pas); i <= (secteur.x + SQ + 90) / pas; i++)
          for (let j = Math.floor((secteur.z - 90) / pas); j <= (secteur.z + SQ + 90) / pas; j++) {
            const k = i * 10007 + j,
              l = grille.get(k);
            if (!l) continue;
            const o = l.filter((e) => proprietaire(e) != secteur.k);
            o.length ? grille.set(k, o) : grille.delete(k);
          }
      };
      vider(this.grid, 12, (e) => e.q);
      vider(this.circ, 12, (e) => e[3]);
      vider(this.lgrid, 12, (e) => e.q);
      vider(this.bgrid, 40, (e) => e.q);
      this.lamps = this.lamps.filter((l: any) => l.q != secteur.k);
    }
    // les bâtiments d'un carré et de ses abords sont-ils là ?
    dispo(carre: any) {
      carre.dep ||= [
        ...new Set(
          [0, 1, 2, 3].map(
            (i) =>
              Math.floor((carre.x + (i & 1 ? TQ + BORD : -BORD)) / SQ) +
              '_' +
              Math.floor((carre.z + (i & 2 ? TQ + BORD : -BORD)) / SQ),
          ),
        ),
      ]
        .map((k) => this.sect.get(k))
        .filter(Boolean);
      return carre.dep.every((s: any) => s.etat == 2);
    }
    // murs infranchissables d'un carré
    murs(carre: any) {
      if (!carre || carre.murs) return;
      const s = this.sect.get(carre.q);
      if (s && s.etat != 2) return;
      carre.murs = 1;
      this.qs = carre.q;
      for (const b of carre.b) {
        if (customOf(b)?.open) continue;
        for (const r of [b.r, ...b.hr])
          for (let i = 0; i < r.length; i++) {
            const a = r[i],
              c = r[(i + 1) % r.length];
            if (Math.hypot(c[0] - a[0], c[1] - a[1]) >= 0.05) this.addSeg(a[0], a[1], c[0], c[1], b.H);
          }
      }
      this.qs = null;
    }
    /** Prépare les murs du carré et de ses huit voisins. */
    autour(x: number, z: number) {
      for (const i of [-1, 0, 1])
        for (const j of [-1, 0, 1]) this.murs(this.tuiles.get(cle(x + i * TQ, z + j * TQ)));
    }
    // construction d'un carré, coupée en petites étapes
    *fabrique(carre: any) {
      this.autour(carre.x + TQ / 2, carre.z + TQ / 2);
      this.poser(carre);
      yield;
      for (const b of carre.b) {
        this.building(b);
        yield;
      }
      yield* ecrisEnseignes(this as any as Ville, carre.noms);
      carre.noms = [];
      yield* this.sol(carre);
      this.rive(carre);
      this.meubler(carre);
      yield;
      for (const [k, b] of carre.chunks) {
        this.maille(k, b);
        yield;
      }
      carre.chunks.clear();
      this.relief.fin(carre.k);
      carre.pret = true;
      this.vu = null;
    }
    /** Avance d'une étape la construction d'un carré ; renvoie vrai quand il est fini. */
    pousse(carre: any) {
      carre.g ||= this.fabrique(carre);
      this.actifs.add(carre);
      this.cur = carre;
      this.relief.tq = carre.k;
      try {
        if (carre.g.next().done) {
          carre.g = null;
          return true;
        }
      } finally {
        this.cur = null;
        this.relief.tq = 0;
      }
      return false;
    }
    /** Efface un carré et rend sa mémoire. */
    oublie(carre: any) {
      for (const b of carre.blocs) {
        this.group.remove(b.m);
        b.m.isInstancedMesh ? b.m.dispose() : b.m.geometry.dispose();
        b.m.userData.finir?.();
      }
      carre.blocs = [];
      carre.noms = [];
      carre.chunks.clear();
      carre.g = null;
      carre.pret = false;
      this.relief.oublie(carre.k);
      this.actifs.delete(carre);
    }
    // à chaque image : un peu de travail, le plus proche d'abord ; ms = Infinity pour tout finir
    avance(x: number, z: number, ms: number = 4): void {
      const vue = niveau().vue,
        f = this.ou;
      if (!f || Math.hypot(f[0] - x, f[1] - z) > 24 || f[2] != vue) {
        this.ou = [x, z, vue];
        this.file = [];
        const r = vue + 30;
        for (let i = Math.floor((x - r) / TQ); i <= Math.floor((x + r) / TQ); i++)
          for (let j = Math.floor((z - r) / TQ); j <= Math.floor((z + r) / TQ); j++) {
            const t = this.tuiles.get(i * 1000 + j),
              d = t && loin(t, x, z);
            if (!t || d > r) continue;
            if (d < 330) this.murs(t);
            if (!t.pret && (t.b.length || t.roads.size || t.green.length || t.rives.length || !this.dispo(t)))
              this.file.push([d, t]);
          }
        for (const t of [...this.actifs]) if (loin(t, x, z) > vue + 220) this.oublie(t);
        this.file.sort((a, b) => a[0] - b[0]);
      }
      if (performance.now() > (this.prochain || 0)) {
        this.prochain = performance.now() + 700;
        this.demande(x, z, vue);
      }
      if (this.recus.length) {
        const t0 = performance.now();
        while (this.recus.length && performance.now() - t0 < ms)
          if (this.recus[0].next().done) this.recus.shift();
        if (ms < 1e3) return;
        if (!this.ou) return this.avance(x, z, ms);
      }
      const F = this.file,
        t0 = performance.now();
      while (F.length) {
        const i = F.findIndex((e) => this.dispo(e[1]));
        if (i < 0) return;
        const [d, t] = F[i];
        if (t.pret || this.pousse(t)) F.splice(i, 1);
        if (d > 0 && performance.now() - t0 > (d < 120 ? ms * 2.5 : ms)) return;
      }
    }
    // le sol sous les pieds attend-il encore ses bâtiments ?
    attente(x: number, z: number) {
      const t = this.tuiles.get(cle(x, z));
      return !!t && !this.dispo(t);
    }
    /** Attend que tout soit construit autour d'un point (au démarrage, ou après un grand saut). */
    async attends(x: number, z: number) {
      for (let i = 0; i < 400; i++) {
        this.prochain = 0;
        this.avance(x, z, 60);
        if (this.ou && !this.file.length) return true;
        await new Promise((r) => setTimeout(r, 5));
      }
      return false;
    }
    mailles(objet: any) {
      // enregistre un objet dans le carré en cours, ou parmi les objets permanents
      const g = objet.isInstancedMesh ? objet : objet.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      objet.updateMatrixWorld();
      const s = objet.isInstancedMesh
        ? g.boundingSphere
        : g.boundingSphere.clone().applyMatrix4(objet.matrixWorld);
      (this.cur?.blocs || this.fixes).push({
        m: objet,
        x: s.center.x,
        z: s.center.z,
        r: s.radius,
        objet: objet.isInstancedMesh && !objet.userData.arbre,
      });
      if (this.cur) objet.visible = false;
      this.group.add(objet);
    }
    /** Tous les objets affichables : les permanents, puis ceux des carrés prêts. */
    *blocsVus() {
      yield* this.fixes;
      for (const t of this.actifs) if (t.pret) yield* t.blocs;
    }
    // place arbres, réverbères, tables et bancs une fois pour toutes
    poser(carre: any) {
      if (carre.pose || !this.dispo(carre)) return;
      carre.pose = 1;
      this.qs = carre.q;
      const hasard = rng(Math.abs(carre.k) * 7 + 77),
        libre = (x: any, z: any) => !this.inBuilding(x, z) && !this.inWater(x, z);
      carre.T = [];
      carre.A = [[], []];
      carre.tb = [];
      carre.chs = [];
      carre.um = [[], [], [], [], []];
      carre.bn = [];
      for (const [x, z] of carre.trees) {
        if (fosse(x, z, 0.4)) continue;
        if (!libre(x, z) || emprise(x, z, 2)) continue;
        if (enBoule(x, z)) {
          this.boules.push([x, z]);
          continue;
        }
        const l = [x, 0, z, hasard() * 6, 0.75 + hasard() * 0.5];
        carre.A[hasard() < 0.6 ? 0 : 1].push(l);
        carre.T.push(l);
        this.addCirc(x, z, 0.28);
      }
      semeJardins(this, carre, hasard, libre);
      poseLampadaires(this, carre, libre);
      for (const [a, b, nx, nz, L] of carre.terr) {
        const tx = (b[0] - a[0]) / L,
          tz = (b[1] - a[1]) / L,
          c = (hasard() * 5) | 0,
          n = Math.min(4, Math.floor(L / 2.6));
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) / n) * L,
            x = a[0] + tx * u + nx * 2.3,
            z = a[1] + tz * u + nz * 2.3;
          if (!libre(x, z) || this.carNear(x, z) || this.push({ x, z }, 0.9)) continue;
          carre.tb.push([x, 0, z, 0, 1]);
          if (i % 2 == 0) carre.um[c].push([x, 0, z, hasard() * 2, 1]);
          for (const s of [-1, 1])
            carre.chs.push([x + tx * s * 0.75, 0, z + tz * s * 0.75, Math.atan2(-tx * s, -tz * s), 1]);
          this.addCirc(x, z, 0.4);
        }
      }
      for (const r of carre.roads) {
        if (r.k != 'footway') continue;
        const m = r.pts[r.pts.length >> 1],
          q = r.pts[(r.pts.length >> 1) - 1];
        if (cle(m[0], m[1]) != carre.k || hasard() < 0.6 || !this.auParc(m[0], m[1])) continue;
        const l = Math.hypot(m[0] - q[0], m[1] - q[1]) || 1,
          nx = -(m[1] - q[1]) / l,
          nz = (m[0] - q[0]) / l,
          x = (m[0] + q[0]) / 2 + nx * 2,
          z = (m[1] + q[1]) / 2 + nz * 2;
        if (this.inBuilding(x, z)) continue;
        carre.bn.push([x, 0, z, Math.atan2(-nx, -nz), 1]);
        this.addCirc(x, z, 0.5);
      }
      this.qs = null;
    }
    auParc(x: number, z: number) {
      return this.parks.some((p: any) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && this.dans(x, z, p));
    }
  };

/** Hors du centre, le plan n'a presque pas d'arbres : on sème des jardins dans les vides. */
function semeJardins(ville: any, carre: any, hasard: Hasard, libre: (x: any, z: any) => boolean) {
  // hors du centre, le plan n'a presque pas d'arbres : jardins semés dans les vides
  carre.jardins = [];
  const vides = ville.sansJardin.filter(
    (p: any) => p.x1 > carre.x && p.x0 < carre.x + TQ && p.z1 > carre.z && p.z0 < carre.z + TQ,
  );
  for (let i = 0; i < (carre.b.length < 40 ? 95 : 60); i++) {
    const x = carre.x + hasard() * TQ,
      z = carre.z + hasard() * TQ,
      s = 0.7 + hasard() * 0.55;
    if (
      (x > -640 && x < 1050 && z > -590 && z < 545) ||
      x < ville.D.B[0] ||
      x > ville.D.B[2] ||
      z < ville.D.B[1] ||
      z > ville.D.B[3]
    )
      continue;
    if (
      !libre(x, z) ||
      fosse(x, z, 0.5) ||
      emprise(x, z, 2) ||
      ville.onRoad(x, z, 2.2) ||
      ville.push({ x, z }, 2) ||
      vides.some((p: any) => ville.dans(x, z, p)) ||
      [...carre.rails].some((r) =>
        r.some(
          (p: any[], k: number) =>
            k && ville.sd(x, z, { ax: r[k - 1][0], az: r[k - 1][1], bx: p[0], bz: p[1] }) < 5,
        ),
      )
    )
      continue;
    carre.jardins.push([x, z, 3.5 + hasard() * 5.5]);
    if (hasard() < 0.72) {
      const l = [x, 0, z, hasard() * 6, s];
      carre.A[hasard() < 0.6 ? 0 : 1].push(l);
      carre.T.push(l);
      ville.addCirc(x, z, 0.28);
    }
  }
}

/** Les réverbères le long des rues. */
function poseLampadaires(ville: any, carre: any, libre: (x: any, z: any) => boolean) {
  for (const r of carre.roads) {
    if (!/ary$|resid|living|pedestrian/.test(r.k) || r.b || r.t || r.lampes) continue;
    let acc = 12,
      sd = 1;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1],
        b = r.pts[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (acc < l) {
        const nx = (-(b[1] - a[1]) / l) * sd,
          nz = ((b[0] - a[0]) / l) * sd,
          d = r.w / 2 + 0.8,
          x = a[0] + ((b[0] - a[0]) * acc) / l + nx * d,
          z = a[1] + ((b[1] - a[1]) * acc) / l + nz * d;
        acc += 27;
        sd = -sd;
        if (
          cle(x, z) != carre.k ||
          !libre(x, z) ||
          fosse(x, z, 0.2) ||
          ville.onRoad(x, z, 0.1) ||
          ville.push({ x, z }, 0.5)
        )
          continue;
        let pres = false;
        ville.near(ville.lgrid, x, z, 14, (q: number[]) => {
          if (Math.abs(q[0] - x) + Math.abs(q[2] - z) < 14) pres = true;
        });
        if (pres) continue;
        const L = Object.assign([x, 0, z, Math.atan2(-nx, -nz), 1], { q: carre.q }),
          k = Math.floor(x / 12) * 10007 + Math.floor(z / 12);
        ville.lamps.push(L);
        if (!ville.lgrid.has(k)) ville.lgrid.set(k, []);
        ville.lgrid.get(k).push(L);
        carre.lampes.push(L);
        ville.addCirc(x, z, 0.12);
      }
      acc -= l;
    }
  }
}
