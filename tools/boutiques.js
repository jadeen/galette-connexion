// boutiques([noms]) : photographie la devanture des commerces cités, chacune vue depuis la rue (charger vues.js avant)
window.trouve = (nom) => {
  const c = __g.city;
  for (const [cle, l] of c.shopEdges) {
    const s = l.find((s) => s.nom == nom);
    if (!s) continue;
    const [x, z] = cle.split(',').map(Number);
    for (const e of c.bgrid.get(Math.floor(x / 40) * 10007 + Math.floor(z / 40)) || [])
      for (let i = 0; i < e.r.length; i++) {
        const a = e.r[i],
          b = e.r[(i + 1) % e.r.length];
        if (a.join() != cle) continue;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return {
          x: a[0] + ((b[0] - a[0]) * s.u) / L,
          z: a[1] + ((b[1] - a[1]) * s.u) / L,
          nx: (b[1] - a[1]) / L,
          nz: -(b[0] - a[0]) / L,
          s,
        };
      }
  }
};
window.boutiques = async (noms, recul = 9, biais = 0.45, h) => {
  const vues = [];
  for (const n of noms) {
    const t = trouve(n);
    if (!t) {
      console.warn('introuvable : ' + n);
      continue;
    }
    vues.push({
      x: t.x + t.nx * recul - t.nz * recul * biais,
      z: t.z + t.nz * recul + t.nx * recul * biais,
      px: t.x + t.nx * 3,
      pz: t.z + t.nz * 3,
      tx: t.x,
      tz: t.z,
      ty: 2.6,
      y: 2,
      h,
    });
  }
  for (const v of vues) await __g.city.attends(v.x, v.z);
  shot(vues);
  document.getElementById('shots').style.gridTemplateColumns = 'repeat(3,1fr)';
  return vues.length;
};
