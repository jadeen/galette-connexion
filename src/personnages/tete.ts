/**
 * Le modelage de la tête : visage, bouches, coiffures, chapeaux et lunettes.
 */
import * as THREE from 'three';
import { PI, NUMERO, melange } from './squelette.js';
import { boiteArrondie } from '../commun/geo.js';
import type { PartageBody } from './corps.js';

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
  rouge,
  arc,
  fem,
  cil,
  gelule,
  sb,
}: PartageBody) {
  loft(
    [
      [0, 1.42, -0.005, 0.052, 0.052, sk, DOS],
      [0, 1.47, 0, 0.034, 0.036, sk, DOS, TETE, 0.5],
      [0, 1.53, 0, 0.034, 0.036, sk, TETE],
    ],
    14,
  );
  add(boule(0.104, 0, Y + 0.006, 0, 1.04, 1, 0.98, 30), sk, TETE);
  add(boule(0.082, 0, Y - 0.042, 0.012, 1.16, 0.78, 1, 26), sk, TETE);
  const nz = look.nez || 1;
  add(boule(0.0145 * nz, 0, Y - 0.014, 0.1075, 1.15, 0.95, 0.9 * nz, 14), melange(sk, '#ff6a5a', 0.22), TETE);
  for (const s of [1, -1]) {
    add(boule(0.025, s * 0.108, Y - 0.006, -0.004, 0.5, 1.1, 0.85, 12), melange(sk, '#ff6a5a', 0.15), TETE);
    add(boule(0.021, s * 0.066, Y - 0.036, 0.0662, 1.05, 0.74, 0.3, 16), rouge, TETE);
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
    add(boule(0.031, e, Y + 0.014, 0.087, 0.92, 1.14, 0.5, 20), '#ffffff', NUMERO.yeux);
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
    add(boule(0.0205, x, Y + 0.013, 0.0963, 1, 1.12, 0.4, 18), look.eyes || '#6a4326', r);
    add(boule(0.0125, x, Y + 0.013, 0.0999, 1, 1.12, 0.5, 14), '#140c12', r);
    add(boule(0.0056, x + 0.007, Y + 0.023, 0.1053, 1, 1, 0.5, 8), '#ffffff', r);
    add(boule(0.0028, x - 0.006, Y + 0.005, 0.1056, 1, 1, 0.5, 6), '#ffffff', r);
    add(
      boule(0.0325, e, Y + 0.015, 0.0868, 0.98, 1.17, 0.73, 18),
      melange(sk, '#c86a5a', 0.1),
      NUMERO.paupiere,
    );
    add(boule(0.0325, e, Y + 0.013, 0.0868, 0.98, 1.17, 0.7, 18), sk, NUMERO.joue); // paupière du haut, joue qui remonte
    add(
      gelule(fem ? 0.0048 : look.vieux ? 0.0082 : 0.0068, 0.028)
        .rotateZ(PI / 2 - s * 0.16)
        .rotateY(s * 0.5)
        .translate(s * 0.043, Y + 0.062, 0.0965),
      sb,
      NUMERO[s > 0 ? 'sourcilL' : 'sourcilR'],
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

/** La coiffure. */
export function modeleCheveux({ st, look, calotte, hair, Y, add, boule, TETE, tore }: PartageBody) {
  if (st != 'bald' && !look.foulard) {
    if (st == 'frise') {
      calotte(0.114, hair, 1.72, 0.55, Y + 0.02);
      for (let i = 0; i < 34; i++) {
        const u = 1 - (i / 33) * 1.25,
          a = i * 2.4,
          q = Math.sqrt(Math.max(0, 1 - u * u)),
          z = Math.sin(a) * q;
        if ((z > 0.55 && u < 0.62) || (look.hat && u > 0.45)) continue;
        add(
          boule(
            0.038 + (i % 3) * 0.004,
            Math.cos(a) * q * 0.115,
            Y + 0.035 + u * 0.105,
            z * 0.108 - 0.016,
            1,
            1,
            1,
            10,
          ),
          hair,
          TETE,
        );
      }
    } else {
      calotte(0.114, hair, 1.72, look.hat ? 0.84 : 0.66, Y + 0.018);
      if (!look.hat && st != 'meche')
        for (const a of [-1, -0.5, 0, 0.5, 1])
          add(
            boule(0.033, a * 0.078, Y + 0.094 - a * a * 0.03, 0.066 - a * a * 0.034, 1.05, 0.8, 0.85, 12),
            hair,
            TETE,
          );
      if (st == 'long') {
        add(boule(0.1, 0, Y - 0.05, -0.052, 1.14, 1.45, 0.62, 20), hair, TETE);
        for (const s of [1, -1]) add(boule(0.036, s * 0.102, Y - 0.045, -0.016, 0.72, 2.3, 1), hair, TETE);
      }
      if (st == 'carre') {
        add(boule(0.108, 0, Y - 0.012, -0.034, 1.12, 0.88, 0.8, 20), hair, TETE);
        for (const s of [1, -1]) add(boule(0.04, s * 0.1, Y - 0.03, 0.008, 0.75, 1.55, 1.1), hair, TETE);
      }
      if (st == 'bun') {
        add(boule(0.056, 0, Y + 0.135, -0.045, 1, 0.95, 1, 16), hair, TETE);
        add(
          tore(0.034, 0.01)
            .rotateX(1.35)
            .translate(0, Y + 0.098, -0.035),
          look.ruban || '#ff8a8a',
          TETE,
        );
      }
      if (st == 'tail') {
        add(boule(0.044, 0, Y + 0.04, -0.13), hair, TETE);
        add(tore(0.026, 0.009, 8, 14).translate(0, Y + 0.035, -0.112), look.ruban || '#ff8a8a', TETE);
        add(boule(0.052, 0, Y - 0.06, -0.15, 0.85, 1.8, 0.85, 16), hair, TETE);
      }
      if (st == 'couettes')
        for (const s of [1, -1]) {
          add(
            tore(0.02, 0.0085, 8, 14)
              .rotateY(PI / 2)
              .translate(s * 0.112, Y + 0.036, -0.02),
            look.ruban || '#ffd36a',
            TETE,
          );
          add(boule(0.043, s * 0.15, Y + 0.012, -0.022, 0.9, 1.25, 0.9), hair, TETE);
          add(boule(0.032, s * 0.158, Y - 0.048, -0.022, 0.85, 1.2, 0.85), hair, TETE);
        }
      if (st == 'tresse') {
        for (let k = 0; k < 5; k++)
          add(
            boule(
              0.036 - k * 0.003,
              ((k % 2) - 0.5) * 0.012,
              Y - 0.01 - k * 0.045,
              -0.108 - k * 0.004,
              1.05,
              0.85,
              0.9,
              12,
            ),
            hair,
            TETE,
          );
        add(
          tore(0.017, 0.008, 8, 12)
            .rotateX(PI / 2)
            .translate(0, Y - 0.215, -0.122),
          look.ruban || '#7fd0c4',
          TETE,
        );
      }
      if (st == 'meche' && !look.hat) {
        for (const [x, y, z, r] of [
          [-0.05, 0.09, 0.04, 0.04],
          [-0.01, 0.108, 0.05, 0.046],
          [0.035, 0.1, 0.046, 0.042],
          [0.068, 0.075, 0.03, 0.034],
          [0, 0.1, 0, 0.055],
          [0, 0.085, -0.05, 0.055],
        ])
          add(boule(r, x, Y + y, z, 1.1, 0.85, 1, 12), hair, TETE);
      }
      if (st == 'short' && !look.hat)
        for (const [x, z, r] of [
          [-0.04, 0, 0.046],
          [0.035, 0.02, 0.05],
          [0, -0.05, 0.052],
          [0.01, 0.045, 0.036],
        ])
          add(boule(r, x, Y + 0.1, z, 1, 0.75, 1, 12), hair, TETE);
    }
  }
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
