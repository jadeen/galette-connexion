// gratteurs(vues) : la table du Piccante vue de la rue. Chaque vue : [action de Mickael, son temps, action de Gwen, son temps, recul, hauteur, angle, heure]
window.gratteurs = async (vues) => {
  const g = __g;
  await g.va(657.5, 460.5);
  for (let i = 0; i < 20; i++) g.sim(0.033);
  const { duo, decor } = g.gratteurs(),
    { x, z } = decor.position;
  shot(
    vues.map(([a, t, b, u, r = 1.9, y = 1.45, angle = -0.48, h = 11]) => ({
      px: 657.5,
      pz: 460.5,
      x: x + Math.sin(angle) * r,
      z: z + Math.cos(angle) * r,
      y,
      tx: x,
      tz: z,
      ty: 0.9,
      h,
      H: 760,
      fn: () => {
        // on part un peu avant l'instant voulu, pour que les bras aient le temps d'arriver
        Object.assign(duo[0], { a, t: t - 0.66 });
        Object.assign(duo[1], { a: b, t: u - 0.66 });
        for (let i = 0; i < 20; i++) g.sim(0.033);
      },
    })),
  );
  const s = document.getElementById('shots');
  s.style.gridTemplateColumns = 'minmax(0,1fr) minmax(0,1fr)';
  s.style.width = '82vw';
};
