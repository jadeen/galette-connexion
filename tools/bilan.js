// Qui pèse quoi dans l'image courante : bilan() — milliers de triangles et appels, ombres comprises
window.bilan = () => {
  const g = __g,
    I = g.R.info,
    out = {};
  I.autoReset = false;
  const sc = g.P.m.parent,
    m = () => {
      g.R.shadowMap.needsUpdate = true;
      I.reset();
      g.draw();
      return [I.render.triangles, I.render.calls];
    },
    all = m(),
    L = [];
  sc.traverse((o) => o.isMesh && L.push(o));
  const nm = new Map(Object.entries(g.city.M).map(([k, v]) => [v, k])),
    rel = new Set([...g.city.relief.mods.values()].flatMap((q) => q.v.map((w) => w.q).filter(Boolean))),
    by = {};
  for (const o of L)
    (by[
      rel.has(o)
        ? 'relief'
        : o.isSkinnedMesh
          ? 'gens'
          : o.userData.arbre
            ? 'arbres'
            : o.isInstancedMesh
              ? 'objets ' + (((o.geometry.index?.count || o.geometry.attributes.position.count) / 3) | 0)
              : o.parent == g.city.group
                ? nm.get(o.material) || '?'
                : 'divers'
    ] ||= []).push(o);
  for (const k in by) {
    const v = by[k].map((o) => o.layers.mask);
    by[k].forEach((o) => (o.layers.mask = 0));
    const r = m();
    by[k].forEach((o, i) => (o.layers.mask = v[i]));
    const d = [((all[0] - r[0]) / 1e3) | 0, all[1] - r[1]];
    if (d[0] > 14 || d[1] > 14) out[k] = d;
  }
  I.autoReset = true;
  return JSON.stringify({ all, ...out });
};
