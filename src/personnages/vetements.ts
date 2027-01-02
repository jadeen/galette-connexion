/**
 * Les vêtements et les objets : jupe, manteau, robe, écharpe, sacs, et ce que la personne tient à la main.
 */
import * as THREE from 'three';
import { PI, NUMERO, melange } from './squelette.js';
import { MATIERE } from './matiere.js';
import { boiteArrondie } from '../commun/geo.js';
import type { Look, Couleur } from '../commun/types.js';
import type { PartageBody, PartageHabilleBuste } from './corps.js';

/** Modèle le bassin, la ceinture, les pois du haut et la jupe. */
export function modeleBassin({ look, loft, pt, carrure, top, rayons, add, boule, DOS, souple }: PartageBody) {
  const belt = look.belt || '#4a3328';
  loft(
    [
      [0, 0.82, 0, 0.1, 0.1, pt, 0],
      [0, 0.86, 0, 0.15 * carrure, 0.118 * carrure, pt, 0],
      [0, 0.955, 0, 0.16 * carrure, 0.12 * carrure, pt, 0],
      [0, 0.956, 0, 0.163 * carrure, 0.122 * carrure, belt, 0],
      [0, 0.985, 0, 0.158 * carrure, 0.118 * carrure, belt, 0],
      [0, 0.986, 0, 0.14 * carrure, 0.1 * carrure, top, 0],
    ],
    18,
  );
  if (look.pois)
    for (let i = 0; i < 26; i++) {
      const y = 1.02 + ((i * 0.618) % 1) * 0.33,
        a = i * 2.4,
        [rx, rz] = rayons(y);
      add(
        boule(0.0145, Math.cos(a) * rx * carrure, y, Math.sin(a) * rz * carrure, 0.7, 1, 0.7, 8),
        look.pois,
        DOS,
      );
    }
  if (look.jupe) {
    const b = look.jupeL || 0.5,
      k = look.coat ? 0.19 : look.jupeL < 0.4 ? 0.235 : 0.225;
    souple(
      loft(
        [
          [0, b, 0, k * carrure, k * 0.9 * carrure, melange(look.jupe, '#ffffff', 0.22), 0],
          [0, b + 0.035, 0, k * carrure, k * 0.88 * carrure, melange(look.jupe, '#ffffff', 0.22), 0],
          [0, b + 0.036, 0, k * carrure, k * 0.88 * carrure, look.jupe, 0],
          [
            0,
            (b + 0.95) / 2,
            0,
            (look.coat ? 0.17 : 0.2) * carrure,
            (look.coat ? 0.14 : 0.165) * carrure,
            look.jupe,
            0,
          ],
          [
            0,
            0.92,
            0,
            (look.coat ? 0.156 : 0.178) * carrure,
            (look.coat ? 0.122 : 0.137) * carrure,
            look.jupe,
            0,
          ],
          [0, 1, 0, (look.coat ? 0.15 : 0.17) * carrure, (look.coat ? 0.115 : 0.13) * carrure, look.jupe, 0],
          [0, 1.004, 0, 0.14 * carrure, 0.1 * carrure, look.jupe, 0],
        ],
        26,
      ),
      b,
    );
  }
}

/** Vêtements longs : manteau, tablier et robe. */
export function habilleLong({ look, souple, loft, carrure, DOS, add, boule }: PartageBody) {
  if (look.coat) {
    const c = look.coat,
      b = look.court ? 0.84 : 0.58;
    souple(
      loft(
        [
          [0, b, 0, 0.2 * carrure, 0.172 * carrure, c, 0],
          [0, 0.8 + (look.court ? 0.08 : 0), 0, 0.19 * carrure, 0.158 * carrure, c, 0],
          [0, 0.98, 0, 0.168 * carrure, 0.134 * carrure, c, 0],
          [0, 1.1, 0, 0.16 * carrure, 0.125 * carrure, c, 0, DOS, 0.7],
          [0, 1.25, 0, 0.176 * carrure, 0.14 * carrure, c, DOS],
          [0, 1.35, 0, 0.168 * carrure, 0.122 * carrure, c, DOS],
          [0, 1.41, 0, 0.125 * carrure, 0.098 * carrure, c, DOS],
          [0, 1.455, 0, 0.07 * carrure + 0.012, 0.066 * carrure + 0.012, c, DOS],
        ],
        22,
      ),
      b,
    );
    for (const s of [1, -1]) {
      add(
        boiteArrondie(0.05, 0.15, 0.02, 0.008)
          .rotateZ(s * 0.42)
          .rotateX(-0.18)
          .translate(s * 0.048, 1.365, 0.118 * carrure),
        melange(c, '#ffffff', 0.16),
        DOS,
      );
      add(
        boiteArrondie(0.075, 0.05, 0.02, 0.008).translate(s * 0.1, 0.9, 0.125 * carrure),
        melange(c, '#2a1a30', 0.16),
        0,
      );
    }
    for (let k = 0; k < 4; k++)
      add(
        boule(0.012, 0.022, 1.27 - k * 0.085, (k ? 0.13 : 0.136) * carrure + 0.004, 1, 1, 0.6, 10),
        look.boutons || '#fff3d6',
        k < 2 ? DOS : 0,
      );
  }
  if (look.apron) {
    add(
      new THREE.CylinderGeometry(0.158 * carrure, 0.19 * carrure, 0.62, 18, 1, true, -1.15, 2.3)
        .translate(0, 0.98, 0.006)
        .scale(1.03, 1, 0.87),
      look.apron,
      0,
    );
    add(
      boiteArrondie(0.15, 0.09, 0.02, 0.009).translate(0, 0.95, 0.158 * carrure),
      melange(look.apron, '#2a1a30', 0.12),
      0,
    );
  }
  if (look.robe) {
    const c = look.robe;
    souple(
      loft(
        [
          [0, 0.06, 0, 0.27 * carrure, 0.25 * carrure, c, 0],
          [0, 0.5, 0, 0.22 * carrure, 0.2 * carrure, c, 0],
          [0, 0.95, 0, 0.185 * carrure, 0.15 * carrure, c, 0],
          [0, 1.25, 0, 0.19 * carrure, 0.15 * carrure, c, DOS],
          [0, 1.36, 0, 0.17 * carrure, 0.12 * carrure, c, DOS],
          [0, 1.45, 0, 0.08, 0.08, c, DOS],
        ],
        22,
      ),
      0.06,
    );
    for (const s of [1, -1])
      add(
        boiteArrondie(0.052, 0.2, 0.02, 0.009)
          .rotateZ(s * 0.1)
          .translate(s * 0.022, 1.32, 0.142 * carrure),
        '#fffaf0',
        DOS,
      );
  }
}

/** Ce qui se porte par-dessus : capuche, salopette, écharpe, cravate, nœud, collier et sacs. */
export function habilleBuste({
  look,
  add,
  tore,
  DOS,
  boule,
  devant,
  top,
  gelule,
  bretelle,
  carrure,
  ruban,
}: PartageBody) {
  if (look.capuche) {
    const c = melange(look.capuche, '#ffffff', 0.1);
    add(tore(0.088, 0.034, 10, 22).scale(1.05, 0.9, 1).rotateX(1.9).translate(0, 1.435, -0.035), c, DOS);
    add(boule(0.075, 0, 1.4, -0.105, 1.15, 1.1, 0.6), c, DOS);
    if (!look.coat) {
      add(
        boiteArrondie(0.17, 0.1, 0.024, 0.012).translate(0, 1.04, devant(0, 1.04, 0.002)),
        melange(top, '#2a1a30', 0.1),
        DOS,
      );
      for (const s of [1, -1])
        add(gelule(0.0045, 0.075, 6).translate(s * 0.03, 1.355, devant(0.03, 1.355, 0.006)), '#fff8ea', DOS);
    }
  }
  if (look.salopette) {
    const c = look.salopette,
      z = devant(0, 1.15, 0.004);
    add(boiteArrondie(0.19, 0.2, 0.024, 0.011).translate(0, 1.12, z), c, DOS);
    add(
      boiteArrondie(0.09, 0.06, 0.014, 0.006).translate(0, 1.13, z + 0.014),
      melange(c, '#ffffff', 0.14),
      DOS,
    );
    for (const s of [1, -1]) {
      bretelle(s, 0.075, 1.17, c, 0.015);
      add(boule(0.013, s * 0.075, 1.2, z + 0.012, 1, 1, 0.5, 10), '#ffd36a', DOS);
    }
  }
  if (look.echarpe) {
    const c = look.echarpe;
    add(
      tore(0.074, 0.032, 10, 22)
        .scale(1.12, 1, 1.05)
        .rotateX(PI / 2)
        .translate(0, 1.452, 0.002),
      c,
      DOS,
    );
    add(
      boiteArrondie(0.066, 0.23, 0.03, 0.013)
        .rotateZ(0.08)
        .translate(0.055, 1.3, devant(0.055, 1.3, 0.026)),
      c,
      DOS,
    );
    add(
      boiteArrondie(0.068, 0.03, 0.032, 0.012)
        .rotateZ(0.08)
        .translate(0.064, 1.2, devant(0.06, 1.2, 0.034)),
      melange(c, '#ffffff', 0.4),
      DOS,
    );
  }
  finitions({ look, add, tore, DOS, top, carrure });
  poseAccessoires({ look, add, DOS, boule, devant, carrure, ruban, bretelle });
}

/** Les finitions d'un haut simple : le col et l'ourlet, en maille plus foncée. */
function finitions({ look, add, tore, DOS, top, carrure }: PartageBody) {
  const bord = melange(top, '#2a1a30', 0.14);
  if (!look.coat && !look.robe && !look.capuche && !look.echarpe && !look.cravate && !look.foulard)
    add(
      tore(0.064, 0.0125, 8, 22)
        .scale(1.06, 0.98, 1)
        .rotateX(PI / 2 + 0.16)
        .translate(0, 1.447, 0.003),
      bord,
      DOS,
    );
  if (!look.coat && !look.robe && !look.jupe && !look.salopette && !look.apron)
    add(
      tore(1, 0.085, 8, 24)
        .rotateX(PI / 2)
        .scale(0.156 * carrure, 0.19, 0.116 * carrure)
        .translate(0, 1.0, 0),
      bord,
      0,
      look.doudoune ? MATIERE.satin : MATIERE.tissu,
    );
}

/** Cravate, nœud, collier et sacs. */
export function poseAccessoires({
  look,
  add,
  DOS,
  boule,
  devant,
  carrure,
  ruban,
  bretelle,
}: PartageHabilleBuste) {
  if (look.cravate) {
    for (const s of [1, -1])
      add(
        boiteArrondie(0.06, 0.034, 0.02, 0.008)
          .rotateZ(s * -0.55)
          .translate(s * 0.034, 1.425, 0.078),
        '#fffaf0',
        DOS,
      );
    add(boule(0.017, 0, 1.408, 0.088), look.cravate, DOS);
    add(
      boiteArrondie(0.04, 0.23, 0.012, 0.005).translate(0, 1.28, devant(0, 1.28, 0.008)),
      look.cravate,
      DOS,
    );
  }
  if (look.noeud)
    for (const s of [1, -1]) add(boule(0.028, s * 0.027, 1.418, 0.088, 1.1, 0.8, 0.5, 10), look.noeud, DOS);
  if (look.collier)
    for (let k = 0; k < 11; k++) {
      const a = (k / 10 - 0.5) * 2;
      add(
        boule(
          0.0105,
          a * 0.078,
          1.4 - (1 - a * a) * 0.05,
          devant(a * 0.078, 1.4 - (1 - a * a) * 0.05, 0.006),
          1,
          1,
          1,
          8,
        ),
        look.collier,
        DOS,
      );
    }
  if (look.sac) {
    add(boiteArrondie(0.2, 0.19, 0.07, 0.022).translate(-0.235 * carrure, 0.93, 0.0), look.sac, 0);
    ruban(
      [
        [-0.2 * carrure, 1, devant(0.15, 1, 0.0)],
        ...[
          [-0.12, 1.1],
          [-0.04, 1.2],
          [0.03, 1.29],
          [0.075, 1.365],
        ].map(([x, y]) => [x * carrure, y, devant(x * carrure, y, 0.004)]),
        [0.095, 1.43, 0],
        [0.05, 1.36, -0.11 * carrure],
        [-0.08, 1.2, -0.135 * carrure],
        [-0.2 * carrure, 1, -0.06],
      ],
      melange(look.sac, '#2a1a30', 0.2),
      0.011,
    );
  }
  if (look.bag) {
    add(boiteArrondie(0.3, 0.36, 0.19, 0.07).translate(0, 1.22, -0.18), look.bag, DOS);
    add(
      boiteArrondie(0.2, 0.13, 0.05, 0.022).translate(0, 1.13, -0.285),
      melange(look.bag, '#ffffff', 0.22),
      DOS,
    );
    for (const s of [1, -1]) bretelle(s, 0.098, 1.1, melange(look.bag, '#2a1a30', 0.18), 0.015);
  }
}

/** L'objet tenu : téléphone, café, canne, baguette ou cabas. */
export function modeleObjet(
  look: Look,
  add: (forme: THREE.BufferGeometry, couleur: Couleur | Couleur[], os: number, matiere?: number) => void,
  gelule: (r: number, l: number, finesse?: number) => THREE.CapsuleGeometry,
  DOS: any,
  boule: (
    r: number,
    x: number,
    y: number,
    z: number,
    sx?: number,
    sy?: number,
    sz?: number,
    finesse?: number,
  ) => THREE.SphereGeometry,
) {
  // objets tenus
  if (look.tient == 'telephone') {
    add(boiteArrondie(0.012, 0.1, 0.056, 0.006).translate(-0.208, 0.82, 0.012), '#2f3350', NUMERO.mainR);
    add(boiteArrondie(0.004, 0.086, 0.046, 0.001).translate(-0.2015, 0.82, 0.012), '#a8e4ff', NUMERO.mainR);
  }
  if (look.tient == 'cafe') {
    add(
      new THREE.CylinderGeometry(0.028, 0.023, 0.085, 16).rotateX(PI / 2).translate(-0.196, 0.84, 0.03),
      '#fff6e6',
      NUMERO.mainR,
    );
    add(
      new THREE.CylinderGeometry(0.029, 0.029, 0.034, 16).rotateX(PI / 2).translate(-0.196, 0.84, 0.03),
      '#c98a5a',
      NUMERO.mainR,
    );
    add(
      new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16).rotateX(PI / 2).translate(-0.196, 0.84, 0.075),
      '#6a4436',
      NUMERO.mainR,
    );
  }
  if (look.tient == 'canne') {
    add(gelule(0.0125, 0.6).translate(-0.23, 0.47, 0.05), '#9a5f38', NUMERO.mainR);
    add(
      new THREE.TorusGeometry(0.032, 0.0125, 8, 14, PI).rotateY(PI / 2).translate(-0.23, 0.775, 0.018),
      '#9a5f38',
      NUMERO.mainR,
    );
  }
  if (look.tient == 'baguette') {
    add(
      gelule(0.031, 0.46, 10)
        .rotateX(PI / 2 - 0.35)
        .translate(0.2, 1.02, 0.08),
      '#e0a258',
      DOS,
    );
    add(boiteArrondie(0.075, 0.075, 0.24, 0.02).rotateX(-0.35).translate(0.2, 0.985, 0.0), '#fff6e6', DOS);
  }
  if (look.tient == 'cabas') {
    add(
      boiteArrondie(0.07, 0.24, 0.25, 0.025).translate(-0.232, 0.63, 0),
      look.cabas || '#7fd0c4',
      NUMERO.mainR,
    );
    add(
      new THREE.TorusGeometry(0.055, 0.008, 6, 14, PI).rotateY(PI / 2).translate(-0.232, 0.745, 0),
      melange(look.cabas || '#7fd0c4', '#2a1a30', 0.25),
      NUMERO.mainR,
    );
    for (const [z, c] of [
      [-0.05, '#5dbb46'],
      [0.05, '#ff8a4a'],
      [0.0, '#ffd36a'],
    ] as [number, string][])
      add(boule(0.045, -0.232, 0.755, z, 0.7, 1, 0.9, 10), c, NUMERO.mainR);
  }
}
