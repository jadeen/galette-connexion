/**
 * Les transports en surface : bus, arrêts, vélos, fiches horaires, et leur dessin sur les cartes.
 *
 * Les bus suivent la position calculée par star.ts. Si un piéton ou une voiture gêne, le bus attend,
 * puis rattrape son retard : c'est un compromis entre « exact » et « crédible ».
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boiteArrondie } from '../commun/geo.js';
import { toon } from '../image/textures.js';
import { panneau } from './metro/catalogue.js';
import { heure, dansMin } from './star.js';
import { niveau, PETIT } from '../image/qualite.js';
import { LIGNES } from './metro/lignes.js';
import type { Couleur } from '../commun/types.js';

const borne = (valeur: number, mini: number, maxi: number): number => Math.max(mini, Math.min(maxi, valeur)),
  /** Ramène un angle entre −π et π, pour tourner par le plus court chemin. */
  angle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)),
  $ = (i: string) => document.getElementById(i),
  /** Neutralise les caractères spéciaux d'un texte avant de l'écrire dans la page. */
  echappe = (texte: any): string => String(texte).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');

/** Donne une couleur unie à une forme. */
const colorie = (forme: THREE.BufferGeometry, couleur: Couleur): THREE.BufferGeometry => {
    forme = forme.index ? forme.toNonIndexed() : forme;
    const q = new THREE.Color(couleur),
      a = new Float32Array(forme.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) a.set([q.r, q.g, q.b], i);
    forme.setAttribute('color', new THREE.BufferAttribute(a, 3));
    forme.deleteAttribute('uv');
    return forme;
  },
  /** Boîte de taille (w, h, d), posée en (x, y, z). */
  boite = (w: number, h: number, d: number, x: number, y: number, z: number, c: Couleur) =>
    colorie(boiteArrondie(w, h, d).translate(x, y, z), c),
  cylindre = (r: number, h: number, x: number, y: number, z: number, c: Couleur, n: number = 12) =>
    colorie(new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z), c);
const matiere = toon({ vertexColors: true, roughness: 0.5 }),
  verre = toon({
    color: 0xbfe2ea,
    transparent: true,
    opacity: 0.24,
    roughness: 0.1,
    side: 2,
    depthWrite: false,
  });

// repère : +z regarde la chaussée
const POTEAU = mergeGeometries([
  cylindre(0.045, 2.7, 0, 1.35, 0, '#4a5058'),
  boite(0.5, 0.5, 0.06, 0.02, 2.55, 0, '#0f8f8a'),
  boite(0.4, 0.75, 0.05, 0, 1.45, 0.03, '#f6f4ee'),
  cylindre(0.16, 0.06, 0, 0.03, 0, '#4a5058'),
]);

/** Abribus : structure, puis parois vitrées. */
const ABRI = mergeGeometries([
    ...[-1.9, 1.9].map((x) => boite(0.08, 2.45, 0.08, x, 1.22, -0.75, '#4a5058')),
    ...[-1.9, 1.9].map((x) => boite(0.08, 2.45, 0.08, x, 1.22, 0.45, '#4a5058')),
    boite(4.2, 0.12, 1.7, 0, 2.5, -0.15, '#3a4048'),
    boite(2.6, 0.08, 0.38, 0.3, 0.5, -0.5, '#b07a48'),
    boite(0.06, 0.5, 0.3, -0.8, 0.25, -0.5, '#4a5058'),
    boite(0.06, 0.5, 0.3, 1.4, 0.25, -0.5, '#4a5058'),
    boite(0.12, 1.7, 1.05, -1.9, 1.35, -0.15, '#0f8f8a'),
  ]),
  ABRIV = mergeGeometries([
    new THREE.BoxGeometry(3.8, 2, 0.03).translate(0, 1.35, -0.75),
    new THREE.BoxGeometry(0.03, 2, 1.1).translate(1.9, 1.35, -0.15),
  ]);
const roue = (z: number) => {
    const g = new THREE.TorusGeometry(0.33, 0.028, 6, 20).rotateY(Math.PI / 2).translate(0, 0.34, z);
    return [colorie(g, '#1c1d20'), cylindre(0.02, 0.1, 0, 0.34, z, '#888')];
  },
  tube = (de: number[], vers: number[], rayon: number, couleur: Couleur) => {
    const A = new THREE.Vector3(...de),
      B = new THREE.Vector3(...vers),
      d = B.clone().sub(A),
      g = new THREE.CylinderGeometry(rayon, rayon, d.length(), 7);
    g.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    ).translate(...A.add(B).multiplyScalar(0.5).toArray());
    return colorie(g, couleur);
  };
export const VELO = mergeGeometries([
  ...roue(-0.52),
  ...roue(0.52),
  tube([0, 0.34, -0.52], [0, 0.42, -0.05], 0.025, '#e8443c'),
  tube([0, 0.42, -0.05], [0, 0.88, -0.2], 0.028, '#e8443c'),
  tube([0, 0.42, -0.05], [0, 0.8, 0.36], 0.035, '#e8443c'),
  tube([0, 0.34, 0.52], [0, 0.98, 0.32], 0.028, '#e8443c'),
  tube([-0.27, 1.02, 0.26], [0.27, 1.02, 0.26], 0.018, '#22252a'),
  boite(0.2, 0.07, 0.27, 0, 0.94, -0.22, '#22252a'),
  boite(0.34, 0.2, 0.26, 0, 0.86, 0.58, '#3a3f46'),
  boite(0.12, 0.1, 0.5, 0, 0.72, -0.5, '#f2f0ea'),
]);

/** Borne d'accroche et totem d'une station de vélos. */
const BORNE = mergeGeometries([
    boite(0.28, 0.75, 0.3, 0, 0.37, 0.72, '#e9ecee'),
    boite(0.2, 0.05, 0.22, 0, 0.77, 0.72, '#0f8f8a'),
  ]),
  TOTEMV = mergeGeometries([
    boite(0.55, 1.9, 0.2, 0, 0.95, 0, '#0f8f8a'),
    boite(0.42, 0.4, 0.02, 0, 1.4, 0.11, '#dff6f4'),
  ]);

/**
 * Tout ce qu'on voit du réseau dans la rue. Les objets répétés (poteaux, vélos…) sont affichés en une fois.
 */
export class Reseau {
  /** horaires et direct (star.ts) */
  star: any;
  /** la ville (ville/ville.ts) */
  city: any;
  scene: THREE.Scene;
  sfx: any;
  toast: (texte: string, duree?: number) => void;
  say: (texte: string, hauteur?: number) => void;
  /** fabrique de véhicules */
  newCar: any;
  /** fait descendre le joueur */
  sortie: any;
  /** bus où se trouve le joueur, ou null */
  bus: any;
  /** bus affichés, réutilisés d'une course à l'autre */
  pool: any[];
  /** place exacte de chaque arrêt au bord du trottoir */
  poses: Map<any, any>;
  /** arrêts proches ; presV : stations de vélos proches */
  pres: any[];
  presV: any[];
  /** girouettes déjà peintes */
  signes: Map<string, any>;
  carteOuverte: any;
  annonce: any;
  S: any[];
  tv: number;
  ta: number;
  tf: number;
  htm: string;
  /** poteaux, abris, vitres, bornes, vélos, totems */
  iP: THREE.InstancedMesh;
  iA: THREE.InstancedMesh;
  iV: THREE.InstancedMesh;
  iB: THREE.InstancedMesh;
  iC: THREE.InstancedMesh;
  iT: THREE.InstancedMesh;

  /** Temps avant de replacer le mobilier. */
  tm: number;
  constructor(options: any) {
    Object.assign(this, options);
    this.bus = null;
    this.pool = [];
    this.S = [];
    this.tv = this.ta = this.tf = 0;
    this.poses = new Map();
    const I = (g: any, n: number, m = matiere, o = 1) => {
      const q = new THREE.InstancedMesh(g, m, n);
      q.count = 0;
      q.frustumCulled = false;
      q.castShadow = !!o;
      q.receiveShadow = !!o;
      this.scene.add(q);
      return q;
    };
    this.iP = I(POTEAU, 60);
    this.iA = I(ABRI, 30);
    this.iV = I(ABRIV, 30, verre, 0);
    this.iB = I(BORNE, 160);
    this.iC = I(VELO, 160);
    this.iT = I(TOTEMV, 8);
    this.signes = new Map();
  }
  // ---------- bus ----------
  /** Panneau lumineux d'un bus : numéro et destination. */
  girouette(ligne: any, destination: string) {
    const k = ligne.n + '|' + destination;
    let p = this.signes.get(k);
    if (!p) {
      p = panneau(512, 96, '#15171a', [[destination, 50, '#ffb52e', 50, 318, 'center', 800, 350]], {
        sombre: 1,
        apres: (g: any) => {
          g.fillStyle = ligne.c;
          g.fillRect(0, 0, 124, 96);
          g.fillStyle = ligne.t;
          g.font = '800 62px Figtree,"Trebuchet MS",sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(ligne.n, 62, 52, 112);
        },
      });
      this.signes.set(k, p);
      if (this.signes.size > 40) {
        const v = this.signes.keys().next().value;
        if (![...this.pool].some((b) => b.cle == v)) {
          this.signes.get(v).libere();
          this.signes.delete(v);
        }
      }
    }
    return [k, p.m];
  }
  /** Fabrique un bus et ses quatre girouettes. */
  neuf() {
    const c = this.newCar('star', '#f4f2ec', 0, 0);
    c.star = true;
    c.sg = [
      [0, 2.72, 5.76, 0, 1.75],
      [0, 2.72, -5.76, Math.PI, 1.3],
      [-1.275, 2.72, 2.6, -Math.PI / 2, 1.5],
      [1.275, 2.72, 2.6, Math.PI / 2, 1.5],
    ].map(([x, y, z, r, w]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.1875), null);
      m.position.set(x, y, z);
      m.rotation.y = r;
      c.bodyG.add(m);
      return m;
    });
    return c;
  }
  /** Met un bus de côté, pour s'en resservir. */
  libere(bus: any) {
    bus.r = null;
    bus.g.visible = false;
    bus.x = bus.z = 1e6;
    bus.vx = bus.vz = bus.v = 0;
    bus.sync(0);
  }
  /** Fait rouler les bus proches. joueur : position du joueur ; obstacles : ce qui peut gêner la route. */
  runBus(dt: number, joueur: any, obstacles: any[]) {
    const S = this.star,
      t = heure.now(),
      maximum = [4, 7, 11][niveau().n ?? (PETIT ? 0 : 2)] || 7,
      portee = Math.min(330, niveau().vue * 0.8),
      choisis = [];
    for (const q of S.actives || []) {
      if (q.l.m) continue;
      const l = S.lieu(q, t + (q.dec || 0)),
        p = S.point(q.p, l.s),
        d = Math.hypot(p[0] - joueur.x, p[1] - joueur.z);
      q.L = l;
      q.P = p;
      if (d < portee || q == this.bus?.r) choisis.push([q == this.bus?.r ? -1 : d, q]);
    }
    choisis.sort((a, b) => a[0] - b[0]);
    choisis.length = Math.min(choisis.length, maximum);
    for (const c of this.pool)
      if (c.r && !choisis.some((e) => e[1] == c.r)) {
        if (c == this.bus) this.descend(true);
        this.libere(c);
      }
    for (const [, q] of choisis) {
      let c = this.pool.find((b) => b.r == q);
      if (!c) {
        c = this.pool.find((b) => !b.r);
        if (!c) {
          this.pool.push((c = this.neuf()));
          this.libere(c);
        }
        c.r = q;
        c.s = q.L.s;
        c.ral = 0;
        c.g.visible = true;
        const [k, m] = this.girouette(q.l, q.p.d);
        c.cle = k;
        for (const x of c.sg) x.material = m;
        c.x = q.P[0];
        c.z = q.P[1];
        c.frais = 1;
      }
      // on suit la position du direct ; si quelqu'un gêne, le bus attend puis rattrape
      const F = [Math.sin(c.yaw), Math.cos(c.yaw)];
      let lim = 16;
      if (!c.frais)
        for (const o of obstacles) {
          if (o == c || (o.r && o.star && o.s === undefined)) continue;
          const dx = o.x - c.x,
            dz = o.z - c.z;
          if (Math.abs(dx) + Math.abs(dz) > 26) continue;
          const f = dx * F[0] + dz * F[1],
            w = Math.abs(dx * F[1] - dz * F[0]),
            g = f - c.T.L / 2 - (o.T ? o.T.L / 2 : 0.4);
          if (
            f > 0 &&
            w < (o.T ? 1.9 : 1.6) &&
            !(o.star && Math.sin(o.yaw) * F[0] + Math.cos(o.yaw) * F[1] < 0)
          )
            lim = Math.min(lim, Math.max(0, (g - 1.2) * 0.9));
        }
      if (lim < 0.4) {
        c.gene = (c.gene || 0) + dt;
        if (c.gene > 3 && c.gene - dt <= 3 && Math.hypot(c.x - joueur.x, c.z - joueur.z) < 30)
          this.sfx.horn();
        if (c.gene > 9) lim = 2.5;
        if (c.gene > 13) c.gene = 0;
      } else if (c.gene > 9) {
        c.gene += dt;
        lim = Math.max(lim, 2.5);
        if (c.gene > 13) c.gene = 0;
      } else c.gene = 0;
      const e = q.L.s - c.s,
        v = c.frais ? 0 : borne(e / Math.max(dt, 0.001), 0, Math.min(lim, 6 + Math.abs(e) * 0.6));
      if ((e > 160 && c != this.bus) || e < -80) {
        c.s = q.L.s;
        c.frais = 1;
      } else c.s += v * dt;
      c.v += (v - c.v) * Math.min(1, dt * 5);
      c.arret = q.L.quai >= 0 && Math.abs(e) < 1.5;
      c.quai = q.L.quai;
      const P = q.p,
        m = S.point(P, c.s),
        a = S.point(P, Math.min(P.S, c.s + 4)),
        b = S.point(P, Math.max(0, c.s - 4)),
        yaw = Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5 ? Math.atan2(a[0] - b[0], a[1] - b[1]) : c.yaw,
        off = this.decale(c, m, dt, yaw),
        X = m[0] - Math.cos(yaw) * off,
        Z = m[1] + Math.sin(yaw) * off,
        y0 = c.yaw;
      c.yaw = c.frais ? yaw : c.yaw + angle(yaw - c.yaw) * Math.min(1, dt * 4);
      c.vx = c.vz = 0;
      c.x = X;
      c.z = Z;
      c.steer = borne((angle(c.yaw - y0) / Math.max(dt, 0.001)) * 0.9, -0.5, 0.5);
      if (c.arret && !c.etaitA && Math.hypot(X - joueur.x, Z - joueur.z) < 25) this.sfx.door();
      c.etaitA = c.arret;
      c.frais = 0;
      c.sync(dt);
    }
  }
  /** Écart entre l'axe de la rue et la voie de droite où roule le bus. */
  decale(bus: any, axe: number[], dt: number, cap: number) {
    if ((bus.td = (bus.td || 0) - dt) <= 0) {
      bus.td = 0.5;
      let w = 0,
        b = 6;
      this.city.near(this.city.rgrid, axe[0], axe[1], 8, (s: any) => {
        const d = this.city.sd(axe[0], axe[1], s),
          l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
        if (
          Math.abs(((s.bx - s.ax) / l) * Math.sin(cap) + ((s.bz - s.az) / l) * Math.cos(cap)) > 0.8 &&
          d < b
        ) {
          b = d;
          w = s.w;
        }
      });
      bus.offB = w > 5.4 ? Math.min(w / 4, 2.2) : 0;
    }
    bus.off = bus.frais ? bus.offB : (bus.off || 0) + (bus.offB - (bus.off || 0)) * Math.min(1, dt * 1.2);
    return bus.off;
  }
  /** Bus à l'arrêt dans lequel on peut monter. */
  proche(joueur: any) {
    for (const c of this.pool) {
      if (!c.r || !c.arret || c.r.L.f < 0.5) continue;
      const f = (joueur.x - c.x) * Math.sin(c.yaw) + (joueur.z - c.z) * Math.cos(c.yaw),
        w = Math.abs((joueur.x - c.x) * Math.cos(c.yaw) - (joueur.z - c.z) * Math.sin(c.yaw));
      if (Math.abs(f) < c.T.L / 2 + 1 && w < c.T.W / 2 + 2.2) return c;
    }
    return null;
  }
  monte(bus: any) {
    this.bus = bus;
    this.sfx.door();
    this.toast(`Bus ${bus.r.l.n}, direction ${bus.r.p.d}`);
    this.annonce = null;
  }
  descend(fin?: any) {
    const c = this.bus;
    if (!c) return;
    this.bus = null;
    this.sortie(c);
    if (fin) this.toast('Ce bus termine son trajet ici.');
  }
  /** Prochain arrêt du bus. */
  suivant(bus: any) {
    const q = bus.r,
      i = q.L.quai >= 0 ? q.L.quai : q.L.i + 1;
    return this.star.R.arrets[q.p.s[Math.min(i, q.p.s.length - 1)]];
  }
  /** Pendant le trajet : annonces et texte d'aide. */
  aBord(): string {
    const c = this.bus,
      a = this.suivant(c);
    if (!c.arret && this.annonce != a) {
      this.annonce = a;
      this.sfx.gong();
      this.say('Prochain arrêt, ' + a.n + '.', 1.1);
      this.toast('Prochain arrêt : ' + a.n);
    }
    if (c.arret && c.quai == c.r.p.s.length - 1 && !c.fini) {
      c.fini = c.r;
      this.toast('Terminus de ce bus dans le jeu, tout le monde descend.');
      this.descend();
      return '';
    }
    if (c.fini != c.r) c.fini = 0;
    return c.arret ? 'E : descendre à ' + a.n : 'Prochain arrêt : ' + a.n;
  }
  // ---------- arrêts et vélos ----------
  /** Place un arrêt au bord de la rue la plus proche, tourné vers la chaussée. */
  oriente(arret: any) {
    let p = this.poses.get(arret);
    if (p) return p;
    if (this.city.attente(arret.x, arret.z)) return null;
    let b = 30,
      n = [0, 1],
      w = 0;
    this.city.near(this.city.rgrid, arret.x, arret.z, 30, (s: any) => {
      if (s.w < 4.4) return;
      const dx = s.bx - s.ax,
        dz = s.bz - s.az,
        l = dx * dx + dz * dz || 1,
        t = borne(((arret.x - s.ax) * dx + (arret.z - s.az) * dz) / l, 0, 1),
        ex = s.ax + dx * t - arret.x,
        ez = s.az + dz * t - arret.z,
        d = Math.hypot(ex, ez);
      if (d < b) {
        b = d;
        w = s.w;
        if (d > 0.3) n = [ex / d, ez / d];
        else {
          const k = Math.sqrt(l);
          n = [-dz / k, dx / k];
        }
      }
    });
    let k = b < 30 ? b - w / 2 - 1.1 : 0;
    if (k > 6) k = 6;
    const q = {
      x: arret.x + n[0] * Math.min(k, 0),
      z: arret.z + n[1] * Math.min(k, 0),
      yaw: Math.atan2(n[0], n[1]),
    };
    const f = { x: q.x, z: q.z };
    if (this.city.inBuilding(f.x, f.z)) Object.assign(f, this.city.free(f.x, f.z, 0.8));
    else this.city.push(f, 0.5);
    q.x = f.x;
    q.z = f.z;
    this.poses.set(arret, q);
    this.city.addCirc(q.x, q.z, 0.1);
    return q;
  }
  /** Affiche les arrêts, abris et vélos autour du joueur. */
  mobilier(joueur: any) {
    const R = this.star.R;
    if (!R) return;
    const O = new THREE.Object3D(),
      D = Math.min(niveau().vue * 0.6, 260),
      A = R.arrets
        .map((a: any): [number, any] => [Math.hypot(a.x - joueur.x, a.z - joueur.z), a])
        .filter((e: any[]) => e[0] < D && e[1].par.some(([p]: any[]) => !R.lignes[p.l].m))
        .sort((a: number[], b: number[]) => a[0] - b[0])
        .slice(0, 60);
    let nP = 0,
      nA = 0;
    const met = (m: any, i: number, x: number, z: number, y: number, h = 0) => {
      O.position.set(x, h, z);
      O.rotation.set(0, y, 0);
      O.scale.setScalar(1);
      O.updateMatrix();
      m.setMatrixAt(i, O.matrix);
    };
    this.pres = [];
    for (const [d, a] of A) {
      const p = this.oriente(a);
      if (!p) continue;
      met(this.iP, nP++, p.x, p.z, p.yaw);
      a.abri ??=
        new Set(a.par.map(([p]: any[]) => p.l)).size > 1 ||
        a.par.some(([p]: any[]) => /^C/.test(R.lignes[p.l].n));
      if (a.abri && nA < 30) {
        const s = Math.sin(p.yaw),
          k = Math.cos(p.yaw),
          x = p.x + 2.6 * k - 0.3 * s,
          z = p.z - 2.6 * s - 0.3 * k;
        if (p.ab === undefined)
          p.ab = ![
            [-2, -0.8],
            [2, -0.8],
            [2, 0.5],
            [-2, 0.5],
          ].some(([u, v]) => this.city.inBuilding(x + u * k + v * s, z - u * s + v * k));
        if (p.ab) {
          met(this.iA, nA, x, z, p.yaw);
          met(this.iV, nA++, x, z, p.yaw);
        }
      }
      if (d < 60) this.pres.push([a, p]);
    }
    let nB = 0,
      nC = 0,
      nT = 0;
    this.presV = [];
    for (const v of R.velos) {
      const d = Math.hypot(v.x - joueur.x, v.z - joueur.z);
      if (d > D) continue;
      const p = this.oriente(v);
      if (!p) continue;
      const s = Math.sin(p.yaw),
        k = Math.cos(p.yaw),
        n = Math.min(v.cap, 20),
        pris = v.cap > 20 ? Math.round((v.v / v.cap) * 20) : Math.min(v.v, n);
      if (nT < 8) met(this.iT, nT++, p.x, p.z, p.yaw);
      for (let i = 0; i < n && nB < 160; i++) {
        const u = 1.1 + i * 0.72,
          x = p.x + u * k - 1.1 * s,
          z = p.z - u * s - 1.1 * k;
        if (this.city.inBuilding(x, z) || this.city.onRoad(x, z, -0.4, 1)) continue;
        met(this.iB, nB++, x, z, p.yaw);
        if (i < pris && nC < 160) met(this.iC, nC++, x, z, p.yaw);
      }
      if (d < 60) this.presV.push([v, p]);
    }
    for (const [m, n] of [
      [this.iP, nP],
      [this.iA, nA],
      [this.iV, nA],
      [this.iB, nB],
      [this.iC, nC],
      [this.iT, nT],
    ] as [any, number][]) {
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
    }
    this.star.veloProche = this.presV.length > 0 || this.carteOuverte;
  }
  /** Station de vélos à portée de main. */
  velo(joueur: any) {
    for (const [v, p] of this.presV || []) if (Math.hypot(joueur.x - p.x, joueur.z - p.z) < 3.4) return v;
    return null;
  }
  // ---------- fiche horaire ----------
  /** Petite fiche affichée près d'un arrêt ou d'une station de vélos. */
  fiche(joueur: any, station: any, dt: number) {
    if ((this.tf -= dt) > 0) return;
    this.tf = 1;
    const E = $('bv'),
      S = this.star,
      R = S.R;
    let h = '';
    const min = (p: any) => {
        const s = p.t - heure.now();
        return s < 45 ? 'proche' : dansMin(p.t);
      },
      lig = (p: any) =>
        `<tr><td><b style="background:${p.l.c};color:${p.l.t}">${echappe(p.l.n)}</b></td><td>${echappe(p.d)}</td><td>${min(p)}${p.live ? '<i title="en direct"></i>' : ''}</td></tr>`;
    if (R && joueur && !station && !this.bus) {
      let b = null,
        d = 6;
      for (const [a, p] of this.pres || []) {
        const q = Math.hypot(joueur.x - p.x, joueur.z - p.z);
        if (q < d) {
          d = q;
          b = a;
        }
      }
      const v = this.velo(joueur);
      if (v && !(v.v + v.l)) h = `<h4>Vélos STAR · ${echappe(v.n)}</h4><p>Station fermée pour le moment.</p>`;
      else if (v)
        h = `<h4>Vélos STAR · ${echappe(v.n)}</h4><p><strong>${v.v}</strong> vélo${v.v > 1 ? 's' : ''} disponible${v.v > 1 ? 's' : ''}, <strong>${v.l}</strong> place${v.l > 1 ? 's' : ''} libre${v.l > 1 ? 's' : ''}</p><small>${S.velosDirect && heure.dec == 0 ? '<i></i> en direct' : 'relevé ' + this.quand()}</small>`;
      else if (b) {
        const l = S.passages([b], 5),
          al = heure.dec
            ? null
            : [...new Set(b.par.map(([p]: any[]) => R.lignes[p.l].id))].flatMap((i) =>
                (S.alertes.get(i) || [])
                  .filter((x: any) => !x.arret || x.arret == b.id)
                  .map((x: any) => [i, x]),
              )[0];
        let t = '';
        if (l.length) t = '<table>' + l.map(lig).join('') + '</table>';
        else {
          const p = S.premier(b);
          t = `<p>${p ? 'Service terminé. Premier bus à ' + heure.hm(p) : 'Pas de passage prévu.'}</p>`;
        }
        h = `<h4>${echappe(b.n)}</h4>${t}${al ? `<p class="al">Info trafic ${echappe(R.lignes.find((x: any) => x.id == al[0])?.n)} : ${echappe((al[1].titre + '. ' + al[1].corps).replace(/\s+/g, ' ').slice(0, 130))}…</p>` : ''}<small>${S.enDirect ? '<i></i> passages en direct' : 'horaires officiels'}</small>`;
      }
    }
    if (h != this.htm) {
      this.htm = h;
      E.innerHTML = h;
      E.hidden = !h;
    }
  }
  /** Date du dernier relevé des vélos, en toutes lettres. */
  quand() {
    const r = this.star.R.releve;
    if (!r) return '';
    const j = Math.floor(heure.local(Date.now() / 1000) / 86400) - Math.floor(heure.local(r) / 86400);
    return (j == 0 ? 'de ' : j == 1 ? 'd’hier à ' : `d’il y a ${j} jours à `) + heure.hm(r);
  }
  // ---------- cartes ----------
  /**
   * Dessine le réseau sur une carte. X, Y : du monde vers l'image ; etendue : mètres visibles ; w, h : taille.
   */
  trace(
    g: CanvasRenderingContext2D,
    X: (x: number) => number,
    Y: (z: number) => number,
    etendue: number,
    w: number,
    h: number,
  ) {
    for (const l of LIGNES) {
      const t = (l.trace ||= (() => {
        const o = [];
        for (let q = 0; q <= l.S; q += 25) o.push(l.axe(q));
        return o;
      })());
      g.beginPath();
      t.forEach((p: number[], i: any) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
      g.lineJoin = 'round';
      g.strokeStyle = '#fff';
      g.lineWidth = 7;
      g.stroke();
      g.strokeStyle = l.c;
      g.lineWidth = 4;
      g.stroke();
    }
    const vu = (x: number, y: number, m = 20) => x > -m && y > -m && x < w + m && y < h + m,
      R = this.star.R;
    if (R && etendue < 900) {
      for (const a of R.arrets) {
        const x = X(a.x),
          y = Y(a.z);
        if (!vu(x, y, 4) || (a.par.length && R.lignes[a.par[0][0].l].m)) continue;
        g.beginPath();
        g.arc(x, y, 3, 0, 7);
        g.fillStyle = '#0f8f8a';
        g.fill();
        g.strokeStyle = '#fff';
        g.lineWidth = 1;
        g.stroke();
      }
      for (const v of R.velos) {
        const x = X(v.x),
          y = Y(v.z);
        if (!vu(x, y)) continue;
        g.fillStyle = '#e8443c';
        g.beginPath();
        g.roundRect(x - 9, y - 7, 18, 14, 4);
        g.fill();
        g.fillStyle = '#fff';
        g.font = '800 10px Figtree,sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(v.v, x, y + 0.5);
      }
    }
    for (const l of LIGNES)
      for (const q of l.st) {
        const x = X(q.x),
          y = Y(q.z);
        if (!vu(x, y)) continue;
        g.beginPath();
        g.arc(x, y, etendue < 2500 ? 7 : 4, 0, 7);
        g.fillStyle = '#fff';
        g.fill();
        g.strokeStyle = l.c;
        g.lineWidth = 3;
        g.stroke();
      }
    if (etendue < 4200)
      for (const q of this.star.actives || []) {
        let p;
        if (q.l.m) {
          const r = q.r;
          if (!r?.L) continue;
          p = r.L.axe(r.s);
        } else {
          p = q.P || this.star.point(q.p, this.star.lieu(q, heure.now() + (q.dec || 0)).s);
        }
        const x = X(p[0]),
          y = Y(p[1]);
        if (!vu(x, y)) continue;
        const k = etendue < 1600;
        g.fillStyle = q.l.c;
        g.strokeStyle = '#fff';
        g.lineWidth = 1.5;
        g.beginPath();
        if (q.l.m) g.roundRect(x - 7, y - 7, 14, 14, 3);
        else if (k) g.roundRect(x - 13, y - 8, 26, 16, 5);
        else g.arc(x, y, 4, 0, 7);
        g.fill();
        g.stroke();
        if (k || q.l.m) {
          g.fillStyle = q.l.t;
          g.font = '800 11px Figtree,sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(q.l.n, x, y + 0.5, 22);
        }
      }
    g.textBaseline = 'alphabetic';
  }
  /** Noms des stations à écrire sur la carte. */
  noms(etendue: number) {
    return etendue < 3200
      ? LIGNES.flatMap((l) => l.st.map((q) => [q.n.replace(/ - .*/, ''), q.x, q.z + 14]))
      : [];
  }
}
