// Test du hall des Champs Libres : window.hall() — portes franchissables, murs étanches, caméra, voitures, piétons
window.hall = () => {
  const g = __g,
    K = g.K,
    C = g.city,
    S = C.salles[0],
    dans = (x, z) => {
      let d = false;
      const c = S.contour;
      for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
        const a = c[i],
          b = c[j];
        if (a[1] > z != b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) d = !d;
      }
      return d;
    },
    P = (u, v) => [348.2 + 0.9775 * u - 0.2111 * v, 723.9 - 0.2111 * u - 0.9775 * v],
    yaw = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]),
    portes = [
      [[381, 660], [383, 671]],
      [[451, 681.5], [441, 684.5]],
      [P(13.2, -5), P(13.2, 5)],
    ], // prettier-ignore
    o = { portes: [], sorties: 0, fuites: 0, camera: 0, bloque: 0, pas: 0, voitures: 0, cas: [] };
  while (g.G.talk) g.use();
  const marche = (a, b) => {
    g.tp(a[0], a[1]);
    for (let i = 0; i < 300; i++) {
      if (Math.hypot(b[0] - g.P.x, b[1] - g.P.z) < 1) return true;
      g.cam(yaw([g.P.x, g.P.z], b), 0.15);
      K.KeyW = 1;
      g.sim(0.033);
    }
    return false;
  };
  for (const [a, b] of portes) o.portes.push([marche(a, b), marche(b, a)]);
  // promenades au hasard, en courant et en sautant
  let graine = 5;
  const R = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const pres = (x, z) =>
    portes.some(([a, b]) => Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z) < 6);
  for (let r = 0; r < 45; r++) {
    let x, z;
    do [x, z] = P(R() * 105, R() * 48);
    while (!dans(x, z) || C.inBuilding(x, z) || C.push({ x, z }, 0.4));
    g.tp(x, z);
    const x0 = g.P.x,
      z0 = g.P.z;
    let loin = 0,
      dedans = true;
    for (let k = 0; k < 5; k++) {
      const y = R() * 6.3;
      K.ShiftLeft = 1;
      for (let i = 0; i < 40; i++) {
        K.KeyW = 1;
        K.Space = R() < 0.1;
        g.cam(y, R() * 1.6 - 0.45);
        g.sim(0.033);
        o.pas++;
        loin = Math.max(loin, Math.hypot(g.P.x - x0, g.P.z - z0));
        const ici = dans(g.P.x, g.P.z);
        if (dedans && !ici) pres(g.P.x, g.P.z) ? o.sorties++ : o.fuites++;
        if (ici && C.inBuilding(g.P.x, g.P.z)) o.fuites++;
        dedans = ici;
        const c = g.cv.position;
        if (
          ici &&
          (c.y > S.plafond(c.x, c.z) + 0.1 || (!dans(c.x, c.z) && !pres(c.x, c.z)) || C.inBuilding(c.x, c.z))
        ) {
          o.camera++;
          if (o.cas.length < 6) o.cas.push([g.P.x, g.P.z, c.x, c.y, c.z].map((v) => +v.toFixed(1)));
        }
      }
    }
    if (loin < 2) o.bloque++;
  }
  K.ShiftLeft = K.Space = K.KeyW = 0;
  // une voiture lancée vers chaque porte
  const c = g.cars[0],
    sv = [c.x, c.z, c.yaw];
  for (const [a, b] of portes)
    for (const e of [-1, -0.5, 0, 0.5, 1]) {
      const d = yaw(a, b);
      c.x = a[0] - Math.sin(d) * 3 + Math.cos(d) * e;
      c.z = a[1] - Math.cos(d) * 3 - Math.sin(d) * e;
      c.yaw = d;
      for (let i = 0; i < 70; i++) {
        c.vx = Math.sin(d) * 9;
        c.vz = Math.cos(d) * 9;
        c.x += c.vx * 0.033;
        c.z += c.vz * 0.033;
        g.collide(c);
      }
      if (dans(c.x, c.z)) o.voitures++;
    }
  [c.x, c.z, c.yaw] = sv;
  c.vx = c.vz = 0;
  return JSON.stringify(o);
};

// Vrai contrôle des chemins piétons : un marcheur suit-il chaque chemin sans traverser de mur ? window.chemins(x0, z0, x1, z1)
window.chemins = (x0, z0, x1, z1) => {
  const C = __g.city,
    noeuds = new Set(),
    out = {};
  let points = 0;
  for (let x = x0; x < x1; x += 5)
    for (let z = z0; z < z1; z += 5) {
      const n = C.nearest(C.ped, x, z);
      if (n && n.x > x0 && n.x < x1 && n.z > z0 && n.z < z1) noeuds.add(n);
    }
  for (const n of noeuds)
    for (const q of n.e) {
      const D = Math.hypot(q.t.x - n.x, q.t.z - n.z);
      for (let s = 0; s < D; s += 0.25) {
        points++;
        const x = n.x + ((q.t.x - n.x) * s) / D,
          z = n.z + ((q.t.z - n.z) * s) / D,
          o = { x, z };
        C.push(o, 0.3);
        // à moins de 12 cm d'un obstacle, le chemin le traverse
        if (Math.hypot(o.x - x, o.z - z) > 0.18 || C.inBuilding(x, z))
          out[Math.round(x / 2) * 2 + ',' + Math.round(z / 2) * 2] = 1;
      }
    }
  return JSON.stringify({ noeuds: noeuds.size, points, touches: Object.keys(out) });
};
