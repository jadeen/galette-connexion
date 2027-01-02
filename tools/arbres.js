// Arbres de près, à mi-distance et au loin : await arbres(350, 560, 14), autour d'un point, à une heure donnée
window.arbres = async (px, pz, h = 14) => {
  const g = __g;
  await g.va(px, pz);
  const pos = [];
  g.P.m.parent.traverse((m) => {
    if (!m.userData.arbre || m.material != g.city.M.leaf0) return;
    for (let i = 0; i < m.count; i++) {
      const a = m.instanceMatrix.array,
        x = a[i * 16 + 12],
        z = a[i * 16 + 14];
      if (a[i * 16 + 13] >= 0) pos.push([Math.hypot(x - px, z - pz), x, z]);
    }
  });
  pos.sort((a, b) => a[0] - b[0]);
  const [, x, z] = pos[0],
    vue = (d, y, ty) => ({ px: x + 3, pz: z + 3, x: x + d, z: z + d * 0.6, y, tx: x, tz: z, ty, h });
  shot([
    vue(5, 2, 5),
    vue(-9, 7, 4),
    { ...vue(30, 12, 3), tx: x - 60, tz: z - 30 },
    { ...vue(60, 45, 0), tx: x - 200, tz: z - 100 },
  ]);
  const s = document.getElementById('shots').style;
  s.gridTemplateColumns = '1fr 1fr';
  return [x, z].map(Math.round).join();
};
