/**
 * Ce que partagent les bâtiments du quartier de l'avenue Janvier et de l'esplanade :
 * murs en panneaux, murs vitrés, toits en brisis et enseignes qui suivent la courbe d'un mur.
 */
import * as THREE from 'three';
import { mk, tex, toon } from '../../image/textures.js';
import { decale, Path, paths, rvb } from '../contours.js';
import type { Kit } from '../kit.js';
import type { Batiment, Couleur, Point, Repere, Teinte } from '../../commun/types.js';
import type { City } from '../../ville/ville.js';

/** Tourne un contour dans le sens attendu par Kit : la rue est alors toujours du bon côté du mur. */
export function oriente(contour: Point[]): Point[] {
  let aire = 0;
  contour.forEach((p, i) => {
    const q = contour[(i + 1) % contour.length];
    aire += p[0] * q[1] - q[0] * p[1];
  });
  return aire > 0 ? contour.slice().reverse() : contour.slice();
}

/** Le bâtiment du plan dont le coin nord-ouest est en (x, z), à un mètre près. */
export const trouve = (city: City, x: number, z: number): Batiment =>
  city.D.b.find((b) => b.bb && Math.abs(b.bb[0] - x) < 1 && Math.abs(b.bb[1] - z) < 1);

/** Le repère du mur au point du contour le plus proche de (x, z). */
export function repereProche(contour: Point[], x: number, z: number): { mur: Path; s: number; f: Repere } {
  let meilleur: any = null,
    distance = 1e9;
  for (const mur of paths(contour))
    for (let s = 0; s <= mur.L; s += 0.5) {
      const p = mur.at(s),
        d = Math.hypot(p[0] - x, p[1] - z);
      if (d < distance) {
        distance = d;
        meilleur = { mur, s };
      }
    }
  return { ...meilleur, f: meilleur.mur.frame(meilleur.s) };
}

/** Mur en panneaux de l × h mètres environ. Chacun a sa nuance : on lit ainsi les joints sans les dessiner. */
export function panneaux(
  K: Kit,
  mur: Path,
  a: number,
  b: number,
  y: number,
  hauteur: number,
  l: number,
  h: number,
  teinte: Teinte,
  matiere: string = 'uni',
  ecart: number = 0.16,
) {
  const nl = Math.max(1, Math.round((b - a) / l)),
    nh = Math.max(1, Math.round(hauteur / h));
  for (let i = 0; i < nl; i++)
    for (let j = 0; j < nh; j++) {
      const k = 1 - ecart / 2 + K.R() * ecart;
      K.panel(
        mur,
        a + ((b - a) * i) / nl,
        a + ((b - a) * (i + 1)) / nl,
        y + (hauteur * j) / nh,
        hauteur / nh,
        matiere,
        teinte.map((v) => v * k),
      );
    }
}

/** Poteaux réguliers devant un mur, de a à b. */
export function poteaux(
  K: Kit,
  mur: Path,
  a: number,
  b: number,
  pas: number,
  y: number,
  h: number,
  largeur: number,
  saillie: number,
  teinte: Teinte,
) {
  const n = Math.max(1, Math.round((b - a) / pas));
  for (let i = 0; i <= n; i++)
    K.box(mur.frame(a + ((b - a) * i) / n), largeur, h, saillie, 0, y, saillie / 2 - 0.05, 'uni', teinte);
}

/** Toit brisé : un pan raide jusqu'à (r1, h1), un pan doux jusqu'à (r2, h2), puis une terrasse. */
export function brisis(
  K: Kit,
  contour: Point[],
  y: number,
  [r1, h1]: number[],
  [r2, h2]: number[],
  teinte: Teinte = [1, 1, 1],
) {
  const A = decale(contour, 0.15),
    B = decale(contour, -r1),
    C = decale(contour, -r2);
  K.slope(A, y, B, y + h1, 'slate', teinte);
  K.slope(B, y + h1, C, y + h2, 'slate', teinte);
  K.cap(C, y + h2, 'slate', [], teinte);
  K.band(decale(contour, -r1), y + h1 - 0.08, 0.16, 0.1, 'uni', rvb('#8d97a8'));
}

/** Toile où un texte tient sur toute la largeur. */
export function ecrit(
  texte: string,
  largeur: number,
  hauteur: number,
  encre: Couleur,
  fond: Couleur | null,
  taille = 0.7,
) {
  const c = mk(1024, Math.round((1024 * hauteur) / largeur)),
    g = c.getContext('2d');
  if (fond) {
    g.fillStyle = fond as string;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.fillStyle = encre as string;
  g.font = `900 ${c.height * taille}px Figtree,Arial,sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(texte, 512, c.height * 0.54, 990);
  return c;
}

let numero = 0;
/**
 * Colle une toile sur un mur, de a à b mètres, en suivant sa courbe. Elle s'éclaire la nuit.
 * y : hauteur du bas ; ce peut être une fonction de la position, pour une bande en biais.
 */
export function ruban(
  city: City,
  toile: any,
  mur: Path,
  a: number,
  b: number,
  y: number | ((s: number) => number),
  h: number,
  avancee: number,
) {
  const n = Math.max(1, Math.ceil(b - a)),
    G = new THREE.PlaneGeometry(1, 1, n, 1),
    P = G.attributes.position,
    N = G.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    const s = a + (P.getX(i) + 0.5) * (b - a),
      f = mur.frame(s, 1),
      bas = typeof y == 'number' ? y : y(s);
    P.setXYZ(i, f.o[0] + f.n[0] * avancee, bas + (P.getY(i) + 0.5) * h, f.o[1] + f.n[1] * avancee);
    N.setXYZ(i, f.n[0], 0, f.n[1]);
  }
  const image = tex(toile),
    matiere = toon({
      map: image,
      transparent: true,
      roughness: 0.7,
      emissive: 0xffffff,
      emissiveMap: image,
      emissiveIntensity: 0,
    });
  city.M['ruban' + numero++] = matiere; // les matières de la ville s'allument à la tombée du jour
  city.mailles(new THREE.Mesh(G, matiere));
}

/** Fines lames verticales, comme un métal plissé. Trois faces seulement : il y en a des centaines. */
export function lames(
  K: Kit,
  mur: Path,
  a: number,
  b: number,
  pas: number,
  y: number,
  h: number,
  largeur: number,
  saillie: number,
  teinte: Teinte,
) {
  const n = Math.max(1, Math.round((b - a) / pas)),
    uv = [
      [0, 0],
      [0.1, 0],
      [0.1, 1],
      [0, 1],
    ];
  for (let i = 0; i <= n; i++) {
    const { o, t, n: d } = mur.frame(a + ((b - a) * i) / n),
      p = (u: number, v: number, w: number) => [o[0] + t[0] * u + d[0] * v, w, o[1] + t[1] * u + d[1] * v],
      face = (u0: number, v0: number, u1: number, v1: number, N: number[], k: number) =>
        K.quad(
          'uni',
          [p(u0, v0, y), p(u1, v1, y), p(u1, v1, y + h), p(u0, v0, y + h)],
          N,
          uv,
          teinte.map((c) => c * k),
        );
    const l = largeur / 2;
    face(-l, saillie, l, saillie, [d[0], 0, d[1]], 1);
    face(l, saillie, l, 0, [t[0], 0, t[1]], 0.94);
    face(-l, 0, -l, saillie, [-t[0], 0, -t[1]], 0.94);
  }
}
