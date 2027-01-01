// Coût d'affichage de chaque partie : window.cout(px, pz, tx, tz, { nom: (mesh, matiere) => vrai ou faux })
// Éteint chaque partie à tour de rôle, en alternant avec l'image complète. Donne des millisecondes économisées.
window.cout = (px, pz, tx, tz, parties, tours = 7) => {
  const g = __g,
    gl = g.R.getContext(),
    px4 = new Uint8Array(4),
    noms = new Map(Object.entries(g.city.M).map(([k, v]) => [v, k]));
  g.R.setPixelRatio(1);
  g.R.setSize(1920, 1080, false);
  g.cv.aspect = 16 / 9;
  g.hour(12);
  g.tp(px, pz);
  g.sim(0.016);
  g.cv.position.set(px, 2.5, pz);
  g.cv.lookAt(tx, 4, tz);
  g.cv.updateMatrixWorld();
  const image = () => {
      g.R.shadowMap.needsUpdate = true;
      const t = performance.now();
      g.draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4);
      return performance.now() - t;
    },
    objets = [],
    mediane = (l) => l.sort((a, b) => a - b)[l.length >> 1],
    o = {};
  g.P.m.parent.traverse((m) => m.isMesh && m.visible && objets.push(m));
  for (let i = 0; i < 8; i++) image();
  for (const nom in parties) {
    const L = objets.filter((m) => parties[nom](m, noms.get(m.material) || '')),
      avec = [],
      sans = [];
    for (let k = 0; k < tours; k++) {
      avec.push(image(), image());
      L.forEach((m) => (m.visible = false));
      sans.push(image(), image());
      L.forEach((m) => (m.visible = true));
    }
    o[nom] = [+(mediane(avec) - mediane(sans)).toFixed(1), +mediane(avec).toFixed(1), L.length];
  }
  return JSON.stringify(o);
};

// Durée médiane d'une image, et nombre de triangles et d'appels, ombres comprises : window.duree([[px, pz, tx, tz], …])
window.duree = (vues, n = 41) =>
  JSON.stringify(
    vues.map(([a, b, c, d]) => {
      const t = JSON.parse(window.cout(a, b, c, d, { rien: () => false }, n >> 2)).rien[1],
        I = __g.R.info;
      I.autoReset = false;
      I.reset();
      __g.R.shadowMap.needsUpdate = true;
      __g.draw();
      const r = [t, Math.round(I.render.triangles / 1000), I.render.calls];
      I.autoReset = true;
      return r;
    }),
  );

// Milliers de triangles dessinés et appels, matière par matière, ombres comprises : window.matieres([px, pz, tx, tz])
window.matieres = ([a, b, c, d]) => {
  window.cout(a, b, c, d, {}, 1);
  const g = __g,
    I = g.R.info,
    noms = new Map(Object.entries(g.city.M).map(([k, v]) => [v, k.replace('int_', '')])),
    groupes = {},
    compte = () => {
      I.autoReset = false;
      I.reset();
      g.R.shadowMap.needsUpdate = true;
      g.draw();
      I.autoReset = true;
      return [I.render.triangles, I.render.calls];
    },
    o = {};
  g.P.m.parent.traverse((m) => {
    if (!m.isMesh || !m.visible) return;
    const t = (m.geometry.index?.count || m.geometry.attributes.position.count) / 3,
      nom = m.isSkinnedMesh
        ? 'gens'
        : m.userData.arbre
          ? 'arbres'
          : noms.get(m.material) || (m.isInstancedMesh ? 'objets ' + t : 'divers');
    (groupes[nom] ||= []).push(m);
  });
  const tout = compte();
  for (const nom in groupes) {
    groupes[nom].forEach((m) => (m.visible = false));
    const r = compte();
    groupes[nom].forEach((m) => (m.visible = true));
    o[nom] = [Math.round((tout[0] - r[0]) / 1000), tout[1] - r[1]];
  }
  return o;
};
