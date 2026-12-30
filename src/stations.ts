/**
 * L'identité de chaque station de métro, puis la fabrique de ses matières.
 *
 * La première moitié est un catalogue : architecte, profondeur, matériaux et phrase de présentation
 * des 30 quais, d'après leur architecture réelle. La seconde dessine les matières : béton, inox, grotte…
 * Pour changer l'aspect d'une station, il suffit de modifier sa ligne dans STATIONS.
 */
import * as THREE from 'three';
import { mk, tex, toon, rng } from './textures.js';
import type { Pinceau, Couleur, Hasard } from './types.js';
// niv : 1 = quais reliés directement à la rue, 2 = salle des billets, 3 = plus profonde ; mur / haut : habillage du bas et du haut ; ciel : plafond
const station = (
  arch: string,
  prof: number,
  niv: number,
  mur: string,
  haut: string,
  ciel: string,
  txt: string,
  options: any = {},
) => ({
  arch,
  prof,
  niv,
  mur,
  haut,
  ciel,
  txt,
  ...options,
});
/**
 * Catalogue des quais. Options : c (couleur dominante), toit (abri de la bouche dans la rue), uni (un seul quai),
 * haute (grande hauteur), cols (colonnes), et ce qui est propre à une station (cocon, jardin, tranchee…).
 */
export const STATIONS: Record<string, any> = {
  'a J.F. Kennedy': station(
    'Manuelle Gautrand',
    8.3,
    2,
    'laque',
    'beton',
    'verriere',
    'Un seul quai, béton brut et carrelage laqué, sous une dalle de verre de 113 m².',
    { uni: 1, c: '#e2593b', toit: 'nu' },
  ),
  'a Villejean-Université': station(
    'Manuelle Gautrand',
    4.4,
    1,
    'laque',
    'laque',
    'verriere',
    'Quais à 4,40 m sous la place, éclairés par une dalle de 98 panneaux de verre.',
    { c: '#3f8fc0', toit: 'nu' },
  ),
  'a Pontchaillou': station(
    'Joël Yves Gautier',
    0,
    0,
    'verre',
    'verre',
    'air',
    'En viaduc, à côté du CHU et de la halte des trains.',
    { c: '#d8dde0' },
  ),
  'a Anatole France': station(
    'Pierre et Pascal Prunet',
    16,
    1,
    'pierre',
    'pierre',
    'verriere',
    'Pas de salle des billets en bas : elle est dans l’édicule de pierre et de carreaux de verre.',
    { c: '#d9c9a4', toit: 'pierre', haute: 1 },
  ),
  'a Sainte-Anne': station(
    'Martine Weissmann et Jean Léonard',
    0,
    3,
    'beton',
    'pierre',
    'verriere',
    'Quatre niveaux, avec une dalle de verre de 20 m² pour la lumière du jour.',
    { c: '#d6c4a0', haute: 1, toit: 'verre' },
  ),
  'a République': station(
    'Pierre et Pascal Prunet',
    0,
    2,
    'bande',
    'bande',
    'plafonnier',
    'Mur sud de granit, comme un prolongement du palais du Commerce ; salle des billets de 570 m², éclairée par les baies des deux accès.',
    { c: '#cfcabd', tranchee: 1 },
  ),
  'a Charles de Gaulle': station(
    'Laurent Gouyou-Beauchamps, Pierre Bolze et Simon Rodriguez-Pagès',
    16,
    3,
    'strie',
    'strie',
    'etoiles',
    'Béton brut strié, plafond en ciel étoilé et ligne verte qui s’illumine à l’arrivée des rames.',
    { c: '#8e9490', haute: 1, verte: 1, toit: 'bloc' },
  ),
  'a Gares': station(
    'Le Berre et Le Trionnaire',
    0,
    3,
    'emailblanc',
    'inox',
    'verriere',
    'Inox et émail blanc, avec une dalle de verre de 35 m² d’où la lumière descend vers les quais.',
    { c: '#e9ecee', haute: 1, toit: 'verre' },
  ),
  'a Jacques Cartier': station(
    'Lair et Roynette',
    0,
    2,
    'carreau',
    'beton',
    'plafonnier',
    'Son accès est intégré au rez-de-chaussée d’un immeuble.',
    { c: '#5f8fb0', toit: 'verre' },
  ),
  'a Clemenceau': station(
    'Chouzenoux et Roginski',
    0,
    2,
    'beton',
    'beton',
    'verriere',
    'Béton lasuré et grès clair, éclairée par sa façade sud.',
    { c: '#c9bfae', toit: 'verre' },
  ),
  'a Henri Fréville': station(
    'Brard, Le Bras, Quelen et Robaglia',
    0,
    1,
    'beton',
    'verre',
    'verriere',
    'Un seul niveau, éclairé par les grandes baies vitrées de l’édicule.',
    { c: '#b8c4c8', toit: 'verre' },
  ),
  'a Italie': station(
    'Bernard Kohn et l’Atelier du Canal',
    0,
    2,
    'beton',
    'beton',
    'caissons',
    'Structure laissée visible, plafond à caissons.',
    { c: '#c8b79c', toit: 'verre' },
  ),
  'a Triangle': station(
    '',
    0,
    1,
    'poli',
    'beton',
    'verriere',
    'Piliers de béton poli et verrière au-dessus de l’entrée.',
    { c: '#a9a59c', cols: 1, toit: 'verre' },
  ),
  'a Le Blosne': station(
    '',
    0,
    1,
    'beton',
    'verre',
    'verriere',
    'Deux accès en « pétales » de verre, d’acier et de béton, un par quai.',
    { c: '#c4bdb2', toit: 'petale' },
  ),
  'a La Poterie': station(
    'Norman Foster',
    0,
    0,
    'verre',
    'verre',
    'air',
    'En viaduc au milieu du rond-point, sous un toit en ailes de papillon.',
    { c: '#dfe5e8', papillon: 1 },
  ),
  'b Cesson - Viasilva': station(
    '',
    0,
    0,
    'maille',
    'maille',
    'air',
    'Un cocon de mailles d’aluminium enroulé autour du viaduc.',
    { c: '#cfd3d2', cocon: 1 },
  ),
  'b Atalante': station(
    '',
    0,
    0,
    'verre',
    'bois',
    'air',
    'Un parallélépipède de verre posé sur des pieds en béton, quais en bois et aluminium.',
    { c: '#d9b98a', boite: 1 },
  ),
  'b Beaulieu - Université': station(
    '',
    0,
    0,
    'beton',
    'bois',
    'air',
    'Un bloc de béton traversé par le viaduc, quais en bois et aluminium.',
    { c: '#c9c3b8', bloc: 1 },
  ),
  'b Joliot-Curie - Chateaubriand': station(
    'Laurent Gouyou-Beauchamps et Fabien Pédelaborde',
    6.8,
    1,
    'froisse',
    'froisse',
    'plafonnier',
    'Quais à 6,8 m sous la rue, béton froissé comme du papier.',
    { c: '#bdb8b0', toit: 'nu' },
  ),
  'b Les Gayeulles': station(
    'Atelier Schall',
    14.2,
    2,
    'orange',
    'orange',
    'plafonnier',
    'Le parc relais orange se prolonge sous terre, jusqu’aux quais.',
    { c: '#ef7d2d', toit: 'verre' },
  ),
  'b Gros-Chêne': station(
    'Susan Dunne, Berranger et Vincent',
    15.1,
    3,
    'beton',
    'diagonale',
    'plafonnier',
    'Piliers en mosaïque bleue, clin d’œil à Isidore Odorico.',
    { c: '#c6c2ba', cols: 'mosaique', haute: 1, toit: 'verre' },
  ),
  'b Jules Ferry': station(
    'Susan Dunne, Berranger et Vincent',
    15.6,
    2,
    'grotte',
    'grotte',
    'tubes',
    'Une grotte, moulée par les artisans des fac-similés de Lascaux et de Chauvet.',
    { c: '#c2a582', toit: 'nu' },
  ),
  'b Sainte-Anne': station(
    '',
    0,
    3,
    'beton',
    'beton',
    'vitrail',
    'Grandes colonnes de béton et lames de verre colorées, allumées comme les vitraux de la basilique.',
    { c: '#d8d4cc', cols: 1, haute: 1, toit: 'verre' },
  ),
  'b Saint-Germain': station(
    'Zündel Cristea et Architram',
    19.5,
    3,
    'triangle',
    'triangle',
    'plafonnier',
    'Triangles d’aluminium microperforé traversés par la lumière.',
    { c: '#e7dcc4', haute: 1, toit: 'verre' },
  ),
  'b Gares': station(
    'Zündel Cristea et Architram',
    0,
    3,
    'retro',
    'retro',
    'plafonnier',
    'Panneaux de verre armé blanc, éclairés par derrière.',
    { c: '#eef4f6', haute: 1, toit: 'verre' },
  ),
  'b Colombier': station(
    'Zündel Cristea et Architram',
    20.6,
    3,
    'triangle',
    'retro',
    'plafonnier',
    'Trois niveaux, quais à 20,6 m sous la rue du Puits-Mauger.',
    { c: '#dfe6ea', haute: 1, toit: 'verre' },
  ),
  'b Mabilais': station(
    'Zündel Cristea et Architram',
    20.6,
    2,
    'triangle',
    'triangle',
    'plafonnier',
    'Triangles d’aluminium microperforé, quais à 20,6 m sous la rue.',
    { c: '#cfe0dc', haute: 1, toit: 'verre' },
  ),
  'b Cleunay': station(
    'Susan Dunne, Berranger et Vincent',
    17.8,
    3,
    'beton',
    'beton',
    'bois',
    'Plafond de bois et murs de béton préfabriqué.',
    { c: '#d3cabb', haute: 1, toit: 'verre' },
  ),
  'b La Courrouze': station(
    'Laurent Gouyou-Beauchamps et Fabien Pédelaborde',
    6.9,
    1,
    'beton',
    'pierre',
    'bois',
    'La plus lumineuse de la ligne : un jardin zen et une douve derrière un mur de verre.',
    { c: '#c9c0ae', jardin: 1, toit: 'nu' },
  ),
  'b Saint-Jacques - Gaîté': station(
    'Laurent Gouyou-Beauchamps et Fabien Pédelaborde',
    10.2,
    2,
    'or',
    'bois',
    'plafonnier',
    'Béton froissé peint couleur or, sous des lames de bois.',
    { c: '#e0ae3c', toit: 'nu' },
  ),
};
// ---------- matières : dalle dessinée de 4 m x 4 m ----------
/** Matières déjà fabriquées. */
const fabriquees = new Map();
const TAILLE = 512;
/** Peint un rectangle. */
const aplat = (g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  },
  nuance = (couleur: any, force: number): string =>
    '#' + new THREE.Color(couleur).multiplyScalar(force).getHexString();
/** Une fonction de dessin par matière. g : pinceau ; c : couleur de la station ; R : hasard. */
const DESSIN: Record<string, (g: Pinceau, c: Couleur, R: Hasard) => void> = {
  bande(g: any, c: any, R: any) {
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 2; i++) {
        const k = 0.95 + R() * 0.08;
        for (const d of [0, -512])
          aplat(g, nuance(c, k), i * 256 + (j % 2) * 128 + d, j * 73.14 + 3, 253, 68);
      }
    for (let j = 0; j < 7; j++) aplat(g, nuance(c, 0.66), 0, j * 73.14, 512, 4);
    for (let i = 0; i < 90; i++) aplat(g, '#00000009', R() * 512, R() * 512, 20 + R() * 60, 6);
  },
  coffre(g: any, c: string, R: any) {
    aplat(g, c, 0, 0, 512, 512);
    for (let i = 0; i < 130; i++) {
      g.fillStyle = R() < 0.5 ? '#00000012' : '#ffffff14';
      g.beginPath();
      g.ellipse(R() * 512, R() * 512, 10 + R() * 70, 5 + R() * 20, 0, 0, 7);
      g.fill();
    }
    aplat(g, nuance(c, 0.72), 0, 0, 512, 4);
    aplat(g, nuance(c, 0.72), 0, 0, 4, 512);
  },
  beton(g: any, c: any, R: any) {
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        aplat(g, nuance(c, 0.93 + R() * 0.12), i * 256, j * 256, 256, 256);
        g.strokeStyle = nuance(c, 0.7);
        g.lineWidth = 5;
        g.strokeRect(i * 256, j * 256, 256, 256);
        for (const a of [50, 206])
          for (const b of [50, 206]) {
            g.beginPath();
            g.arc(i * 256 + a, j * 256 + b, 7, 0, 7);
            g.fillStyle = nuance(c, 0.62);
            g.fill();
          }
      }
  },
  poli(g: any, c: any) {
    DESSIN.beton(g, c, () => 0.5);
  },
  strie(g: any, c: any) {
    for (let i = 0; i < 32; i++) {
      aplat(g, nuance(c, i % 2 ? 0.72 : 1.12), i * 16, 0, 16, 512);
    }
    aplat(g, nuance(c, 0.5), 0, 0, 512, 6);
  },
  laque(g: any, c: any, R: any) {
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 16; j++) {
        aplat(
          g,
          j % 16 < 10 ? nuance(c, 0.9 + R() * 0.25) : nuance('#e8e6e0', 0.94 + R() * 0.08),
          i * 64,
          j * 32,
          61,
          29,
        );
        aplat(g, '#ffffff55', i * 64 + 5, j * 32 + 4, 34, 4);
      }
  },
  carreau(g: any, c: string, R: any) {
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++)
        aplat(g, R() < 0.16 ? c : nuance('#ece7da', 0.95 + R() * 0.06), i * 64 + 2, j * 64 + 2, 60, 60);
  },
  granit(g: any, c: any, R: any) {
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const x = i * 128 + (j % 2) * 64;
        for (const d of [0, -512])
          aplat(g, nuance(c, 0.88 + ((i * 7 + j * 3) % 5) * 0.05), x + d + 2, j * 128 + 2, 124, 124);
      }
    for (let i = 0; i < 900; i++) aplat(g, R() < 0.5 ? '#ffffff30' : '#3a2a3030', R() * 512, R() * 512, 5, 5);
  },
  pierre(g: any, c: any, R: any) {
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 4; i++)
        for (const d of [0, -512])
          aplat(
            g,
            nuance(c, 0.9 + ((i * 5 + j * 3) % 7) * 0.03),
            i * 128 + (j % 2) * 64 + d + 3,
            j * 64 + 3,
            122,
            58,
          );
    void R;
  },
  emailblanc(g: any) {
    for (let i = 0; i < 4; i++) {
      aplat(g, i % 2 ? '#f2f3f1' : '#e6e9ea', i * 128 + 3, 3, 122, 340);
      aplat(g, '#b8bec2', i * 128 + 3, 346, 122, 163);
    }
  },
  inox(g: any) {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++)
        aplat(g, ['#c3c9cd', '#d3d8db', '#b9c0c5'][(i + j) % 3], i * 128 + 3, j * 256 + 3, 122, 250);
  },
  verre(g: any, c: any) {
    aplat(g, '#a9cbd6', 0, 0, 512, 512);
    for (let i = 0; i < 4; i++) {
      aplat(g, '#ffffff40', i * 128 + 20, 0, 30, 512);
      aplat(g, nuance(c, 0.6), i * 128, 0, 8, 512);
    }
    aplat(g, nuance(c, 0.6), 0, 0, 512, 10);
  },
  maille(g: any) {
    aplat(g, '#8f9697', 0, 0, 512, 512);
    g.lineWidth = 5;
    for (let k = 0; k < 2; k++)
      for (let i = -16; i < 32; i++) {
        g.strokeStyle = k ? '#dfe3e2' : '#bcc3c3';
        g.beginPath();
        g.moveTo(i * 32, 0);
        g.lineTo(i * 32 + (k ? 256 : -256), 512);
        g.stroke();
      }
  },
  bois(g: any, c: any, R: any) {
    for (let i = 0; i < 16; i++)
      aplat(g, ['#c98f55', '#d9a469', '#b97e47', '#e0b07a'][(R() * 4) | 0], i * 32 + 3, 0, 27, 512);
  },
  orange(g: any, c: any) {
    for (let i = 0; i < 8; i++) aplat(g, nuance(c, [1, 0.86, 1.12, 0.94][i % 4]), i * 64 + 2, 0, 60, 512);
    aplat(g, '#5a2a1a', 0, 0, 512, 5);
  },
  diagonale(g: any, c: string) {
    aplat(g, c, 0, 0, 512, 512);
    g.lineWidth = 14;
    for (let i = -8; i < 16; i++) {
      g.strokeStyle = nuance(c, i % 2 ? 0.78 : 1.14);
      g.beginPath();
      g.moveTo(i * 64, 0);
      g.lineTo(i * 64 + 256, 512);
      g.stroke();
    }
  },
  mosaique(g: any, c: any, R: any) {
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++)
        aplat(
          g,
          ['#1f58a8', '#2f7bc8', '#5aa6dc', '#173f7e', '#e6d9b0'][R() < 0.06 ? 4 : (R() * 4) | 0],
          i * 32 + 2,
          j * 32 + 2,
          28,
          28,
        );
  },
  triangle(g: any, c: any, R: any) {
    for (let i = -1; i < 4; i++)
      for (let j = 0; j < 4; j++)
        for (const s of [0, 1]) {
          const x = i * 128 + (j % 2) * 64,
            y = j * 128;
          g.beginPath();
          if (s) {
            g.moveTo(x, y);
            g.lineTo(x + 128, y);
            g.lineTo(x + 64, y + 128);
          } else {
            g.moveTo(x + 64, y + 128);
            g.lineTo(x + 192, y + 128);
            g.lineTo(x + 128, y);
          }
          g.closePath();
          g.fillStyle = nuance(c, 0.74 + R() * 0.4);
          g.fill();
          g.strokeStyle = '#6d6a66';
          g.lineWidth = 4;
          g.stroke();
        }
  },
  retro(g: any, c: string) {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        aplat(g, j ? c : nuance(c, 0.95), i * 128 + 3, j * 256 + 3, 122, 250);
      }
  },
  froisse(g: any, c: string) {
    aplat(g, c, 0, 0, 512, 512);
  },
  or(g: any, c: string) {
    aplat(g, c, 0, 0, 512, 512);
  },
  grotte(g: any, c: string, R: any) {
    aplat(g, c, 0, 0, 512, 512);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = R() < 0.5 ? '#8a5f3f22' : '#f3dcb822';
      g.beginPath();
      g.ellipse(R() * 512, R() * 512, 20 + R() * 60, 8 + R() * 22, R() * 3, 0, 7);
      g.fill();
    }
  },
};
/** Matières qui éclairent un peu, et leur force. */
const LUIT: Record<string, number> = { retro: 0.55, triangle: 0.3, verre: 0.2 };
/** Matière d'un nom et d'une couleur donnés, fabriquée une seule fois. */
export function matiere(nom: string, couleur: string): any {
  const k = nom + couleur;
  if (!fabriquees.has(k)) {
    const q = mk(TAILLE, TAILLE),
      g = q.getContext('2d');
    aplat(g, '#6b6660', 0, 0, TAILLE, TAILLE);
    DESSIN[nom](g, couleur, rng(nom.length * 77 + 3));
    const t = tex(q);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const l = LUIT[nom];
    fabriquees.set(
      k,
      toon({
        map: t,
        roughness: nom == 'or' ? 0.35 : /laque|email|mosa|poli/.test(nom) ? 0.25 : 0.8,
        metalness: nom == 'or' ? 0.45 : nom == 'inox' ? 0.4 : 0,
        flatShading: /froisse|or$/.test(nom),
        side: 2,
        ...(l && { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: l }),
      }),
    );
  }
  return fabriquees.get(k);
}
// panneau écrit : lignes [[texte, taille, couleur, gras?, x?, aligne?]]
/**
 * Fabrique un panneau écrit. lignes : [texte, taille, couleur, y, x, alignement, graisse, largeur max].
 * Le résultat a une méthode ecrit() pour changer le texte (écrans d'attente) et libere() pour rendre la mémoire.
 */
export function panneau(w: number, h: number, fond: string, lignes: any[][], options: any = {}) {
  const c = mk(w, h),
    t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = options.sombre
      ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false })
      : toon({ map: t, roughness: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }),
    ecrit = (F: any, L: any[]) => {
      const g = c.getContext('2d');
      g.fillStyle = F;
      g.fillRect(0, 0, w, h);
      for (const [s, T, col, y, x = w / 2, al = 'center', gras = 700, max = w * 0.94] of L) {
        g.fillStyle = col;
        g.font = `${gras} ${T}px Figtree,"Trebuchet MS",sans-serif`;
        g.textAlign = al;
        g.textBaseline = 'middle';
        g.fillText(s, x, y, max);
      }
      options.apres?.(g);
      t.needsUpdate = true;
    };
  ecrit(fond, lignes);
  return {
    m,
    t,
    c,
    ecrit,
    libere() {
      t.dispose();
      m.dispose();
    },
  };
}
/** Pastille ronde avec une lettre : le logo d'une ligne. */
export const rond = (g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string, l: string) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = c;
  g.fill();
  g.fillStyle = '#fff';
  g.font = `800 ${r * 1.5}px Figtree,"Trebuchet MS",sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(l, x, y);
};
