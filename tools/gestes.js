// Planche d'animation : await gestes([{ look, v, mode, emo, geste, vise }], { n: images, pas: secondes entre deux, angle, recul, visage })
// Une ligne par réglage, une colonne par instant : on juge ainsi un mouvement sans le voir bouger.
window.gestes = async (
  lignes,
  { n = 6, pas = 0.12, angle = 1.57, recul = 3, visage = 0, avant = 2 } = {},
) => {
  const g = __g,
    [X, Z] = [40, -5];
  await g.va(X, Z + 14);
  (window.__gens || []).forEach((p) => p.m.removeFromParent());
  window.__gens = [];
  const images = [];
  g.hour(14);
  for (const l of lignes) {
    const look = { ...g.randomLook(l.look ?? 0), ...l.o },
      p = new g.P.constructor(look, g.P.m.parent);
    window.__gens.forEach((q) => (q.m.visible = false));
    window.__gens.push(p);
    Object.assign(p, { x: X, z: Z, yaw: 0, v: l.v || 0, mode: l.mode || 'walk', vise: l.vise || null });
    p.t = 3;
    p.ph = 0;
    p.cl = 99;
    if (l.emo || l.geste) p.sent(l.emo || null, 99, l.geste || null);
    for (let t = 0; t < avant; t += 1 / 60) p.pose(1 / 60);
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < pas; t += 1 / 60) p.pose(1 / 60);
      p.net(1);
      const T = (look.scale || 1) * (visage ? 1.36 : 0.85);
      shot([
        {
          px: X,
          pz: Z + 14,
          x: X + Math.sin(angle) * (visage ? 0.75 : recul),
          z: Z + Math.cos(angle) * (visage ? 0.75 : recul),
          y: T + 0.1,
          tx: X,
          tz: Z,
          ty: T,
          H: 1100,
          fn: () => p.net(1),
        },
      ]);
      images.push(document.getElementById('shots').firstChild.src);
    }
  }
  const s = document.getElementById('shots');
  s.innerHTML = '';
  s.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
  for (const u of images) {
    const i = new Image();
    i.src = u;
    i.style.cssText = 'width:100%;aspect-ratio:.72;object-fit:cover';
    s.append(i);
  }
  return images.length;
};

// Mesure la marche : await glisse([vitesses]) donne, pour chacune, de combien le pied d'appui glisse par pas (cm)
// et de combien il s'enfonce ou flotte (cm). Un pied est « en appui » quand il est le plus bas des deux.
window.glisse = (vitesses = [0.8, 1.3, 2, 3.5, 5.5], look = 0) => {
  const g = __g;
  return vitesses.map((v) => {
    const p = new g.P.constructor({ ...g.randomLook(look), dem: 'normale', scale: 1 }, g.P.m.parent);
    Object.assign(p, { x: 40, z: -5, yaw: 0, v, mode: 'walk' });
    let bruit = 0,
      temps = 0,
      bas = 9,
      haut = -9,
      avant = null;
    const pied = new p.m.position.constructor();
    for (let i = 0; i < 300; i++) {
      p.z += v / 60;
      p.pose(1 / 60);
      if (i < 60) continue;
      p.net(1);
      p.m.updateMatrixWorld(true);
      const ys = [9, 12].map((n) => {
        pied.setFromMatrixPosition(p.b[n].matrixWorld);
        return { n, y: pied.y - p.m.position.y, z: pied.z };
      });
      const a = ys[0].y < ys[1].y ? ys[0] : ys[1];
      if (avant && avant.n == a.n) {
        bruit += Math.abs(a.z - avant.z);
        temps++;
      }
      bas = Math.min(bas, a.y);
      haut = Math.max(haut, a.y);
      avant = a;
    }
    p.m.removeFromParent();
    return {
      v,
      glissement: +((100 * bruit) / (temps / 60) / 100 / v).toFixed(2),
      bas: +(bas * 100).toFixed(1),
      haut: +(haut * 100).toFixed(1),
    };
  });
};
