/**
 * Les coiffures, sculptées mèche par mèche.
 *
 * Une mèche est un ruban épais et pointu qui suit une courbe posée sur le crâne. On la décrit par deux angles :
 * tour (0 devant, PI derrière) et pente (0 au sommet de la tête, PI / 2 à l'horizontale).
 */
import * as THREE from 'three';
import { PI, nuance } from './squelette.js';
import { MATIERE } from './matiere.js';
import type { PartageBody } from './corps.js';

/** Où s'arrêtent les cheveux, selon le tour : haut sur le front, bas sur la nuque. */
const lisiere = (tour: number): number => 1.72 - 0.66 * Math.cos(tour);

/** Ruban pointu le long d'une courbe. centre : point dont la mèche s'écarte ; w et e : demi-largeur, demi-épaisseur. */
function ruban(
  points: THREE.Vector3[],
  centre: THREE.Vector3,
  w: number,
  e: number,
  pas: number,
  cotes: number,
): THREE.BufferGeometry {
  const courbe = new THREE.CatmullRomCurve3(points),
    p: number[] = [],
    n: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= pas; j++) {
    const t = j / pas,
      P = courbe.getPoint(t),
      T = courbe.getTangent(t),
      dehors = P.clone().sub(centre),
      B = T.clone().cross(dehors).normalize(),
      O = B.clone().cross(T).normalize(),
      k = Math.min(1, 0.45 + t * 2.4) * Math.pow(1 - Math.pow(t, 2.6) * 0.97, 0.75);
    for (let i = 0; i < cotes; i++) {
      const a = (i / cotes) * PI * 2,
        c = Math.cos(a),
        s = Math.sin(a),
        N = B.clone()
          .multiplyScalar(c / w)
          .addScaledVector(O, s / e)
          .normalize();
      P.toArray(p, p.length);
      p[p.length - 3] += (B.x * c * w + O.x * s * e) * k;
      p[p.length - 2] += (B.y * c * w + O.y * s * e) * k;
      p[p.length - 1] += (B.z * c * w + O.z * s * e) * k;
      n.push(N.x, N.y, N.z);
    }
  }
  for (let j = 0; j < pas; j++)
    for (let i = 0; i < cotes; i++) {
      const a = j * cotes + i,
        b = j * cotes + ((i + 1) % cotes);
      index.push(a, a + cotes, b, b, a + cotes, b + cotes);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(index);
  return g;
}

/** La coiffure. */
export function modeleCheveux({ st, look, calotte, hair, Y, add, boule, TETE, tore, detail }: PartageBody) {
  if (st == 'bald' || look.foulard) return;
  if (st == 'frise') return boucles({ look, calotte, hair, Y, add, boule, TETE });

  const C = new THREE.Vector3(0, Y + 0.018, -0.012),
    clair = nuance(hair, 1.2),
    sombre = nuance(hair, 0.82),
    sur = (tour: number, pente: number, r: number = 0.114) =>
      new THREE.Vector3(
        Math.sin(pente) * Math.sin(tour) * r * 1.05,
        Math.cos(pente) * r,
        Math.sin(pente) * Math.cos(tour) * r,
      ).add(C),
    trace = (points: THREE.Vector3[], w: number, e: number, teinte: any = hair) =>
      add(ruban(points, C, w, e, detail(10, 4), detail(8, 4)), teinte, TETE, MATIERE.cheveux),
    // du sommet vers la lisière ; vrille : de combien la mèche tourne en descendant ; gonfle : hauteur de la vague
    meche = (
      tour: number,
      de: number,
      a: number,
      w: number,
      vrille = 0.25,
      gonfle = 0.006,
      e = 0.011,
      teinte: any = hair,
    ) =>
      trace(
        [0, 0.3, 0.65, 1].map((t) =>
          sur(tour + vrille * t, de + (a - de) * t, 0.113 + gonfle * Math.sin(PI * Math.min(1, t * 1.15))),
        ),
        w,
        e,
        teinte,
      ),
    ton = (i: number) => [hair, clair, hair, sombre][i % 4],
    tire = st == 'bun' || st == 'tail' || st == 'couettes' || st == 'tresse';

  calotte(0.1135, sombre, 1.72, look.hat ? 0.84 : 0.66, Y + 0.018);

  // tout le tour de la tête
  for (let i = 0; i < 18; i++) {
    const tour = (i / 18) * PI * 2 + 0.1,
      devant = Math.cos(tour) > 0.45,
      fin = lisiere(tour) * (devant ? 0.97 : 1.0);
    if (look.hat && devant) continue;
    meche(tour, look.hat ? 1.1 : 0.1, fin, 0.027, tire ? 0 : 0.28, 0.005, 0.01, ton(i));
  }

  if (!look.hat) {
    if (st == 'short') {
      // raie sur le côté, et le dessus brossé vers l'avant
      for (let i = 0; i < 7; i++)
        meche(
          -0.95 + i * 0.3,
          0.25,
          0.98 + (i % 2) * 0.07,
          0.026,
          0.35,
          0.02 + (i % 3) * 0.004,
          0.015,
          ton(i + 1),
        );
    } else if (st == 'meche') {
      // une grande houppe, rabattue d'un côté
      for (let i = 0; i < 7; i++)
        meche(
          -0.75 + i * 0.24,
          0.15,
          0.95 + (i % 2) * 0.08,
          0.03,
          0.75,
          0.036 + (i % 3) * 0.006,
          0.019,
          ton(i),
        );
    } else if (tire) {
      // petites mèches souples qui échappent à l'élastique
      for (const s of [1, -1]) meche(s * 0.95, 0.75, 1.72, 0.013, s * 0.3, 0.008, 0.008, clair);
    } else
      // frange balayée de part et d'autre d'une raie
      for (let i = 0; i < 8; i++) {
        const s = i < 3 ? -1 : 1,
          k = i < 3 ? i : i - 3;
        meche(-0.3 + s * k * 0.16, 0.28, 1.06 + k * 0.1, 0.024, s * (0.3 + k * 0.1), 0.014, 0.014, ton(i));
      }
  }

  const tombe = (bas: number, retour: number) => {
    // rideau de cheveux, des tempes jusqu'à la nuque
    for (let i = 0; i < 13; i++) {
      const tour = 1.28 + (i / 12) * (PI * 2 - 2.56),
        x = Math.sin(tour),
        z = Math.cos(tour),
        d = ((i * 7) % 5) * 0.007,
        r = retour * (1 - ((i * 3) % 4) * 0.045);
      trace(
        [
          sur(tour, 0.95, 0.116),
          sur(tour, 1.55, 0.123),
          new THREE.Vector3(x * 0.122, Y - 0.05 + (bas + 0.05) * 0.4, z * 0.112 - 0.012),
          new THREE.Vector3(x * r, Y + bas + d, z * r * 0.92 - 0.014),
        ],
        0.031,
        0.017,
        ton(i),
      );
    }
  };
  if (st == 'long') {
    add(boule(0.094, 0, Y - 0.05, -0.05, 1.1, 1.3, 0.58, 20), sombre, TETE);
    tombe(-0.185, 0.118);
  }
  if (st == 'carre') {
    add(boule(0.1, 0, Y - 0.012, -0.036, 1.1, 0.84, 0.76, 20), sombre, TETE);
    tombe(-0.1, 0.1);
  }

  const queue = (x: number, y: number, z: number, long: number, ecart: number, w: number) => {
    // un faisceau de mèches serré en haut, qui s'évase puis se referme en pointe
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2,
        dx = Math.cos(a) * w,
        dz = Math.sin(a) * w;
      trace(
        [
          new THREE.Vector3(x + dx * 0.3, y, z + dz * 0.3),
          new THREE.Vector3(x + ecart * 0.7 + dx, y - long * 0.3, z + dz),
          new THREE.Vector3(x + ecart + dx, y - long * 0.65, z + dz),
          new THREE.Vector3(x + ecart * 0.8 + dx * 0.3, y - long * (1 - (i % 3) * 0.07), z + dz * 0.3),
        ],
        w * 0.95,
        w * 0.7,
        ton(i),
      );
    }
  };
  if (st == 'bun') {
    add(boule(0.05, 0, Y + 0.135, -0.045, 1, 0.92, 1, 16), sombre, TETE);
    // le chignon s'enroule sur lui-même
    for (let k = 0; k < 3; k++) {
      const P = [];
      for (let i = 0; i < 6; i++) {
        const a = k * 2.1 + i * 0.75,
          r = 0.046 - i * 0.004;
        P.push(new THREE.Vector3(Math.cos(a) * r, Y + 0.118 + i * 0.011, -0.045 + Math.sin(a) * r));
      }
      add(
        ruban(P, new THREE.Vector3(0, Y + 0.13, -0.045), 0.021, 0.015, detail(14, 6), detail(8, 4)),
        ton(k),
        TETE,
        MATIERE.cheveux,
      );
    }
    add(
      tore(0.034, 0.01)
        .rotateX(1.35)
        .translate(0, Y + 0.098, -0.035),
      look.ruban || '#ff8a8a',
      TETE,
      MATIERE.tissu,
    );
  }
  if (st == 'tail') {
    queue(0, Y + 0.05, -0.135, 0.23, 0, 0.032);
    add(
      tore(0.022, 0.009, 8, 14).translate(0, Y + 0.042, -0.118),
      look.ruban || '#ff8a8a',
      TETE,
      MATIERE.tissu,
    );
  }
  if (st == 'couettes')
    for (const s of [1, -1]) {
      add(
        tore(0.018, 0.0085, 8, 14)
          .rotateY(PI / 2)
          .translate(s * 0.116, Y + 0.036, -0.02),
        look.ruban || '#ffd36a',
        TETE,
        MATIERE.tissu,
      );
      queue(s * 0.122, Y + 0.04, -0.021, 0.125, s * 0.034, 0.025);
    }
  if (st == 'tresse') {
    for (let k = 0; k < 6; k++)
      for (const s of [1, -1]) {
        const y = Y + 0.012 - k * 0.038 - (s > 0 ? 0.019 : 0),
          r = 0.029 - k * 0.0022;
        add(
          boule(r, 0, 0, 0, 0.72, 1.15, 0.8, 12)
            .rotateZ(s * 0.75)
            .translate(s * r * 0.42, y, -0.112 - k * 0.003),
          ton(k + (s > 0 ? 1 : 0)),
          TETE,
        );
      }
    add(
      tore(0.015, 0.008, 8, 12)
        .rotateX(PI / 2)
        .translate(0, Y - 0.218, -0.126),
      look.ruban || '#7fd0c4',
      TETE,
      MATIERE.tissu,
    );
    queue(0, Y - 0.215, -0.126, 0.045, 0, 0.012);
  }
}

/** Cheveux frisés : une calotte couverte de boucles de tailles variées. */
function boucles({ look, calotte, hair, Y, add, boule, TETE }: PartageBody) {
  calotte(0.114, hair, 1.72, 0.55, Y + 0.02);
  const total = 84;
  for (let i = 0; i < total; i++) {
    const u = 1 - (i / (total - 1)) * 1.62,
      a = i * 2.4,
      q = Math.sqrt(Math.max(0, 1 - u * u)),
      z = Math.sin(a) * q;
    if ((z > 0.5 && u < 0.58) || (z > -0.15 && u < -0.3) || (look.hat && u > 0.45)) continue;
    add(
      boule(
        0.025 + ((i * 7) % 5) * 0.0032,
        Math.cos(a) * q * 0.121,
        Y + 0.035 + u * 0.112,
        z * 0.113 - 0.016,
        1,
        1,
        1,
        9,
      ),
      i % 3 ? hair : nuance(hair, 1.15),
      TETE,
      MATIERE.frise,
    );
  }
}
