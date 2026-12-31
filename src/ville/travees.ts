/**
 * Le dessin des façades, travée par travée.
 *
 * Une travée est un morceau de façade avec sa fenêtre ; une façade est une répétition de travées.
 * La même description sert deux fois : à peindre la texture vue de loin (textures.ts) et à fabriquer
 * le relief vu de près (relief.ts). Les deux coïncident donc toujours.
 * Unités : des pixels, 256 pour la largeur d'une travée ; x vers la droite, y vers le bas.
 */
import type { Couleur, Piece } from '../commun/types.js';

/** Couleur des contours, et pente des toits (hauteur pour un mètre de recul). */
export const INK = 'rgba(104,58,62,.3)',
  ROOF = 1.32;

/** Commerces des rez-de-chaussée : [enseigne, couleur, couleur foncée]. */
export const SHOPS = [
  ['BOULANGERIE', '#e2543f', '#8f2a24'],
  ['CRÊPERIE', '#2f7fd0', '#1d4c8a'],
  ['LIBRAIRIE', '#2fa06a', '#1d6a48'],
  ['CAFÉ DU COIN', '#f0912c', '#a4541c'],
  ['DISQUES', '#7a4fc0', '#472b80'],
  ['FROMAGERIE', '#f2b92c', '#a8701a'],
  ['BAR', '#d8416e', '#8a2048'],
  ['FLEURS', '#3fb3a4', '#1f7168'],
];

/** Éclaircit (k > 1) ou assombrit (k < 1) une couleur. */
const nuance = (couleur: string, force: number): string => {
  const n = parseInt(couleur.slice(1), 16),
    f = (v: number) =>
      Math.min(255, Math.round(v * force))
        .toString(16)
        .padStart(2, '0');
  return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
};

/** Une pièce rectangulaire : place, taille, épaisseur d, couleur c, et recul z. */
const plaque = (x: number, y: number, w: number, h: number, d: number, c: Couleur, z: number = 0): Piece => ({
    x,
    y,
    w,
    h,
    d,
    c,
    z,
  }),
  /** Une pièce en biais, de (x, y) à (x2, y2), de largeur w. */
  poutre = (x: number, y: number, x2: number, y2: number, w: number, d: number, c: Couleur): Piece => ({
    x,
    y,
    x2,
    y2,
    w,
    d,
    c,
    z: 0,
  }),
  /** Une boule, pour les fleurs et les poignées. */
  boule = (x: number, y: number, R: number, d: number, c: Couleur): Piece => ({ x, y, r: R, d, c });

/** Couleurs des pans de bois, puis des volets. */
const BOIS = ['#d9574a', '#8a5238', '#3f97ae', '#eba24a'],
  VOLET = ['#52b3a4', '#7f9be0'];

// fenêtre : encadrement et appui saillants, volets, balcon ou jardinière en option
/**
 * Une fenêtre complète. milieu : son milieu ; y : son haut ; w et h : sa taille.
 * q choisit les options : b (épaisseur du cadre), st (couleur de la pierre), ny (carreaux en hauteur),
 * lit (chance d'être allumée), key (clé d'arc), volet, fleurs, balcon.
 */
function fenetre(milieu: number, y: number, w: number, h: number, options: any = {}): Piece[] {
  const x = milieu - w / 2,
    cadre = options.b ?? 15,
    pierre = options.st || '#fff3d2',
    pieces: Piece[] = [{ g: [x, y, w, h, 2, options.ny || 3], lit: options.lit, f: options.f }];
  pieces.push(
    plaque(x - cadre, y, cadre, h, 0.13, pierre),
    plaque(x + w, y, cadre, h, 0.13, pierre),
    plaque(x - cadre - 3, y - cadre * 1.4, w + cadre * 2 + 6, cadre * 1.4, 0.17, pierre),
    plaque(x - cadre - 9, y + h, w + cadre * 2 + 18, 15, 0.27, nuance(pierre, 0.94)),
  );
  if (options.key)
    pieces.push(plaque(milieu - 11, y - cadre * 2.1, 22, cadre * 2.3, 0.24, nuance(pierre, 0.95)));
  if (options.volet)
    for (const e of [-1, 1]) {
      const vw = w * 0.46,
        vx = e < 0 ? x - cadre - vw - 2 : x + w + cadre + 2;
      pieces.push(plaque(vx, y - 3, vw, h + 6, 0.08, options.volet));
      for (let k = 0; k < 4; k++)
        pieces.push(
          plaque(
            vx + 6,
            y + 10 + (k * (h - 8)) / 4,
            vw - 12,
            (h - 8) / 4 - 14,
            0.12,
            nuance(options.volet, 1.18),
          ),
        );
    }
  if (options.fleurs) {
    pieces.push(plaque(x - 6, y + h - 14, w + 12, 24, 0.42, '#b5562f', 0.14));
    for (let k = 0; k < 6; k++)
      pieces.push(
        boule(
          x + 4 + (k * (w - 8)) / 5,
          y + h - 21 - (k % 2) * 6,
          11,
          0.3,
          ['#ff5d73', '#ffd23f', '#5dbb46'][k % 3],
        ),
      );
  }
  if (options.balcon) {
    const X = x - cadre - 12,
      W = w + cadre * 2 + 24,
      Y = y + h - 78;
    pieces.push(
      plaque(X - 4, y + h - 2, W + 8, 17, 0.72, nuance(pierre, 0.96)),
      plaque(X, Y, W, 8, 0.07, '#2c4160', 0.6),
      plaque(X, y + h - 14, W, 6, 0.06, '#2c4160', 0.6),
    );
    for (let k = 0; k <= 8; k++)
      pieces.push(plaque(X + (k * (W - 6)) / 8, Y + 6, 6, 74, 0.05, '#2c4160', 0.6));
    for (const e of [0, W - 7]) pieces.push(plaque(X + e, Y, 7, 8, 0.6, '#2c4160'));
    for (const e of [14, W - 34]) pieces.push(plaque(X + e, y + h + 15, 20, 26, 0.45, nuance(pierre, 0.85)));
  }
  return pieces;
}

/** Quelques pierres ou briques qui dépassent du mur. */
const eclats = (couleur: Couleur, liste: number[][]): Piece[] =>
  liste.map(([x, y, w, h]) => plaque(x, y, w, h, 0.07, couleur)); // pierres ou briques qui dépassent

/**
 * Description d'une travée. style : style de façade ; i, j : rang en largeur et en hauteur.
 * Le résultat dépend de i et j, pour que deux fenêtres voisines ne soient pas identiques ;
 * « id » désigne la variante, afin de ne fabriquer chaque relief qu'une fois.
 */
export function travee(style: string, i: number, j: number): { id: string | number; parts: Piece[] } {
  const numero = +style.slice(-1),
    genre = style.replace(/\d$/, '');
  if (genre == 'timber') {
    return traveePansDeBois(numero, i, j);
  }
  if (genre == 'stone') {
    return traveePierre(j, i);
  }
  if (genre == 'plaster') {
    return traveeEnduit(i, j, numero);
  }
  if (genre == 'brick') {
    return traveeBrique(j);
  }
  if (genre == 'modern') {
    return traveeModerne(i, j);
  }
  if (genre == 'g_modern')
    return {
      id: 0,
      parts: [
        plaque(0, 0, 256, 40, 0.3, '#8f8ba6'),
        { g: [16, 70, 224, 380, 2, 1], f: '#fff' },
        plaque(-8, 40, 24, 472, 0.28, '#d9d6e6'),
        plaque(240, 40, 24, 472, 0.28, '#d9d6e6'),
        plaque(16, 450, 224, 62, 0.2, '#8f8ba6'),
      ],
    };
  if (genre == 'g_stone') {
    return rezDePierre(numero, i);
  }
  if (genre == 'g_shop') {
    return vitrine(i);
  }
  if (genre == 'grand') {
    return traveeGrandEdifice();
  }
  if (genre == 'church') {
    return traveeEglise();
  }
  return { id: 0, parts: [] };
}

/** Maison à pans de bois. */
function traveePansDeBois(numero: number, i: number, j: number) {
  const c = BOIS[numero],
    L = nuance(c, 1.12),
    v = (i + j) % 3,
    p = [...fenetre(128, 74, 104, 150, { b: 9, st: L, ny: 3, fleurs: v == 1, lit: 0.55 })]; // pans de bois
  p.push(
    plaque(0, 0, 256, 26, 0.24, c),
    plaque(0, 318, 256, 23, 0.19, c),
    plaque(18, 26, 21, 292, 0.15, L),
    plaque(217, 26, 21, 292, 0.15, L),
    plaque(39, 250, 178, 15, 0.11, c),
    plaque(39, 42, 178, 12, 0.11, c),
  );
  if (v == 0)
    p.push(
      poutre(39, 316, 82, 266, 15, 0.09, L),
      poutre(217, 316, 174, 266, 15, 0.09, L),
      plaque(120, 265, 16, 53, 0.09, L),
    );
  if (v == 1) p.push(poutre(42, 312, 214, 268, 14, 0.08, L), poutre(214, 312, 42, 268, 14, 0.1, L));
  if (v == 2) for (const x of [66, 96, 146, 176]) p.push(plaque(x, 265, 14, 53, 0.09, L));
  for (const x of [18, 82, 146, 217]) p.push(plaque(x, 322, 21, 19, 0.38, nuance(c, 0.8)));
  return { id: v, parts: p };
}

/** Immeuble de pierre. */
function traveePierre(j: number, i: number) {
  const b = j == 1 || i % 4 == 2 ? 1 : 0;
  return {
    id: b,
    parts: [
      plaque(0, 0, 256, 20, 0.16, '#fff0c8'),
      ...fenetre(128, 76, 100, 214, { key: 1, b: 17, ny: 4, balcon: b, st: '#fff3d2' }),
      ...eclats('#ecd193', [
        [4, 60, 42, 28],
        [214, 128, 40, 28],
        [2, 226, 34, 28],
        [220, 286, 34, 26],
      ]),
    ],
  };
}

/** Façade enduite. */
function traveeEnduit(i: number, j: number, numero: number) {
  const v = (i + j * 2) % 4;
  return {
    id: v,
    parts: [
      plaque(0, 0, 256, 13, 0.1, '#ffdf9f'),
      ...fenetre(128, 88, 92, 180, {
        volet: v == 3 ? null : VOLET[numero],
        fleurs: v == 1,
        key: v == 3,
        b: v == 3 ? 18 : 12,
      }),
      ...(v == 2
        ? eclats('#d9683f', [
            [2, 294, 32, 15],
            [38, 294, 32, 15],
            [18, 312, 32, 15],
            [54, 312, 32, 15],
            [2, 276, 30, 15],
          ])
        : v == 3
          ? eclats('#d9683f', [
              [206, 34, 32, 15],
              [190, 52, 32, 15],
              [226, 52, 26, 15],
              [208, 70, 32, 15],
            ])
          : []),
    ],
  };
}

/** Façade de brique. */
function traveeBrique(j: number) {
  const b = j == 1 ? 1 : 0;
  return {
    id: b,
    parts: [
      plaque(0, 0, 256, 22, 0.17, '#ffe6ab'),
      ...fenetre(128, 84, 102, 196, { key: 1, b: 18, st: '#ffe6ab', ny: 3, balcon: b }),
      ...eclats('#ee7f52', [
        [8, 70, 38, 17],
        [30, 91, 38, 17],
        [206, 196, 38, 17],
        [188, 217, 38, 17],
        [212, 238, 38, 17],
        [6, 290, 38, 17],
      ]),
    ],
  };
}

/** Immeuble moderne. */
function traveeModerne(i: number, j: number) {
  const b = (i + j) % 2,
    c = ['#ff9a4d', '#4fb7c9'][j % 2];
  return {
    id: b + ' ' + (j % 2),
    parts: [
      plaque(0, 0, 256, 34, 0.22, '#cfcbdc'),
      { g: [34, 92, 188, 168, 2, 1], f: '#fff' },
      plaque(22, 78, 212, 14, 0.16, '#fff'),
      plaque(22, 92, 12, 168, 0.16, '#fff'),
      plaque(222, 92, 12, 168, 0.16, '#fff'),
      plaque(22, 260, 212, 14, 0.24, '#fff'),
      ...(b
        ? [
            plaque(14, 196, 228, 92, 0.1, c, 0.85),
            plaque(14, 288, 228, 14, 0.95, '#cfcbdc'),
            plaque(14, 196, 9, 92, 0.85, c),
            plaque(233, 196, 9, 92, 0.85, c),
          ]
        : []),
    ],
  };
}

/** Rez-de-chaussée de pierre. */
function rezDePierre(numero: number, i: number) {
  const c = ['#c4b49c', '#dcc394'][numero],
    s = '#fff0cd',
    p = [plaque(0, 0, 256, 28, 0.22, s), plaque(0, 462, 256, 50, 0.15, nuance(c, 0.88))];
  if (i == 1) {
    const d = ['#c8402f', '#2a8c86'][numero];
    p.push(
      plaque(66, 100, 124, 412, 0.02, d),
      { g: [76, 110, 104, 62, 3, 1], f: '#fff6e2', lit: 1 },
      plaque(44, 84, 22, 428, 0.2, s),
      plaque(190, 84, 22, 428, 0.2, s),
      plaque(36, 58, 184, 30, 0.3, s),
      plaque(116, 48, 24, 46, 0.36, nuance(s, 0.93)),
      plaque(60, 494, 136, 18, 0.5, nuance(c, 1.05)),
    );
    for (const x of [78, 134])
      for (const y of [186, 332]) p.push(plaque(x, y, 44, 128, 0.07, nuance(d, 1.22)));
    p.push(boule(124, 330, 7, 0.1, '#ffd23f'));
  } else
    p.push(
      ...fenetre(128, 136, 102, 240, { b: 19, key: 1, st: s, ny: 4 }),
      ...eclats(nuance(c, 1.1), [
        [4, 60, 58, 40],
        [196, 108, 56, 40],
        [2, 250, 48, 40],
        [208, 330, 46, 40],
        [70, 412, 74, 40],
      ]),
    );
  return { id: i == 1 ? 1 : 0, parts: p };
}

/** Rez-de-chaussée de commerce. */
function vitrine(i: number) {
  const [, c, w] = SHOPS[i],
    p = [
      plaque(0, 0, 512, 16, 0.34, c),
      plaque(0, 16, 14, 496, 0.24, c),
      plaque(498, 16, 14, 496, 0.24, c),
      plaque(14, 108, 484, 12, 0.16, c),
    ];
  for (const x of [40, 322])
    p.push(
      { g: [x, 140, 150, 296, 1, 1], f: c, lit: 1 },
      plaque(x - 12, 128, 12, 330, 0.15, c),
      plaque(x + 150, 128, 12, 330, 0.15, c),
      plaque(x - 14, 436, 178, 18, 0.3, nuance(c, 1.15)),
      plaque(x - 6, 458, 162, 54, 0.12, w),
    );
  p.push(
    plaque(212, 128, 88, 384, 0.02, w),
    { g: [226, 146, 60, 220, 1, 2], f: c, lit: 1 },
    plaque(226, 386, 60, 100, 0.07, c),
    boule(292, 340, 7, 0.12, '#ffd23f'),
    { awn: [18, 118, 476, 1.25], x: 18, y: 118, w: 476, h: 34, d: 0, c },
  );
  return { id: i, parts: p };
}

/** Grand édifice. */
function traveeGrandEdifice() {
  const c = '#fff1cc',
    p = [
      plaque(0, 0, 256, 34, 0.4, c),
      plaque(0, 34, 256, 16, 0.22, '#eed39a'),
      { g: [70, 124, 116, 318, 2, 4], arc: 58 },
    ];
  for (const x of [-22, 234])
    p.push(
      plaque(x, 72, 44, 440, 0.3, c),
      plaque(x - 7, 50, 58, 24, 0.42, c),
      plaque(x - 7, 486, 58, 26, 0.42, c),
    );
  p.push(
    plaque(50, 176, 20, 266, 0.18, c),
    plaque(186, 176, 20, 266, 0.18, c),
    poutre(56, 184, 80, 122, 20, 0.18, c),
    poutre(78, 126, 130, 106, 20, 0.19, c),
    poutre(126, 106, 178, 126, 20, 0.18, c),
    poutre(176, 122, 200, 184, 20, 0.19, c),
    plaque(116, 88, 24, 40, 0.3, c),
    plaque(56, 442, 144, 18, 0.4, c),
  );
  for (let q = 0; q < 6; q++) p.push(plaque(64 + q * 23, 392, 12, 50, 0.14, c, 0.18));
  p.push(plaque(58, 380, 140, 13, 0.22, c, 0.14));
  return { id: 0, parts: p };
}

/** Église. */
function traveeEglise() {
  const c = '#e6d8be',
    p = [
      plaque(0, 0, 512, 40, 0.5, c),
      plaque(-34, 60, 68, 964, 0.85, c),
      plaque(-44, 640, 88, 384, 1.15, '#d6c6aa'),
      plaque(478, 60, 68, 964, 0.85, c),
      plaque(468, 640, 88, 384, 1.15, '#d6c6aa'),
      plaque(162, 330, 26, 470, 0.28, c),
      plaque(324, 330, 26, 470, 0.28, c),
      poutre(175, 336, 200, 200, 26, 0.28, c),
      poutre(196, 214, 262, 126, 26, 0.29, c),
      poutre(250, 126, 316, 214, 26, 0.28, c),
      poutre(312, 200, 337, 336, 26, 0.29, c),
      plaque(150, 800, 212, 30, 0.5, c),
    ];
  return { id: 0, parts: p };
}
