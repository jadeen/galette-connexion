/**
 * Le modelage de la tête : visage, bouches, chapeaux et lunettes. Les coiffures sont dans cheveux.ts.
 */
import * as THREE from 'three';
import { PI, NUMERO, melange, nuance } from './squelette.js';
import { MATIERE } from './matiere.js';
import { boiteArrondie } from '../commun/geo.js';
import type { PartageBody } from './corps.js';

/** Le crâne et les joues pleines, fondus en une seule surface : aucune ligne ne traverse le visage. */
function crane(Y: number, tours: number, etages: number): THREE.BufferGeometry {
  const O = [0, Y - 0.012, 0.004],
    // distance du point O à la surface d'une boule aplatie, dans la direction d
    perce = (d: number[], c: number[], r: number[]): number => {
      const o = [0, 1, 2].map((k) => (O[k] - c[k]) / r[k]),
        v = [0, 1, 2].map((k) => d[k] / r[k]),
        a = v[0] ** 2 + v[1] ** 2 + v[2] ** 2,
        b = o[0] * v[0] + o[1] * v[1] + o[2] * v[2],
        q = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - 1;
      return (-b + Math.sqrt(b * b - a * q)) / a;
    },
    surface = (tour: number, pente: number): THREE.Vector3 => {
      const s = Math.sin(pente),
        d = [s * Math.sin(tour), Math.cos(pente), s * Math.cos(tour)],
        haut = perce(d, [0, Y + 0.006, 0], [0.108, 0.104, 0.102]),
        bas = perce(d, [0, Y - 0.042, 0.012], [0.095, 0.064, 0.082]),
        fondu = 0.012,
        h = Math.max(fondu - Math.abs(haut - bas), 0) / fondu,
        t = Math.max(haut, bas) + h * h * fondu * 0.25;
      return new THREE.Vector3(O[0] + d[0] * t, O[1] + d[1] * t, O[2] + d[2] * t);
    };
  const g = new THREE.SphereGeometry(1, tours, etages),
    p = g.attributes.position,
    n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const tour = Math.atan2(p.getX(i), p.getZ(i)),
      pente = Math.min(PI - 0.02, Math.max(0.02, Math.acos(Math.max(-1, Math.min(1, p.getY(i)))))),
      P = surface(tour, pente),
      e = 0.01,
      N = surface(tour, pente + e)
        .sub(P)
        .cross(surface(tour + e, pente).sub(P))
        .normalize();
    p.setXYZ(i, P.x, P.y, P.z);
    n.setXYZ(i, N.x, N.y, N.z);
  }
  return g;
}

/** Le cou, le crâne, les joues, le nez, puis les oreilles et les yeux. */
export function modeleTete({
  loft,
  sk,
  DOS,
  TETE,
  add,
  boule,
  Y,
  look,
  arc,
  fem,
  cil,
  gelule,
  sb,
  detail,
}: PartageBody) {
  loft(
    [
      [0, 1.42, -0.005, 0.052, 0.052, sk, DOS],
      [0, 1.47, 0, 0.034, 0.036, sk, DOS, TETE, 0.5],
      [0, 1.53, 0, 0.034, 0.036, sk, TETE],
    ],
    14,
  );
  add(crane(Y, detail(34), detail(26)), sk, TETE);
  const nz = look.nez || 1;
  add(boule(0.0145 * nz, 0, Y - 0.014, 0.1075, 1.15, 0.95, 0.9 * nz, 14), melange(sk, '#ff6a5a', 0.22), TETE);
  for (const s of [1, -1]) {
    add(boule(0.025, s * 0.108, Y - 0.006, -0.004, 0.5, 1.1, 0.85, 14), melange(sk, '#ff6a5a', 0.15), TETE);
    add(boule(0.0155, s * 0.1145, Y - 0.005, 0.0035, 0.5, 1.1, 0.8, 12), melange(sk, '#a03a3a', 0.35), TETE); // creux de l'oreille
    if (look.boucles) add(boule(0.0085, s * 0.114, Y - 0.04, 0.002, 1, 1.3, 1, 8), look.boucles, TETE);
    if (look.rousseurs)
      for (const [x, y] of [
        [0.05, -0.026],
        [0.062, -0.019],
        [0.041, -0.019],
        [0.074, -0.027],
      ])
        add(
          boule(
            0.0026,
            s * x,
            Y + y,
            Math.sqrt(Math.max(0, 1 - (x / 0.108) ** 2 - ((y - 0.006) / 0.104) ** 2)) * 0.102 + 0.0005,
            1,
            1,
            0.6,
            6,
          ),
          melange(sk, '#a8481e', 0.5),
          TETE,
        );
    const e = s * 0.04;
    add(boule(0.031, e, Y + 0.014, 0.087, 0.92, 1.14, 0.5, 20), ['#cfc6d6', '#ffffff'], NUMERO.yeux); // l'ombre de la paupière tombe sur l'œil
    add(
      arc(0.0305, fem ? 0.0042 : 0.0028, 0.25, PI - 0.25, e, Y + 0.015, 0.0935, 0.94, 1.14),
      cil,
      NUMERO.yeux,
    );
    if (fem)
      add(
        gelule(0.0032, 0.013, 6)
          .rotateZ(-s * 0.95)
          .translate(s * 0.073, Y + 0.032, 0.083),
        cil,
        NUMERO.yeux,
      );
    const x = s * 0.0375,
      r = NUMERO.regard;
    const iris = look.eyes || '#6a4326';
    // iris cerné de sombre, plus clair vers le bas, comme traversé par la lumière
    add(boule(0.0218, x, Y + 0.013, 0.0952, 1, 1.12, 0.4, 20), melange(iris, '#140c12', 0.72), r);
    add(boule(0.0198, x, Y + 0.013, 0.0966, 1, 1.12, 0.4, 20), [nuance(iris, 0.6), nuance(iris, 2.3)], r);
    add(boule(0.0125, x, Y + 0.013, 0.0999, 1, 1.12, 0.5, 14), '#140c12', r);
    add(boule(0.0056, x + 0.007, Y + 0.023, 0.1053, 1, 1, 0.5, 8), '#ffffff', r);
    add(boule(0.0028, x - 0.006, Y + 0.005, 0.1056, 1, 1, 0.5, 6), '#ffffff', r);
    add(
      boule(0.0325, e, Y + 0.015, 0.0868, 0.98, 1.17, 0.73, 18),
      melange(sk, '#c86a5a', 0.1),
      NUMERO.paupiere,
    );
    add(boule(0.0325, e, Y + 0.011, 0.0868, 0.95, 1.14, 0.58, 20), sk, NUMERO.joue); // paupière du haut, joue qui remonte
    add(
      gelule(fem ? 0.0048 : look.vieux ? 0.0082 : 0.0068, 0.028)
        .rotateZ(PI / 2 - s * 0.16)
        .rotateY(s * 0.5)
        .translate(s * 0.043, Y + 0.062, 0.1025),
      sb,
      NUMERO[s > 0 ? 'sourcilL' : 'sourcilR'],
      MATIERE.frise,
    );
    if (look.vieux)
      add(
        arc(0.02, 0.0016, PI * 1.15, PI * 1.85, s * 0.043, Y - 0.008, 0.0915, 1.2, 0.5),
        melange(sk, '#8a4a3a', 0.4),
        TETE,
      );
  }
}

/** Toutes les bouches possibles : une seule est visible à la fois, selon l'émotion. */
export function modeleBouche({ sk, add, demi, Y, arc, fem, tore, boule }: PartageBody) {
  const levre = melange(sk, '#8a2f3a', 0.55);
  add(demi(0.028, PI, 0, Y - 0.046, 0.0972), '#7d2233', NUMERO.bouche);
  add(demi(0.016, PI, 0, Y - 0.0615, 0.098, 0.65), '#f4808c', NUMERO.bouche);
  add(boiteArrondie(0.038, 0.0065, 0.003, 0.001).translate(0, Y - 0.0495, 0.0978), '#fffaf0', NUMERO.bouche);
  add(
    arc(0.028, 0.0028, PI, PI * 2, 0, Y - 0.046, 0.0968),
    fem ? melange(levre, '#e0405a', 0.3) : levre,
    NUMERO.bouche,
  );
  add(arc(0.0225, 0.0042, 0.25, PI - 0.25, 0, Y - 0.071, 0.0945, 1, 0.62), levre, NUMERO.moue);
  add(
    new THREE.CircleGeometry(0.0165, 20).scale(0.82, 1.1, 1).translate(0, Y - 0.06, 0.0962),
    '#7d2233',
    NUMERO.rond,
  );
  add(
    tore(0.0165, 0.003, 6, 20)
      .scale(0.82, 1.1, 1)
      .translate(0, Y - 0.06, 0.0958),
    levre,
    NUMERO.rond,
  );
  add(boule(0.0125, 0.09, Y + 0.025, 0.072, 1, 1.2, 0.8, 12), '#8fdcff', NUMERO.goutte);
  add(new THREE.ConeGeometry(0.0095, 0.022, 12).translate(0.09, Y + 0.046, 0.072), '#8fdcff', NUMERO.goutte);
}

/** Le chapeau, ou le foulard. */
export function modeleChapeau({ look, calotte, Y, add, tore, TETE, boule, gelule, loft, DOS }: PartageBody) {
  const hc = look.hatc,
    cl = hc && melange(hc, '#ffffff', 0.2);
  if (look.hat == 'beanie') {
    calotte(0.121, hc, 1.4, 0.46, Y + 0.036);
    add(
      tore(0.116, 0.016, 10, 28)
        .rotateX(PI / 2 - 0.46)
        .scale(1.03, 1, 1)
        .translate(0, Y + 0.056, -0.018),
      cl,
      TETE,
    );
    add(boule(0.036, 0, Y + 0.155, -0.055, 1, 1, 1, 14), melange(hc, '#ffffff', 0.75), TETE);
  }
  if (look.hat == 'cap') {
    calotte(0.12, hc, 1.42, 0.5, Y + 0.036);
    add(
      new THREE.CylinderGeometry(0.085, 0.09, 0.012, 22, 1, false, -1.57, 3.14)
        .rotateX(0.12)
        .translate(0, Y + 0.1, 0.07),
      cl,
      TETE,
    );
  }
  if (look.hat == 'beret') {
    add(
      boule(0.118, 0, 0, 0, 1.12, 0.44, 1.08, 24)
        .rotateZ(-0.14)
        .rotateX(-0.16)
        .translate(0.022, Y + 0.102, -0.026),
      hc,
      TETE,
    );
    add(gelule(0.006, 0.016, 6).translate(0.03, Y + 0.158, -0.032), hc, TETE);
  }
  if (look.hat == 'paille') {
    calotte(0.12, hc, 1.42, 0.12, Y + 0.036);
    add(
      new THREE.CylinderGeometry(0.2, 0.208, 0.012, 30).rotateX(-0.12).translate(0, Y + 0.054, -0.012),
      hc,
      TETE,
    );
    add(
      tore(0.12, 0.011, 8, 28)
        .rotateX(PI / 2 - 0.12)
        .translate(0, Y + 0.066, -0.012),
      look.ruban || '#e8443a',
      TETE,
    );
  }
  if (look.hat == 'suroit') {
    calotte(0.12, hc, 1.42, 0.22, Y + 0.034);
    add(
      new THREE.CylinderGeometry(0.13, 0.178, 0.05, 28, 1, true)
        .rotateX(-0.22)
        .translate(0, Y + 0.036, -0.02),
      hc,
      TETE,
    );
  }
  if (look.foulard) {
    calotte(0.119, look.foulard, 2.05, 0.62, Y + 0.012, -0.014);
    add(boule(0.098, 0, Y - 0.085, -0.004, 1.1, 0.62, 1, 20), look.foulard, TETE);
    loft(
      [
        [0, 1.36, 0, 0.15, 0.118, look.foulard, DOS],
        [0, 1.42, 0, 0.11, 0.1, look.foulard, DOS],
        [0, 1.5, 0, 0.07, 0.07, look.foulard, DOS, TETE, 0.6],
      ],
      18,
    );
  }
}

/** Les lunettes et le casque audio. */
export function modeleLunettes({ look, add, tore, Y, TETE, gelule, boule }: PartageBody) {
  if (look.lunettes) {
    for (const s of [1, -1]) {
      add(
        (look.lunettes[1]
          ? tore(0.037, 0.0042, 8, 24)
          : new THREE.TorusGeometry(0.04, 0.0042, 8, 4).rotateZ(PI / 4)
        ).translate(s * 0.041, Y + 0.013, 0.1085),
        look.lunettes[0],
        TETE,
      );
      add(
        gelule(0.0032, 0.1, 6)
          .rotateX(PI / 2)
          .rotateY(-s * 0.23)
          .translate(s * 0.1, Y + 0.02, 0.05),
        look.lunettes[0],
        TETE,
      );
    }
    add(
      gelule(0.0038, 0.012, 6)
        .rotateZ(PI / 2)
        .translate(0, Y + 0.018, 0.112),
      look.lunettes[0],
      TETE,
    );
  }
  if (look.casque) {
    add(new THREE.TorusGeometry(0.124, 0.0105, 8, 24, PI).translate(0, Y + 0.012, -0.012), look.casque, TETE);
    for (const s of [1, -1]) add(boule(0.036, s * 0.12, Y - 0.004, -0.008, 0.55, 1, 0.95), look.casque, TETE);
  }
}
