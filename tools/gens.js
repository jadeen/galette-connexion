// Galerie de personnages : await gens([numéros de look], { h: heure, emo: émotion, pres: 1 pour les visages seuls })
window.gens = async (
  numeros = [0, 1, 2, 3, 4, 6, 9, 13],
  { h = 14, emo = null, pres = 0, angle = 0.35 } = {},
) => {
  const g = __g,
    [X, Z] = [40, -5]; // place de la Mairie
  await g.va(X, Z + 14);
  (window.__gens || []).forEach((p) => p.m.removeFromParent());
  const pers = numeros.map((n, i) => {
    const look = typeof n == 'number' ? g.randomLook(n) : n,
      p = new g.P.constructor(look, g.P.m.parent);
    Object.assign(p, { x: X + (i - (numeros.length - 1) / 2) * 1.05, z: Z, yaw: 0 });
    if (emo) p.sent(emo, 99);
    p.cl = 9;
    for (let k = 0; k < 60; k++) p.pose(0.033);
    p.cl = 9;
    p.net(1);
    return p;
  });
  window.__gens = pers;
  const vues = [];
  const cadre = (a, b, recul, y, ty) => {
    const x = X + ((a + b) / 2 - (numeros.length - 1) / 2) * 1.05;
    vues.push({
      px: X,
      pz: Z + 14,
      x: x + Math.sin(angle) * recul,
      z: Z + Math.cos(angle) * recul,
      y,
      tx: x,
      tz: Z,
      ty,
      h,
      fn: () => pers.forEach((p) => (p.net(1), (p.m.visible = true))),
    });
  };
  const m = numeros.length;
  if (!pres) {
    cadre(0, m / 2 - 1, 3.6, 1.3, 0.75);
    cadre(m / 2, m - 1, 3.6, 1.3, 0.75);
  }
  // un portrait par personne, seule dans l'image
  for (let i = 0; i < m; i++) {
    const p = pers[i],
      T = (p.o.scale || 1) * (pres > 1 ? 1.36 : pres ? 1.1 : 0.85);
    cadre(i, i, pres ? 0.95 / pres : 1.7, T + 0.1 / (pres || 1), T);
    vues.at(-1).fn = () => pers.forEach((q) => (q.net(1), (q.m.visible = q == p)));
  }
  shot(vues);
  document.getElementById('shots').style.gridTemplateColumns = pres ? '1fr 1fr 1fr' : '1fr 1fr';
  const t = (k) => pers.map((p) => p.m.geometry.index.count / 3);
  return t().join();
};
