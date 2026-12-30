/**
 * Le métro : deux lignes, trente et quelques stations, des viaducs et des rames à l'heure.
 *
 * Trois repères de position se croisent ici, et tout devient simple quand on les distingue :
 * - la ville : x, y, z, comme partout ailleurs (rue à 0, quais de République à −9,27 m) ;
 * - la ligne : s, la distance parcourue depuis le terminus, en mètres (axe(s) redonne la ville) ;
 * - la station : u le long du quai, v en travers des voies, y au-dessus du quai (loc et glo convertissent).
 *
 * Plan du fichier : axes des lignes, fabrique de formes (Lot), rames (Rame), une station (Station),
 * bouches vues de la rue, puis Metro, qui fait vivre l'ensemble à chaque image.
 *
 * La ville et le sous-sol sont un seul décor. Rien ne se charge quand on descend : les stations proches
 * sont construites pendant que l'on marche encore dans la rue (veille).
 * Les couloirs entre la rue et les quais sont dans couloirs.ts, les fosses et rampes dans tranchee.ts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import PLAN from '../data/metro.json';
import { mk, tex, toon, rng } from './textures.js';
import { boiteArrondie } from './geo.js';
import { STATIONS, matiere, panneau, rond } from './stations.js';
import { heure, dansMin } from './star.js';
import { PETIT } from './qualite.js';
import { roule } from './audio.js';
import { TR, TROUS, tranchee } from './tranchee.js';
import {
  FOND,
  SALLE,
  SOR,
  RAYON,
  HP,
  LE,
  LC,
  rep as repere,
  marge,
  solDe,
  yEsc,
  escalierRue,
  chaine,
  seuil as seuilSalle,
  accesFosse,
  videFosse,
  face,
  batitCouloirs,
} from './couloirs.js';
import { ACCES } from './acces.js';
import type { City } from './city.js';
import type { Point3, ArretMetro, Couleur, LigneMetro, Paire, Point } from './types.js';
/** Garde une valeur entre deux limites. */
const borne = (valeur: number, mini: number, maxi: number): number => Math.max(mini, Math.min(maxi, valeur)),
  entre = (a: number, b: number, t: number): number => a + (b - a) * t,
  tourMin = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle)),
  /** Passage de 0 à 1 qui démarre et s'arrête en douceur. */
  adouci = (t: number): number => {
    t = borne(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
/** Déplie une ligne enregistrée en petits pas de 10 cm. */
const delta = (pas: number[]): Point[] => {
  let x = 0,
    z = 0;
  const points: Point[] = [];
  for (let i = 0; i < pas.length; i += 2) points.push([(x += pas[i]) / 10, (z += pas[i + 1]) / 10]);
  return points;
};
export const HV = 5.4,
  VOIE = 1.9,
  HH = 4.8,
  LQ = 27,
  MARCHE = 9.5 / 22,
  PENTE = 0.58; // viaduc, écart des voies, hauteur de la salle, demi-quai
/**
 * Les rames de chaque ligne. W : largeur ; Lc : longueur d'une voiture ; P : place des portes ;
 * ouvert : vrai si l'on passe d'une voiture à l'autre.
 */
const TYPE: Record<string, any> = {
  a: { W: 2.08, Lc: 12.9, P: [-4.2, 0, 4.2], ouvert: 0 },
  b: { W: 2.65, Lc: 11.2, P: [-3.7, 0, 3.7], ouvert: 1 },
};

// ---------- axes ----------
/** Les deux lignes, avec leurs stations (st), leur axe, leur profondeur et leurs parties aériennes. */
export const LIGNES: LigneMetro[] = PLAN.lignes.map((l) => {
  const p = delta(l.p),
    cum = [0];
  for (let i = 1; i < p.length; i++)
    cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const n = p.length - 1;
  const brut = (s: number): Point => {
    let a = 0,
      b = n;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      cum[m] <= s ? (a = m) : (b = m);
    }
    const L = cum[b] - cum[a] || 1,
      u = (s - cum[a]) / L;
    return [p[a][0] + (p[b][0] - p[a][0]) * u, p[a][1] + (p[b][1] - p[a][1]) * u];
  }; // prolongé tout droit aux deux bouts
  const st = l.st.map((q0, i) => {
    const q = q0.n == 'République' ? { ...q0, s: q0.s + 11.85 } : q0,
      c = brut(q.s),
      a = brut(q.s - 25),
      b = brut(q.s + 25),
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return {
      ...q,
      i,
      l: null as LigneMetro,
      cle: l.n + ' ' + q.n,
      x: c[0],
      z: c[1],
      tx: (b[0] - a[0]) / d,
      tz: (b[1] - a[1]) / d,
      D: STATIONS[l.n + ' ' + q.n],
    };
  });
  const S0 = -170,
    S1 = l.S + 170,
    T: any[] = [];
  for (let s = S0; s <= S1; s += 2) {
    const q = st.reduce((x, y) => (Math.abs(y.s - s) < Math.abs(x.s - s) ? y : x)),
      d = s - q.s,
      w = adouci((74 - Math.abs(d)) / 42),
      r = brut(s);
    T.push([entre(r[0], q.x + q.tx * d, w), entre(r[1], q.z + q.tz * d, w)]);
  } // quais bien droits
  /** Point de la ligne à la distance s, et direction de la voie : [x, z, dx, dz]. */
  const axe = (s: number): number[] => {
    const k = borne((s - S0) / 2, 0, T.length - 1.001),
      i = k | 0,
      u = k - i,
      a = T[i],
      b = T[i + 1],
      q = T[Math.max(0, i - 2)],
      r = T[Math.min(T.length - 1, i + 3)],
      d = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (r[0] - q[0]) / d, (r[1] - q[1]) / d];
  };
  const air = l.air.map(([a, b]): Paire => [a < 60 ? S0 : a, b > l.S - 60 ? S1 : b]),
    L: LigneMetro = { ...l, st, axe, air, T: TYPE[l.n], S0, S1 };
  for (const q of st) q.l = L;
  const bas =
    l.n == 'b' ? st.filter((q) => l.st.length && /^(Sainte-Anne|Gares)$/.test(q.n)).map((q) => q.s) : [];
  L.fond = (s: number) =>
    FOND - 10.8 * bas.reduce((m, q) => Math.max(m, adouci((330 - Math.abs(s - q)) / 270)), 0);
  /* la ligne b passe sous la a aux correspondances */ L.h = (s: number) => {
    let h = L.fond(s);
    for (const [a, b] of air) h = Math.max(h, s < a ? HV - (a - s) * 0.1 : s > b ? HV - (s - b) * 0.1 : HV);
    return h;
  };
  L.dehors = (s: any) => L.h(s) > -0.7;
  for (const q of st as ArretMetro[]) q.y0 = q.air ? HV : L.fond(q.s);
  return L;
});
/** Toutes les stations des deux lignes. */
export const TOUTES = LIGNES.flatMap((l) => l.st);
// sous un viaduc ou dans l'emprise d'une station aérienne : on n'y construit rien
const zones = LIGNES.flatMap((l) =>
  l.air.map(([a, b]) => {
    const p = [];
    for (let s = a; s <= b; s += 8) p.push(l.axe(s));
    const X = p.map((q) => q[0]),
      Z = p.map((q) => q[1]);
    return [Math.min(...X) - 45, Math.max(...X) + 45, Math.min(...Z) - 45, Math.max(...Z) + 45];
  }),
);
export const emprise = (x: number, z: number, marge: number = 0): boolean =>
  zones.some((e) => x > e[0] && x < e[1] && z > e[2] && z < e[3]) &&
  LIGNES.some(
    (l) =>
      l.st.some(
        (q) =>
          q.air &&
          Math.abs((x - q.x) * q.tx + (z - q.z) * q.tz) < 32 + marge &&
          Math.abs((x - q.x) * -q.tz + (z - q.z) * q.tx) < 10 + marge,
      ) ||
      l.air.some(([a, b]) => {
        for (let s = a; s <= b; s += 8) {
          const p = l.axe(s);
          if (Math.hypot(p[0] - x, p[1] - z) < 5.5 + marge) return true;
        }
        return false;
      }),
  );

// ---------- fabrique : tout est posé en repère de quai, u le long de la voie, v en travers, y vers le haut ----------
/** Donne une couleur unie à une forme. */
const colorie = (forme: THREE.BufferGeometry, couleur: Couleur): THREE.BufferGeometry => {
  forme = forme.index ? forme.toNonIndexed() : forme;
  const q = new THREE.Color(couleur),
    a = new Float32Array(forme.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) a.set([q.r, q.g, q.b], i);
  forme.setAttribute('color', new THREE.BufferAttribute(a, 3));
  forme.deleteAttribute('uv');
  return forme;
};
const mat = toon({ vertexColors: true, roughness: 0.7 }),
  lisse = toon({ vertexColors: true, roughness: 0.3, metalness: 0.15 }),
  vitre = toon({
    color: 0xbfe2ea,
    transparent: true,
    opacity: 0.2,
    roughness: 0.08,
    side: 2,
    depthWrite: false,
  }),
  lueur = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
// sous terre, l'éclairage est celui des néons : il ne dépend ni du soleil ni de l'heure
const jumeau = new Map();
/** Renvoie la jumelle souterraine d'une matière : même aspect, mais éclairée par les néons. */
function sousTerre(matiere: any): any {
  if (matiere == lueur || matiere == vitre || matiere.isMeshBasicMaterial) return matiere;
  let jumelle = matiere.userData.sous || jumeau.get(matiere);
  if (jumelle) return jumelle;
  jumelle = new THREE.MeshBasicMaterial({
    map: matiere.map,
    vertexColors: matiere.vertexColors,
    side: matiere.side,
    color: matiere.color.clone(),
  });
  jumelle.userData.fort = { value: 1 + (matiere.emissiveMap ? matiere.emissiveIntensity * 0.8 : 0) };
  jumelle.onBeforeCompile = (s: any) => {
    s.uniforms.fort = jumelle.userData.fort;
    s.vertexShader =
      'varying vec3 vNs;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec3 nq=normal;\n#ifdef USE_INSTANCING\nnq=mat3(instanceMatrix)*nq;\n#endif\nvNs=mat3(modelMatrix)*nq;',
      );
    s.fragmentShader =
      'varying vec3 vNs;uniform float fort;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nvec3 nn=normalize(vNs)*(gl_FrontFacing?1.:-1.);diffuseColor.rgb*=fort*1.13*(mix(vec3(.40,.36,.40),vec3(.68,.645,.60),nn.y*.5+.5)+vec3(.30,.275,.24)*max(0.,dot(nn,vec3(.259,.864,.432)))+vec3(.05,.045,.04)*abs(nn.x));',
      );
  };
  jumelle.customProgramCacheKey = () => 'sousterre';
  jumeau.set(matiere, jumelle);
  matiere.addEventListener('dispose', () => {
    jumeau.delete(matiere);
    jumelle.dispose();
  });
  return jumelle;
}
/** Fabrique de formes : on y ajoute boîtes, murs et sols, puis monte() les fond en quelques objets. */
class Lot {
  /** Formes mates. */
  p: THREE.BufferGeometry[];
  /** Formes lisses, un peu brillantes. */
  l: THREE.BufferGeometry[];
  /** Vitres. */
  v: THREE.BufferGeometry[];
  /** Formes lumineuses. */
  e: THREE.BufferGeometry[];
  /** Formes texturées, rangées par matière. */
  t: Map<any, THREE.BufferGeometry[]>;
  g: THREE.Object3D;
  /** Panneaux et écrans, ajoutés un par un. */
  poses: THREE.Mesh[];

  constructor() {
    this.p = [];
    this.l = [];
    this.v = [];
    this.e = [];
    this.t = new Map();
  }
  /** Boîte entre deux bornes sur chaque axe. rond : arrondit les arêtes. */
  b(
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    y0: number,
    y1: number,
    couleur: Couleur,
    lot: THREE.BufferGeometry[] = this.p,
    rond: number = 0,
  ): this {
    const g = rond
      ? boiteArrondie(v1 - v0, y1 - y0, u1 - u0)
      : new THREE.BoxGeometry(v1 - v0, y1 - y0, u1 - u0);
    lot.push(colorie(g.translate(-(v0 + v1) / 2, (y0 + y1) / 2, (u0 + u1) / 2), couleur));
    return this;
  }
  cyl(
    u: number,
    v: number,
    y0: number,
    y1: number,
    rayon: number,
    couleur: Couleur,
    lot: THREE.BufferGeometry[] = this.p,
    cotes: number = 16,
  ): this {
    lot.push(
      colorie(
        new THREE.CylinderGeometry(rayon, rayon, y1 - y0, cotes).translate(-v, (y0 + y1) / 2, u),
        couleur,
      ),
    );
    return this;
  }
  // face texturée : a-b au sol, de y0 à y1 ; une dalle fait 4 m
  /** bosse : relief du mur, en mètres (roche apparente). */
  mur(
    matiere: any,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    y0: number,
    y1: number,
    bosse: number = 0,
  ): this {
    const L = Math.hypot(u1 - u0, v1 - v0),
      H = y1 - y0;
    if (L < 0.02 || H < 0.02) return this;
    const k = bosse ? 0.5 : 99,
      g = new THREE.PlaneGeometry(L, H, Math.ceil(L / k), Math.ceil(H / k)),
      P = g.attributes.position,
      U = g.attributes.uv,
      a = Math.atan2(-(v1 - v0), u1 - u0);
    for (let i = 0; i < P.count; i++) {
      const l = P.getX(i) + L / 2,
        y = P.getY(i) + H / 2 + y0;
      U.setXY(i, (l + u0 + v0) / 4, y / 4);
      if (bosse) {
        const bord = l < 0.05 || l > L - 0.05 ? 0 : 1,
          q = l + u0;
        P.setZ(
          i,
          bord *
            bosse *
            (bosse > 0.3
              ? Math.sin(q * 0.9 + Math.sin(y * 1.3) * 1.4) * 0.5 + Math.sin(y * 2.1 + q * 0.5) * 0.3 + 0.3
              : (Math.sin(q * 91.7 + y * 47.3) * 43758.5) % 1),
        );
      }
    }
    g.rotateY(a - Math.PI / 2).translate(-(v0 + v1) / 2, (y0 + y1) / 2, (u0 + u1) / 2);
    if (bosse) g.computeVertexNormals();
    if (!this.t.has(matiere)) this.t.set(matiere, []);
    this.t.get(matiere).push(g);
    return this;
  }
  /** Sol texturé, ou plafond avec bas. */
  sol(matiere: any, u0: number, u1: number, v0: number, v1: number, y: number, bas: number = 0): this {
    const g = new THREE.PlaneGeometry(v1 - v0, u1 - u0)
        .rotateX(bas ? Math.PI / 2 : -Math.PI / 2)
        .translate(-(v0 + v1) / 2, y, (u0 + u1) / 2),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) g.attributes.uv.setXY(i, P.getX(i) / 4, P.getZ(i) / 4);
    if (!this.t.has(matiere)) this.t.set(matiere, []);
    this.t.get(matiere).push(g);
    return this;
  }
  /** Panneau plat, tourné de yaw. */
  pan(
    matiere: any,
    largeur: number,
    hauteur: number,
    u: number,
    v: number,
    y: number,
    cap: number,
    groupe: any = this.g,
  ): THREE.Mesh {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(largeur, hauteur), matiere);
    q.position.set(-v, y, u);
    q.rotation.y = cap;
    (this.poses ||= []).push(q);
    return q;
  }
  /**
   * Fond toutes les formes ajoutées et les place dans le groupe G. sous : utilise l'éclairage souterrain.
   */
  monte(groupe: THREE.Object3D, ombre: any = 0, sous: any = 0) {
    const fond = (formes: THREE.BufferGeometry[], matiere: any, porteOmbre?: number) => {
      if (!formes.length) return;
      const q = new THREE.Mesh(mergeGeometries(formes), sous ? sousTerre(matiere) : matiere);
      q.castShadow = (ombre && porteOmbre) as any;
      q.receiveShadow = !!ombre;
      groupe.add(q);
      return q;
    };
    fond(this.p, mat, 1);
    fond(this.l, lisse, 1);
    fond(this.e, lueur);
    for (const [m, l] of this.t) fond(l, m, 1);
    const v = fond(this.v, vitre);
    if (v) v.renderOrder = 3;
    for (const q of this.poses || []) {
      if (sous) q.material = sousTerre(q.material);
      groupe.add(q);
    }
    return groupe;
  }
}
// ---------- rames ----------
const rameGeo: Record<string, any> = {};
/** Modèle d'une voiture de métro de la ligne n, et de la couleur donnée : caisse, sièges, barres, portes. */
function geoRame(ligne: string, couleur: Couleur) {
  if (rameGeo[ligne]) return rameGeo[ligne];
  const T = TYPE[ligne],
    B = new Lot(),
    w = T.W / 2,
    L = T.Lc / 2,
    corps = '#eceeee',
    nuit = '#22262c',
    siege = ligne == 'a' ? '#c8424a' : '#2f9a5e',
    PL = 0.66;
  B.b(-L, L, -w, w, -0.14, 0, '#8b8f95')
    .b(-L + 0.3, L - 0.3, -w + 0.12, w - 0.12, -0.62, -0.14, '#30343a')
    .b(-L, L, -w + 0.05, w - 0.05, 2.2, 2.3, '#f4f4f0', B.l)
    .b(-L + 0.1, L - 0.1, -w + 0.3, w - 0.3, 2.3, 2.46, '#c9cdd0', B.l);
  for (const z of [-L + 1.6, L - 1.6])
    for (const s of [-1, 1])
      B.p.push(
        colorie(
          new THREE.CylinderGeometry(0.42, 0.42, 0.24, 18)
            .rotateZ(Math.PI / 2)
            .translate(s * (w - 0.3), -0.6, z),
          '#17181a',
        ),
      );
  const bords = [-L, ...T.P.flatMap((p: number): Paire => [p - PL, p + PL]), L];
  for (const s of [-1, 1]) {
    const v = (a: number, b: number): Paire => (s > 0 ? [w - b, w - a] : [-w + a, -w + b]),
      [v0, v1] = v(0, 0.07);
    for (let i = 0; i < bords.length; i += 2) {
      const a = bords[i],
        b = bords[i + 1];
      B.b(a, b, v0, v1, -0.3, 0.86, corps, B.l)
        .b(a, b, ...v(-0.012, 0), 0.5, 0.72, couleur, B.l)
        .b(a, b, v0, v1, 1.86, 2.22, nuit, B.l)
        .b(a, a + 0.1, v0, v1, 0.86, 1.86, nuit, B.l)
        .b(b - 0.1, b, v0, v1, 0.86, 1.86, nuit, B.l);
      B.b(a + 0.1, b - 0.1, ...v(0.02, 0.04), 0.86, 1.86, '#fff', B.v);
      if (b - a > 1.6 || i == 0 || i == bords.length - 2) {
        const m = (a + b) / 2,
          l = Math.min(0.95, (b - a) / 2 - 0.2);
        B.b(m - l, m + l, ...v(0.08, 0.5), 0.3, 0.45, siege, B.p, 1)
          .b(m - l, m + l, ...v(0.08, 0.17), 0.45, 0.98, siege, B.p, 1)
          .b(m - l, m + l, ...v(0.1, 0.44), 0, 0.3, '#3a3f46');
      }
    }
    for (const p of T.P) B.b(p - PL, p + PL, v0, v1, 1.98, 2.22, nuit, B.l);
  }
  for (const p of T.P)
    for (const s of [-1, 1]) B.cyl(p + s * 0.95, s * (w - 0.55), 0, 2.2, 0.018, '#ffc53a', B.l, 8);
  for (const s of [-1, 1])
    B.b(-L + 0.3, L - 0.3, s * w * 0.5 - 0.07, s * w * 0.5 + 0.07, 2.17, 2.2, '#fff6e6', B.e);
  // bouts : pare-brise d'un côté, cloison ou soufflet de l'autre (la voiture est retournée pour l'autre bout)
  B.b(L - 0.06, L, -w, w, -0.35, 0.8, corps, B.l)
    .b(L, L + 0.1, -w * 0.82, w * 0.82, -0.3, 0.62, nuit, B.l)
    .b(L - 0.06, L, -w, w, 1.9, 2.24, nuit, B.l)
    .b(L - 0.03, L - 0.02, -w + 0.08, w - 0.08, 0.8, 1.9, '#fff', B.v);
  for (const s of [-1, 1])
    B.b(L - 0.06, L, s > 0 ? w - 0.1 : -w, s > 0 ? w : -w + 0.1, 0.8, 1.9, nuit, B.l).b(
      L + 0.1,
      L + 0.13,
      s * w * 0.62 - 0.16,
      s * w * 0.62 + 0.16,
      0.28,
      0.42,
      '#fff4d0',
      B.e,
    );
  B.b(L + 0.02, L + 0.05, -0.55, 0.55, 1.95, 2.15, couleur, B.e);
  if (T.ouvert)
    for (const s of [-1, 1])
      B.b(-L - 0.25, -L, s > 0 ? w - 0.3 : -w + 0.1, s > 0 ? w - 0.1 : -w + 0.3, -0.1, 2.2, '#4a4f57');
  else
    B.b(-L, -L + 0.06, -w, w, -0.3, 0.8, corps, B.l)
      .b(-L, -L + 0.06, -w, w, 1.9, 2.24, nuit, B.l)
      .b(-L + 0.02, -L + 0.03, -w, w, 0.8, 1.9, '#fff', B.v);
  if (T.ouvert)
    B.b(-L - 0.25, -L, -w + 0.2, w - 0.2, -0.1, 0, '#4a4f57').b(
      -L - 0.25,
      -L,
      -w + 0.2,
      w - 0.2,
      2.1,
      2.2,
      '#4a4f57',
    );
  const P = {
    lisse: mergeGeometries(B.l),
    plain: mergeGeometries(B.p),
    v: mergeGeometries(B.v),
    e: mergeGeometries(B.e),
    portes: [] as any[],
  };
  for (const s of [-1, 1])
    for (const k of [-1, 1]) {
      const D = new Lot();
      for (const p of T.P) {
        const a = k < 0 ? p - PL : p,
          b = k < 0 ? p : p + PL,
          v = (x: number, y: number): Paire => (s > 0 ? [w - y, w - x] : [-w + x, -w + y]);
        D.b(a + 0.01, b - 0.01, ...v(-0.03, 0.02), -0.05, 0.8, corps)
          .b(a + 0.01, b - 0.01, ...v(-0.03, 0.02), 1.75, 1.98, corps)
          .b(a + 0.01, a + 0.1, ...v(-0.03, 0.02), 0.8, 1.75, corps)
          .b(b - 0.1, b - 0.01, ...v(-0.03, 0.02), 0.8, 1.75, corps)
          .b(a + 0.1, b - 0.1, ...v(-0.02, 0), 0.8, 1.75, '#51707c');
      }
      P.portes.push([s, k, mergeGeometries(D.p)]);
    }
  return (rameGeo[ligne] = P);
}
/**
 * Une rame affichée : deux voitures dos à dos. Il n'en existe que quelques-unes, prêtées aux trains visibles.
 */
class Rame {
  /** Ligne. */
  L: LigneMetro;
  g: THREE.Group;
  /** Les deux voitures. */
  v: any[];
  /** Train de l'horaire représenté en ce moment. */
  r: any;

  constructor(ligne: LigneMetro) {
    this.L = ligne;
    this.g = new THREE.Group();
    const G = geoRame(ligne.n, ligne.c);
    this.v = [-1, 1].map((k) => {
      const g: any = new THREE.Group(),
        a = (q: any, m: any, o?: number) => {
          const x = new THREE.Mesh(q, m);
          x.castShadow = !!o;
          x.receiveShadow = !!o;
          g.add(x);
          return x;
        };
      a(G.lisse, lisse, 1);
      a(G.plain, mat, 1);
      a(G.e, lueur);
      const v = a(G.v, vitre);
      v.renderOrder = 2;
      g.portes = G.portes.map(([s, d, q]: any[]) => {
        const x = a(q, lisse, 1);
        return [s, d, x];
      });
      g.k = k;
      this.g.add(g);
      return g;
    });
  }
  /** Place la rame sur sa voie et ouvre ses portes. */
  pose(train: any) {
    const { L } = this;
    for (const g of this.v) {
      const p = L.axe(train.s + (g.k * L.T.Lc) / 2),
        h = L.h(train.s + (g.k * L.T.Lc) / 2);
      g.position.set(p[0] - p[3] * train.v, h, p[1] + p[2] * train.v);
      g.rotation.set(0, Math.atan2(p[2], p[3]) + (g.k < 0 ? Math.PI : 0), 0, 'YXZ');
      g.rotation.x = (-(L.h(train.s + g.k * L.T.Lc) - L.h(train.s)) / L.T.Lc) * g.k;
      for (const [s, d, m] of g.portes) {
        m.position.z = s * g.k == train.cote ? d * train.o * 0.62 : 0;
      }
    }
  }
}
// ---------- une station ----------
const SOLS = new Map();
const carrelage = (couleur: Couleur) => {
  if (!SOLS.has(couleur)) {
    const q = mk(512, 512),
      g = q.getContext('2d'),
      R = rng(9);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        g.fillStyle = '#' + new THREE.Color(couleur).multiplyScalar(0.93 + R() * 0.12).getHexString();
        g.fillRect(i * 64, j * 64, 64, 64);
        g.strokeStyle = '#0000001c';
        g.lineWidth = 3;
        g.strokeRect(i * 64, j * 64, 64, 64);
      }
    const t = tex(q);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    SOLS.set(couleur, toon({ map: t, roughness: 0.45 }));
  }
  return SOLS.get(couleur);
};
const matGris = toon({ color: 0x5a554e });
/**
 * Une station : son décor, ses murs, ses portes et ses panneaux, d'après la fiche écrite dans stations.ts.
 */
class Station {
  /** Fiche de la station : ligne, position, direction, altitude. */
  q: ArretMetro;
  /** Le métro. */
  M: any;
  B: Lot;
  /** Distance de l'axe au bord du quai. */
  E: number;
  /** Distance de l'axe au mur du fond. */
  V: number;
  /** Panneaux. */
  P: any[];
  g: THREE.Group;
  /** Obstacles : [u0, u1, v0, v1, y0, y1]. */
  box: number[][];
  /** Sols où l'on marche. */
  sols: any[];
  /** Ouverture des portes de chaque quai, de 0 à 1. */
  o: Record<number, number>;
  /** Quais existants : 1, −1 ou les deux. */
  cotes: number[];
  /** Bord gauche de la station. */
  vm: number;
  /** Hauteur du plafond. */
  HC: number;
  /** Escaliers et couloirs qui mènent ici. */
  acces: any[];
  /** Objets à envoyer un par un à la carte graphique. */
  file: THREE.Object3D[] | null;
  /** Objets à jeter quand on quitte la station. */
  jette: any[];
  /** Zones sans obstacle, et ouvertures vers les couloirs. */
  libres: any[];
  sorties: any[];
  /** Ajoute un obstacle. */
  plein: (...bornes: number[]) => any;
  /** Largeur occupée par les escaliers : [début, fin]. */
  escalier: number[];
  /** Portes palières mobiles, et écrans d'information. */
  vantaux: any[];
  ecrans: any[];
  /** Matières dont la couleur change : lumière du jour, ligne lumineuse qui annonce la rame. */
  jour: THREE.MeshBasicMaterial;
  ligneV: THREE.MeshBasicMaterial;
  piliers: any[];
  /** Vrai quand le voyageur est sur l'escalier mécanique. */
  mecanique: number;

  /**
   * Construit ce qui est commun à toutes : quais, portes palières, bancs, escaliers, noms et écrans.
   * Puis dessous(), salle() ou dessus() ajoute ce qui dépend du type de station.
   */
  constructor(fiche: ArretMetro, metro: any) {
    this.q = fiche;
    this.M = metro;
    const D = fiche.D,
      L = fiche.l,
      air = !!fiche.air,
      B = (this.B = new Lot()),
      E = (this.E = VOIE + L.T.W / 2 + 0.1),
      V = (this.V = E + 5.2),
      uni = D.uni;
    this.g = new THREE.Group();
    this.g.position.set(fiche.x, fiche.y0, fiche.z);
    this.g.rotation.y = Math.atan2(fiche.tx, fiche.tz);
    this.jette = [];
    this.box = [];
    this.sols = [];
    this.libres = [];
    this.o = { 1: 0, [-1]: 0 };
    this.cotes = uni ? [1] : [1, -1];
    this.vm = uni ? 0.1 : -V;
    this.sorties = [];
    const acc = L.c,
      P: number[] = (this.P = []);
    for (const k of [-1, 1]) for (const p of L.T.P) P.push(k * (L.T.Lc / 2 + p));
    const obstacle = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) =>
        this.box.push([u0, u1, v0, v1, y0, y1]),
      /** Sol horizontal. */
      plat = (u0: number, u1: number, v0: number, v1: number, y: number) =>
        this.sols.push([u0, u1, v0, v1, y, y]),
      /** Sol incliné, de ya (en u0) à yb (en u1). */
      pente = (u0: number, u1: number, v0: number, v1: number, ya: number, yb: number) =>
        this.sols.push([u0, u1, v0, v1, ya, yb]);
    this.plein = obstacle;
    const rep = D.tranchee,
      sol = carrelage(rep ? '#cdb594' : D.mur == 'grotte' ? '#b9aa98' : '#c9c7c2'),
      PH = 2.15;
    for (const s of this.cotes) {
      const r = (a: number, b: number): Paire => (s > 0 ? [a, b] : [-b, -a]),
        W0 = V - 2.2,
        W1 = V - 0.2;
      this.escalier = [W0, W1];
      // quai, nez de quai et bande jaune
      if (air) {
        B.sol(sol, -LQ, LQ, ...r(E, W0), 0)
          .sol(sol, -10, 10, ...r(W0, V), 0)
          .sol(sol, -LQ, -18.6, ...r(W0, V), 0)
          .sol(sol, 18.6, LQ, ...r(W0, V), 0);
        plat(-LQ, LQ, ...r(E - 0.5, W0), 0);
        plat(-10, 10, ...r(W0, V), 0);
        plat(-LQ, -18.6, ...r(W0, V), 0);
        plat(18.6, LQ, ...r(W0, V), 0);
        B.b(-LQ, LQ, ...r(E, W0), -0.5, -0.02, '#a7a49e')
          .b(-10, 10, ...r(W0, V), -0.5, -0.02, '#a7a49e')
          .b(-LQ, -18.6, ...r(W0, V), -0.5, -0.02, '#a7a49e')
          .b(18.6, LQ, ...r(W0, V), -0.5, -0.02, '#a7a49e');
      } else {
        B.sol(sol, -LQ, LQ, ...r(E, V), 0);
        plat(-LQ, LQ, ...r(E - 0.5, V), 0);
      }
      B.b(-LQ, LQ, ...r(E - 0.04, E + 0.02), -1.05, 0, '#77736d');
      if (rep) for (const p of P) B.b(p - 0.95, p + 0.95, ...r(E + 0.16, E + 1.5), 0, 0.012, '#75695c');
      else B.b(-LQ, LQ, ...r(E + 0.22, E + 0.42), 0, 0.012, '#ffcf3a');
      if (!rep)
        for (const p of P)
          B.b(p - 0.7, p + 0.7, ...r(E + 0.5, E + 0.56), 0, 0.013, '#fff')
            .b(p - 0.72, p - 0.66, ...r(E + 0.5, E + 1.3), 0, 0.013, '#fff')
            .b(p + 0.66, p + 0.72, ...r(E + 0.5, E + 1.3), 0, 0.013, '#fff');
      // portes palières : vitrage fixe entre les portes, linteau lumineux, vantaux mobiles
      const T = [-LQ, ...[...P].sort((a, b) => a - b).flatMap((p): Point => [p - 0.7, p + 0.7]), LQ];
      for (let i = 0; i < T.length; i += 2) {
        const a = T[i],
          b = T[i + 1];
        B.b(a, b, ...r(E, E + 0.05), 0, 0.16, '#8d9399', B.l).b(
          a,
          b,
          ...r(E + 0.01, E + 0.03),
          0.16,
          PH,
          '#fff',
          B.v,
        );
        for (let u = a; u <= b + 0.01; u += (b - a) / Math.max(1, Math.round((b - a) / 1.6)))
          rep
            ? B.b(u - 0.09, u + 0.09, ...r(E - 0.02, E + 0.11), 0, PH, '#eeece6', B.l)
            : B.b(u - 0.03, u + 0.03, ...r(E - 0.01, E + 0.07), 0, PH, '#8d9399', B.l);
        obstacle(a, b, ...r(E - 0.05, E + 0.08), -1, PH + 0.3);
      }
      if (rep) B.b(-LQ, LQ, ...r(E - 0.06, E + 0.14), PH, HH - 0.36, '#f0eee8', B.l);
      else
        B.b(-LQ, LQ, ...r(E - 0.06, E + 0.14), PH, PH + 0.34, '#3a3e45', B.l).b(
          -LQ,
          LQ,
          ...r(E + 0.14, E + 0.15),
          PH + 0.04,
          PH + 0.09,
          acc,
          B.e,
        );
      const cadre = rep ? '#5a544c' : '#aeb4ba';
      this.vantaux ||= [];
      for (const k of [-1, 1]) {
        const X = new Lot();
        for (const p of P) {
          const a = k < 0 ? p - 0.7 : p,
            b = k < 0 ? p : p + 0.7;
          X.b(a, a + 0.06, ...r(E - 0.02, E + 0.03), 0, PH, cadre)
            .b(b - 0.06, b, ...r(E - 0.02, E + 0.03), 0, PH, cadre)
            .b(a, b, ...r(E - 0.02, E + 0.03), 0, 0.2, cadre)
            .b(a, b, ...r(E - 0.02, E + 0.03), PH - 0.12, PH, cadre)
            .b(a + 0.06, b - 0.06, ...r(E, E + 0.015), 0.2, PH - 0.12, '#7fa0ac');
        }
        const m = new THREE.Mesh(mergeGeometries(X.p), lisse);
        this.g.add(m);
        this.vantaux.push([s, k, m]);
      }
      // bancs, corbeilles
      for (const u of [-23, 22, ...(air ? [-4, 4] : [])]) {
        B.b(u - 0.9, u + 0.9, ...r(V - 0.75, V - 0.25), 0.4, 0.5, '#b07a48', B.p, 1)
          .b(u - 0.7, u - 0.6, ...r(V - 0.7, V - 0.3), 0, 0.4, '#555b62')
          .b(u + 0.6, u + 0.7, ...r(V - 0.7, V - 0.3), 0, 0.4, '#555b62');
        obstacle(u - 0.9, u + 0.9, ...r(V - 0.8, V), 0, 0.5);
      }
      // escaliers : fixe d'un côté, mécanique de l'autre
      const yh = air ? -HV : HH,
        n = 28;
      for (const k of [1, -1]) {
        const u = (t: number) => k * (10 + 8.6 * t),
          y = (t: number) => (air ? -HV * t : HH * (1 - t));
        for (let i = 0; i < n; i++) {
          const a = u(i / n),
            b = u((i + 1) / n),
            ys = y((i + (air ? 1 : 0)) / n) - (air ? 0 : HH / n) + (air ? HV / n : HH / n) * 0.0;
          B.b(
            Math.min(a, b),
            Math.max(a, b),
            ...r(W0 + 0.08, W1),
            Math.max(air ? -HV : 0, ys - 0.3),
            ys + (air ? 0 : HH / n) * 0.5,
            k > 0 ? (i % 2 ? '#cdc9c0' : '#c2beb5') : i % 2 ? '#5b6168' : '#4b5157',
          );
        }
        pente(
          Math.min(u(0), u(1)),
          Math.max(u(0), u(1)),
          ...r(W0, V),
          k > 0 ? y(0) : y(1),
          k > 0 ? y(1) : y(0),
        );
        this.sols.at(-1).roule = k < 0 ? 1 : 0;
        for (const vv of [W0 + 0.03, W1])
          for (let i = 0; i < 7; i++) {
            const a = u(i / 7),
              b = u((i + 1) / 7),
              m = (i + 0.5) / 7,
              h = y(m);
            if (!(vv > W0 + 0.1 && !air))
              B.b(Math.min(a, b), Math.max(a, b), ...r(vv - 0.02, vv + 0.02), h - 0.35, h + 1, '#fff', B.v);
            const g = new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(8.6 / 7, HH / 7) + 0.02, 8)
              .rotateX(Math.PI / 2 + Math.atan2(y((i + 1) / 7) - y(i / 7), b - a) * -1 * 1)
              .translate(-(s * vv), h + 1.02, (a + b) / 2);
            B.l.push(colorie(g, k > 0 ? '#d8dadc' : '#1d1f22'));
          }
        const lo = Math.min(u(0), u(1)),
          hi = Math.max(u(0), u(1));
        if (air) {
          obstacle(lo, hi, ...r(W0 - 0.06, W0 + 0.04), -HV, 1.05);
          obstacle(k > 0 ? 18.55 : -18.65, k > 0 ? 18.65 : -18.55, ...r(W0, V), -0.6, 1.05);
          B.b(k > 0 ? 18.55 : -18.65, k > 0 ? 18.65 : -18.55, ...r(W0, V), 0, 1.05, '#fff', B.v);
          obstacle(lo, hi, ...r(V - 0.12, V + 0.1), -HV, 1.1);
        } else {
          obstacle(lo, hi, ...r(W0 - 0.06, W0 + 0.04), 0, HH + 1);
          obstacle(k > 0 ? 13.2 : -13.3, k > 0 ? 13.3 : -13.2, ...r(W0, V), 0, 2.4);
          B.b(k > 0 ? 13.2 : -13.3, k > 0 ? 13.3 : -13.2, ...r(W0, V), 0, 2.7, '#8e8a84');
        }
      }
      if (air) {
        obstacle(-LQ, LQ, ...r(V, V + 0.2), 0, 2.6);
        continue;
      }
      // murs, bas et haut
      const mb = matiere(D.mur, D.c),
        mh = matiere(D.haut, D.c),
        relief: Record<string, number> = { froisse: 0.28, or: 0.28, grotte: 0.75 },
        HC = (this.HC = D.haute ? 8.9 : 8.6);
      const zb = relief[D.mur] || 0,
        zh = relief[D.haut] || 0;
      B.mur(mb, -LQ, s * V, LQ, s * V, 0, HH - 0.4, zb * -s);
      if (zb > 0.3) B.b(-LQ, LQ, ...r(V, V + 0.2), 0, HH, '#7a614a');
    }
    if (air) this.dessus(B, D, L, E, V);
    else this.dessous(B, D, L, E, V, rep ? carrelage('#e4e0d6') : sol, obstacle, plat, pente);
    // noms et écrans
    const nom = panneau(
      1024,
      160,
      '#1d2430',
      [[fiche.n.replace(/ - /g, ' – '), 84, '#fff', 84, 560, 'center', 800, 820]],
      { apres: (g: any) => rond(g, 80, 80, 54, L.c, L.n) },
    );
    this.jette.push(nom);
    for (const s of this.cotes) {
      const y = air ? 2.35 : 2.6,
        v = s * (V - (air ? 0.12 : D.mur == 'grotte' ? 0.55 : 0.34));
      for (const u of air ? [-6, 6] : [-21.5, 0, 21.5])
        this.B.pan(nom.m, 4.2, 0.66, u, v, y, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    this.ecrans = [];
    const der = L.st.at(-1),
      pre = L.st[0];
    for (const s of this.cotes) {
      const e = panneau(768, 288, '#101418', [], { sombre: 1 });
      this.jette.push(e);
      const dir = s > 0 ? 1 : -1;
      this.ecrans.push({
        e,
        dir: uni ? (fiche.i ? -1 : 1) : dir,
        vers: uni || dir > 0 ? (fiche.i == L.st.length - 1 ? null : der.n) : fiche.i == 0 ? null : pre.n,
      });
      for (const u of [-14, 14])
        for (const f of [0, Math.PI])
          this.B.pan(e.m, 2.1, 0.79, u + (f ? -0.05 : 0.05), s * (E + 1.75), 2.72, f);
      for (const u of [-14, 14])
        B.b(u - 0.045, u + 0.045, s * (E + 1.75) - 1.08, s * (E + 1.75) + 1.08, 2.3, 3.14, '#23272d', B.l).b(
          u - 0.02,
          u + 0.02,
          s * (E + 1.75) - 0.02,
          s * (E + 1.75) + 0.02,
          3.14,
          air ? 3.6 : u && Math.abs(u) < 10 ? HH : 5.4,
          '#555',
        );
    }
    B.monte(this.g, air, !air);
    if (!air) for (const [, , m] of this.vantaux || []) m.material = sousTerre(m.material);
    if (!air) {
      const o = new THREE.Mesh(
        new THREE.BoxGeometry(2 * V + 0.6, 0.1, 2 * LQ + 0.6).translate(0, this.HC + 0.26, 0),
        matGris,
      );
      o.castShadow = true;
      this.g.add(o);
    }
    this.g.updateMatrixWorld(true);
  }
  /** Station souterraine : fosse des voies, salle des billets, couloirs, plafond et lumières. */
  dessous(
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
    // fosse, voies, tunnels
    lot.b(-LQ, LQ, uni ? 0.1 : -bordQuai, bordQuai, -1.2, -1.02, '#5a5650');
    for (const s of this.cotes)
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
    if (n1) {
      for (const s of this.cotes) {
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
    } else if (decor.tranchee) this.salle(lot, decor, bordQuai, muraille, dalle, plein);
    else {
      dalle(-10, 10, s1, muraille);
      for (const u of [-10, 10]) garde(u - 0.025, u + 0.025, uni ? 0.1 : -(muraille - 2.2), muraille - 2.2);
      for (const v of uni ? [3.2] : [-2.6, 2.6])
        for (const u of [-6, 0, 6])
          lot.b(u - 1.6, u + 1.6, v - 0.09, v + 0.09, HC - 0.5, HC - 0.42, '#fff3dc', lot.e);
    }
    // ouvertures vers les couloirs : une par vraie bouche, plus la correspondance
    this.cotes.forEach((s) => {
      const r = (a: number, b: number): Paire => (s > 0 ? [a, b] : [-b, -a]);
      let prev = -LQ;
      const mur = (a: number, b: number) => {
        if (b - a < 0.02) return;
        lot.mur(mh, a, s * muraille, b, s * muraille, HH - 0.4, HC, 0);
        plein(a, b, ...r(muraille, muraille + 0.3), 0, HC);
      };
      for (const o of this.M.ouvertures(q)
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
        this.jette.push(pn);
        lot.pan(pn.m, 3, 0.5, u, s * (muraille - 0.06), HH + 3.2, s > 0 ? Math.PI / 2 : -Math.PI / 2);
        if (!o.vers) this.sorties.push({ u, v: s * (muraille + 3.2), s, acc: o.acc, rue: o.rue, no: o.no });
      }
      mur(prev, LQ);
    });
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
      this.jour = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(uni ? 6 : 9, 15).rotateX(Math.PI / 2), this.jour);
      m.position.set(uni ? -4 : 0, HC - 0.02, 0);
      this.g.add(m);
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
      for (const s of this.cotes)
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
    if (decor.cols) {
      const m = decor.cols === 'mosaique' ? matiere('mosaique', '#1f58a8') : null;
      for (const u of [-12.2, -24, 12.2, 24])
        for (const s of this.cotes) {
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
      for (const s of this.cotes) {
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
      this.ligneV = new THREE.MeshBasicMaterial({ color: 0x2cff6a, toneMapped: false });
      for (const s of this.cotes) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, LQ * 2), this.ligneV);
        m.position.set(-s * (muraille - 0.33), 1.15, 0);
        this.g.add(m);
      }
    }
    if (decor.jardin) {
      for (const s of this.cotes) {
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
    // salle : distributeurs, valideurs, plan de ligne, plaque d'architecte
    const z = uni ? 0.1 : -muraille;
    for (const u of n1 || decor.tranchee ? [] : [-1.2, 1.2]) {
      const v = uni ? 0.55 : 0;
      lot
        .b(u - 0.45, u + 0.45, v - 0.35, v + 0.35, HH, HH + 1.85, '#d8323c', lot.l, 1)
        .b(u - 0.3, u + 0.3, v + 0.35, v + 0.37, HH + 1.05, HH + 1.5, '#bfe8ff', lot.e);
      plein(u - 0.45, u + 0.45, v - 0.35, v + 0.35, HH, HH + 1.9);
    }
    for (const s of this.cotes)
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
    this.jette.push(pl);
    for (const s of this.cotes)
      lot.pan(
        pl.m,
        2.4,
        1.2,
        decor.tranchee
          ? -6.5
          : this.sorties.some((e: any) => e.s == s && Math.abs(e.u) < 3)
            ? 3.2
            : 2.6 * (this.sorties.some((e: any) => e.s == s && e.u == 5) ? 0 : 1),
        s * (muraille - 0.05),
        HH + 1.65,
        s > 0 ? Math.PI / 2 : -Math.PI / 2,
      );
  }
  // ---------- République : la salle des billets couvre toute la station, les escaliers des quais s'ouvrent dans son sol ----------
  salle(lot: Lot, decor: any, bordQuai: number, muraille: number, dalle: any, plein: any) {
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
          this.jette.push(e);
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
      for (const p of this.P)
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
        this.piliers.push([u, v]);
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
          lot.b(
            u + d - 0.003,
            u + d + 0.003,
            ...r(bordQuai + 2.5, bordQuai + 2.8),
            2.63,
            2.82,
            '#eafff6',
            lot.e,
          );
      }
      // plans du réseau et portes de service
      for (const u of [-15.5, -14, 6.6, 8.1])
        if (Math.abs(u) < 10 || s > 0)
          lot
            .b(
              u - 0.62,
              u + 0.62,
              ...r(muraille - 0.07, muraille - 0.02),
              HH + 0.95,
              HH + 2.05,
              '#2456a6',
              lot.l,
            )
            .b(u - 0.54, u + 0.54, ...r(muraille - 0.085, muraille - 0.06), HH + 1.03, HH + 1.88, '#f4efdf')
            .b(u - 0.4, u + 0.25, ...r(muraille - 0.09, muraille - 0.08), HH + 1.3, HH + 1.36, '#e2593b')
            .b(u - 0.1, u - 0.04, ...r(muraille - 0.09, muraille - 0.08), HH + 1.1, HH + 1.8, '#3fae5a');
    }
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
    this.jette.push(e);
    for (const k of [-1, 1]) {
      const u = k * 7.6;
      lot.b(u - 0.05, u + 0.05, -2.4, 2.4, HH + 2.55, HH + 3.3, '#1d86a2', lot.l);
      for (const v of [-1.8, 1.8]) lot.b(u - 0.02, u + 0.02, v - 0.02, v + 0.02, HH + 3.3, HC, '#777');
      for (const f of [0, 1]) lot.pan(e.m, 4.7, 0.73, u + (f ? -0.06 : 0.06), 0, HH + 2.925, f * Math.PI);
    }
  }
  dessus(lot: Lot, decor: any, ligne: LigneMetro, bordQuai: number, muraille: number) {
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
      [this.q.n.replace(/ - /g, ' – '), 92, '#fff', 104, 512, 'center', 800],
    ]);
    this.jette.push(nom);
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
  /** Ville → station : [u, v]. */
  loc(x: number, z: number): Point {
    const q = this.q,
      dx = x - q.x,
      dz = z - q.z;
    return [dx * q.tx + dz * q.tz, dx * -q.tz + dz * q.tx];
  }
  /** Station → ville : [x, z]. */
  glo(u: number, v: number): Point {
    const q = this.q;
    return [q.x + q.tx * u - q.tz * v, q.z + q.tz * u + q.tx * v];
  }
  // sol sous les pieds, au plus haut sans dépasser une marche
  sol(u: number, v: number, y: number) {
    let b = this.q.air ? -HV : null,
      R = 0;
    for (const s of this.sols) {
      if (u < s[0] - 0.02 || u > s[1] + 0.02 || v < s[2] - 0.02 || v > s[3] + 0.02) continue;
      const t =
          s[6] !== undefined ? (s[6] > 0 ? v - s[2] : s[3] - v) / (s[3] - s[2]) : (u - s[0]) / (s[1] - s[0]),
        h = entre(s[4], s[5], borne(t, 0, 1));
      if (h <= y + 0.62 && (b === null || h > b)) {
        b = h;
        R = s.roule || 0;
      }
    }
    this.mecanique = R;
    return b;
  }
  /** Est-on devant une porte ouverte du quai s ? */
  portes(cote: number, u: number) {
    return this.o[cote] > 0.6 && this.P.some((p) => Math.abs(u - p) < 0.52);
  }
  /** Écarte un voyageur des obstacles, et de la voie quand les portes sont fermées. */
  pousse(voyageur: any, y: number, rayon: number = 0.3) {
    for (const [u0, u1, v0, v1, y0, y1] of this.box) {
      if (y > y1 - 0.05 || y + 1.6 < y0) continue;
      const cu = borne(voyageur.u, u0, u1),
        cv = borne(voyageur.v, v0, v1),
        du = voyageur.u - cu,
        dv = voyageur.v - cv,
        d = Math.hypot(du, dv);
      if (d >= rayon) continue;
      if (d > 1e-4) {
        voyageur.u = cu + (du / d) * rayon;
        voyageur.v = cv + (dv / d) * rayon;
      } else {
        const a = [voyageur.u - u0, u1 - voyageur.u, voyageur.v - v0, v1 - voyageur.v],
          m = a.indexOf(Math.min(...a));
        if (m == 0) voyageur.u = u0 - rayon;
        else if (m == 1) voyageur.u = u1 + rayon;
        else if (m == 2) voyageur.v = v0 - rayon;
        else voyageur.v = v1 + rayon;
      }
    }
    for (const s of this.cotes)
      if (Math.abs(y) < 0.8 && !this.portes(s, voyageur.u)) {
        const a = s * voyageur.v;
        if (a < this.E + 0.38 && a > this.E - 0.6) voyageur.v = s * (this.E + 0.38);
      }
  }
  // distance libre pour la caméra
  /**
   * depart : départ [u, v, y] ; direction : direction. On coupe le trait par chaque boîte, axe après axe.
   */
  rayon(depart: number[], direction: number[], max: number): number {
    let libre = max;
    const B = this.box,
      k = Math.sign(depart[1]);
    if (
      this.cotes.includes(k) &&
      k * depart[1] > this.E &&
      depart[2] < 2.6 &&
      depart[2] > -0.5 &&
      k * direction[1] < -1e-4
    ) {
      const t = (this.E + 0.3 - k * depart[1]) / (k * direction[1]);
      if (depart[2] + direction[2] * t < 2.7) libre = Math.max(0.05, Math.min(libre, t));
    }
    for (const b of B) {
      let a = 0,
        z = libre;
      for (const [i, j] of [
        [0, 0],
        [1, 2],
        [2, 4],
      ]) {
        const k = [direction[0], direction[1], direction[2]][i],
          o = [depart[0], depart[1], depart[2]][i],
          lo = b[j] - 0.16,
          hi = b[j + 1] + 0.16;
        if (Math.abs(k) < 1e-6) {
          if (o < lo || o > hi) {
            a = 9e9;
            break;
          }
        } else {
          let t0 = (lo - o) / k,
            t1 = (hi - o) / k;
          if (t0 > t1) [t0, t1] = [t1, t0];
          a = Math.max(a, t0);
          z = Math.min(z, t1);
        }
      }
      if (a < z && a > 0.001) libre = Math.min(libre, a);
    }
    return libre;
  }
  /** Fait glisser les portes palières. */
  bouge(o?: any) {
    for (const [s, k, m] of this.vantaux) m.position.z = k * this.o[s] * 0.62;
    void o;
  }
  /** Rend la mémoire d'une station qu'on a quittée. */
  libere() {
    this.g.traverse((m: any) => m.isMesh && m.geometry.dispose());
    for (const j of this.jette) j.libere();
    this.jour?.dispose();
    this.ligneV?.dispose();
    this.g.removeFromParent();
  }
}
// ---------- bouches de métro ----------
let boucheG: any;
/** Modèles des trémies vues de la rue : muret nu, verrière, bloc ou abri de pierre. */
const geoBouche = () => {
  if (boucheG) return boucheG;
  const f = (T: string) => {
    const B = new Lot(),
      p = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, c: string, l = B.p) => {
        l.push(
          colorie(
            boiteArrondie(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
            c,
          ),
        );
      };
    const mur = T == 'pierre' ? '#d9c9a4' : T == 'bloc' ? '#8e9490' : '#cfcac0';
    for (const s of [-1, 1])
      p(s > 0 ? 1.15 : -1.4, s > 0 ? 1.4 : -1.15, -2.75, 2.5, 0, T == 'pierre' ? 2.7 : 0.95, mur);
    p(-1.4, 1.4, -2.75, -2.5, 0, T == 'pierre' ? 2.7 : 0.95, mur);
    if (T != 'pierre')
      for (const s of [-1, 1]) p(s * 1.275 - 0.04, s * 1.275 + 0.04, -2.7, 2.6, 1.0, 1.07, '#e4e6e8', B.l);
    {
      // l'escalier, sous le trottoir
      const f = (m: any, Q: any[], d: number[]) => face(B, colorie, m, Q, d),
        M = '#cfc8bc',
        n = 26,
        lb = 2.5 - 9.5,
        lf = -SOR + Math.sqrt(RAYON * RAYON - LE * LE),
        P = [
          [2.5, 0],
          [-4.5, -0.3],
          [-7, SALLE + HP],
          [lf, SALLE + HP],
        ];
      for (let i = 0; i < n; i++) {
        const a = 2.5 - (i * 9.5) / n,
          b = a - 9.5 / n,
          y = (-(i + 1) / n) * -SALLE,
          c = i % 2 ? '#cdc9c0' : '#bfbab0';
        f(
          c,
          [
            [-LE, y, a],
            [LE, y, a],
            [LE, y, b],
            [-LE, y, b],
          ],
          [0, y + 1, a],
        );
        f(
          '#a8a39a',
          [
            [-LE, y, a],
            [LE, y, a],
            [LE, y - SALLE / n, a],
            [-LE, y - SALLE / n, a],
          ],
          [0, y, a - 1],
        );
        f(
          '#e8c33a',
          [
            [-LE, y + 0.004, a - 0.001],
            [LE, y + 0.004, a - 0.001],
            [LE, y + 0.004, a - 0.05],
            [-LE, y + 0.004, a - 0.05],
          ],
          [0, y + 1, a],
        );
      }
      f(
        '#c9c7c2',
        [
          [-LE, SALLE, lb],
          [LE, SALLE, lb],
          [LE, SALLE, lf],
          [-LE, SALLE, lf],
        ],
        [0, 0, lb],
      );
      for (const s of [-1, 1]) {
        const m = (a: number, b: number, ya: number, yb: number, c = M) =>
          f(
            c,
            [
              [s * LE, yEsc(a) - 0.2, a],
              [s * LE, yEsc(b) - 0.2, b],
              [s * LE, yb, b],
              [s * LE, ya, a],
            ],
            [0, (ya + yEsc(a)) / 2, (a + b) / 2],
          );
        m(2.5, -2.5, 0.02, 0.02);
        m(-2.5, -4.5, -0.02, -0.02);
        m(-4.5, -7, -0.02, SALLE + HP + 0.02);
        m(-7, lf, SALLE + HP, SALLE + HP);
        f(
          { lot: B.l, c: '#e2e5e7' },
          [
            [s * (LE - 0.07), 0.95, 2.5],
            [s * (LE - 0.07), SALLE + 0.95, -7],
            [s * (LE - 0.07), SALLE + 1.02, -7],
            [s * (LE - 0.07), 1.02, 2.5],
          ],
          [0, -1, -2],
        );
        for (const l of [-3.2, -5.6])
          f(
            { lot: B.e, c: '#fff1d8' },
            [
              [s * (LE - 0.02), yEsc(l - 0.4) + 2, l - 0.4],
              [s * (LE - 0.02), yEsc(l + 0.4) + 2, l + 0.4],
              [s * (LE - 0.02), yEsc(l + 0.4) + 2.12, l + 0.4],
              [s * (LE - 0.02), yEsc(l - 0.4) + 2.12, l - 0.4],
            ],
            [0, yEsc(l) + 1, l],
          );
      }
      f(
        '#b9b4aa',
        [
          [-LE, -0.3, -2.5],
          [LE, -0.3, -2.5],
          [LE, -0.3, -4.5],
          [-LE, -0.3, -4.5],
        ],
        [0, -2, -3],
      );
      f(
        '#b9b4aa',
        [
          [-LE, -0.3, -4.5],
          [LE, -0.3, -4.5],
          [LE, SALLE + HP, -7],
          [-LE, SALLE + HP, -7],
        ],
        [0, -4, -5],
      );
      f(
        '#b9b4aa',
        [
          [-LE, SALLE + HP, -7],
          [LE, SALLE + HP, -7],
          [LE, SALLE + HP, lf],
          [-LE, SALLE + HP, lf],
        ],
        [0, SALLE, -7],
      );
      f(
        M,
        [
          [-LE, -0.3, -2.5],
          [LE, -0.3, -2.5],
          [LE, 0.02, -2.5],
          [-LE, 0.02, -2.5],
        ],
        [0, -0.2, 0],
      );
      p(-1.4, 1.4, -8, -2.52, -0.29, -0.2, '#8a857c');
      void P;
    }
    if (T == 'verre') {
      for (const s of [-1, 1])
        for (const z of [-2.6, 0, 2.45])
          p(s * 1.28 - 0.05, s * 1.28 + 0.05, z - 0.05, z + 0.05, 0, 2.75, '#7e858c', B.l);
      for (const s of [-1, 1]) p(s * 1.28 - 0.01, s * 1.28 + 0.01, -2.6, 2.45, 1.05, 2.7, '#fff', B.v);
      p(-1.3, 1.3, -2.63, -2.61, 1.05, 2.7, '#fff', B.v);
      p(-1.55, 1.55, -2.9, 3, 2.75, 2.87, '#dfe5e8', B.l);
      p(-1.1, 1.1, -2.2, 2.2, 2.71, 2.74, '#fff1d8', B.e);
    }
    if (T == 'bloc') {
      p(-1.5, 1.5, -3.6, -2.75, 0, 3.6, mur);
      p(-1.7, 1.7, -3.6, 1.2, 3.2, 3.6, '#a5763f');
      for (const s of [-1, 1]) p(s * 1.3 - 0.06, s * 1.3 + 0.06, 0.9, 1.02, 0, 3.2, '#5b6066', B.l);
    }
    if (T == 'pierre') {
      p(-1.6, 1.6, -2.95, 2.7, 2.7, 2.9, '#c9b88f');
      p(-1.1, 1.1, -2.4, 2.2, 2.9, 3.15, '#cfe9f0', B.l);
    }
    if (T == 'petale')
      for (let i = 0; i < 5; i++) {
        const a = -1.1 + i * 0.55;
        const g = new THREE.CylinderGeometry(1.5, 0.7, 3.2, 10, 1, true, a - 0.3, 0.6)
          .scale(1.25, 1, 1.6)
          .translate(0, 1.6, -0.9)
          .rotateY(Math.PI);
        B.p.push(
          colorie(mergeGeometries([g, g.clone().scale(0.97, 1, 0.97)]), i % 2 ? '#c9c4ba' : '#bdb7ac'),
        );
      }
    p(1.55, 1.95, 2.3, 2.45, 0, 3.1, '#2b323c', B.l);
    for (const n of ['p', 'l', 'v', 'e'])
      (B as any)[n] = (B as any)[n].length ? mergeGeometries((B as any)[n].map((g: any) => g)) : null;
    return B;
  };
  return (boucheG = Object.fromEntries(['nu', 'verre', 'bloc', 'pierre', 'petale'].map((t) => [t, f(t)])));
};

// ---------- le métro ----------
/** Direction de la voie sous une rame. */
const p0 = (train: any): Point => train.L.axe(train.s).slice(2);
/** Fait vivre le métro : rames, stations proches, voyageurs, trajets du joueur et caméra. */
export class Metro {
  /** Prêtés par main.ts : monde, ville, caméra et joueur. */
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
  /** Le reste : petits compteurs et fonctions prêtées par main.ts. */
  [cle: string]: any;

  /** jeu : ce que le jeu prête au métro (scène, ville, joueur, sons, messages…), défini dans main.ts. */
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
  /** Tablier et piles des viaducs : une travée de 8 m, recopiée tout le long. */
  viaducs() {
    const M = [],
      P = [],
      o = new THREE.Object3D();
    for (const l of LIGNES)
      for (const [a, b] of l.air) {
        const fin = b < l.S1 ? b + 104 : b - 20,
          deb = a > l.S0 ? a - 104 : a + 20;
        let n = 0;
        for (let s = deb; s < fin; s += 8, n++) {
          if (l.st.some((q) => q.air && Math.abs(q.s - s - 4) < LQ)) continue;
          const p = l.axe(s + 4),
            h = l.h(s + 4),
            h1 = l.h(s + 8),
            h0 = l.h(s);
          o.position.set(p[0], h, p[1]);
          o.rotation.set(-Math.atan2(h1 - h0, 8), Math.atan2(p[2], p[3]), 0, 'YXZ');
          o.scale.set(1, 1, 1.03);
          o.updateMatrix();
          M.push(o.matrix.clone());
          if (n % 3 == 1 && h > 2.6) {
            o.rotation.x = 0;
            o.position.y = 0;
            o.scale.set(1, h - 1.5, 1);
            o.updateMatrix();
            P.push(o.matrix.clone());
            this.city.addCirc(p[0], p[1], 0.95);
          }
        }
      }
    const D = new Lot();
    D.b(-4, 4, -4, 4, -1.5, -1.05, '#b7b3ab')
      .b(-4, 4, -2.2, 2.2, -2, -1.5, '#aaa69e')
      .b(-4, 4, -4.15, -3.95, -1.5, 0.25, '#c6c2ba')
      .b(-4, 4, 3.95, 4.15, -1.5, 0.25, '#c6c2ba');
    for (const s of [-1, 1]) {
      for (const v of [s * VOIE - 0.75, s * VOIE + 0.55]) D.b(-4, 4, v, v + 0.2, -1.05, -0.92, '#8f8b84');
      D.b(-0.04, 0.04, s * 4.05 - 0.03, s * 4.05 + 0.03, 0.25, 0.85, '#8d9399').b(
        -4,
        4,
        s * 4.05 - 0.03,
        s * 4.05 + 0.03,
        0.8,
        0.86,
        '#8d9399',
      );
    }
    const pil = colorie(new THREE.CylinderGeometry(1, 0.85, 1, 20).translate(0, 0.5, 0), '#bdb9b1');
    this.via = (
      [
        [mergeGeometries(D.p), M],
        [pil, P],
      ] as [any, THREE.Matrix4[]][]
    ).map(([g, l]) => {
      const m = new THREE.InstancedMesh(g, mat, l.length);
      l.forEach((q: THREE.Matrix4, i: number) => m.setMatrixAt(i, q));
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      this.scene.add(m);
      return m;
    });
  }
  // rampes : la tranchée où la ligne passe du viaduc au tunnel
  rampes() {
    this.pentes = [];
    const B = new Lot();
    for (const l of LIGNES)
      for (const [a, b] of l.air)
        for (const [ok, s0, k] of [
          [b < l.S1, b, 1],
          [a > l.S0, a, -1],
        ] as [boolean, number, number][]) {
          if (!ok) continue;
          const s1 = s0 + k * 52,
            s2 = s0 + k * 105,
            p = l.axe(s1),
            q = l.axe(s2),
            L = Math.hypot(q[0] - p[0], q[1] - p[1]),
            d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
          this.pentes.push({ o: p, d, L, l: 4.5 });
          const P = (s: number, w: number, y: number) => {
            const r = l.axe(s);
            return [r[0] - r[3] * w, y, r[1] + r[2] * w];
          };
          for (let i = 0; i < 14; i++) {
            const u = entre(s1, s2, i / 14),
              v = entre(s1, s2, (i + 1) / 14);
            for (const w of [-1, 1]) {
              const D = P((u + v) / 2, 0, -1);
              face(
                B,
                colorie,
                i % 2 ? '#c9c4ba' : '#c1bcb1',
                [P(u, w * 4.4, -7), P(v, w * 4.4, -7), P(v, w * 4.4, 1), P(u, w * 4.4, 1)],
                D,
              );
              face(
                B,
                colorie,
                '#b7b2a8',
                [P(u, w * 4.8, 0), P(v, w * 4.8, 0), P(v, w * 4.8, 1), P(u, w * 4.8, 1)],
                P((u + v) / 2, w * 9, 0),
              );
              face(
                B,
                colorie,
                '#ddd8cd',
                [P(u, w * 4.4, 1), P(v, w * 4.4, 1), P(v, w * 4.8, 1), P(u, w * 4.8, 1)],
                P(u, w * 4.6, 5),
              );
              const A = P(u, w * 4.8, 0),
                C = P(v, w * 4.8, 0);
              this.city.addSeg(A[0], A[2], C[0], C[2], 1.2, 1);
            }
          }
          const E = P(s2 - k, 0, -1);
          face(
            B,
            colorie,
            '#b7b2a8',
            [P(s2, -4.4, -1.8), P(s2, 4.4, -1.8), P(s2, 4.4, 1), P(s2, -4.4, 1)],
            E,
          );
          face(
            B,
            colorie,
            '#b7b2a8',
            [
              P(s2 + k * 0.4, -4.8, 0),
              P(s2 + k * 0.4, 4.8, 0),
              P(s2 + k * 0.4, 4.8, 1),
              P(s2 + k * 0.4, -4.8, 1),
            ],
            P(s2 + k * 5, 0, 0),
          );
          face(
            B,
            colorie,
            '#ddd8cd',
            [P(s2, -4.8, 1), P(s2, 4.8, 1), P(s2 + k * 0.4, 4.8, 1), P(s2 + k * 0.4, -4.8, 1)],
            P(s2, 0, 9),
          );
          const A = P(s2, -4.8, 0),
            C = P(s2, 4.8, 0);
          this.city.addSeg(A[0], A[2], C[0], C[2], 1.2, 1);
        }
    if (B.p.length) {
      const m = new THREE.Mesh(mergeGeometries(B.p), mat);
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }
  // ---------- rames : l'horaire officiel, à la seconde ----------
  /** Calcule où est chaque train à cet instant, d'après les horaires officiels de star.ts. */
  horaires() {
    const S = this.star;
    if (!S.R) return;
    if (!this.arr) {
      this.arr = new Map();
      for (const p of S.R.par) {
        const L = LIGNES.find((l) => S.R.lignes[p.l].m && l.n == S.R.lignes[p.l].n);
        if (!L) continue;
        const I = p.s.map((a: any) => {
          const q = S.R.arrets[a];
          return L.st.reduce((x, y) =>
            Math.hypot(y.x - q.x, y.z - q.z) < Math.hypot(x.x - q.x, x.z - q.z) ? y : x,
          ).i;
        });
        p.mt = { L, I, dir: Math.sign(I.at(-1) - I[0]) };
        p.s.forEach((a: any, k: number) => {
          if (k < p.s.length - 1) this.arr.set(L.n + p.mt.dir + '_' + I[k], S.R.arrets[a]);
        });
      }
    }
    const t = heure.now();
    this.rames = [];
    for (const q of S.actives || [])
      if (q.l.m && q.p.mt) {
        const r = this.etat(q, t);
        if (r) this.rames.push(r);
      }
  }
  /**
   * Position, vitesse et portes d'un train à l'instant t. En gare, il freine, ouvre, ferme et repart ;
   * entre deux gares, il avance régulièrement.
   */
  etat(course: any, instant: number) {
    const { L, I, dir } = course.p.mt,
      lieu = this.star.lieu(course, instant),
      heures = course.p.a,
      dernier = I.length - 1,
      train = (course.r ||= { q: course, L, dir, cote: L.n == 'a' && 0 ? 1 : dir });
    const abscisse = (i: any) => L.st[I[i]].s;
    let s,
      ouverture = 0;
    train.arr = -1;
    if (lieu.quai >= 0) {
      const i = lieu.quai;
      s = abscisse(i);
      train.arr = I[i];
      train.k = i;
      if (i == 0) {
        const depuis = lieu.f;
        if (depuis > 22) s -= dir * (depuis - 22) ** 2 * 0.12;
        else ouverture = Math.min(22 - depuis, depuis - 2);
      } else if (i == dernier) {
        if (lieu.d > 18) s += dir * (lieu.d - 18) ** 2 * 0.3;
        else ouverture = Math.min(lieu.d - 0.5, 16.5 - lieu.d);
      } else ouverture = Math.min(lieu.d - 0.5, lieu.f - 1.5);
    } else {
      const part = (lieu.s - heures[lieu.i]) / (heures[lieu.i + 1] - heures[lieu.i] || 1);
      s = entre(abscisse(lieu.i), abscisse(lieu.i + 1), part);
      train.k = lieu.i;
    }
    train.fin = train.arr >= 0 && train.k == dernier;
    train.vit =
      train.t && instant > train.t && instant - train.t < 1
        ? Math.abs(s - train.s) / (instant - train.t)
        : train.vit || 0;
    train.t = instant;
    train.s = s;
    train.h = L.h(s);
    train.reste = lieu.quai >= 0 ? lieu.d : 0;
    train.o = borne(ouverture, 0, 1);
    train.dehors = L.dehors(s) && L.dehors(s + 13) && L.dehors(s - 13);
    const uni = L.n == 'a' ? adouci((150 - s) / 105) : 0;
    train.v = dir * VOIE;
    train.cote = dir;
    if (uni && dir < 0) {
      train.v = entre(-VOIE, VOIE, uni);
      if (uni > 0.99) train.cote = 1;
    }
    train.prox = train.arr >= 0 ? null : L.st[I[Math.min(dernier, train.k + 1)]];
    return train;
  }
  /** Point de la ville où se trouve la place (a, w) d'une rame. */
  monde(train: any, long: number, travers: number): any {
    const p = train.L.axe(train.s + long);
    return [p[0] - p[3] * (train.v + travers), p[1] + p[2] * (train.v + travers), p];
  }
  /** Prête les quelques modèles de rames aux trains les plus proches du joueur. */
  dessine() {
    const P = this.P(),
      vus: any[] = [];
    for (const r of this.rames || []) {
      const p = r.L.axe(r.s),
        d = Math.hypot(p[0] - P.x, p[1] - P.z);
      if (
        r == this.r ||
        (this.on && r.L == this.L && d < 230) ||
        (!this.sous && r.h > -8 && d < (PETIT ? 330 : 620))
      )
        vus.push([r == this.r ? -1 : d, r]);
    }
    vus.sort((a, b) => a[0] - b[0]);
    vus.length = Math.min(vus.length, PETIT ? 3 : 5);
    const pris = new Set();
    for (const [, r] of vus) {
      let m =
        this.pool.find((q) => q.r == r) ||
        this.pool.find((q) => q.L == r.L && !vus.some((v) => v[1] == q.r) && !pris.has(q));
      if (!m) this.pool.push((m = new Rame(r.L)));
      m.r = r;
      pris.add(m);
      if (!m.g.parent) this.salles.add(m.g);
      m.g.visible = true;
      m.pose(r);
    }
    for (const m of this.pool)
      if (!pris.has(m)) {
        m.g.visible = false;
        m.r = null;
      }
  }
  /** Ligne sur laquelle est le joueur. */
  get L() {
    return this.r ? this.r.L : this.st?.q.l;
  }
  /** Où il se trouve sur cette ligne, en mètres. */
  get s() {
    return this.r ? this.r.s : this.st ? this.st.q.s : 0;
  }
  /** Quarante-six anneaux de tunnel suivent le voyageur : le tunnel semble infini. */
  tunnel() {
    const v = this.on && !(this.st && this.st.q.air);
    this.tun.visible = this.tunL.visible = v;
    if (!v) return;
    const L = this.L,
      k0 = Math.round(this.s / 6),
      c = L.n + k0;
    if (c == this.tk) return;
    this.tk = c;
    const o = new THREE.Object3D();
    o.rotation.order = 'YXZ';
    let n = 0;
    for (let i = -23; i < 23; i++) {
      const s = (k0 + i) * 6,
        h = L.h(s);
      if (h > -4.7 || L.st.some((q: any) => !q.air && Math.abs(q.s - s) < LQ + 2.5)) continue;
      const p = L.axe(s),
        q = L.st.reduce((x: any, y: any) => (Math.abs(y.s - s) < Math.abs(x.s - s) ? y : x)),
        d = Math.abs(q.s - s);
      o.position.set(p[0], h, p[1]);
      o.rotation.set(-Math.atan2(L.h(s + 3) - L.h(s - 3), 6), Math.atan2(p[2], p[3]), 0);
      o.scale.set(1, 1, d < LQ + 7 ? 1.3 : 1.06);
      o.updateMatrix();
      this.tun.setMatrixAt(n, o.matrix);
      this.tunL.setMatrixAt(n++, o.matrix);
    }
    this.tun.count = this.tunL.count = n;
    this.tun.instanceMatrix.needsUpdate = this.tunL.instanceMatrix.needsUpdate = true;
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
  /**
   * Tous les chemins vers une station : un par bouche, plus la correspondance avec l'autre ligne.
   * Chaque chemin est une suite de formes simples (rectangles et ronds) décrites dans couloirs.ts.
   * Il porte aussi vide(x, y, z), qui dit si la caméra peut passer par ce point.
   */
  accesDe(fiche: ArretMetro): any[] {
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
  }
  /** Trous à laisser dans les murs d'une station pour ses couloirs. */
  ouvertures(fiche: ArretMetro) {
    return this.accesDe(fiche).map((a) => ({
      s: a.s,
      u: a.u,
      w: a.w,
      no: a.no,
      rue: a.rue,
      vers: a.vers,
      acc: a,
    }));
  }
  glo(fiche: ArretMetro, u: number, v: number): Point {
    return [fiche.x + fiche.tx * u - fiche.tz * v, fiche.z + fiche.tz * u + fiche.tx * v];
  }
  batitAcces(station: any, acces: any) {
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
  }
  // place libre pour la caméra
  libre(formes: any[], x: number, y: number, z: number) {
    return formes.some((f) => {
      if (marge(f, x, z) < 0.13) return false;
      const h = solDe(f, x, z);
      return y > h + 0.16 && y < h + f.plaf - 0.13;
    });
  }
  /** La caméra peut-elle être ici, autour d'une bouche : dehors, dans l'escalier ou dans le couloir ? */
  videBouche(acces: any, x: number, y: number, z: number) {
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
  }
  // sol sous un point (hauteur locale à la station), couloirs et escaliers compris
  solSous(station: any, u: number, v: number, y: number) {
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
  }
  // garde le voyageur dans les murs
  /** On cherche la pièce où l'on est le plus à l'intérieur ; si l'on en déborde, on est ramené au bord. */
  tient(station: any, voyageur: any, y: number) {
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
  }
  // on garde la station où l'on est, celles que le train approche, et les stations aériennes en vue
  veille() {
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
  }
  /** Bouche de métro dans laquelle se trouve le joueur. */
  bouche(joueur: any = this.P()) {
    return this.bouches.find((b) => {
      if (!b.g || Math.abs(b.pose.x - joueur.x) + Math.abs(b.pose.z - joueur.z) > 22) return false;
      this.accesDe(b.s);
      const f = b.acc.formes[0];
      return marge(f, joueur.x, joueur.z) > 0 && repere(f, joueur.x, joueur.z)[0] < b.acc.fin;
    });
  }
  // La rue, les couloirs et les quais sont un seul décor : on change seulement de façon de marcher, en haut des marches ou au milieu de la correspondance.
  seuil() {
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
  }
  // ce que voit la caméra : sous terre et loin des ouvertures, la ville n'est pas dessinée
  voit() {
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
  }
  /** Donne à la carte graphique les six trous du sol les plus proches (voir perce dans tranchee.ts). */
  percer() {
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
  }
  // ---------- déplacements ----------
  /**
   * Déplace le joueur dans une station. touches : touches ; doigt : manette tactile ; camCap : cap de la caméra.
   */
  marche(dt: number, touches: any, doigt: any, camCap: number) {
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
  }
  /**
   * Déplace le joueur dans une rame. Il a sa place dans le train (a, w), et c'est le train qui l'emporte.
   */
  abord(dt: number, mx: number, mz: number) {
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
  }
  /** Dépose le joueur sur le quai. */
  debarque(train: any) {
    const q = train.arr >= 0 ? train.L.st[train.arr] : this.prec || train.L.st[0],
      S = this.station(q),
      P = this.P(),
      c = S.cotes.includes(train.cote) ? train.cote : 1;
    [P.x, P.z] = S.glo(4, c * (S.E + 2));
    this.st = this.salue = S;
    this.r = null;
    P.y = q.y0;
    P.v = 0;
  }
  /**
   * Caméra du métro : elle recule tant que le chemin est vide, et passe à hauteur d'yeux si la place manque.
   */
  camera(cam: any, camCap: number, camPente: number, camRecul: number, hauteur: number = 1.3) {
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
  }
  // ---------- voyageurs ----------
  peuple() {
    const S = this.st;
    if (!S || S.q.air) return;
    const N = PETIT ? 4 : 9,
      ser = (this.rames || []).some((r) => r.L == S.q.l);
    void N;
    this.gens.forEach((g, i) => {
      g.on = ser;
      g.S = S;
      this.place(g, i);
    });
  }
  // les voyageurs sont créés un par un, bien avant qu'on descende
  recrute(dt: number) {
    if (this.gens.length >= (PETIT ? 4 : 9) || (this.tr = (this.tr ?? 1) - dt) > 0) return;
    this.tr = 0.7;
    const g: any = { p: this.passant(this.gens.length * 11 + 4) };
    g.p.m.visible = false;
    g.on = 0;
    this.gens.push(g);
    if (this.st && !this.st.q.air) {
      g.on = 1;
      g.S = this.st;
      this.place(g, this.gens.length - 1);
    }
  }
  /** Installe un voyageur sur un quai. */
  place(voyageur: any, rang: number) {
    const S = this.st;
    voyageur.c = S.cotes[rang % S.cotes.length];
    voyageur.u = ((rang * 7.3) % 40) - 20;
    voyageur.v = voyageur.c * (S.E + 1.2 + ((rang * 0.77) % 1.6));
    if (Math.abs(voyageur.u) < 19 && Math.abs(voyageur.u) > 9 && Math.abs(voyageur.v) > S.V - 2.6)
      voyageur.v = voyageur.c * (S.E + 1.3);
    if (S.piliers?.some((p: number[]) => Math.abs(p[0] - voyageur.u) < 0.9 && p[1] * voyageur.v > 0))
      voyageur.v = voyageur.c * (S.E + 1.2);
    voyageur.y = 0;
    voyageur.p.yaw = Math.random() * 6;
    voyageur.but = null;
    voyageur.p.mode = 'walk';
  }
  /** Fait vivre les voyageurs : attendre, monter, descendre, s'asseoir. */
  foule(dt: number) {
    const station = this.st,
      joueur = this.P();
    if (this.r) {
      const r = this.r;
      this.gens.forEach((g, i) => {
        const v = g.p.m;
        v.visible = i < 4 && !r.fin;
        if (!v.visible) return;
        const T = r.L.T,
          Pt = T.P,
          a = (i % 2 ? 1 : -1) * (T.Lc / 2 + (i < 2 ? (Pt[1] + Pt[2]) / 2 : (Pt[0] + Pt[1]) / 2)),
          w = (i % 4 < 2 ? 1 : -1) * (T.W / 2 - 0.34),
          m = this.monde(r, a, w);
        Object.assign(g.p, {
          x: m[0],
          z: m[1],
          y: r.L.h(r.s + a) - 0.06,
          v: 0,
          mode: 'sit',
          yaw: Math.atan2(m[2][2], m[2][3]) + (w > 0 ? Math.PI / 2 : -Math.PI / 2),
        });
        g.p.net(2);
        g.p.pose(dt);
      });
      this.enRame = 1;
      return;
    }
    if (this.enRame && station) {
      this.enRame = 0;
      this.peuple();
    }
    if (!station || station.q.air) {
      for (const g of this.gens) g.p.m.visible = false;
      return;
    }
    this.gens.forEach((g, i) => {
      const p = g.p;
      p.m.visible = !!g.on && !g.cache;
      if (!g.on) return;
      if (g.cache) {
        if ((g.cache -= dt) <= 0) {
          g.cache = 0;
          this.place(g, i);
          const k = station.sorties.length ? station.sorties[i % station.sorties.length] : null,
            W = station.V - 1.2,
            c = g.c;
          if (k && k.s == c) {
            const H = k.acc.chemin.map((p: any) => station.loc(...p)),
              a = station.loc(joueur.x, joueur.z);
            if (Math.hypot(a[0] - H[1][0], a[1] - H[1][1]) < 14) {
              g.cache = 2;
              return;
            }
            const f = [g.u, g.v];
            [g.u, g.v] = H[1];
            g.y = this.solSous(station, g.u, g.v, HH + 1) ?? HH;
            g.but = [...H.slice(2), [10, c * W], [18.8, c * W], [19.4, c * (station.E + 1.5)], f];
          }
        }
        return;
      }
      const r = (this.rames || []).find(
        (r) => r.L == station.q.l && r.arr == station.q.i && r.cote == g.c && r.o > 0.7 && !r.fin,
      );
      if (r && !g.but && Math.abs(g.y) < 0.1 && i % 3) {
        const d = station.P.reduce((a: number, b: number) => (Math.abs(b - g.u) < Math.abs(a - g.u) ? b : a));
        if (Math.abs(d - g.u) < 7) {
          g.but = [
            [d, g.c * (station.E + 0.9)],
            [d, g.c * (station.E - 0.9)],
          ];
          g.monte = 1;
        }
      }
      if (g.monte && !station.o[g.c]) {
        g.monte = 0;
        g.but = null;
        if (Math.abs(g.v) < station.E + 0.3) g.v = g.c * (station.E + 1);
      }
      if (g.but) {
        const n = g.but[0],
          du = n[0] - g.u,
          dv = n[1] - g.v,
          d = Math.hypot(du, dv),
          v = 1.5;
        if (d < 0.15) {
          g.but.shift();
          if (!g.but.length) {
            g.but = null;
            if (g.monte) {
              g.monte = 0;
              g.cache = 14 + i * 3;
            }
          }
        } else {
          g.u += (du / d) * Math.min(d, v * dt);
          g.v += (dv / d) * Math.min(d, v * dt);
          p.v = v;
          const y = this.solSous(station, g.u, g.v, g.y + 0.3);
          if (y !== null) g.y = y;
          const [x, z] = station.glo(g.u, g.v);
          p.yaw += tourMin(Math.atan2(x - p.x, z - p.z) - p.yaw) * Math.min(1, dt * 7);
        }
      } else p.v = 0;
      const [x, z] = station.glo(g.u, g.v);
      p.x = x;
      p.z = z;
      p.y = g.y + station.q.y0;
      const D = Math.hypot(x - joueur.x, z - joueur.z);
      p.vise = D < 3 ? joueur : null;
      if (D < 0.6 && D > 0.01 && Math.abs(joueur.y - p.y) < 1) {
        joueur.x += ((joueur.x - x) / D) * (0.6 - D);
        joueur.z += ((joueur.z - z) / D) * (0.6 - D);
      }
      p.net(D);
      if (D < 45) p.pose(dt);
    });
  }
  // ---------- surface ----------
  /** Construit les bouches proches, retire les lointaines. */
  poseBouches() {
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
  }
  /** Place d'une des deux fosses de République. */
  cherche(bouche: any): any {
    const s = bouche.x0 < 61 ? 1 : -1,
      x0 = TR.x[s > 0 ? 0 : 1];
    return { x: x0 - s * (TR.L - 2.5), z: TR.z + TR.ax, yaw: (-s * Math.PI) / 2, x0, s };
  }
  enseigne(ligne: LigneMetro) {
    return panneau(900, 110, '#ffd23f', [['Métro République', 66, '#1d1d1f', 58, 500, 'center', 800]], {
      apres: (c: any) => {
        rond(c, 60, 55, 38, '#1f3a8a', 'm');
        rond(c, 145, 55, 38, ligne.c, 'a');
      },
    });
  }
  batitFosse(bouche: any) {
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
  }
  /** Construit une bouche vue de la rue : trémie, abri, totem, ascenseur. */
  batitBouche(bouche: any) {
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
const lisseGris = toon({ color: 0x2b323c, roughness: 0.4 });
