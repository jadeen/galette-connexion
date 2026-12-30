// Essais du métro : ph() photographie l'écran de jeu, gare(n) descend dans une station, toutes() construit les 30 stations
window.att = (ms) => new Promise((r) => setTimeout(r, ms));
window.vide = () => document.getElementById('shots')?.remove();
window.ph = (cols = 2) => {
  let d = document.getElementById('shots');
  if (!d) {
    d = document.createElement('div');
    d.id = 'shots';
    d.style.cssText =
      'position:fixed;inset:0;z-index:99;background:#222;display:grid;gap:4px;align-content:start';
    document.body.append(d);
  }
  d.style.gridTemplateColumns = `repeat(${cols},1fr)`;
  const g = __g;
  g.R.setPixelRatio(1);
  g.R.setSize(900, 560, false);
  g.cv.aspect = 900 / 560;
  g.sim(0.016);
  g.cv.aspect = 900 / 560;
  g.cv.updateProjectionMatrix();
  g.draw();
  const i = new Image();
  i.src = g.R.domElement.toDataURL('image/jpeg', 0.9);
  i.style.width = '100%';
  d.append(i);
};
window.pose = (S, u, v, y, yaw) => {
  const M = __g.metro,
    P = __g.P,
    [x, z] = S.glo(u, v);
  M.st = S;
  M.r = null;
  P.x = x;
  P.z = z;
  P.y = S.q.y0 + y;
  P.vy = 0;
  P.sol = 1;
  const a = Math.atan2(S.q.tx, S.q.tz) + yaw;
  __g.cam(a, 0.18, 4.5);
  P.yaw = a;
  M.salue = S;
};
window.gare = async (cle) => {
  const M = __g.metro,
    L = cle.split(' ')[0],
    q = M.toutes.find((q) => q.cle == cle),
    S = M.station(q);
  M.r = null;
  pose(S, 0, S.cotes[0] * (S.E + 2), 0, 0);
  M.peuple();
  return S;
};
// avance le jeu de t secondes, horloge comprise ; f(i) à chaque pas
window.passe = (t, f) => {
  const g = __g;
  for (let i = 0; i < t * 20; i++) {
    g.heure.dec += 0.05;
    if (i % 10 == 0) g.star.passe = 0;
    g.sim(0.05);
    if (f && f(i) === false) return i / 20;
  }
  return t;
};
// attend une rame au quai puis monte à bord en marchant ; dir = sens (+1 / -1)
window.embarque = (S, dir) => {
  const g = __g,
    M = g.metro;
  let r = null;
  const c = S.cotes.includes(dir) ? dir : 1;
  g.cam(0, 0.2, 4.5);
  const t = passe(1300, () => {
    r = M.rames.find(
      (r) => r.L == S.q.l && r.arr == S.q.i && r.dir == dir && r.o > 0.9 && !r.fin && r.vit < 0.2,
    );
    return r ? false : ((g.heure.dec += 0.45), (g.star.passe = 0), undefined);
  });
  if (!r) return 'pas de rame';
  const u = S.P.reduce((a, b) => (Math.abs(b - 10) < Math.abs(a - 10) ? b : a));
  window.pose(S, u, c * (S.E + 1.4), 0, (c * Math.PI) / 2);
  g.K.KeyW = 1;
  const t2 = passe(3, () => !M.r);
  g.K.KeyW = 0;
  return { t, t2, aBord: !!M.r };
};
// attend le menu, puis lance la partie
window.lance = async () => {
  for (let i = 0; i < 300 && (!window.__g?.star.R || document.getElementById('menu').hidden); i++)
    await att(100);
  const t = Math.round(performance.now());
  await pret();
  return t;
};
// planche de toutes les stations d'une ligne : quai vu du bout ; k = 1 pour la salle des billets
window.planche = async (n, k = 0) => {
  const g = __g,
    M = g.metro;
  vide();
  const o = [];
  for (const q of M.toutes.filter((q) => q.l.n == n)) {
    if (q.air) await g.va(q.x, q.z);
    const S = await gare(q.cle),
      c = 1;
    const t = performance.now();
    if (k && !q.air) pose(S, 8.6, c * 2, 4.8, Math.PI * 0.8);
    else pose(S, q.air ? -25 : -25.6, c * (S.E + 1.7), 0, -0.12);
    for (let i = 0; i < 4; i++) {
      g.sim(0.05);
    }
    ph(4);
    o.push([q.n, S.sorties.length, S.box.length]);
  }
  return o;
};
