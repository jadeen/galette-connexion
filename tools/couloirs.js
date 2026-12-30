// parcours(a, b) : entre à pied par chaque bouche, suit le couloir jusqu'à la salle, puis remonte ; mesure les à-coups du voyageur et de la caméra
window.parcours = async (a, b, dessin = 0) => {
  const g = __g,
    M = g.metro,
    K = g.K,
    P = g.P,
    bad = [],
    o = { ok: 0, saut: 0, cam: 0, gel: 0 };
  const px = new Uint8Array(4),
    gl = g.R.getContext();
  for (const q of M.bouches.slice(a, b)) {
    M.st = null;
    M.r = null;
    P.y = 0;
    P.velo = null;
    const nom = q.s.n + ' ' + q.i,
      yaw = q.pose.yaw,
      H = q.pose.x0 ? TR0() : 2.5;
    function TR0() {
      return 5;
    }
    await g.va(q.pose.x, q.pose.z);
    for (let i = 0; i < 120 && !q.g; i++) {
      M.tt = 0;
      g.sim(0.016);
      await att(10);
    }
    M.accesDe(q.s);
    const A = q.acc,
      f = A.formes[0],
      w = (l) => [f.o[0] + f.d[0] * l + (q.pose.x0 ? 0 : 0), f.o[1] + f.d[1] * l + (q.pose.x0 ? 0.3 : 0)],
      deb = w(A.fin + 2.2);
    g.tp(deb[0], deb[1], Math.atan2(-f.d[0], -f.d[1]));
    P.y = 0;
    P.v = 0;
    g.cam(P.yaw, 0.2, 4.5);
    M.tt = 0;
    for (let i = 0; i < 6; i++) g.sim(0.03);
    let y = P.y,
      c = g.cv.position.clone(),
      rate = 0;
    const va = (p, fin) => {
      let n = 0;
      for (let i = 0; i < 900; i++) {
        const dx = p[0] - P.x,
          dz = p[1] - P.z,
          d = Math.hypot(dx, dz);
        if (d < 0.45 || (fin && fin())) return 1;
        const t = Math.atan2(dx, dz);
        let e = t - (va.y ?? t);
        while (e > Math.PI) e -= 2 * Math.PI;
        while (e < -Math.PI) e += 2 * Math.PI;
        va.y = (va.y ?? t) + Math.max(-0.09, Math.min(0.09, e));
        g.cam(va.y, 0.2);
        K.KeyW = Math.abs(e) < 1.2 ? 1 : 0;
        const t0 = performance.now();
        g.sim(0.033);
        if (dessin && i % dessin == 0) {
          g.draw();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          o.gel = Math.max(o.gel, performance.now() - t0);
        }
        o.saut = Math.max(o.saut, Math.abs(P.y - y));
        y = P.y;
        const k = g.cv.position.distanceTo(c);
        if (k > 1.4) rate++;
        o.cam = Math.max(o.cam, k);
        c.copy(g.cv.position);
      }
      return 0;
    };
    va.y = P.yaw;
    const R = A.chemin;
    let ok = 1;
    for (let i = 0; i < R.length; i++)
      if (!va(R[i])) {
        bad.push(
          [nom, 'descente', i, P.x - R[i][0], P.z - R[i][1], P.y, !!M.st].map((v) =>
            typeof v == 'number' ? +v.toFixed(1) : v,
          ),
        );
        ok = 0;
        break;
      }
    if (ok && (!M.st || (Math.abs(P.y + 4.47) > 0.15 && !0))) {
      bad.push([nom, 'niveau', +P.y.toFixed(2), !!M.st]);
      ok = 0;
    }
    if (ok) {
      for (let i = R.length - 2; i >= 0; i--)
        if (!va(R[i])) {
          bad.push([nom, 'montée', i, +P.y.toFixed(1)]);
          ok = 0;
          break;
        }
      if (ok && !(va(w(A.fin + 2)) && !M.st && P.y < 0.05)) {
        bad.push([nom, 'dehors', !!M.st, +P.y.toFixed(1)]);
        ok = 0;
      }
    }
    K.KeyW = 0;
    if (rate) bad.push([nom, 'caméra', rate]);
    if (ok) o.ok++;
  }
  for (const k of ['saut', 'cam', 'gel']) o[k] = +o[k].toFixed(2);
  return { ...o, bad };
};
// gel(i) : temps de calcul de chaque image, de la rue (60 m avant la bouche) jusqu'au quai ; à lancer sur une page fraîche
window.gel = async (i) => {
  const g = __g,
    M = g.metro,
    K = g.K,
    P = g.P,
    q = M.bouches[i],
    gl = g.R.getContext(),
    px = new Uint8Array(4),
    T = [];
  M.st = null;
  M.r = null;
  P.y = 0;
  const s = Math.sin(q.pose.yaw),
    c = Math.cos(q.pose.yaw);
  await g.va(q.pose.x + s * 60, q.pose.z + c * 60);
  for (let k = 0; k < 60; k++) {
    g.sim(0.016);
    g.draw();
    await att(8);
  }
  const im = async (ou) => {
    const t = performance.now();
    g.sim(0.033);
    const a = performance.now();
    g.draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    T.push([performance.now() - t, a - t, ou + (M.st ? ' dedans' : ' dehors'), +P.y.toFixed(1), T.length]);
    await att(1);
  };
  for (let d = 60; d > 6; d -= 0.5) {
    g.tp(q.pose.x + s * d, q.pose.z + c * d, q.pose.yaw + Math.PI);
    P.y = 0;
    g.cam(P.yaw, 0.2, 4.5);
    await im('approche');
  }
  M.accesDe(q.s);
  const R = [...q.acc.chemin, M.glo(q.s, 0, 0)];
  let cy = P.yaw;
  for (const p of R.slice(0, -1))
    for (let k = 0; k < 500; k++) {
      const dx = p[0] - P.x,
        dz = p[1] - P.z;
      if (Math.hypot(dx, dz) < 0.5) break;
      let e = Math.atan2(dx, dz) - cy;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      cy += Math.max(-0.09, Math.min(0.09, e));
      g.cam(cy, 0.2);
      K.KeyW = Math.abs(e) < 1.2 ? 1 : 0;
      await im('marche');
    }
  K.KeyW = 0;
  const m = T.map((t) => t[0]).sort((a, b) => a - b),
    r = (t) => [+t[0].toFixed(0), 'dont calcul ' + t[1].toFixed(0), ...t.slice(2)];
  return {
    bouche: q.s.n,
    images: T.length,
    dedans: !!M.st,
    mediane: +m[m.length >> 1].toFixed(1),
    p99: +m[(m.length * 0.99) | 0].toFixed(1),
    pires: [...T]
      .sort((a, b) => b[0] - a[0])
      .slice(0, 6)
      .map(r),
  };
};
