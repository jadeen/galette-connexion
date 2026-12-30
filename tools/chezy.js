// Test du boulevard de Chézy : window.chezy() — circulation fluide, canal infranchissable à pied, portails des murs
window.chezy = () => {
  const g = __g,
    C = g.city,
    K = g.K,
    o = { pas: 0, bloquees: 0, dansMur: 0, vues: 0, eau: 0, trajets: [] };
  while (g.G.talk) g.use();
  for (const [x, z] of [
    [-535, -240],
    [-560, -345],
    [-520, -470],
    [-370, -345],
  ]) {
    const f = C.free(x, z, 1);
    g.tp(f.x, f.z);
    for (let i = 0; i < 900; i++) {
      g.sim(0.033);
      o.pas++;
      for (const q of g.traffic) {
        const d = Math.hypot(q.c.x - g.P.x, q.c.z - g.P.z);
        if (d > 150) continue;
        if (i % 90 == 0) {
          o.vues++;
          if (q.wait > 8) o.bloquees++;
          if (C.inBuilding(q.c.x, q.c.z)) o.dansMur++;
        }
      }
    }
  }
  for (let r = 0; r < 30; r++) {
    const z = -260 - Math.random() * 330,
      s = C.D.roads
        .filter((r) => r.n == 'Boulevard de Chézy')
        .flatMap((r) => r.pts)
        .sort((a, b) => Math.abs(a[1] - z) - Math.abs(b[1] - z))[0],
      f = C.free(s[0] - 5, s[1], 0.5);
    g.tp(f.x, f.z);
    for (let i = 0; i < 150; i++) {
      g.cam(-Math.PI / 2 + (Math.random() - 0.5), 0.1);
      K.KeyW = 1;
      K.ShiftLeft = 1;
      g.sim(0.033);
      if (C.inWater(g.P.x, g.P.z)) o.eau++;
    }
  }
  K.KeyW = K.ShiftLeft = 0;
  for (const [a, b] of [
    [
      [-532, -130],
      [-440, -660],
    ],
    [
      [-400, -225],
      [-305, -560],
    ],
  ]) {
    const r = C.route(C.ped, ...a, ...b);
    let x = r[0][0],
      z = r[0][1],
      i = 1,
      n = 0;
    g.tp(x, z);
    while (i < r.length && n++ < 9000) {
      for (const c of g.cars) if (Math.hypot(c.x - g.P.x, c.z - g.P.z) < 9) c.x += 2000;
      const t = r[i],
        P = g.P;
      if (Math.hypot(t[0] - P.x, t[1] - P.z) < 1.2) {
        i++;
        continue;
      }
      g.cam(Math.atan2(t[0] - P.x, t[1] - P.z), 0.15);
      K.KeyW = 1;
      K.ShiftLeft = 1;
      g.sim(0.033);
    }
    K.KeyW = K.ShiftLeft = 0;
    o.trajets.push(i + '/' + r.length);
  }
  return JSON.stringify(o);
};
