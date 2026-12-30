// trajet(cle, sens) : monte dans la prochaine rame, roule jusqu'à la station suivante, descend
window.trajet = async (cle, dir, photos) => {
  const g = __g,
    M = g.metro,
    o = {},
    j = [];
  const S = await gare(cle);
  await att(120);
  g.sim(0.016);
  o.e = embarque(S, dir);
  if (!M.r) return o;
  if (photos) ph();
  const S0 = S.q,
    a0 = Math.atan2(S0.tx, S0.tz) + (dir < 0 ? Math.PI : 0);
  g.cam(a0, 0.05, 4);
  let v = 0,
    der = S0.i,
    mal = 0;
  const lim = M.r.L.T;
  o.t = passe(260, (i) => {
    const r = M.r;
    if (!r) return false;
    v = Math.max(v, r.vit);
    o.w = Math.max(o.w || 0, Math.abs(M.w) - lim.W / 2);
    if (Math.abs(M.w) > lim.W / 2 + 0.1 || Math.abs(M.a) > lim.Lc || !Number.isFinite(g.P.x)) mal++;
    if (photos && i == 400) ph();
    if (r.arr != der) {
      j.push([+(i / 20).toFixed(1), r.arr < 0 ? '→' : r.L.st[r.arr].n]);
      der = r.arr;
    }
    return !(r.arr >= 0 && r.arr != S0.i && r.o > 0.95);
  });
  o.j = j;
  o.kmh = Math.round(v * 3.6);
  o.mal = mal;
  const r = M.r;
  if (!r) {
    o.perdu = M.nom;
    return o;
  }
  const T = r.L.T,
    c = r.cote,
    x = r.L.axe(r.s);
  const u = T.Lc / 2;
  M.a = u + T.P[1];
  M.w = 0;
  g.cam(Math.atan2(x[2], x[3]) - (c * Math.PI) / 2, 0.15, 4);
  if (photos) ph();
  g.K.KeyW = 1;
  o.sort = passe(5, () => !M.st);
  passe(0.8);
  g.K.KeyW = 0;
  if (photos) ph();
  o.nom = M.nom;
  const L = M.st ? M.st.loc(g.P.x, g.P.z) : [];
  o.uv = L.map((v) => +v.toFixed(1));
  o.y = +g.P.y.toFixed(2);
  return o;
};
// ligne(n, dir, i0, i1) : enchaîne les trajets station par station et ne garde que les anomalies
window.ligne = async (n, dir, i0, i1) => {
  const g = __g,
    M = g.metro,
    L = M.toutes.filter((q) => q.l.n == n),
    bad = [];
  let ok = 0;
  for (let i = i0; i != i1; i += dir) {
    const q = L[i];
    M.r = null;
    M.st = null;
    g.hour(11.2);
    await g.va(q.x, q.z);
    await att(60);
    const r = await trajet(q.cle, dir, 0),
      but = L[i + dir].n.replace(/ - /g, '-');
    if (r.nom != but || r.mal || Math.abs(r.uv?.[1]) < 3) bad.push([q.cle, r]);
    else ok++;
  }
  return { ok, bad };
};
// marcheur(a, b) : escaliers dans les deux sens, puis marche au hasard ; compte ce qui sort de la station
window.marcheur = async (a, b) => {
  const g = __g,
    M = g.metro,
    K = g.K,
    bad = [];
  let ok = 0;
  for (const q of M.toutes.slice(a, b)) {
    if (q.air) await g.va(q.x, q.z);
    const S = await gare(q.cle),
      air = q.air,
      H = air ? -5.4 : 4.8,
      a0 = Math.atan2(q.tx, q.tz),
      vers = (u, v, t = 9) => {
        let f = 0;
        passe(t, () => {
          if (!M.st) return false;
          const [x, y] = S.loc(g.P.x, g.P.z);
          const du = u - x,
            dv = v - y;
          if (Math.hypot(du, dv) < 0.35) {
            f = 1;
            return false;
          }
          g.cam(a0 + Math.atan2(-dv, du), 0.15);
          K.KeyW = 1;
        });
        K.KeyW = 0;
        return f;
      },
      Y = () => g.P.y - q.y0;
    for (const c of S.cotes)
      for (const k of [1, -1]) {
        const v = c * (S.V - 1.15);
        if (air) {
          pose(S, k * 20, v, -5.4, 0);
          M.st = S;
        } else pose(S, k * 8.5, v, 4.8, 0);
        vers(k * (air ? 18.8 : 9.9), v);
        const r = vers(k * (air ? 9.2 : 19.4), v, k < 0 && !air ? 30 : 16);
        if (!r || Math.abs(Y()) > 0.1)
          bad.push([
            q.cle,
            'escalier',
            c,
            k,
            r,
            +Y().toFixed(1),
            S.loc(g.P.x, g.P.z).map((x) => +x.toFixed(1)),
          ]);
        else ok++;
        const r2 = vers(k * (air ? 19.4 : 8.6), v, k < 0 && air ? 30 : 16);
        if (!r2 || Math.abs(Y() - H) > 0.1)
          bad.push([
            q.cle,
            'retour',
            c,
            k,
            r2,
            +Y().toFixed(1),
            S.loc(g.P.x, g.P.z).map((x) => +x.toFixed(1)),
          ]);
        else ok++;
      }
    if (!air)
      for (let n = 0; n < 6; n++) {
        pose(S, (Math.random() * 2 - 1) * 24, S.cotes[n % S.cotes.length] * (S.E + 1.5), 0, 0);
        if (n > 3) pose(S, (Math.random() * 2 - 1) * 8, S.cotes[0] * (S.V - 1), 4.8, 0);
        let y = 0;
        passe(9, (i) => {
          if (i % 14 == 0) y = Math.random() * 6.28;
          g.cam(y, Math.random() - 0.3);
          K.KeyW = 1;
          K.ShiftLeft = 1;
          K.Space = i % 23 == 0;
          if (M.st !== S) return false;
          const [u, v] = S.loc(g.P.x, g.P.z);
          const sg = M.solSous(S, u, v, Y() + 0.05);
          if (
            sg === null ||
            Y() < sg - 0.08 ||
            Y() > sg + 2.6 ||
            !Number.isFinite(u) ||
            (Math.abs(v) < S.E - 0.1 && Math.abs(u) < 27 && Y() < 4)
          ) {
            bad.push([q.cle, 'fuite', +u.toFixed(1), +v.toFixed(1), +Y().toFixed(1)]);
            return false;
          }
          const c = g.cv.position,
            [cu, cv] = S.loc(c.x, c.z);
          const cy = c.y - q.y0,
            ds = Math.abs(cu) < 27.2 && Math.abs(cv) < S.V + 0.05 && cy > -0.1 && cy < S.HC + 0.1;
          if (!ds && !S.acces?.some((f) => f.vide(c.x, c.y - 0.1, c.z))) S.cam = (S.cam || 0) + 1;
        });
        for (const k in K) K[k] = 0;
        ok++;
      }
    if (S.cam) bad.push([q.cle, 'caméra', S.cam]);
  }
  return { ok, bad: bad.slice(0, 14), n: bad.length };
};
// corresp() : parcourir à pied chaque couloir de correspondance
window.corresp = async () => {
  const g = __g,
    M = g.metro,
    P = g.P,
    K = g.K,
    o = [];
  for (const q of M.toutes) {
    const S = await gare(q.cle),
      c = S.acces?.find((a) => a.vers);
    if (!c) continue;
    const T = M.station(c.vers),
      C = T.acces.find((a) => a.vers),
      pts = c.ronds.map((r) => r.o);
    if (!c.haut) pts.reverse();
    const but = [...pts, M.glo(c.vers, C.u, C.s * (T.V - 1.5))];
    pose(S, c.u, c.s * (S.V - 1.5), 4.8, 0);
    g.sim(0.033);
    let y = P.y,
      saut = 0,
      cam = 0,
      k0 = g.cv.position.clone(),
      ok = 1,
      cap = null;
    for (const p of but) {
      let f = 0;
      for (let i = 0; i < 700; i++) {
        const dx = p[0] - P.x,
          dz = p[1] - P.z;
        if (Math.hypot(dx, dz) < 0.5) {
          f = 1;
          break;
        }
        const t = Math.atan2(dx, dz);
        let e = t - (cap ?? t);
        e = Math.atan2(Math.sin(e), Math.cos(e));
        cap = (cap ?? t) + Math.max(-0.09, Math.min(0.09, e));
        g.cam(cap, 0.2);
        K.KeyW = Math.abs(e) < 1.2 ? 1 : 0;
        g.sim(0.033);
        saut = Math.max(saut, Math.abs(P.y - y));
        y = P.y;
        const k = g.cv.position.distanceTo(k0);
        if (i > 2) cam = Math.max(cam, k);
        k0.copy(g.cv.position);
      }
      if (!f) {
        ok = 0;
        break;
      }
    }
    K.KeyW = 0;
    o.push([
      q.cle,
      ok,
      M.st?.q.cle,
      +(P.y - c.vers.y0).toFixed(2),
      'saut',
      +saut.toFixed(2),
      'cam',
      +cam.toFixed(2),
    ]);
    await att(5);
  }
  return o;
};
