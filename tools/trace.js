// trace(i0, i1) : cherche, station par station, où poser chaque bouche et par où passe son couloir. Le résultat est recopié dans src/transports/metro/acces.ts.
window.trace = async (i0, i1) => {
  const g = __g,
    M = g.metro,
    C = g.city,
    out = {},
    RA = 2.2,
    LQ = 27,
    SOR = 9.4,
    A80 = (80 * Math.PI) / 180,
    log = [];
  const rep = (q) => ({
    l: (x, z) => {
      const dx = x - q.x,
        dz = z - q.z;
      return [dx * q.tx + dz * q.tz, -dx * q.tz + dz * q.tx];
    },
    g: (u, v) => [q.x + q.tx * u - q.tz * v, q.z + q.tz * u + q.tx * v],
    V: 3.0 + 0.04 + 5.2 + (q.l.n == 'b' ? 0.285 : 0),
    uni: !!q.D.uni,
  });
  const ang = (a, b) => {
      let d = Math.abs(a - b) % (2 * Math.PI);
      return d > Math.PI ? 2 * Math.PI - d : d;
    },
    cap = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
  const noms = [...new Set(M.toutes.filter((q) => !q.air).map((q) => q.n))].slice(i0, i1);
  for (const n of noms) {
    const Q = M.toutes.filter((q) => q.n == n),
      q = Q.find((q) => q.l.n == 'a') || Q[0],
      q2 = Q.find((o) => o != q),
      S = rep(q),
      S2 = q2 && rep(q2),
      bs = M.bouches.filter((b) => b.s.n == n);
    if (n == 'République') continue;
    M.st = null;
    M.r = null;
    g.P.y = 0;
    await g.va(q.x, q.z);
    const dansS = (T, x, z, m) => {
        const [u, v] = T.l(x, z);
        return Math.abs(u) < LQ + 0.5 + m && v < T.V + 0.4 + m && v > (T.uni ? -0.4 - m : -T.V - 0.4 - m);
      },
      tun = (T, x, z, m) => {
        const [u, v] = T.l(x, z);
        return Math.abs(u) < 90 && Math.abs(v) < 4.4 + m;
      };
    const occ = [],
      libreSous = (x, z, m, me) =>
        !dansS(S, x, z, m) &&
        !C.inWater(x, z) &&
        !occ.some((o) => o[2] != me && Math.hypot(o[0] - x, o[1] - z) < m + o[3]);
    const bande = (a, b, m, f) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(L);
      for (let i = 0; i <= n; i++)
        if (!f(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, m)) return false;
      return true;
    };
    const slots = (T) => {
      const o = [];
      for (const s of T.uni ? [1] : [1, -1])
        for (const u of [0, -7, 7]) {
          const B = T.g(u, s * (T.V + 3.4)),
            D = T.g(u, s * T.V);
          o.push({ s, u, B, h: cap(B, D) });
        }
      return o;
    };
    const pris = new Set(),
      rs = [];
    if (q2) {
      let best = null,
        m = 1e9;
      for (const a of slots(S))
        for (const b of slots(S2)) {
          const v2 = (x, z, k) =>
            !dansS(S, x, z, k) && !dansS(S2, x, z, k) && !tun(S, x, z, k) && !C.inWater(x, z);
          const ok = (P) => {
            let L = 0;
            for (let i = 1; i < P.length; i++) {
              const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
              if (l < 5.5 || !bande(P[i - 1], P[i], 1.8, v2)) return 0;
              L += l - 2 * RA;
            }
            if (10.8 / L > 0.56) return 0;
            const H = [a.h, ...P.slice(1).map((p, i) => cap(P[i], p))];
            if (ang(a.h, cap(P[0], P[1])) < A80 || ang(b.h, cap(P.at(-1), P.at(-2))) < A80) return 0;
            for (let i = 1; i < P.length - 1; i++)
              if (ang(cap(P[i], P[i - 1]), cap(P[i], P[i + 1])) < A80) return 0;
            return L + P.length * 3;
          };
          const essai = (P) => {
            const c = ok(P);
            if (c && c < m) {
              m = c;
              best = { a, b, P };
            }
          };
          essai([a.B, b.B]);
          for (let i = 0; i < 24; i++)
            for (const l of [7, 12, 18, 26, 34]) {
              const t = (i * Math.PI) / 12,
                c = [a.B[0] + Math.sin(t) * l, a.B[1] + Math.cos(t) * l];
              essai([a.B, c, b.B]);
            }
        }
      if (!best) log.push([n, 'correspondance introuvable']);
      else {
        out['corr ' + n] = {
          a: [best.a.s, best.a.u],
          b: [best.b.s, best.b.u],
          pts: best.P.map((p) => p.map((v) => +v.toFixed(2))),
          L: +m.toFixed(1),
        };
        pris.add(best.a.s + '_' + best.a.u);
        for (let i = 1; i < best.P.length; i++) {
          const [a, b] = [best.P[i - 1], best.P[i]],
            k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
          for (let j = 0; j <= k; j++)
            occ.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k, -1, 2.1]);
        }
      }
    }
    bs.sort((a, b) => Math.hypot(a.x0 - q.x, a.z0 - q.z) - Math.hypot(b.x0 - q.x, b.z0 - q.z));
    for (const b of bs) {
      let m = 1e9,
        best = null;
      const cand = [];
      for (let r = 0; r <= 26; r += 1.3)
        for (let i = 0, k = r ? Math.ceil(r * 4.8) : 1; i < k; i++)
          cand.push([b.x0 + Math.cos((i / k) * 6.283) * r, b.z0 + Math.sin((i / k) * 6.283) * r, r]);
      const SL = slots(S).filter((s) => !pris.has(s.s + '_' + s.u));
      for (const s of SL)
        for (let j = 0; j < 24; j++) {
          const y = (j * Math.PI) / 12 + 0.11;
          if (ang(s.h, y) < A80) continue;
          const x = s.B[0] + Math.sin(y) * SOR,
            z = s.B[1] + Math.cos(y) * SOR,
            r = Math.hypot(x - b.x0, z - b.z0);
          if (r < 30) cand.push([x, z, r, y, s]);
        }
      cand.sort((a, b) => a[2] - b[2]);
      for (const [x, z, r, y0, s0] of cand) {
        if (r > m) break;
        for (let j = 0; j < (s0 ? 1 : 24); j++) {
          const y = s0 ? y0 : (j * Math.PI) / 12 + 0.11,
            sn = Math.sin(y),
            cs = Math.cos(y),
            w = (a, v) => [x + v * sn + a * cs, z + v * cs - a * sn];
          let c = r;
          for (const [a, v] of [
            [-1.7, -3.2],
            [1.7, -3.2],
            [-1.7, 0],
            [1.7, 0],
            [-1.7, 3],
            [1.7, 3],
            [0, 4.2],
            [0, 5.6],
            [0, 0],
            [-1.7, -1.5],
            [1.7, -1.5],
            [1.7, 1.5],
            [-1.7, 1.5],
          ]) {
            const [X, Z] = w(a, v);
            if (C.inBuilding(X, Z) || C.inWater(X, Z)) {
              c = 1e9;
              break;
            }
            if (C.onRoad(X, Z, 0.3, 1)) c += 7;
            const o = { x: X, z: Z };
            C.push(o, 0.35);
            if (Math.hypot(o.x - X, o.z - Z) > 0.02) c += 5;
          }
          if (c >= m) continue;
          if (M.bouches.some((o) => o != b && rs.some((e) => Math.hypot(e.x - x, e.z - z) < 7))) continue;
          let bon = 1;
          for (let v = -9.4; v <= 2.6 && bon; v += 1)
            for (const a of [-1.6, 1.6]) if (!libreSous(...w(a, v), 0.2)) bon = 0;
          const A = w(0, -SOR);
          if (!bon || !libreSous(...A, s0 ? 0.2 : RA)) continue;
          const essai = (P, s) => {
            let L = 0;
            for (let i = 1; i < P.length; i++) {
              const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
              if (l < 4.6 || !bande(P[i - 1], P[i], 1.75, libreSous)) return;
              L += l;
            }
            if (P.length > 1) {
              if (ang(y, cap(P[0], P[1])) < A80 || ang(s.h, cap(P.at(-1), P.at(-2))) < A80) return;
              for (let i = 1; i < P.length - 1; i++)
                if (ang(cap(P[i], P[i - 1]), cap(P[i], P[i + 1])) < A80) return;
            }
            const k = c + L * 0.22 + P.length * 1.5;
            if (k < m) {
              m = k;
              best = { x, z, yaw: y, s: s.s, u: s.u, pts: P, L };
            }
          };
          if (s0) {
            essai([A], s0);
            continue;
          }
          for (const s of SL) {
            const d = Math.hypot(s.B[0] - A[0], s.B[1] - A[1]);
            if (c + d * 0.22 > m) continue;
            essai([A, s.B], s);
            for (let i = 0; i < 12; i++)
              for (const l of [6, 11, 18, 27]) {
                const t = (i * Math.PI) / 6;
                essai([A, [A[0] + Math.sin(t) * l, A[1] + Math.cos(t) * l], s.B], s);
              }
          }
        }
      }
      if (!best) {
        log.push([n, b.i, 'introuvable']);
        continue;
      }
      pris.add(best.s + '_' + best.u);
      rs.push(best);
      const T = [[best.x + Math.sin(best.yaw) * 2.5, best.z + Math.cos(best.yaw) * 2.5], ...best.pts];
      for (let i = 1; i < T.length; i++) {
        const [a, c] = [T[i - 1], T[i]],
          k = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]));
        for (let j = 0; j <= k; j++)
          occ.push([a[0] + ((c[0] - a[0]) * j) / k, a[1] + ((c[1] - a[1]) * j) / k, b.i, 1.9]);
      }
      out[n + ' ' + b.i] = {
        x: +best.x.toFixed(2),
        z: +best.z.toFixed(2),
        yaw: +best.yaw.toFixed(4),
        s: best.s,
        u: best.u,
        pts: best.pts.map((p) => p.map((v) => +v.toFixed(2))),
      };
      log.push([
        n,
        b.i,
        'écart ' + Math.hypot(best.x - b.x0, best.z - b.z0).toFixed(1),
        'couloir ' + best.L.toFixed(0),
        'note ' + m.toFixed(0),
      ]);
    }
    await att(1);
  }
  return { out, log };
};
