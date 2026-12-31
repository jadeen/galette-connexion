/**
 * La fabrique de formes du métro : Lot réunit murs, sols et cylindres, et sousTerre() éclaire les matières du sous-sol.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from '../../image/textures.js';
import { boiteArrondie } from '../../commun/geo.js';
import type { Couleur } from '../../commun/types.js';

/** Donne une couleur unie à une forme. */
export const colorie = (forme: THREE.BufferGeometry, couleur: Couleur): THREE.BufferGeometry => {
  forme = forme.index ? forme.toNonIndexed() : forme;
  const q = new THREE.Color(couleur),
    a = new Float32Array(forme.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) a.set([q.r, q.g, q.b], i);
  forme.setAttribute('color', new THREE.BufferAttribute(a, 3));
  forme.deleteAttribute('uv');
  return forme;
};
export const mat = toon({ vertexColors: true, roughness: 0.7 }),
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
export function sousTerre(matiere: any): any {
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
export class Lot {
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
