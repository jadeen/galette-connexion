// fosses(n) : marche, course et sauts au hasard autour et dans les deux tranchées de République ; choc(n) : voitures lancées contre les garde-corps
window.fosses = async (n = 40, graine = 1) => {
  const g = __g,
    K = g.K,
    P = g.P,
    M = g.metro,
    o = { essais: 0, dessous: 0, camera: 0, saut: 0, entrees: 0, sorties: 0, bad: [] };
  let s = graine;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    F = [
      [31.5, 178.7, 46, 187.1, 1],
      [76.2, 178.7, 90.7, 187.1, -1],
    ],
    dans = (x, z, m = 0) => F.some((f) => x > f[0] - m && x < f[2] + m && z > f[1] - m && z < f[3] + m);
  M.st = null;
  M.r = null;
  P.y = 0;
  await g.va(61, 172);
  g.tp(61, 172, 0);
  for (let i = 0; i < 60; i++) {
    M.tt = 0;
    g.sim(0.016);
    if (i % 6 == 0) await att(12);
  }
  for (let k = 0; k < n; k++) {
    M.st = null;
    M.r = null;
    P.y = 0;
    P.vy = 0;
    const f = F[k % 2],
      b = f[4] > 0 ? f[0] - 3 : f[2] + 3;
    g.tp(k % 3 ? b : f[0] + R() * 14, k % 3 ? f[1] + 1 + R() * 7 : 176.5, 0);
    let y = P.y,
      a = (f[4] * Math.PI) / 2,
      st = null,
      vol = 0;
    for (let i = 0; i < 260; i++) {
      if (i % 16 == 0) a = R() < 0.45 ? (f[4] * Math.PI) / 2 : R() * 6.283;
      g.cam(a, R() * 0.5);
      K.KeyW = 1;
      K.ShiftLeft = i % 50 < 25;
      K.Space = i % 23 == 0;
      g.sim(0.033);
      if (M.st != st) {
        M.st ? o.entrees++ : o.sorties++;
        st = M.st;
        y = P.y;
        continue;
      }
      if (!st) {
        if (P.y < -0.02) o.dessous++;
        if (Math.abs(P.y - y) > 0.62) o.saut = Math.max(o.saut, +Math.abs(P.y - y).toFixed(2));
        const c = g.cv.position;
        if (c.y < 0.1 && !dans(c.x, c.z, 0.1)) o.camera++;
      } else {
        const [u, v] = st.loc(P.x, P.z);
        const y0 = st.q.y0,
          sg = M.solSous(st, u, v, P.y - y0 + 0.05);
        if (sg === null || P.y < y0 + sg - 0.08)
          o.bad.push(['station', +u.toFixed(1), +v.toFixed(1), +P.y.toFixed(1)]);
      }
      y = P.y;
      if (!Number.isFinite(P.x + P.y + P.z)) {
        o.bad.push('NaN');
        break;
      }
    }
    for (const q in K) K[q] = 0;
    o.essais++;
    if (k % 8 == 0) await att(1);
  }
  M.st = null;
  P.y = 0;
  g.tp(61, 172, 0);
  o.bad = o.bad.slice(0, 6);
  return o;
};
window.choc = (n = 12) => {
  const g = __g,
    K = g.K;
  g.metro.st = null;
  const o = { essais: 0, tombees: 0 },
    c = g.cars.find((c) => c != g.car);
  for (let k = 0; k < n; k++) {
    const e = k % 2,
      a = k * 0.7;
    c.x = 61 + (e ? -1 : 1) * 0;
    c.z = 171;
    c.v = c.vx = c.vz = 0;
    g.P.x = c.x;
    g.P.z = c.z + 1;
    if (!g.car) g.enter(c);
    const X = e ? 38 : 84,
      Z = 182.9,
      d = k % 4 < 2 ? 0 : 1,
      x = d ? (e ? 23 : 99) : X + Math.sin(a) * 4,
      z = d ? 183 : 172.5;
    g.tp(x, z, Math.atan2(X - x, Z - z));
    g.car.v = 0;
    for (let i = 0; i < 120; i++) {
      K.KeyW = 1;
      g.sim(0.033);
      const q = g.car;
      if (!q) break;
      if (
        (q.x > 32 && q.x < 45.5 && q.z > 179.2 && q.z < 186.6) ||
        (q.x > 76.7 && q.x < 90.2 && q.z > 179.2 && q.z < 186.6)
      ) {
        o.tombees++;
        break;
      }
    }
    K.KeyW = 0;
    o.essais++;
  }
  g.leave();
  return o;
};
