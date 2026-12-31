/**
 * Le métro : deux lignes, trente et quelques stations, des viaducs et des rames à l'heure.
 *
 * Trois repères de position se croisent ici, et tout devient simple quand on les distingue :
 * - la ville : x, y, z, comme partout ailleurs (rue à 0, quais de République à −9,27 m) ;
 * - la ligne : s, la distance parcourue depuis le terminus, en mètres (axe(s) redonne la ville) ;
 * - la station : u le long du quai, v en travers des voies, y au-dessus du quai (loc et glo convertissent).
 *
 * Metro fait vivre l'ensemble à chaque image (step). Ses méthodes sont rangées par thème dans les fichiers
 * voisins : voies, entrees, passage, voyageur, foule. Pour découvrir le reste, lire dans l'ordre :
 * lignes.ts (les tracés), formes.ts (la fabrique), rame.ts, station.ts, puis bouche.ts (vue de la rue).
 *
 * La ville et le sous-sol sont un seul décor. Rien ne se charge quand on descend : les stations proches
 * sont construites pendant que l'on marche encore dans la rue (veille, dans passage.ts).
 * Les couloirs entre la rue et les quais sont dans couloirs.ts, les fosses et rampes dans tranchee.ts.
 */
import * as THREE from 'three';
import PLAN from '../../../data/metro.json';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { voies } from './voies.js';
import { entrees } from './entrees.js';
import { passage } from './passage.js';
import { voyageur } from './voyageur.js';
import { foule } from './foule.js';
import { Lot, sousTerre, mat, lueur } from './formes.js';
import { VOIE, TOUTES, borne, LQ } from './lignes.js';
import { ACCES } from './acces.js';
import { Station } from './station.js';
import { marge, solDe } from './couloirs.js';
import { roule } from '../../commun/audio.js';
import { heure } from '../star.js';
import { rond } from './catalogue.js';
import { toon } from '../../image/textures.js';
import type { Point, ArretMetro } from '../../commun/types.js';
import type { VoiesMetro } from './voies.js';
import type { EntreesMetro } from './entrees.js';
import type { PassageMetro } from './passage.js';
import type { VoyageurMetro } from './voyageur.js';
import type { FouleMetro } from './foule.js';
import type { City } from '../../ville/ville.js';

/** Direction de la voie sous une rame. */
export const p0 = (train: any): Point => train.L.axe(train.s).slice(2);

/** Fait vivre le métro : rames, stations proches, voyageurs, trajets du joueur et caméra. */
export class Metro {
  /** Prêtés par jeu/demarrage.ts : monde, ville, caméra et joueur. */
  scene: THREE.Scene;
  city: City;
  cam: THREE.PerspectiveCamera;
  P: () => any;
  /** Station et rame où se trouve le joueur (null dans la rue). */
  st: any;
  r: any;
  /** Stations construites en ce moment. */
  bati: Map<any, any>;
  /** Groupe qui contient tout ce qui est souterrain. */
  salles: THREE.Group;
  /** Rames affichables, et trains de l'horaire. */
  pool: any[];
  rames: any[];
  /** Voyageurs, et bouches de métro. */
  gens: any[];
  bouches: any[];
  /** Vrai quand la ville est cachée ; fond va de 0 (jour) à 1 (néons). */
  cache: boolean;
  fond: number;
  /** Place du joueur dans la rame : le long, en travers. */
  a: number;
  w: number;
  /** Le reste : petits compteurs et fonctions prêtées par jeu/demarrage.ts. */
  [cle: string]: any;

  /** jeu : ce que le jeu prête au métro (scène, ville, joueur, sons, messages…), défini dans jeu/demarrage.ts. */
  constructor(jeu: any) {
    Object.assign(this, jeu);
    this.nuit = 0;
    this.st = null;
    this.r = null;
    this.bati = new Map();
    this.pool = [];
    this.salles = new THREE.Group();
    const S = this.salles;
    this.scene.add(S);
    // tunnel : anneaux recalés autour du voyageur
    const B = new Lot();
    B.b(-3, 3, -4.3, -4.1, -1.1, 3.1, '#6b6661')
      .b(-3, 3, 4.1, 4.3, -1.1, 3.1, '#6b6661')
      .b(-3, 3, -4.1, 4.1, 3, 3.2, '#5d5854')
      .b(-3, 3, -4.1, 4.1, -1.2, -1.02, '#4d4945')
      .b(-0.2, 0.2, -4.12, -3.95, -1.1, 3.05, '#7d7771')
      .b(-0.2, 0.2, 3.95, 4.12, -1.1, 3.05, '#7d7771')
      .b(-3, 3, -4.1, -3.9, 1.0, 1.08, '#3a3734')
      .b(-3, 3, 3.9, 4.1, 1.0, 1.08, '#3a3734');
    for (const s of [-1, 1])
      for (const v of [s * VOIE - 0.75, s * VOIE + 0.55]) B.b(-3, 3, v, v + 0.2, -1.02, -0.9, '#8f8b84');
    this.tun = new THREE.InstancedMesh(mergeGeometries(B.p), sousTerre(mat), 46);
    const E = new Lot();
    for (const s of [-1, 1]) E.b(1, 2.3, s * 4.03 - 0.05, s * 4.03 + 0.05, 2.1, 2.22, '#ffdca0', E.e);
    this.tunL = new THREE.InstancedMesh(mergeGeometries(E.e), lueur, 46);
    this.tun.frustumCulled = this.tunL.frustumCulled = false;
    S.add(this.tun, this.tunL);
    this.viaducs();
    this.rampes();
    this.bouches = [];
    for (const n in PLAN.bouches)
      (PLAN.bouches as any)[n].forEach((p: any[], i: any) => {
        const L = TOUTES.filter((q) => q.n == n && !q.air),
          s = L[0];
        if (s) this.bouches.push({ x0: p[0], z0: p[1], s, tous: L, p, i });
      });
    this.gens = [];
    this.lies = new Map();
    for (const b of this.bouches)
      if (b.s.D.tranchee) b.pose = this.cherche(b);
      else {
        b.A = ACCES[b.s.n + ' ' + b.i];
        if (b.A) b.pose = { x: b.A.x, z: b.A.z, yaw: b.A.yaw };
      }
    this.bouches = this.bouches.filter((b) => b.pose);
  }
  get toutes() {
    return TOUTES;
  }
  /** Le joueur est-il dans le métro (station ou rame) ? */
  get on() {
    return !!(this.st || this.r);
  }
  /** La ville est-elle cachée en ce moment ? */
  get sous() {
    return !!this.cache;
  }
  get nom() {
    return this.r ? 'Métro ligne ' + this.r.L.n : this.st ? this.st.q.n.replace(/ - /g, '-') : null;
  }
  /** Ligne sur laquelle est le joueur. */
  get L() {
    return this.r ? this.r.L : this.st?.q.l;
  }
  /** Où il se trouve sur cette ligne, en mètres. */
  get s() {
    return this.r ? this.r.s : this.st ? this.st.q.s : 0;
  }
  /** Renvoie une station, en la construisant si besoin. */
  station(fiche: ArretMetro): any {
    let S = this.bati.get(fiche);
    if (!S) {
      this.bati.set(fiche, (S = new Station(fiche, this)));
      this.salles.add(S.g);
      if (!fiche.air) {
        S.acces = this.accesDe(fiche);
        S.voies = new THREE.Group();
        for (const a of S.acces) this.batitAcces(S, a);
        S.g.visible = false;
        this.salles.add(S.voies);
        this.prepare?.(S.g);
        this.prepare?.(S.voies);
        S.file = [];
        for (const G of [S.g, S.voies])
          G.traverse((m: any) => {
            if (m.isMesh && m.visible && m.frustumCulled) {
              m.visible = false;
              S.file.push(m);
            }
          });
      }
    }
    return S;
  }
  // ---------- accès : escaliers et couloirs, en coordonnées de la ville ----------
  largeur(fiche: ArretMetro): number {
    return VOIE + fiche.l.T.W / 2 + 5.3;
  }
  glo(fiche: ArretMetro, u: number, v: number): Point {
    return [fiche.x + fiche.tx * u - fiche.tz * v, fiche.z + fiche.tz * u + fiche.tx * v];
  }
  // place libre pour la caméra
  libre(formes: any[], x: number, y: number, z: number) {
    return formes.some((f) => {
      if (marge(f, x, z) < 0.13) return false;
      const h = solDe(f, x, z);
      return y > h + 0.16 && y < h + f.plaf - 0.13;
    });
  }
  // ---------- à chaque image ----------
  /**
   * Appelée à chaque image. jour : 1 en plein jour, 0 la nuit.
   * Ce qui n'a pas besoin d'être fait à chaque image attend son tour : 0,4 s pour les stations, 1 s pour les écrans.
   */
  step(dt: number, jour: number) {
    this.recrute(dt);
    this.seuil();
    this.horaires();
    const joueur = this.P();
    this.tt = (this.tt || 0) - dt;
    if (this.tt <= 0) {
      this.tt = 0.4;
      this.veille();
      if (!this.r || !this.sous) this.poseBouches();
    }
    for (const [q, S] of this.bati) {
      for (const s of S.cotes) {
        const r = (this.rames || []).filter((r) => r.L == q.l && r.arr == q.i && r.cote == s),
          o = r.reduce((m, r) => Math.max(m, r.o), 0);
        if (S == this.st || (this.r && this.r.arr == q.i && this.r.L == q.l)) {
          if (o > 0.02 && S.o[s] <= 0.02) this.sfx.portes();
          if (o < 0.98 && S.o[s] >= 0.98) this.sfx.carillon();
        }
        S.o[s] = o;
      }
      S.bouge();
      if (S.ligneV) {
        const d = (this.rames || []).reduce(
          (m, r) => (r.L == q.l ? Math.min(m, Math.abs(r.s - q.s)) : m),
          999,
        );
        S.ligneV.color.setRGB(0.05, borne(1.4 - d / 130, 0.16, 1.4), 0.2);
      }
      for (const m of [S.jour])
        m?.color.setRGB(
          ...(jour > 0.5 ? [1.25, 1.3, 1.4] : [0.1 + jour * 2, 0.13 + jour * 2, 0.3 + jour * 1.8]),
        );
    }
    this.te = (this.te || 0) - dt;
    if (this.te <= 0) {
      this.te = 1;
      for (const [q, S] of this.bati)
        if (S == this.st || Math.hypot(q.x - joueur.x, q.z - joueur.z) < 90) this.affiche(S);
    }
    this.dessine();
    this.tunnel();
    this.foule(dt);
    let v = 0;
    if (this.r) v = this.r.vit;
    else if (this.sous)
      for (const r of this.rames || [])
        if (r.L == this.L) v = Math.max(v, r.vit * borne(1 - Math.abs(r.s - this.s) / 90, 0, 1));
    roule(v);
    if (!this.on && this.city.D)
      for (const [q, S] of this.bati)
        if (q.air) {
          const [u, w] = S.loc(joueur.x, joueur.z);
          if (!this.passager() && Math.abs(u) < LQ && Math.abs(w) < S.V && joueur.y < 1) {
            this.st = S;
            joueur.sol = 1;
            joueur.vy = 0;
          }
        }
  }
  /** Écrit les prochains passages sur les écrans d'une station. */
  affiche(station: any) {
    const fiche = station.q,
      ligne = fiche.l;
    for (const ecran of station.ecrans) {
      const arret = this.arr?.get(ligne.n + ecran.dir + '_' + fiche.i),
        passages = ecran.vers && arret ? this.star.passages([arret], 3) : [],
        lignes = [];
      lignes.push([heure.hm(), 46, '#ffd23f', 40, 740, 'right', 800]);
      lignes.push([
        ecran.vers ? '→ ' + ecran.vers.replace(/ - .*/, '').replace('J.F. ', '') : 'Terminus',
        54,
        '#fff',
        42,
        96,
        'left',
        800,
        480,
      ]);
      if (!ecran.vers) lignes.push(['Descente uniquement', 50, '#ffb13d', 170]);
      else if (passages.length)
        passages.forEach((p: any, i: number) => {
          lignes.push([p.d.replace('Cesson - ', ''), 50, '#ffb13d', 116 + i * 64, 24, 'left', 700, 480]);
          lignes.push([this.minutes(p.t), 50, i ? '#ffb13d' : '#7dff9a', 116 + i * 64, 740, 'right', 800]);
        });
      else {
        const p = arret && this.star.R && this.star.premier(arret);
        lignes.push([p ? 'Service terminé' : 'Horaires indisponibles', 48, '#ffb13d', 140]);
        if (p) lignes.push(['Premier métro à ' + heure.hm(p), 48, '#ffb13d', 215]);
      }
      ecran.e.ecrit('#101418', lignes);
      const g = ecran.e.c.getContext('2d');
      rond(g, 50, 42, 30, ligne.c, ligne.n);
      ecran.e.t.needsUpdate = true;
    }
  }
  minutes(instant: number): string {
    const s = instant - heure.now();
    return s < 22 ? 'à quai' : s < 90 ? '1 min' : Math.round(s / 60) + ' min';
  }
}

/** Méthodes rangées dans les fichiers voisins. */
export interface Metro extends VoiesMetro, EntreesMetro, PassageMetro, VoyageurMetro, FouleMetro {}

// Les méthodes rangées dans les fichiers voisins rejoignent la classe.
Object.assign(Metro.prototype, voies, entrees, passage, voyageur, foule);
export const lisseGris = toon({ color: 0x2b323c, roughness: 0.4 });
