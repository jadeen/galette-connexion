/**
 * Toutes les textures, peintes par le jeu au démarrage : aucune image n'est téléchargée.
 *
 * Une texture est une image collée sur une forme. Elles sont dessinées comme des décors de dessin
 * animé : grandes nuances, joints doux, quelques pierres seulement, contours colorés.
 * makeMaterials() fabrique le recueil complet des matières de la ville.
 */
import * as THREE from 'three';
import { PETIT } from './qualite.js';
import { INK, piecesDeVitrine, travee } from '../ville/travees.js';
import { COLONNES, RANGEES, MOULES, ETALS } from '../ville/commerces.js';
import type { Hasard, Matieres, Piece } from '../commun/types.js';

/**
 * Hasard reproductible : la même graine donne toujours la même suite de nombres.
 * C'est ce qui permet à la ville d'être identique à chaque partie.
 */
export function rng(graine: number): Hasard {
  let s = graine >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Crée une toile vide. */
export const mk = (largeur: number, hauteur: number): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = largeur;
  c.height = hauteur;
  return c;
};

/** Éclaircit ou assombrit une couleur. */
const shade = (couleur: string, force: number): string => {
  const n = parseInt(couleur.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * force)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/**
 * Transforme une toile en texture qui se répète. couleur : vrai pour une couleur, faux pour une donnée (relief, brillance).
 */
export function tex(toile: HTMLCanvasElement, couleur: boolean = true): THREE.CanvasTexture {
  if (PETIT && toile.width >= 512) {
    const d = mk(toile.width / 2, toile.height / 2);
    d.getContext('2d').drawImage(toile, 0, 0, d.width, d.height);
    toile = d;
  }
  const t = new THREE.CanvasTexture(toile);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = PETIT ? 2 : 8;
  if (couleur) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Lumière enveloppante : le bord de l'ombre est doux et tire vers le corail, avec un liseré clair sur les contours
{
  const C = THREE.ShaderChunk,
    a = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
    k = 'lights_physical_pars_fragment',
    i = C[k].lastIndexOf(a);
  if (i < 0) console.warn('éclairage doux indisponible');
  else {
    let e = C[k]
      .slice(i)
      .replace(
        a,
        'float rawNL = dot( geometryNormal, directLight.direction ), dotNL = saturate( ( rawNL + .28 ) / 1.28 );\n\tvec3 doux = mix( vec3( 1.12, .8, .78 ), vec3( 1. ), smoothstep( 0., .5, dotNL ) );',
      )
      .replace(
        'vec3 irradiance = dotNL * directLight.color;',
        'vec3 irradiance = dotNL * doux * directLight.color, net = saturate( rawNL ) * directLight.color;',
      )
      .replace('irradiance * specularBRDF', 'net * specularBRDF');
    C[k] = C[k].slice(0, i) + e;
  }
  C.lights_fragment_end +=
    '\n#ifdef STANDARD\n{ float lis = pow( 1. - saturate( dot( geometryNormal, geometryViewDir ) ), 3. ); reflectedLight.indirectDiffuse += lis * .3 * reflectedLight.indirectDiffuse + lis * .16 * reflectedLight.directDiffuse; }\n#endif';
}

/** Matière de base du jeu : mate, sans métal, façon jouet peint. */
export function toon(options: any = {}): THREE.MeshStandardMaterial {
  const { roughness = 0.75, metalness = 0, envMapIntensity, ...r } = options;
  if (PETIT) {
    delete r.clearcoat;
    delete r.clearcoatRoughness;
  }
  return new (options.clearcoat && !PETIT ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({
    roughness: Math.max(0.3, roughness),
    metalness: Math.min(0.15, metalness),
    ...r,
  });
}

// grain commun à toutes les matières
/** Grain commun à toutes les matières : une image de bosses, convertie en directions de surface. */
const grain = (() => {
  const n = 256,
    c = mk(n, n),
    g = c.getContext('2d'),
    R = rng(404);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, n, n);
  for (let i = 0; i < 900; i++) {
    const x = R() * n,
      y = R() * n,
      r = 3 + R() * 15,
      v = R() < 0.5 ? 0 : 255;
    for (const dx of [-n, 0, n])
      for (const dy of [-n, 0, n]) {
        if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue;
        const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        q.addColorStop(0, `rgba(${v},${v},${v},.16)`);
        q.addColorStop(1, `rgba(${v},${v},${v},0)`);
        g.fillStyle = q;
        g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
  }
  const s = g.getImageData(0, 0, n, n).data,
    im = g.createImageData(n, n),
    hauteur = (x: number, y: number) => s[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (hauteur(x - 1, y) - hauteur(x + 1, y)) * 5,
        b = (hauteur(x, y + 1) - hauteur(x, y - 1)) * 5,
        l = 1 / Math.hypot(a, b, 1),
        i = (y * n + x) * 4;
      im.data.set([(a * l * 0.5 + 0.5) * 255, (b * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], i);
    }
  g.putImageData(im, 0, 0);
  return tex(c, false);
})();

/** Réglages qui ajoutent le grain à une matière. repetitions : répétitions ; force : force. */
const avecGrain = (repetitions: number, force: number = 0.4) => {
  const t = grain.clone();
  t.repeat.set(repetitions, repetitions);
  t.needsUpdate = true;
  return { normalMap: t, normalScale: new THREE.Vector2(force, force) };
};

// Une toile à deux couches : couleur et lumière de nuit
/**
 * Planche de dessin à trois couches : la couleur, la lumière des fenêtres la nuit, et la brillance des vitres.
 */
class Planche {
  /** taille de la planche */
  w: number;
  h: number;
  /** hasard propre à cette planche */
  r: Hasard;
  /** couche couleur, et son pinceau g */
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  /** couche lumière de nuit, et son pinceau q */
  e: HTMLCanvasElement;
  q: CanvasRenderingContext2D;
  /** couche brillance, et son pinceau s */
  k: HTMLCanvasElement;
  s: CanvasRenderingContext2D;
  /** Vrai si la couche brillance dit aussi, en rouge, ce qui prend la couleur du commerce. */
  teint = false;

  constructor(w: number, h: number, graine: number) {
    this.w = w;
    this.h = h;
    this.r = rng(graine);
    this.c = mk(w, h);
    this.e = mk(w / 2, h / 2);
    this.g = this.c.getContext('2d');
    this.q = this.e.getContext('2d');
    this.q.scale(0.5, 0.5);
    this.q.fillStyle = '#000';
    this.q.fillRect(0, 0, w, h);
    this.g.lineJoin = this.g.lineCap = 'round';
    this.k = mk(w / 2, h / 2);
    this.s = this.k.getContext('2d');
    this.s.scale(0.5, 0.5);
    this.s.fillStyle = 'rgb(0,200,0)';
    this.s.fillRect(0, 0, w, h);
  }
  // grandes nuances peintes, chaudes et froides
  peint(force: number = 0.1, nombre: number = 26) {
    const g = this.g;
    for (let i = 0; i < nombre; i++) {
      const x = this.r() * this.w,
        y = this.r() * this.h,
        s = this.w * (0.08 + this.r() * 0.2),
        c = ['255,236,200', '190,110,120', '120,110,190'][(this.r() * 3) | 0];
      for (const dx of [-this.w, 0, this.w])
        for (const dy of [-this.h, 0, this.h]) {
          if (x + dx + s < 0 || x + dx - s > this.w || y + dy + s < 0 || y + dy - s > this.h) continue;
          const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s);
          q.addColorStop(0, `rgba(${c},${force})`);
          q.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = q;
          g.fillRect(x + dx - s, y + dy - s, s * 2, s * 2);
        }
    }
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    this.g.fillStyle = c;
    this.g.fillRect(x, y, w, h);
  }
  /** Trace un contour. */
  ink(x: number, y: number, w: number, h: number, trait: number = 4, c: string = INK) {
    this.g.strokeStyle = c;
    this.g.lineWidth = trait;
    this.g.strokeRect(x, y, w, h);
  }
  // pierre arrondie cernée d'un trait
  bloc(
    x: number,
    y: number,
    w: number,
    h: number,
    c: string,
    contour: string,
    rayon: number = 9,
    trait: number = 4,
  ) {
    const g = this.g;
    g.beginPath();
    g.roundRect(x, y, w, h, rayon);
    g.fillStyle = c;
    g.fill();
    g.strokeStyle = contour;
    g.lineWidth = trait;
    g.stroke();
  }
  /**
   * Une vitre : dégradé de ciel, reflets, rideaux parfois, et montants.
   * nx, ny : carreaux ; cadre : couleur du cadre ; allumee : allumée la nuit ; arc : hauteur du cintre.
   */
  glass(
    x: number,
    y: number,
    w: number,
    h: number,
    nx: number,
    ny: number,
    cadre: string,
    allumee: any,
    arc: number = 0,
  ) {
    const g = this.g,
      q = this.q,
      shape = (k: any) => {
        k.beginPath();
        if (arc) {
          k.moveTo(x, y + h);
          k.lineTo(x, y + arc);
          k.quadraticCurveTo(x, y, x + w / 2, y);
          k.quadraticCurveTo(x + w, y, x + w, y + arc);
          k.lineTo(x + w, y + h);
          k.closePath();
        } else k.rect(x, y, w, h);
      };
    this.s.fillStyle = 'rgb(0,48,0)';
    shape(this.s);
    this.s.fill();
    g.save();
    shape(g);
    g.clip();
    g.fillStyle = '#4d8fb5';
    g.fillRect(x, y, w, h);
    {
      const v = g.createLinearGradient(0, y, 0, y + h);
      v.addColorStop(0, '#2f5f8a');
      v.addColorStop(1, '#8cc7d8');
      g.fillStyle = v;
      g.fillRect(x, y, w, h);
    } // reflets en biais
    g.fillStyle = 'rgba(220,244,250,.28)';
    for (const [a, b] of [
      [0.12, 0.3],
      [0.42, 0.5],
    ]) {
      g.beginPath();
      g.moveTo(x + w * (a + 0.45), y);
      g.lineTo(x + w * (b + 0.45), y);
      g.lineTo(x + w * (b - 0.1), y + h);
      g.lineTo(x + w * (a - 0.1), y + h);
      g.fill();
    }
    if (this.r() < 0.5) {
      g.fillStyle = '#fff4dc';
      for (const s of [0, 1]) {
        g.beginPath();
        g.moveTo(x + s * w, y);
        g.lineTo(x + w * (s ? 0.6 : 0.4), y);
        g.quadraticCurveTo(x + w * (s ? 0.75 : 0.25), y + h * 0.5, x + s * w, y + h * 0.7);
        g.fill();
      }
    }
    g.restore();
    if (allumee) {
      q.save();
      shape(q);
      q.fillStyle = ['#ffc94f', '#ffb13d', '#ffdf86'][(this.r() * 3) | 0];
      q.fill();
      q.restore();
    }
    for (const [k, c, lw] of [
      [g, INK, 11],
      [g, cadre, 6],
      [q, '#000', 8],
    ] as [CanvasRenderingContext2D, string, number][]) {
      k.strokeStyle = c;
      k.lineWidth = lw;
      k.beginPath();
      for (let i = 1; i < nx; i++) {
        k.moveTo(x + (w * i) / nx, y);
        k.lineTo(x + (w * i) / nx, y + h);
      }
      for (let i = 1; i < ny; i++) {
        k.moveTo(x, y + (h * i) / ny);
        k.lineTo(x + w, y + (h * i) / ny);
      }
      k.stroke();
      shape(k);
      k.stroke();
    }
    if (this.teint) {
      // les cadres prennent la couleur de la devanture, pas les vitres
      this.s.strokeStyle = TEINT;
      this.s.lineWidth = 8;
      this.s.beginPath();
      for (let i = 1; i < nx; i++) {
        this.s.moveTo(x + (w * i) / nx, y);
        this.s.lineTo(x + (w * i) / nx, y + h);
      }
      this.s.stroke();
      shape(this.s);
      this.s.stroke();
    }
  }
  // dessine à plat la travée dont relief.js fait le volume
  bay(style: string, i: number, j: number, ox: number, oy: number) {
    this.pieces(travee(style, i, j).parts, ox, oy);
  }
  /** Peint à plat des pièces de façade. */
  pieces(parts: Piece[], ox: number, oy: number) {
    const g = this.g;
    g.save();
    g.translate(ox, oy);
    for (const k of [this.q, this.s]) {
      k.save();
      k.translate(ox, oy);
    }
    for (const p of parts)
      if (p.g)
        this.glass(
          ...(p.g as [number, number, number, number, number, number]),
          p.f || '#fff6e2',
          this.r() < (p.lit ?? 0.5),
          p.arc || 0,
        );
    for (const p of parts) {
      if (p.g) continue;
      g.strokeStyle = INK;
      g.lineWidth = 5;
      g.fillStyle = p.c;
      this.q.fillStyle = this.q.strokeStyle = '#000';
      if (p.x2 !== undefined) {
        for (const [c, w] of [
          [INK, p.w + 5],
          [p.c, p.w - 2],
        ] as [string, number][]) {
          g.strokeStyle = c;
          g.lineWidth = w;
          g.lineCap = 'butt';
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(p.x2, p.y2);
          g.stroke();
        }
        g.lineCap = 'round';
        this.q.lineWidth = p.w;
        this.q.beginPath();
        this.q.moveTo(p.x, p.y);
        this.q.lineTo(p.x2, p.y2);
        this.q.stroke();
      } else if (p.r) {
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, 7);
        g.stroke();
        g.fill();
      } else {
        g.strokeRect(p.x, p.y, p.w, p.h);
        g.fillRect(p.x, p.y, p.w, p.h);
        this.q.fillRect(p.x, p.y, p.w, p.h);
      }
    }
    g.restore();
    this.q.restore();
    this.s.restore();
  }
  /** Transforme la planche en matière. */
  mat(options: any = {}) {
    return toon({
      roughness: 1,
      roughnessMap: tex(this.k, false),
      ...avecGrain((this.w / 128) | 0, 0.3),
      map: tex(this.c),
      emissiveMap: tex(this.e),
      emissive: 0xffffff,
      emissiveIntensity: 0,
      vertexColors: true,
      ...options,
    });
  }
}

// quelques pierres dessinées çà et là sur un fond uni
function pierres(
  planche: Planche,
  largeur: number,
  hauteur: number,
  couleur: string,
  chance: number,
  y0: number = 0,
  y1: number = planche.h,
) {
  let r = 0;
  for (let y = y0; y < y1 - 2; y += hauteur, r++)
    for (let x = 0; x < planche.w; x += largeur)
      if (planche.r() < chance && x + ((r % 2) * largeur) / 2 + largeur <= planche.w)
        planche.bloc(
          x + ((r % 2) * largeur) / 2 + 5,
          y + 5,
          largeur - 10,
          Math.min(hauteur, y1 - y) - 10,
          shade(couleur, planche.r() < 0.5 ? 0.93 : 1.06),
          shade(couleur, 0.84),
        );
}

/** Mur d'étages : quatre travées en largeur, trois étages. */
function murEtages(style: string, graine: number, fond: string, deco?: (S: Planche) => void) {
  const planche = new Planche(1024, 1024, graine);
  planche.rect(0, 0, 1024, 1024, fond);
  planche.peint();
  deco?.(planche);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) planche.bay(style, i, j, i * 256, (j * 1024) / 3);
  return planche.mat();
}

/** Rez-de-chaussée : quatre travées. */
function murRezDeChaussee(style: string, graine: number, fond: string, deco?: (S: Planche) => void) {
  const planche = new Planche(1024, 512, graine);
  planche.rect(0, 0, 1024, 512, fond);
  deco?.(planche);
  for (let i = 0; i < 4; i++) planche.bay(style, i, 0, i * 256, 0);
  return planche.mat();
}

/** Couche brillance : mat, et à teindre de la couleur du commerce. */
const TEINT = 'rgb(255,200,0)';

/** Les moules des devantures, rangés sur une seule planche. Le nom sera écrit par enseignes.ts. */
function devanturesPeintes(graine: number) {
  const planche = new Planche(COLONNES * 512, RANGEES * 512, graine);
  planche.teint = true;
  planche.s.fillStyle = TEINT;
  planche.s.fillRect(0, 0, planche.w, planche.h);
  MOULES.forEach((style, i) => {
    const x = (i % COLONNES) * 512,
      y = ((i / COLONNES) | 0) * 512;
    planche.rect(x, y, 512, 512, style.c);
    planche.rect(x + 14, y + 18, 484, 92, '#ffffff');
    planche.ink(x + 14, y + 18, 484, 92, 6);
    const pieces = piecesDeVitrine(style);
    planche.pieces(pieces, x, y);
    if (style.etal)
      for (const { g } of pieces) if (g?.[2] > 100) garnit(planche, style.etal, x + g[0], y + g[1], g[2]);
  });
  const m = planche.mat();
  m.userData.garde = true; // la couche brillance sert ici au calcul : ne jamais la retirer, même en image légère
  // la couleur du commerce ne teint que ce que la couche brillance marque en rouge
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      'diffuseColor.rgb *= mix( vec3( 1. ), vColor.rgb, texture2D( roughnessMap, vRoughnessMapUv ).r );',
    );
  };
  return m;
}

/** Remplit une vitrine de deux étagères de marchandises. x, y : coin haut de la vitre ; w : sa largeur. */
function garnit(planche: Planche, etal: string, x: number, y: number, w: number) {
  const g = planche.g,
    couleurs = ETALS[etal],
    n = Math.round(w / 38),
    pas = (w - 16) / n;
  for (const sy of etal == 'habits' ? [y + 292] : [y + 190, y + 290]) {
    g.fillStyle = '#8a4f2a';
    g.fillRect(x + 4, sy, w - 8, 8);
    for (let k = 0; k < n; k++) {
      const X = x + 8 + (k + 0.5) * pas;
      g.fillStyle = couleurs[(planche.r() * couleurs.length) | 0] as string;
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.beginPath();
      if (etal == 'livres' || etal == 'affiches') g.roundRect(X - 13, sy - 48, 26, 48, 2);
      else if (etal == 'bouteilles') {
        g.roundRect(X - 9, sy - 40, 18, 40, 4);
        g.roundRect(X - 4, sy - 58, 8, 20, 2);
      } else if (etal == 'habits') {
        // un buste habillé, une fois sur deux
        if (k % 2) continue;
        g.moveTo(X - 26, sy - 130);
        g.quadraticCurveTo(X, sy - 146, X + 26, sy - 130);
        g.lineTo(X + 17, sy - 82);
        g.lineTo(X + 30, sy);
        g.lineTo(X - 30, sy);
        g.lineTo(X - 17, sy - 82);
        g.closePath();
      } else if (etal == 'fleurs') {
        for (const [a, b] of [
          [-9, -34],
          [9, -34],
          [0, -46],
        ])
          g.ellipse(X + a, sy + b, 10, 10, 0, 0, 7);
        g.rect(X - 9, sy - 22, 18, 22);
      } else if (etal == 'bijoux') g.ellipse(X, sy - 12, 8, 11, 0, 0, 7);
      else if (etal == 'pains') g.ellipse(X, sy - 11, 17, 10, 0, 0, 7);
      else g.ellipse(X, sy - 15, 15, 14, 0, 0, 7);
      g.fill();
      g.stroke();
    }
  }
}

/** Matière sans fenêtre : sols, toits, murs simples. fn dessine le motif. */
const surfaceUnie = (taille: number, graine: number, dessin: (S: Planche) => void, options?: any) => {
  const planche = new Planche(taille, taille, graine);
  dessin(planche);
  if (taille > 100) planche.peint(0.09, 22);
  return toon({
    map: tex(planche.c),
    ...(taille > 100 ? avecGrain(taille / 128, 0.5) : {}),
    vertexColors: true,
    ...options,
  });
};

/** Motif de dalles, dont une part p est dessinée. */
const dallage = (couleur: string, largeur: number, hauteur: number, chance: number) => (S: any) => {
  S.rect(0, 0, S.w, S.h, couleur);
  pierres(S, largeur, hauteur, couleur, chance);
};

/** Grandes taches arrondies, pour casser l'uniformité. */
const taches = (planche: Planche, couleur: string, nombre: number, rayon: number) => {
  const g = planche.g;
  g.fillStyle = couleur;
  for (let i = 0; i < nombre; i++) {
    const x = planche.r() * planche.w,
      y = planche.r() * planche.h,
      a = rayon * (0.5 + planche.r());
    for (const dx of [-planche.w, 0, planche.w])
      for (const dy of [-planche.h, 0, planche.h]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, a, a * 0.6, 0, 0, 7);
        g.fill();
      }
  }
};

/**
 * Fabrique toutes les matières de la ville.
 * timber = pans de bois, stone = pierre, plaster = enduit, brick = brique, modern = moderne, grand = monument,
 * church = église ; le préfixe g_ désigne un rez-de-chaussée. Les autres noms sont des sols et des toits.
 */
export function makeMaterials(): Matieres {
  const lignes = (couleur: string, nombre: number) => (S: any) => {
    const g = S.g;
    g.strokeStyle = couleur;
    g.lineWidth = 4;
    for (let i = 0; i < nombre; i++) {
      const x = S.r() * 940,
        y = S.r() * 1000,
        l = 26 + S.r() * 50;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l, y);
      g.stroke();
    }
  };
  const M: Record<string, any> = {
    timber0: murEtages('timber0', 3, '#ffe7b0'),
    timber1: murEtages('timber1', 7, '#fff0cc'),
    timber2: murEtages('timber2', 11, '#ffeecb'),
    timber3: murEtages('timber3', 13, '#fff3d6'),
    stone: murEtages('stone', 5, '#f4dfae', (S) => pierres(S, 64, 34.13, '#f4dfae', 0.13)),
    plaster0: murEtages('plaster0', 8, '#ffedc9', lignes('#e6c994', 26)),
    plaster1: murEtages('plaster1', 9, '#ffedc9', lignes('#e6c994', 26)),
    plaster2: murEtages('plaster2', 9, '#ffedc9', lignes('#e6c994', 14)),
    plaster3: murEtages('plaster3', 9, '#ffedc9', lignes('#e6c994', 14)),
    brick: murEtages('brick', 6, '#dd7658', (S) => pierres(S, 42.66, 21.33, '#dd7658', 0.22)),
    modern: murEtages('modern', 4, '#e9e6f0'),
    modern1: murEtages('modern1', 4, '#f7f2ea', lignes('#e8e0d4', 16)),
    grand: (() => {
      const S = new Planche(1024, 1024, 12);
      S.rect(0, 0, 1024, 1024, '#f8e6b8');
      pierres(S, 85.33, 42.66, '#f8e6b8', 0.16);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) S.bay('grand', i, j, i * 256, j * 512);
      return S.mat();
    })(),
    church: (() => {
      const S = new Planche(1024, 1024, 15);
      S.rect(0, 0, 1024, 1024, '#c9bba6');
      pierres(S, 85.33, 42.66, '#c9bba6', 0.22);
      for (let i = 0; i < 2; i++) {
        S.bay('church', i, 0, i * 512, 0);
        const g = S.g,
          cx = i * 512 + 256;
        g.save();
        g.beginPath();
        g.moveTo(cx - 70, 790);
        g.lineTo(cx - 70, 330);
        g.quadraticCurveTo(cx - 70, 200, cx, 140);
        g.quadraticCurveTo(cx + 70, 200, cx + 70, 330);
        g.lineTo(cx + 70, 790);
        g.closePath();
        g.clip();
        for (let y = 0; y < 9; y++)
          for (let x = 0; x < 3; x++) {
            g.fillStyle = ['#e8455a', '#3f7fd6', '#ffc93c', '#3dae78', '#8a56c2'][(S.r() * 5) | 0];
            g.fillRect(cx - 70 + x * 47, 130 + y * 74, 47, 74);
            S.q.fillStyle = '#7a5a2c';
            S.ink(cx - 70 + x * 47, 130 + y * 74, 47, 74, 8);
          }
        g.restore();
        S.q.fillStyle = '#8a6230';
        S.q.fillRect(cx - 60, 260, 120, 520);
      }
      return S.mat();
    })(),
    g_stone0: murRezDeChaussee('g_stone0', 21, '#c4b49c', (S) => pierres(S, 102.4, 51.2, '#c4b49c', 0.3)),
    g_stone1: murRezDeChaussee('g_stone1', 22, '#dcc394', (S) => pierres(S, 102.4, 51.2, '#dcc394', 0.3)),
    g_shop: devanturesPeintes(23),
    g_modern: murRezDeChaussee('g_modern', 24, '#b9b6c6'),
    slate: surfaceUnie(512, 31, (S) => {
      S.rect(0, 0, 512, 512, '#5c7fa6');
      for (let j = 7; j >= 0; j--)
        for (let i = -1; i < 9; i++)
          S.bloc(
            i * 64 + (j % 2) * 32,
            j * 64 - 20,
            64,
            84,
            shade('#6e92b8', [1, 0.93, 1.07][((i + 9 + j * 2) % 8) % 3]),
            '#4a6690',
            26,
            5,
          );
    }),
    flatroof: surfaceUnie(256, 32, (S) => {
      S.rect(0, 0, 256, 256, '#a5a3b4');
      taches(S, '#9794a8', 4, 30);
    }),
    trim: surfaceUnie(128, 33, (S) => S.rect(0, 0, 128, 128, '#f6e4ba')),
    ground: surfaceUnie(1024, 34, dallage('#e6caa2', 128, 85.33, 0.16)),
    plaza: surfaceUnie(1024, 35, dallage('#eac592', 128, 102.4, 0.24)),
    cobble: surfaceUnie(1024, 36, dallage('#e2bd9c', 85.33, 64, 0.3)),
    asphalt: surfaceUnie(512, 37, (S) => {
      S.rect(0, 0, 512, 512, '#7d7892');
      taches(S, '#76718b', 5, 60);
    }),
    kerb: surfaceUnie(128, 38, (S) => S.rect(0, 0, 128, 128, '#fff2d6')),
    grass: surfaceUnie(512, 39, (S) => {
      S.rect(0, 0, 512, 512, '#8ccb5c');
      taches(S, '#7fc052', 6, 70);
      const g = S.g;
      g.strokeStyle = '#68a83c';
      g.lineWidth = 5;
      for (let i = 0; i < 26; i++) {
        const x = 20 + S.r() * 470,
          y = 30 + S.r() * 470;
        g.beginPath();
        g.moveTo(x - 9, y - 14);
        g.lineTo(x, y);
        g.lineTo(x + 1, y - 19);
        g.moveTo(x, y);
        g.lineTo(x + 11, y - 12);
        g.stroke();
      }
    }),
    sand: surfaceUnie(512, 40, (S) => {
      S.rect(0, 0, 512, 512, '#ecca92');
      taches(S, '#e4bd80', 6, 40);
    }),
    pitch: surfaceUnie(128, 41, (S) => S.rect(0, 0, 128, 128, '#e2673f')),
    quay: surfaceUnie(512, 42, dallage('#b7a88f', 128, 64, 0.45)),
  };
  matieresDesMonuments(M);
  M.or = toon({ color: 0xffc52e, emissive: 0x6a3a00 });
  matieresDuPaysage(M);
  return M;
}

/** Pierres, briques, toits et portes des monuments. */
function matieresDesMonuments(M: Record<string, any>) {
  // matières des monuments
  M.granit = surfaceUnie(1024, 71, dallage('#c9ae86', 204.8, 85.33, 0.34));
  M.tuf = surfaceUnie(1024, 72, dallage('#fbeac2', 204.8, 85.33, 0.14));
  M.uni = surfaceUnie(64, 73, (S) => S.rect(0, 0, 64, 64, '#fff6e6'));
  M.briques = surfaceUnie(1024, 74, (S) => {
    S.rect(0, 0, 1024, 1024, '#e0703f');
    for (let r = 0; r < 16; r++)
      for (let i = -1; i < 8; i++) {
        const d = Math.abs(((i + 8) % 4) + (r % 2) / 2 - 2) * 2 + Math.abs((r % 8) - 4);
        S.bloc(
          i * 128 + (r % 2) * 64 + 3,
          r * 64 + 3,
          122,
          58,
          d >= 4 || d < 1.5 ? '#e0703f' : '#ffd98c',
          '#a3452a',
          8,
          5,
        );
      }
  });
  M.brique = surfaceUnie(512, 94, (S) => {
    S.rect(0, 0, 512, 512, '#e2a184');
    for (let r = 0; r < 16; r++)
      for (let i = -1; i < 8; i++)
        S.bloc(i * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28, '#dc8f70', '#b06a50', 4, 3);
  });
  {
    // grande baie moderne : quatre carreaux sombres et bleutés, éclairés la nuit
    const S = new Planche(256, 256, 95),
      g = S.g,
      v = g.createLinearGradient(0, 0, 256, 256);
    v.addColorStop(0, '#6f9fc0');
    v.addColorStop(0.5, '#35557c');
    v.addColorStop(1, '#2a3f63');
    g.fillStyle = v;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(210,238,250,.22)';
    for (const x of [20, 150]) {
      g.beginPath();
      g.moveTo(x + 60, 0);
      g.lineTo(x + 92, 0);
      g.lineTo(x + 32, 256);
      g.lineTo(x, 256);
      g.fill();
    }
    ['#b87a3a', '#7d4c2a', '#5c3a2c', '#94602f'].forEach((t, i) => {
      S.q.fillStyle = t;
      S.q.fillRect((i % 2) * 128, (i >> 1) * 128, 128, 128);
    });
    g.fillStyle = '#23283a';
    S.q.fillStyle = '#000';
    for (const k of [g, S.q])
      for (const t of [0, 126, 252]) {
        k.fillRect(t, 0, 4, 256);
        k.fillRect(0, t, 256, 4);
      }
    M.baie = S.mat();
  }
  for (const l of [0, 1]) {
    const S = new Planche(256, 512, 75 + l);
    S.glass(0, 0, 256, 512, 2, 4, '#fff6e2', !l);
    M['vitre' + l] = S.mat();
  }
  {
    const S = new Planche(512, 512, 78),
      g = S.g;
    g.clearRect(0, 0, 512, 512);
    g.fillStyle = 'rgba(150,222,246,.4)';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = 'rgba(235,252,255,.55)';
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 3; j++) {
        const x = i * 64,
          y = j * 171;
        g.beginPath();
        g.moveTo(x + 36, y);
        g.lineTo(x + 54, y);
        g.lineTo(x + 22, y + 171);
        g.lineTo(x + 4, y + 171);
        g.fill();
      }
    S.q.fillStyle = '#6a4d24';
    S.q.fillRect(0, 0, 512, 512);
    g.fillStyle = '#3f8f8a';
    S.q.fillStyle = '#000';
    for (const k of [g, S.q]) {
      for (let i = 0; i <= 8; i++) k.fillRect(i * 64 - 4, 0, 8, 512);
      for (let j = 0; j < 3; j++) k.fillRect(0, j * 171 - 6, 512, 12);
    }
    M.verriere = S.mat({ transparent: true, side: 2, depthWrite: false });
  }
  M.porte = surfaceUnie(256, 79, (S) => {
    S.rect(0, 0, 256, 256, '#a8502c');
    for (const x of [16, 140])
      for (const [y, h] of [
        [14, 62],
        [94, 62],
        [174, 66],
      ])
        S.bloc(x, y, 100, h, '#c76a38', INK, 8, 6);
    S.rect(125, 0, 6, 256, INK);
    S.g.fillStyle = '#ffd23f';
    S.g.beginPath();
    S.g.arc(146, 126, 9, 0, 7);
    S.g.fill();
  });
  M.grille = surfaceUnie(256, 80, (S) => {
    S.rect(0, 0, 256, 256, '#24435a');
    for (let x = 4; x < 256; x += 32) S.bloc(x, -10, 14, 276, '#54b3a6', INK, 2, 4);
    for (const y of [0, 96, 236]) S.bloc(-10, y, 276, 18, '#54b3a6', INK, 2, 4);
  });
  M.schiste = surfaceUnie(1024, 91, (S) => {
    S.rect(0, 0, 1024, 1024, '#6d4f56');
    const R = rng(92),
      C = ['#a9786a', '#b98a72', '#96697a', '#c79a78', '#a27f8a'];
    for (let y = 0; y < 1023; y += 64)
      for (let x = 0; x < 1024;) {
        let w = 80 + R() * 120;
        if (1024 - x - w < 80) w = 1024 - x;
        S.bloc(x + 6, y + 6 + R() * 6, w - 12, 50 - R() * 6, C[(R() * 5) | 0], INK, 18, 5);
        x += w;
      }
  });
  M.raye = surfaceUnie(512, 93, (S) => {
    for (let i = 0; i < 8; i++) S.rect(0, i * 64, 512, 64, i % 2 ? '#dc6440' : '#ffe2a0');
  });
  M.zinc = surfaceUnie(512, 81, (S) => {
    S.rect(0, 0, 512, 512, '#9db4cc');
    for (let x = 0; x < 512; x += 128) S.bloc(x, -10, 14, 532, '#c2d5e6', '#5e7696', 1, 5);
  });
}

/** Rails, sols, feuillages, troncs et eau. */
function matieresDuPaysage(M: Record<string, any>) {
  {
    const c = mk(64, 64),
      g = c.getContext('2d');
    g.fillStyle = g.strokeStyle = '#ffc52e';
    g.lineWidth = 6;
    g.fillRect(0, 56, 64, 8);
    g.fillRect(29, 6, 6, 52);
    g.beginPath();
    g.arc(32, 14, 8, 0, 7);
    g.fill();
    g.beginPath();
    g.arc(12, 46, 14, -1.6, 1);
    g.arc(52, 46, 14, 2.1, 4.7);
    g.stroke();
    M.crete = toon({ map: tex(c), alphaTest: 0.4, side: 2 });
  }
  {
    const S = new Planche(256, 256, 51);
    S.rect(0, 0, 256, 256, '#fff0cc');
    S.ink(0, 0, 256, 256, 14);
    S.glass(56, 44, 144, 184, 2, 2, '#fff6e2', true);
    M.dormer = S.mat();
  }
  for (const k of ['ground', 'plaza', 'cobble', 'asphalt', 'kerb', 'grass', 'sand', 'pitch']) {
    M[k].vertexColors = false;
    M[k].polygonOffset = true;
  }
  {
    const r = mk(256, 128),
      g = r.getContext('2d');
    g.fillStyle = '#23607a';
    g.fillRect(0, 2, 256, 14);
    g.fillRect(0, 106, 256, 12);
    g.fillRect(0, 0, 14, 128);
    for (let x = 32; x < 256; x += 32) g.fillRect(x, 10, 10, 100);
    M.rail = toon({ map: tex(r), alphaTest: 0.4, side: 2 });
  }
  M.leaf0 = toon({ color: 0x7ac24a, vertexColors: true, side: 2, roughness: 0.85 });
  M.leaf1 = toon({ color: 0xffa9c2, vertexColors: true, side: 2, roughness: 0.85 });
  M.platane = toon({ color: 0xd9b98a });
  M.bark = toon({ color: 0x9a5a34 });
  {
    const S = new Planche(512, 512, 95),
      g = S.g;
    S.rect(0, 0, 512, 512, '#2f9fc4');
    taches(S, '#2891b6', 6, 60);
    g.strokeStyle = 'rgba(215,247,250,.5)';
    g.lineWidth = 6;
    for (let i = 0; i < 13; i++) {
      const x = S.r() * 400,
        y = 20 + S.r() * 480,
        l = 24 + S.r() * 30;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + l / 2, y - 14, x + l, y);
      g.quadraticCurveTo(x + l * 1.5, y + 14, x + l * 2, y);
      g.stroke();
    }
    M.water = toon({ map: tex(S.c), roughness: 0.3, ...avecGrain(3, 0.9) });
  }
}
