/**
 * Les véhicules, modélisés par le code.
 *
 * La carrosserie est un « loft » : on décrit quelques coupes du véhicule, de l'arrière vers l'avant,
 * et une peau est tendue entre elles. Vitres, montants, rétroviseurs et feux sont ajoutés par-dessus.
 * Tout est fondu en un seul objet par type et par couleur, pour que l'affichage reste rapide.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon, mk, tex } from '../image/textures.js';
import { boiteArrondie } from '../commun/geo.js';

/** Couleur « #rrggbb » → [rouge, vert, bleu], de 0 à 1. */
const rvb = (couleur: string): number[] => {
  const c = new THREE.Color(couleur);
  return [c.r, c.g, c.b];
};

/** Formes déjà construites, par type et couleur. */
const formes = new Map(),
  peinture = toon({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
const matiereRoue = toon({ vertexColors: true, roughness: 0.55, metalness: 0.3 });

/** Matières des phares et des feux arrière ; la nuit, le jeu augmente leur lumière. */
export const lightM = {
  front: toon({ color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 0.25 }),
  back: toon({ color: 0x9a1410, emissive: 0xff2010, emissiveIntensity: 0.25 }),
};
const estGrand = (t: string) => t == 'bus' || t == 'star';

/**
 * Types de véhicules.
 * - L, W : longueur et largeur ; wb : distance entre les essieux ; r : rayon des roues
 * - body : coupes de la caisse [position, demi-largeur, bas, haut] ; cab : bas et haut du pare-brise et de la lunette arrière
 * - tw : largeur du toit par rapport à la caisse ; max : vitesse maximale en m/s ; acc : accélération
 */
const TYPES: Record<string, any> = {
  citadine: {
    L: 3.9,
    W: 1.74,
    wb: 2.45,
    r: 0.31,
    body: [
      [-1.95, 0.74, 0.42, 0.72],
      [-1.88, 0.83, 0.3, 0.92],
      [-1.5, 0.86, 0.22, 0.96],
      [0, 0.87, 0.2, 0.92],
      [1.0, 0.86, 0.2, 0.9],
      [1.55, 0.82, 0.22, 0.8],
      [1.88, 0.74, 0.3, 0.66],
      [1.95, 0.62, 0.38, 0.56],
    ],
    cab: [
      [-1.82, 0.93, -1.42, 1.45],
      [1.05, 0.9, 0.22, 1.49],
    ],
    tw: 0.8,
    max: 27,
    acc: 9,
  },
  berline: {
    L: 4.55,
    W: 1.82,
    wb: 2.75,
    r: 0.33,
    body: [
      [-2.27, 0.78, 0.42, 0.78],
      [-2.18, 0.87, 0.3, 0.93],
      [-1.6, 0.9, 0.22, 0.97],
      [0, 0.91, 0.2, 0.92],
      [1.1, 0.9, 0.2, 0.9],
      [1.8, 0.86, 0.22, 0.8],
      [2.18, 0.78, 0.3, 0.66],
      [2.27, 0.66, 0.38, 0.56],
    ],
    cab: [
      [-1.95, 0.95, -1.15, 1.38],
      [1.1, 0.89, 0.2, 1.42],
    ],
    tw: 0.78,
    max: 33,
    acc: 11,
  },
  camionnette: {
    L: 5.0,
    W: 1.98,
    wb: 3.1,
    r: 0.36,
    body: [
      [-2.5, 0.94, 0.34, 2.18],
      [-2.46, 0.98, 0.26, 2.24],
      [0, 0.99, 0.24, 2.26],
      [0.9, 0.99, 0.24, 2.24],
      [1.38, 0.97, 0.24, 1.98],
      [1.82, 0.95, 0.24, 1.3],
      [2.3, 0.9, 0.28, 1.08],
      [2.5, 0.8, 0.36, 0.84],
    ],
    cab: null,
    tw: 0.9,
    max: 23,
    acc: 7,
  },
  bus: {
    L: 11.4,
    W: 2.5,
    wb: 6.2,
    r: 0.46,
    body: [
      [-5.7, 1.18, 0.4, 2.9],
      [-5.62, 1.24, 0.3, 2.98],
      [0, 1.25, 0.28, 3.0],
      [5.5, 1.24, 0.3, 2.96],
      [5.7, 1.16, 0.42, 2.8],
    ],
    cab: null,
    tw: 1,
    max: 14,
    acc: 3,
  },
};
TYPES.star = TYPES.bus; // bus du réseau STAR : même caisse, autre livrée
/** Construit (ou retrouve) la forme d'un véhicule : la caisse, les phares et les feux. */
function formeVehicule(type: string, couleur: string) {
  const k = type + couleur;
  if (formes.has(k)) return formes.get(k);
  const modele = TYPES[type],
    out: any[] = [],
    /** Donne une couleur unie à une forme et l'ajoute à la caisse. */
    peindre = (forme: THREE.BufferGeometry, teinte: string) => {
      forme = forme.index ? forme.toNonIndexed() : forme;
      const q = rvb(teinte),
        a = new Float32Array(forme.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) a.set(q, i);
      forme.setAttribute('color', new THREE.BufferAttribute(a, 3));
      forme.deleteAttribute('uv');
      out.push(forme);
    };
  /** Tend une peau entre des coupes au contour arrondi. */
  const tendrePeau = (coupes: number[][], teinte: string) => {
    const n = 40,
      positions = [],
      triangles = [];
    coupes.forEach(([z, w, y0, y1]) => {
      const cy = (y0 + y1) / 2,
        hy = (y1 - y0) / 2,
        e = 0.42;
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2 + Math.PI / n,
          c = Math.cos(t),
          s = Math.sin(t);
        positions.push(
          Math.sign(c) * Math.abs(c) ** e * w * (s > 0 ? 1 - 0.06 * s : 1),
          cy + Math.sign(s) * Math.abs(s) ** e * hy,
          z,
        );
      }
    });
    for (let j = 0; j < coupes.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = j * n + i,
          b = j * n + ((i + 1) % n);
        triangles.push(a, b, a + n, b, b + n, a + n);
      }
    for (const [j, f] of [
      [0, 1],
      [coupes.length - 1, 0],
    ]) {
      const c = positions.length / 3;
      positions.push(0, (coupes[j][2] + coupes[j][3]) / 2, coupes[j][0] + (f ? -0.02 : 0.02));
      for (let i = 0; i < n; i++) {
        const a = j * n + i,
          b = j * n + ((i + 1) % n);
        triangles.push(...(f ? [c, b, a] : [c, a, b]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(triangles);
    g.computeVertexNormals();
    peindre(g, teinte);
  };
  tendrePeau(modele.body, couleur);
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, rx = 0) =>
      peindre(boiteArrondie(w, h, d).rotateX(rx).translate(x, y, z), c),
    G = '#141a20',
    hw = modele.W / 2;
  if (modele.cab) {
    cabineVitree(modele, hw, peindre, G, couleur);
  } else if (type == 'camionnette') {
    for (const s of [-1, 1]) {
      bx(0.66, 0.5, 0.03, s * 0.4, 1.62, -2.5, G);
      bx(0.03, 0.3, 0.05, s * 0.09, 1.05, -2.52, '#444');
    }
    bx(0.02, 1.5, 0.02, 0, 1.25, -2.515, '#666');
    bx(1.66, 0.72, 0.03, 0, 1.68, 1.67, G, -0.57);
    for (const s of [-1, 1]) {
      bx(0.03, 0.55, 0.75, s * 0.985, 1.62, 0.95, G);
      bx(0.02, 1.5, 0.02, s * 0.995, 1.2, 0.45, '#555');
    }
  } else {
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) bx(0.03, 1.05, 1.36, s * 1.245, 1.95, -4.6 + i * 1.52, G);
    bx(2.15, 1.5, 0.05, 0, 1.95, 5.69, G);
    bx(1.5, 0.3, 0.04, 0, 2.72, 5.72, '#e8a030');
    bx(2, 0.9, 0.05, 0, 2.1, -5.7, G);
    for (const s of [-1, 1]) bx(0.02, 0.28, 10.8, s * 1.255, 1.05, 0, type == 'star' ? '#0f8f8a' : '#e9e6dc');
  }
  const f = equipementsVehicule({ modele, bx, type, hw, couleur, peindre });
  const L = (z: number, y: number, m?: any) =>
    mergeGeometries(
      [-1, 1].map((s) =>
        new THREE.SphereGeometry(0.15, 20, 14).scale(1.2, 0.95, 0.55).translate(s * hw * 0.72, y, z),
      ),
    );
  const y = estGrand(type) ? 0.75 : type == 'camionnette' ? 0.82 : 0.66;
  const r = { body: mergeGeometries(out), front: L(f - 0.09, y), back: L(-f + 0.05, y + 0.1) };
  formes.set(k, r);
  return r;
}

/** La cabine d’une voiture : quatre vitres, un toit, des montants et des rétroviseurs. */
function cabineVitree(
  modele: any,
  hw: number,
  peindre: (forme: THREE.BufferGeometry, teinte: string) => void,
  G: '#141a20',
  couleur: string,
) {
  const [[rb, yb, rt, yt], [fb, yf, ft, ytf]] = modele.cab,
    wb = hw * 0.93,
    wt = hw * modele.tw * 0.92;
  const q = [
    [-wb, yb - 0.06, rb],
    [wb, yb - 0.06, rb],
    [wb, yf - 0.06, fb],
    [-wb, yf - 0.06, fb],
    [-wt, yt, rt],
    [wt, yt, rt],
    [wt, ytf, ft],
    [-wt, ytf, ft],
  ];
  const quad = (a: any[], c: string) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([a[0], a[1], a[2], a[0], a[2], a[3]].flat(), 3),
    );
    g.computeVertexNormals();
    peindre(g, c);
  };
  quad([q[1], q[0], q[4], q[5]], G);
  quad([q[3], q[2], q[6], q[7]], G);
  quad([q[2], q[1], q[5], q[6]], G);
  quad([q[0], q[3], q[7], q[4]], G);
  peindre(
    boiteArrondie(wt * 2 + 0.05, 0.09, ft - rt + 0.1, 0.04).translate(0, yt + 0.035, (ft + rt) / 2),
    couleur,
  );
  const bar = (a: any[], b: any[], w = 0.06) => {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      d = B.clone().sub(A),
      g = boiteArrondie(w, d.length(), w * 1.3);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate(...A.add(B).multiplyScalar(0.5).toArray());
    peindre(g, couleur);
  };
  for (let i = 0; i < 4; i++) bar(q[i], q[i + 4], i < 2 ? 0.1 : 0.06);
  for (const s of [0, 1]) {
    const m = (a: any[], b: any[]) => a.map((v: number, i: any) => v * 0.52 + b[i] * 0.48);
    bar(m(q[s ? 1 : 0], q[s ? 2 : 3]), m(q[s ? 5 : 4], q[s ? 6 : 7]), 0.07);
  }
}

/** Ce que les étapes de formeVehicule se partagent. Chacune ne reçoit que ce dont elle a besoin. */
interface PartageFormeVehicule {
  modele?: any;
  bx?: (w: number, h: number, d: number, x: number, y: number, z: number, c: string, rx?: number) => void;
  type?: string;
  hw?: number;
  couleur?: string;
  /** Donne une couleur unie à une forme et l'ajoute à la caisse. */
  peindre?: (forme: THREE.BufferGeometry, teinte: string) => void;
}

/** Pare-chocs, plaques, rétroviseurs et passages de roue. */
function equipementsVehicule({ modele, bx, type, hw, couleur, peindre }: PartageFormeVehicule) {
  const f = modele.L / 2;
  bx(modele.W * 0.9, 0.16, 0.16, 0, 0.4, f - 0.08, '#22252a');
  bx(modele.W * 0.9, 0.16, 0.16, 0, 0.42, -f + 0.06, '#22252a');
  bx(0.5, 0.11, 0.02, 0, 0.5, -f - 0.035, '#f2efe4');
  bx(0.5, 0.11, 0.02, 0, 0.42, f + 0.015, '#f2efe4');
  for (const s of [-1, 1])
    if (!estGrand(type)) {
      bx(
        0.16,
        0.11,
        0.1,
        s * (hw + 0.06),
        type == 'camionnette' ? 1.42 : 1.0,
        modele.cab ? 0.72 : 1.35,
        couleur,
      );
      bx(0.02, 0.03, 0.16, s * (hw + 0.0), 0.84, -0.15, '#30343a');
    }
  for (const s of [-1, 1])
    for (const z of [modele.wb / 2, -modele.wb / 2])
      peindre(
        new THREE.CylinderGeometry(modele.r * 1.17, modele.r * 1.17, 0.03, 24)
          .rotateZ(Math.PI / 2)
          .translate(s * (hw - 0.005), modele.r + 0.02, z),
        '#0c0d0f',
      );
  return f;
}
let formesRoue: Record<number, any> = {};

/** Forme d'une roue : pneu, jante et cinq rayons. */
const formeRoue = (rayon: number) =>
  (formesRoue[rayon] ||= (() => {
    const p = (g: any, c: string) => {
      g = g.toNonIndexed();
      g.deleteAttribute('uv');
      const q = rvb(c),
        a = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) a.set(q, i);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    };
    const o = [
      p(new THREE.CylinderGeometry(rayon, rayon, 0.21, 24).rotateZ(Math.PI / 2), '#17181a'),
      p(new THREE.CylinderGeometry(rayon * 0.66, rayon * 0.66, 0.225, 20).rotateZ(Math.PI / 2), '#a9adb3'),
    ];
    for (let i = 0; i < 5; i++)
      o.push(
        p(
          boiteArrondie(0.235, rayon * 0.2, rayon * 0.5)
            .translate(0, 0, rayon * 0.36)
            .rotateX(i * 1.2566),
          '#3a3d42',
        ),
      );
    return mergeGeometries(o);
  })());

/** Un véhicule. Sa conduite est calculée dans jeu/conduite.ts et jeu/circulation.ts ; cette classe ne fait que le montrer. */
export class Car {
  /** type de véhicule (voir TYPES) */
  type: string;
  /** dimensions et performances du type */
  T: any;
  /** objet affiché */
  g: THREE.Group;
  /** caisse, qui s'incline séparément des roues */
  bodyG: THREE.Group;
  /** roues : [pivot de direction, roue] */
  w: [THREE.Group, THREE.Mesh][];
  /** position, vers l'est */
  x: number;
  /** hauteur */
  y: number;
  /** position, vers le sud */
  z: number;
  /** cap */
  yaw: number;
  /** vitesse sur chaque axe */
  vx: number;
  vz: number;
  /** vitesse vers l'avant */
  v: number;
  /** angle des roues avant */
  steer: number;
  /** rotation des roues */
  spin: number;
  /** inclinaison de la caisse vers l'avant */
  pitch: number;
  /** inclinaison sur le côté */
  roll: number;
  [autre: string]: any;

  constructor(type: string, couleur: string, scene: THREE.Object3D) {
    this.type = type;
    this.T = TYPES[type];
    this.g = new THREE.Group();
    const G = formeVehicule(type, couleur),
      ajoute = (forme: THREE.BufferGeometry, matiere: THREE.Material) => {
        const q = new THREE.Mesh(forme, matiere);
        q.castShadow = matiere == peinture;
        q.receiveShadow = true;
        this.bodyG.add(q);
        return q;
      };
    this.bodyG = new THREE.Group();
    !estGrand(type) && this.bodyG.scale.set(1.04, 1.2, 0.9);
    const kr = estGrand(type) ? 1 : 1.16,
      kz = estGrand(type) ? 1 : 0.9;
    this.g.add(this.bodyG);
    ajoute(G.body, peinture);
    ajoute(G.front, lightM.front);
    ajoute(G.back, lightM.back);
    this.w = [];
    for (const z of [1, -1])
      for (const s of [1, -1]) {
        const p = new THREE.Group(),
          m = new THREE.Mesh(formeRoue(this.T.r), matiereRoue);
        m.castShadow = true;
        m.scale.setScalar(kr);
        p.add(m);
        p.position.set(s * (this.T.W / 2 - 0.1), this.T.r * kr, ((z * this.T.wb) / 2) * kz);
        this.g.add(p);
        this.w.push([p, m]);
      }
    this.x = this.z = this.yaw = 0;
    this.vx = this.vz = 0;
    this.steer = 0;
    this.spin = 0;
    this.pitch = 0;
    this.roll = 0;
    this.v = 0;
    scene.add(this.g);
  }
  /** Peint une enseigne de deux lignes sur les flancs (la camionnette de Mado). */
  sign(textes: string[], fond: string, encre: string) {
    const c = mk(1024, 340),
      g = c.getContext('2d');
    g.fillStyle = fond;
    g.fillRect(0, 0, 1024, 340);
    g.fillStyle = encre;
    g.textAlign = 'center';
    g.font = '900 150px Georgia,serif';
    g.fillText(textes[0], 512, 160, 960);
    g.font = 'italic 78px Georgia,serif';
    g.fillText(textes[1], 512, 275, 960);
    const m = toon({ map: tex(c), roughness: 0.5 });
    for (const s of [-1, 1]) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.83), m);
      q.position.set(s * 1.0, 1.35, -1.05);
      q.rotation.y = (s * Math.PI) / 2;
      this.bodyG.add(q);
    }
  }
  /** Reporte la position calculée sur l'objet affiché. dt : durée de l'image, en secondes. */
  sync(dt: number) {
    const g = this.g;
    g.position.set(this.x, this.y || 0, this.z);
    g.rotation.y = this.yaw;
    this.bodyG.rotation.set(this.pitch, 0, this.roll);
    this.spin += (this.v * dt) / this.T.r;
    this.w.forEach(([p, m], i) => {
      if (i < 2) p.rotation.y = this.steer;
      m.rotation.x = this.spin;
    });
  }
}
