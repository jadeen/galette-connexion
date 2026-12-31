/**
 * Les deux lignes de métro : tracé, profondeur, viaducs, et position de chaque station.
 *
 * Le long d'une ligne, s est la distance parcourue depuis le terminus, en mètres ; axe(s) redonne la position en ville.
 */
import PLAN from '../../../data/metro.json';
import { STATIONS } from './catalogue.js';
import { FOND } from './couloirs.js';
import type { Point, LigneMetro, Paire, ArretMetro } from '../../commun/types.js';

/** Garde une valeur entre deux limites. */
export const borne = (valeur: number, mini: number, maxi: number): number =>
    Math.max(mini, Math.min(maxi, valeur)),
  entre = (a: number, b: number, t: number): number => a + (b - a) * t,
  tourMin = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle)),
  /** Passage de 0 à 1 qui démarre et s'arrête en douceur. */
  adouci = (t: number): number => {
    t = borne(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

/** Déplie une ligne enregistrée en petits pas de 10 cm. */
const delta = (pas: number[]): Point[] => {
  let x = 0,
    z = 0;
  const points: Point[] = [];
  for (let i = 0; i < pas.length; i += 2) points.push([(x += pas[i]) / 10, (z += pas[i + 1]) / 10]);
  return points;
};
export const HV = 5.4,
  VOIE = 1.9,
  HH = 4.8,
  LQ = 27,
  MARCHE = 9.5 / 22,
  PENTE = 0.58; // viaduc, écart des voies, hauteur de la salle, demi-quai
/**
 * Les rames de chaque ligne. W : largeur ; Lc : longueur d'une voiture ; P : place des portes ;
 * ouvert : vrai si l'on passe d'une voiture à l'autre.
 */
export const TYPE: Record<string, any> = {
  a: { W: 2.08, Lc: 12.9, P: [-4.2, 0, 4.2], ouvert: 0 },
  b: { W: 2.65, Lc: 11.2, P: [-3.7, 0, 3.7], ouvert: 1 },
};

/** Les deux lignes, avec leurs stations (st), leur axe, leur profondeur et leurs parties aériennes. */
export const LIGNES: LigneMetro[] = PLAN.lignes.map((l) => {
  const p = delta(l.p),
    cum = [0];
  for (let i = 1; i < p.length; i++)
    cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const n = p.length - 1;
  const brut = (s: number): Point => {
    let a = 0,
      b = n;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      cum[m] <= s ? (a = m) : (b = m);
    }
    const L = cum[b] - cum[a] || 1,
      u = (s - cum[a]) / L;
    return [p[a][0] + (p[b][0] - p[a][0]) * u, p[a][1] + (p[b][1] - p[a][1]) * u];
  }; // prolongé tout droit aux deux bouts
  const st = l.st.map((q0, i) => {
    const q = q0.n == 'République' ? { ...q0, s: q0.s + 11.85 } : q0,
      c = brut(q.s),
      a = brut(q.s - 25),
      b = brut(q.s + 25),
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return {
      ...q,
      i,
      l: null as LigneMetro,
      cle: l.n + ' ' + q.n,
      x: c[0],
      z: c[1],
      tx: (b[0] - a[0]) / d,
      tz: (b[1] - a[1]) / d,
      D: STATIONS[l.n + ' ' + q.n],
    };
  });
  const S0 = -170,
    S1 = l.S + 170,
    T: any[] = [];
  for (let s = S0; s <= S1; s += 2) {
    const q = st.reduce((x, y) => (Math.abs(y.s - s) < Math.abs(x.s - s) ? y : x)),
      d = s - q.s,
      w = adouci((74 - Math.abs(d)) / 42),
      r = brut(s);
    T.push([entre(r[0], q.x + q.tx * d, w), entre(r[1], q.z + q.tz * d, w)]);
  } // quais bien droits
  /** Point de la ligne à la distance s, et direction de la voie : [x, z, dx, dz]. */
  const axe = (s: number): number[] => {
    const k = borne((s - S0) / 2, 0, T.length - 1.001),
      i = k | 0,
      u = k - i,
      a = T[i],
      b = T[i + 1],
      q = T[Math.max(0, i - 2)],
      r = T[Math.min(T.length - 1, i + 3)],
      d = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (r[0] - q[0]) / d, (r[1] - q[1]) / d];
  };
  const air = l.air.map(([a, b]): Paire => [a < 60 ? S0 : a, b > l.S - 60 ? S1 : b]),
    L: LigneMetro = { ...l, st, axe, air, T: TYPE[l.n], S0, S1 };
  for (const q of st) q.l = L;
  const bas =
    l.n == 'b' ? st.filter((q) => l.st.length && /^(Sainte-Anne|Gares)$/.test(q.n)).map((q) => q.s) : [];
  L.fond = (s: number) =>
    FOND - 10.8 * bas.reduce((m, q) => Math.max(m, adouci((330 - Math.abs(s - q)) / 270)), 0);
  /* la ligne b passe sous la a aux correspondances */ L.h = (s: number) => {
    let h = L.fond(s);
    for (const [a, b] of air) h = Math.max(h, s < a ? HV - (a - s) * 0.1 : s > b ? HV - (s - b) * 0.1 : HV);
    return h;
  };
  L.dehors = (s: any) => L.h(s) > -0.7;
  for (const q of st as ArretMetro[]) q.y0 = q.air ? HV : L.fond(q.s);
  return L;
});

/** Toutes les stations des deux lignes. */
export const TOUTES = LIGNES.flatMap((l) => l.st);

// sous un viaduc ou dans l'emprise d'une station aérienne : on n'y construit rien
const zones = LIGNES.flatMap((l) =>
  l.air.map(([a, b]) => {
    const p = [];
    for (let s = a; s <= b; s += 8) p.push(l.axe(s));
    const X = p.map((q) => q[0]),
      Z = p.map((q) => q[1]);
    return [Math.min(...X) - 45, Math.max(...X) + 45, Math.min(...Z) - 45, Math.max(...Z) + 45];
  }),
);
export const emprise = (x: number, z: number, marge: number = 0): boolean =>
  zones.some((e) => x > e[0] && x < e[1] && z > e[2] && z < e[3]) &&
  LIGNES.some(
    (l) =>
      l.st.some(
        (q) =>
          q.air &&
          Math.abs((x - q.x) * q.tx + (z - q.z) * q.tz) < 32 + marge &&
          Math.abs((x - q.x) * -q.tz + (z - q.z) * q.tx) < 10 + marge,
      ) ||
      l.air.some(([a, b]) => {
        for (let s = a; s <= b; s += 8) {
          const p = l.axe(s);
          if (Math.hypot(p[0] - x, p[1] - z) < 5.5 + marge) return true;
        }
        return false;
      }),
  );
