/**
 * Le réseau de transport STAR : heure de Rennes, horaires officiels et informations en direct.
 *
 * Trois sources se complètent :
 * - les horaires officiels, préparés chaque nuit dans data/star/ (tools/star.mjs) ;
 * - les positions et retards des bus, publiés en direct au format GTFS-RT ;
 * - les vélos disponibles, publiés par le STAR.
 * Si le direct ne répond pas, le jeu continue avec les horaires prévus.
 * Mots courts : une « course » est un bus ou un métro précis, à une heure précise. Un « parcours » (par)
 * est son itinéraire. R est le réseau, l une ligne, p un parcours, T les heures de passage.
 */
import type { Point } from './types.js';
const delta = (valeurs: number[]): Point[] => {
  let x = 0,
    z = 0;
  const o: Point[] = [];
  for (let i = 0; i < valeurs.length; i += 2) o.push([(x += valeurs[i]) / 10, (z += valeurs[i + 1]) / 10]);
  return o;
};
// ---------- horloge : l'heure de Rennes, où que soit le joueur ----------
/**
 * L'horloge du jeu. Les instants sont en secondes depuis 1970.
 * dec : décalage choisi avec la touche N ; off : écart entre Rennes et l'heure universelle ; lu : dernière vérification.
 */
export const heure = {
  dec: 0,
  off: 0,
  lu: 0, // dec : décalage choisi par le joueur, en secondes
  /** L'instant présent, décalage compris. */
  now(): number {
    return Date.now() / 1000 + this.dec;
  },
  local(this: any, t: number = this.now()) {
    if (Math.abs(Date.now() - this.lu) > 6e4) {
      this.lu = Date.now();
      const d = new Date(),
        p = Object.fromEntries(
          new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/Paris',
            hourCycle: 'h23',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
          })
            .formatToParts(d)
            .map((q) => [q.type, +q.value]),
        );
      this.off =
        Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - +d) / 9e5) * 900;
    }
    return t + this.off;
  },
  /** Heure de la journée, de 0 à 24. */
  h(t?: number): number {
    return (this.local(t) % 86400) / 3600;
  },
  /** Instant du dernier minuit. */
  minuit(t?: number): number {
    const l = this.local(t);
    return l - (l % 86400) - this.off;
  },
  /** Jour de la semaine, 0 = lundi. */
  jour(t?: number): number {
    return (Math.floor(this.local(t) / 86400) + 3) % 7;
  }, // 0 = lundi
  /** Écrit une heure : « 08:05 ». */
  hm(t?: number): string {
    const h = this.h(t);
    return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60 + 1e-6)).padStart(2, '0')}`;
  },
  // lever et coucher du soleil à Rennes, en heures locales
  /**
   * Calcul astronomique : B situe le jour dans l'année, eq corrige l'irrégularité de la Terre autour du Soleil,
   * dec est l'inclinaison du Soleil, f la latitude de Rennes. Renvoie [lever, coucher].
   */
  soleil(): number[] {
    const t = this.now(),
      n = Math.floor(t / 86400) % 365.25,
      j = new Date(t * 1000),
      an =
        (Date.UTC(j.getUTCFullYear(), j.getUTCMonth(), j.getUTCDate()) - Date.UTC(j.getUTCFullYear(), 0, 0)) /
        864e5,
      B = (2 * Math.PI * (an - 81)) / 364,
      eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B),
      dec = 0.4093 * Math.sin(B),
      f = (48.11 * Math.PI) / 180,
      w =
        (Math.acos(
          Math.max(
            -1,
            Math.min(1, (Math.sin(-0.0145) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec))),
          ),
        ) *
          12) /
        Math.PI,
      m = 12 + 1.68 / 15 - eq / 60 + this.off / 3600;
    return [m - w, m + w];
  },
};
// ---------- lecture du format GTFS-RT ----------
const decodeur = new TextDecoder(),
  f32 = new DataView(new ArrayBuffer(4));
/**
 * Lit un message « protocol buffers », le format compact de GTFS-RT.
 * Chaque valeur est précédée d'un numéro de champ : lire(message)[3] donne les valeurs du champ 3.
 */
function lire(octets: Uint8Array): Record<number, any[]> {
  let i = 0;
  const o: Record<number, any[]> = {},
    v = () => {
      let r = 0,
        m = 1,
        c;
      do {
        c = octets[i++];
        r += (c & 127) * m;
        m *= 128;
      } while (c > 127);
      return r;
    },
    add = (k: number, x: any) => (o[k] ||= []).push(x);
  while (i < octets.length) {
    const k = v(),
      f = Math.floor(k / 8),
      w = k & 7;
    if (w == 0) add(f, v());
    else if (w == 5) {
      for (let j = 0; j < 4; j++) f32.setUint8(j, octets[i + j]);
      add(f, f32.getFloat32(0, true));
      i += 4;
    } else if (w == 1) i += 8;
    else if (w == 2) {
      const n = v();
      add(f, octets.subarray(i, i + n));
      i += n;
    } else break;
  }
  return o;
}
const enTexte = (octets: any): string => (octets ? decodeur.decode(octets) : ''),
  /** Numéro à la fin d'un identifiant de course. */
  numeroFinal = (identifiant: string): number => +(/-(\d+)$/.exec(identifiant)?.[1] || 0);
/** Adresse du direct ; KX : mètres par degré de longitude à Rennes. */
const FLUX = 'https://proxy.transport.data.gouv.fr/resource/star-rennes-integration-gtfs-rt-',
  KX = 111320 * Math.cos((48.1113 * Math.PI) / 180);
const VELOS =
  'https://data.explore.star.fr/api/explore/v2.1/catalog/datasets/vls-stations-etat-tr/records?limit=100';
/** Avancement entre deux arrêts, de 0 à 1. */
const progression = (u: number): number => {
  const a = 0.18;
  return u < a
    ? (u * u) / (2 * a * (1 - a))
    : u > 1 - a
      ? 1 - (1 - u) ** 2 / (2 * a * (1 - a))
      : (u - a / 2) / (1 - a);
}; // démarre, roule, freine

/** Horaires et direct du réseau. */
export class Star {
  /** le réseau : lignes, arrêts, parcours, vélos (null tant qu'il charge) */
  R: any;
  /** horaires de chaque jour de la semaine */
  jours: Map<number, any>;
  /** courses déjà calculées */
  C: Map<string, any>;
  /** retards en direct, par numéro de course */
  rt: Map<number, any>;
  /** positions en direct */
  pos: Map<number, any>;
  /** info trafic, par ligne */
  alertes: Map<string, any[]>;
  /** courses en route en ce moment */
  actives: any[];
  /** heure de la dernière réponse du direct */
  direct: number;
  /** prochaines demandes : positions, retards, alertes, vélos */
  tv: number;
  tt: number;
  ta: number;
  tb: number;
  /** prochain recensement des courses */
  passe: number;
  velosDirect: number;
  velosVu: number;
  /** une station de vélos est-elle visible ? */
  veloProche: any;
  garde: any;

  /** Durée du trajet entre deux arrêts, quand elle est connue. */
  dur: any;
  constructor() {
    this.R = null;
    this.jours = new Map();
    this.C = new Map();
    this.rt = new Map();
    this.pos = new Map();
    this.alertes = new Map();
    this.tv = this.tt = this.ta = this.tb = 0;
    this.direct = 0;
    this.passe = 0;
    this.velosDirect = 0;
  }
  /** Télécharge le réseau et calcule la longueur de chaque parcours. */
  async charge() {
    const R = await (await fetch('data/star/reseau.json?d=' + new Date().toISOString().slice(0, 10))).json();
    for (const p of R.par) {
      p.pts = delta(p.p);
      p.p = null;
      let s = 0;
      p.cum = p.pts.map((q: number[], i: number) =>
        i ? (s += Math.hypot(q[0] - p.pts[i - 1][0], q[1] - p.pts[i - 1][1])) : 0,
      );
      p.S = s;
      p.a = p.a.map((v: number) => Math.min(v, s));
      p.a[p.a.length - 1] = s;
      p.i = R.par.indexOf(p);
    }
    R.arrets = R.arrets.map(([id, n, x, z]: any, i: any) => ({ id, n, x, z, i, par: [] as any[] }));
    for (const p of R.par)
      p.s.forEach((a: any, k: number) => {
        if (k < p.s.length - 1) R.arrets[a].par.push([p, k]);
      });
    R.velos = (R.velos || []).map(([id, n, x, z, cap, v, l]: any[]) => ({ id, n, x, z, cap, v, l }));
    this.dur = R.prof.map((f: any[]) => f.reduce((a: any, b: any) => a + b, 0));
    this.R = R;
    return this;
  }
  /** Horaires d'un jour ; renvoie null pendant le téléchargement. */
  jour(j: number) {
    if (!this.jours.has(j)) {
      this.jours.set(j, null);
      fetch(`data/star/j${j}.json?d=` + new Date().toISOString().slice(0, 10))
        .then((r) => {
          if (!r.ok) throw r.status;
          return r.json();
        })
        .then((J) => {
          const o: any = [];
          for (const k in J) {
            const l = J[k],
              c = [];
            let h = 0,
              n = 0;
            for (let i = 0; i < l.length; i += 3) c.push([(h += l[i]), l[i + 1], (n += l[i + 2])]);
            o.push([this.R.par[k], c]);
          }
          o.m = new Map(o);
          this.jours.set(j, o);
          this.passe = 0;
        })
        .catch(() => setTimeout(() => this.jours.delete(j), 5000));
    }
    return this.jours.get(j);
  }
  // journées de service en cours : aujourd'hui, et hier tant que ses derniers bus roulent
  services() {
    const t = heure.now(),
      m = heure.minuit(t),
      j = heure.jour(t),
      o = [[this.jour(j), m, j]];
    if (t - m < 4 * 3600) o.push([this.jour((j + 6) % 7), m - 86400, (j + 6) % 7]);
    return o.filter((q) => q[0]);
  }
  /** Heures à chaque arrêt pour un profil de temps de parcours f, au départ à t0. */
  temps(p: any, f: number, t0: number): number[] {
    const T = [t0];
    for (const d of this.R.prof[f]) T.push(T.at(-1) + d);
    return T;
  }
  // un passage : heures à chaque arrêt, corrigées par le direct
  course(p: any, c: number[], m: number) {
    const k = p.i + '_' + c[0] + '_' + c[2] + '_' + m;
    let q = this.C.get(k);
    if (!q)
      this.C.set(
        k,
        (q = {
          k,
          p,
          l: this.R.lignes[p.l],
          num: c[2],
          T0: this.temps(p, c[1], m + c[0]),
          dec: 0,
          live: false,
        }),
      );
    this.corrige(q);
    return q;
  }
  /** Applique à une course les retards annoncés en direct. */
  corrige(course: any) {
    const r = heure.dec == 0 && course.num ? this.rt.get(course.num) : null;
    if (course.vu === (r || 0) && course.T) return;
    course.vu = r || 0;
    course.T = course.T0;
    course.live = false;
    if (!r) return;
    if (r.annule) {
      course.annule = true;
      return;
    }
    let e: number = null,
      n = 0;
    const T = course.p.s.map((a: any, i: any) => {
      const h = r.h.get(this.R.arrets[a].id);
      if (h && Math.abs(h - course.T0[i]) < 5400) {
        e = h - course.T0[i];
        n++;
        return h;
      }
      return e === null ? null : course.T0[i] + e;
    });
    if (!n) return;
    const p = T.findIndex((v: any) => v !== null),
      d = T[p] - course.T0[p];
    for (let i = 0; i < p; i++) T[i] = course.T0[i] + d;
    for (let i = 1; i < T.length; i++) T[i] = Math.max(T[i], T[i - 1] + 5);
    course.T = T;
    course.live = true;
  }
  // distance parcourue à l'instant t ; plat pendant l'arrêt
  /**
   * Où en est la course à l'instant t : s (distance), quai (arrêt desservi, ou −1 en route), f (secondes avant le départ).
   */
  lieu(course: any, t: number): any {
    const T = course.T,
      a = course.p.a,
      n = T.length - 1,
      W = course.l.m ? 20 : 13;
    if (t <= T[0]) return { s: 0, i: 0, quai: 0, f: T[0] - t };
    if (t >= T[n]) return { s: a[n], i: n, quai: n, f: 0, d: t - T[n] };
    let i = 0;
    while (t >= T[i + 1]) i++;
    const g = T[i + 1] - T[i],
      w = Math.min(W, g * 0.4),
      u = (t - T[i]) / (g - w);
    return u >= 1
      ? { s: a[i + 1], i: i + 1, quai: i + 1, f: T[i + 1] - t, d: t - T[i + 1] + w }
      : { s: a[i] + (a[i + 1] - a[i]) * progression(u), i, quai: -1, f: 0 };
  }
  /** Position [x, z] à la distance s sur un parcours. */
  point(p: any, s: number): Point {
    const c = p.cum;
    let a = 0,
      b = c.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      c[m] <= s ? (a = m) : (b = m);
    }
    const l = c[b] - c[a] || 1,
      u = (s - c[a]) / l,
      A = p.pts[a],
      B = p.pts[b];
    return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u];
  }
  // place d'un point GPS sur le tracé, près de la distance attendue
  projette(p: any, x: number, z: number, attendue: number): number[] {
    let best = 1e9,
      s = 0,
      e = 1e9;
    for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1],
        b = p.pts[i],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = dx * dx + dz * dz || 1,
        u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)),
        d = Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz),
        q = p.cum[i - 1] + u * (p.cum[i] - p.cum[i - 1]),
        c = d + Math.abs(q - attendue) * 0.02;
      if (c < best) {
        best = c;
        s = q;
        e = d;
      }
    }
    return [s, e];
  }
  // toutes les courses en route maintenant
  recense() {
    const t = heure.now(),
      L = [],
      vu = new Set();
    for (const [J, m] of this.services())
      for (const [p, l] of J)
        for (const c of l) {
          const r = heure.dec == 0 && c[2] && this.rt.has(c[2]) ? 2400 : 0,
            h = m + c[0];
          if (t < h - 45 - r || t > h + this.dur[c[1]] + 42 + r) continue;
          const q = this.course(p, c, m);
          if (q.annule || t < q.T[0] - 45 || t > q.T.at(-1) + (q.l.m ? 42 : 25)) continue;
          L.push(q);
          vu.add(q.k);
        }
    if (this.C.size > 900)
      for (const k of this.C.keys()) if (!vu.has(k) && !this.garde?.has(k)) this.C.delete(k);
    this.actives = L;
  }
  // écart, en secondes, entre la position GPS et la position calculée
  recale(course: any) {
    const v = heure.dec == 0 && this.pos.get(course.num);
    if (!v || v.fait == course.k) return;
    v.fait = course.k;
    const s0 = this.lieu(course, v.t).s,
      [s, e] = this.projette(course.p, v.x, v.z, s0);
    if (e > 60 || Math.abs(s - s0) < 12) {
      course.but = 0;
      course.gps = e <= 60;
      return;
    }
    let a = v.t - 900,
      b = v.t + 900;
    for (let i = 0; i < 24; i++) {
      const m = (a + b) / 2;
      this.lieu(course, m).s < s ? (a = m) : (b = m);
    }
    course.but = Math.max(-600, Math.min(600, a - v.t));
    course.gps = true;
  }
  /** À appeler à chaque image : fait vivre les courses et interroge le direct quand il le faut. */
  actif(dt: number) {
    if (!this.R) return;
    const n = performance.now();
    if (n > this.passe) {
      this.passe = n + 900;
      this.recense();
    }
    for (const q of this.actives || []) {
      this.recale(q);
      q.dec += Math.max(-dt * 0.8, Math.min(dt * 1.5, (heure.dec ? 0 : q.but || 0) - q.dec));
      if (Math.abs((q.but || 0) - q.dec) > 90) q.dec = q.but || 0;
    }
    if (heure.dec == 0 && !document.hidden) this.flux(n);
  }
  async lit(nom: string) {
    const r = await fetch(FLUX + nom, { cache: 'no-store' });
    if (!r.ok) throw r.status;
    return lire(new Uint8Array(await r.arrayBuffer()))[2] || [];
  }
  /** Interroge chaque source à son rythme : retards 30 s, positions 15 s, alertes 5 min, vélos 3 min. */
  flux(maintenant: number) {
    if (maintenant > this.tt) {
      this.tt = maintenant + 3e4;
      this.lit('trip-update')
        .then((E) => {
          const m = new Map();
          for (const e of E) {
            const u = lire(e)[3];
            if (!u) continue;
            const U = lire(u[0]),
              t = lire(U[1][0]),
              h = new Map();
            for (const s of U[2] || []) {
              const S = lire(s),
                d = S[3] || S[2],
                w = d && lire(d[0])[2]?.[0],
                a = lire(S[2]?.[0] || new Uint8Array())[2]?.[0];
              if (S[4] && (w || a)) h.set(enTexte(S[4][0]).replace(/^7-/, ''), w || a);
            }
            m.set(numeroFinal(enTexte(t[1]?.[0])), { h, annule: t[4]?.[0] == 3 });
          }
          this.rt = m;
          this.direct = Date.now();
          this.passe = 0;
        })
        .catch(() => {
          this.tt = performance.now() + 6e4;
        });
    }
    if (maintenant > this.tv) {
      this.tv = maintenant + 15e3;
      this.lit('vehicle-position')
        .then((E) => {
          const m = new Map();
          for (const e of E) {
            const u = lire(e)[4];
            if (!u) continue;
            const V = lire(u[0]),
              t = V[1] && lire(V[1][0]),
              p = V[2] && lire(V[2][0]);
            if (t && p)
              m.set(numeroFinal(enTexte(t[1]?.[0])), {
                x: (p[2][0] + 1.68) * KX,
                z: (48.1113 - p[1][0]) * 111200,
                t: V[5]?.[0] || Date.now() / 1000,
              });
          }
          this.pos = m;
          this.direct = Date.now();
        })
        .catch(() => {
          this.tv = performance.now() + 6e4;
        });
    }
    if (maintenant > this.ta) {
      this.ta = maintenant + 3e5;
      this.lit('alerts')
        .then((E) => {
          const m = new Map(),
            now = Date.now() / 1000;
          for (const e of E) {
            const u = lire(e)[5];
            if (!u) continue;
            const A = lire(u[0]),
              per = (A[1] || []).map(lire);
            if (per.length && !per.some((p) => (p[1]?.[0] || 0) <= now && (p[2]?.[0] || 1e12) >= now))
              continue;
            const tr = (x: any[]) => {
                const T = x && lire(x[0])[1];
                return T ? enTexte(lire(T[0])[1]?.[0]).trim() : '';
              },
              titre = tr(A[10]),
              corps = tr(A[11]);
            for (const i of A[5] || []) {
              const I = lire(i),
                l = enTexte(I[2]?.[0]);
              if (l)
                (m.get(l) || m.set(l, []).get(l)).push({
                  titre,
                  corps,
                  arret: enTexte(I[5]?.[0]).replace(/^7-/, ''),
                });
            }
          }
          this.alertes = m;
        })
        .catch(() => {});
    }
    if (maintenant > this.tb && this.veloProche) {
      this.tb = maintenant + 18e4;
      fetch(VELOS)
        .then((r) => {
          if (!r.ok) throw r.status;
          return r.json();
        })
        .then((J) => {
          const m = new Map(this.R.velos.map((v: any): [string, any] => [v.id, v]));
          let k = 0;
          for (const e of J.results) {
            const v: any = m.get(String(e.idstation));
            if (v && e.nombrevelosdisponibles != null) {
              v.v = e.nombrevelosdisponibles;
              v.l = e.nombreemplacementsdisponibles;
              k++;
            }
          }
          if (k) {
            this.velosDirect = Date.now();
            this.velosVu = (this.velosVu || 0) + 1;
          }
        })
        .catch(() => {
          this.tb = performance.now() + 9e5;
        });
    }
  }
  get enDirect() {
    return heure.dec == 0 && Date.now() - this.direct < 9e4;
  }
  // prochains passages à un arrêt : [{ l, d, t, live }]
  passages(arrets: any[], nombre: number = 5) {
    const t = heure.now(),
      o = [];
    for (const a of arrets)
      for (const [J, m] of this.services())
        for (const [p, k] of a.par) {
          const l = J.m.get(p);
          if (!l) continue;
          for (const c of l) {
            const h = m + c[0];
            if (h > t + 7200 || h + this.dur[c[1]] < t - 1800) continue;
            const q = this.course(p, c, m);
            if (q.annule) continue;
            const w = q.T[k] - (q.dec || 0);
            if (w > t - 2 && w < t + 7200) o.push({ l: q.l, d: p.d, t: w, live: q.live, q });
          }
        }
    o.sort((a, b) => a.t - b.t);
    return o.slice(0, nombre);
  }
  // premier passage à venir, même demain matin
  premier(arret: any): number | null {
    const t = heure.now(),
      m = heure.minuit(t);
    let b = 1e15;
    for (const [d, j] of [
      [0, heure.jour(t)],
      [86400, (heure.jour(t) + 1) % 7],
    ]) {
      const J = this.jour(j);
      if (J)
        for (const [p, k] of arret.par)
          for (const c of J.m.get(p) || []) {
            const w = m + d + c[0] + this.R.prof[c[1]].slice(0, k).reduce((x: any, y: any) => x + y, 0);
            if (w > t && w < b) b = w;
          }
    }
    return b < 1e15 ? b : null;
  }
}
/** Écrit une attente : « proche », « 4 min » ou « 23:10 ». */
export const dansMin = (t: number): string => {
  const m = Math.floor((t - heure.now()) / 60);
  return m < 1 ? 'proche' : m < 60 ? m + ' min' : heure.hm(t);
};
