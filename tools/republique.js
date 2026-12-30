// Place de la République : traverse le passage et les galeries, erre sur la place, vérifie la caméra et les chemins des passants
window.repu = (n = 60) => {
  const g = __g,
    K = g.K,
    P = g.P,
    C = g.city,
    o = { trajets: [], murs: 0, camMur: 0, camHaut: 0, coince: [] };
  const ab = (x, z) => C.abris.find((a) => x > a[0] && x < a[2] && z > a[1] && z < a[3]),
    voit = () => {
      const c = g.cv.position,
        a = ab(c.x, c.z);
      if (C.inBuilding(P.x, P.z)) o.murs++;
      if (C.inBuilding(c.x, c.z) && c.y < 16) o.camMur++;
      if (a && c.y > a[4] + 0.02) o.camHaut++;
    };
  while (g.G.talk) g.use();
  const va = (pts) => {
    g.tp(...pts[0]);
    g.sim(0.016);
    let t = 0;
    for (const [x, z] of pts.slice(1)) {
      let k = 0;
      while (Math.hypot(x - P.x, z - P.z) > 0.8 && k < 900) {
        g.cam(Math.atan2(x - P.x, z - P.z), 0.25, 5);
        K.KeyW = 1;
        g.sim(0.033);
        k++;
        t += 0.033;
        voit();
      }
      if (k >= 900) {
        o.coince.push([x, z, +P.x.toFixed(1), +P.z.toFixed(1)]);
        break;
      }
    }
    K.KeyW = 0;
    return +t.toFixed(0);
  };
  o.trajets.push(
    va([
      [61, 176],
      [61, 200],
      [61, 214],
      [61, 186],
    ]),
    va([
      [15.5, 188],
      [15.5, 194.6],
      [50, 194.6],
      [45, 194.6],
      [44.8, 188],
    ]),
    va([
      [107, 188],
      [106.8, 194.6],
      [72, 194.6],
      [77.6, 194.6],
      [77.6, 188],
    ]),
  );
  let bl = 0;
  for (let i = 0; i < n; i++) {
    const x = -4 + Math.random() * 154,
      z = 122 + Math.random() * 66,
      q = C.free(x, z, 0.5);
    g.tp(q.x, q.z);
    let a = Math.random() * 6.28;
    const x0 = P.x,
      z0 = P.z;
    let d = 0;
    for (let k = 0; k < 120; k++) {
      if (k % 25 == 0) a += (Math.random() - 0.5) * 2;
      g.cam(a, 0.2, 4.5);
      K.KeyW = 1;
      K.ShiftLeft = k % 50 < 25;
      g.sim(0.033);
      d = Math.max(d, Math.hypot(P.x - x0, P.z - z0));
      voit();
    }
    if (d < 0.5) bl++;
  }
  K.KeyW = K.ShiftLeft = 0;
  o.bloques = bl;
  const pt = [];
  for (const [, l] of C.circ)
    for (const c of l) if (c[2] > 0.6 && c[0] > -10 && c[0] < 156 && c[1] > 118 && c[1] < 158) pt.push(c);
  let ch = 0;
  for (const r of C.D.roads) {
    if (!/footway|path|pedestrian|cycle/.test(r.k)) continue;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1],
        b = r.pts[i];
      for (const c of pt)
        if (C.sd(c[0], c[1], { ax: a[0], az: a[1], bx: b[0], bz: b[1] }) < c[2] + 0.35) {
          ch++;
          (o.surChemin ||= []).push([+c[0].toFixed(1), +c[1].toFixed(1)]);
        }
    }
  }
  o.bacs = pt.length;
  return JSON.stringify(o);
};
