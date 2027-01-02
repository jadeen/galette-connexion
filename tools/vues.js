// Essais en silence : à charger avant de cliquer sur Jouer. Le jeu lui-même garde son son.
if (!window.__muet) {
  window.__muet = 1;
  const C = window.AudioContext || window.webkitAudioContext;
  window.AudioContext = window.webkitAudioContext = class extends C {
    get destination() {
      return (this._m ||= (() => {
        const g = this.createGain();
        g.gain.value = 0;
        g.connect(super.destination);
        return g;
      })());
    }
  };
  if (window.speechSynthesis) speechSynthesis.speak = () => {};
}
// Prises de vue côte à côte, même fenêtre cachée : shot([{x,z,tx,tz,y,ty,h}]) ; perso : vue derrière le joueur
window.shot = (views) => {
  const g = __g;
  let d = document.getElementById('shots');
  if (!d) {
    d = document.createElement('div');
    d.id = 'shots';
    d.style.cssText =
      'position:fixed;inset:0;z-index:99;background:#222;display:grid;gap:4px;align-content:start';
    document.body.append(d);
  }
  d.innerHTML = '';
  for (const v of views) {
    if (v.h !== undefined) g.hour(v.h);
    g.tp(v.px ?? v.x, v.pz ?? v.z);
    g.sim(0.016);
    if (v.fn) v.fn(g);
    const W = 1100,
      H = v.H || 560;
    g.R.setPixelRatio(1);
    g.R.setSize(W, H, false);
    g.cv.aspect = W / H;
    g.cv.updateProjectionMatrix();
    g.cv.position.set(v.x, v.y || 2.2, v.z);
    g.cv.lookAt(v.tx, v.ty ?? 4, v.tz);
    g.cv.updateMatrixWorld();
    g.draw();
    const i = new Image();
    i.src = g.R.domElement.toDataURL('image/jpeg', 0.9);
    i.style.width = '100%';
    d.append(i);
  }
};
// Prépare la page : lance la partie, charge les tests, passe l'introduction ; rue(x,z,k) vise la rue la plus proche
window.pret = async () => {
  // une partie neuve à chaque essai ; ouvrir le jeu sur 127.0.0.1 pour ne pas toucher à la sauvegarde de localhost
  localStorage.removeItem('galettePartie');
  document.getElementById('play').click();
  for (const f of ['auto', 'fuzz', 'halles', 'chezy', 'voyage'])
    await new Promise((r) => {
      const s = document.createElement('script');
      s.src = '/tools/' + f + '.js';
      s.onload = r;
      document.head.append(s);
    });
  await new Promise((r) => setTimeout(r, 1500));
  while (__g.G.talk) __g.use();
  const C = (window.C = __g.city);
  window.rue = (x, z, k = 0, o = {}) => {
    const n = C.nearest(C.ped, x, z),
      es = [...n.e].sort((a, b) => b.l - a.l),
      t = es[k % es.length].t,
      l = Math.hypot(t.x - n.x, t.z - n.z);
    return {
      x: n.x,
      z: n.z,
      tx: n.x + ((t.x - n.x) / l) * 20,
      tz: n.z + ((t.z - n.z) / l) * 20,
      y: 1.8,
      ty: 5,
      ...o,
    };
  };
};
// Vue du jeu telle qu'à l'écran (caméra du jeu), après n pas
window.jeu = (list) => {
  const g = __g;
  let d = document.getElementById('shots');
  if (!d) {
    d = document.createElement('div');
    d.id = 'shots';
    d.style.cssText =
      'position:fixed;inset:0;z-index:99;background:#222;display:grid;gap:4px;align-content:start';
    document.body.append(d);
  }
  d.innerHTML = '';
  for (const f of list) {
    f(g);
    for (let i = 0; i < 45; i++) g.sim(0.033);
    g.R.setPixelRatio(1);
    g.R.setSize(1100, 560, false);
    g.cv.aspect = 1100 / 560;
    g.cv.updateProjectionMatrix();
    g.cv.updateMatrixWorld();
    g.draw();
    const i = new Image();
    i.src = g.R.domElement.toDataURL('image/jpeg', 0.9);
    i.style.width = '100%';
    d.append(i);
  }
};
// Temps d'une image en 1920 x 1080, en attendant la carte graphique
window.perf = (pts) => {
  const g = __g,
    gl = g.R.getContext(),
    px = new Uint8Array(4),
    o = [];
  g.R.setPixelRatio(1);
  g.R.setSize(1920, 1080, false);
  g.cv.aspect = 16 / 9;
  for (const p of pts) {
    g.hour(p.h || 12);
    g.tp(p.x, p.z);
    g.sim(0.016);
    g.cv.position.set(p.x, 2.5, p.z);
    g.cv.lookAt(p.tx, 4, p.tz);
    g.cv.updateMatrixWorld();
    g.R.info.autoReset = false;
    const ts = [];
    for (let i = 0; i < 24; i++) {
      g.R.info.reset();
      const t = performance.now();
      g.draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      ts.push(performance.now() - t);
    }
    ts.sort((a, b) => a - b);
    o.push({ ms: +ts[12].toFixed(1), calls: g.R.info.render.calls, tris: g.R.info.render.triangles });
  }
  g.R.info.autoReset = true;
  return JSON.stringify(o);
};

// Galerie de personnages : galerie([[{o,emo,geste,mode,v,yaw}, …], …], {d,y,fov,pas}) — une image par rangée, place de la Mairie
window.galerie = (rangs, { d = 5, y = 1, ty = 0.8, fov = 30, pas = 0.9, t = 2.2, h = 11, H = 560 } = {}) => {
  const g = __g,
    Pe = g.P.constructor,
    sc = g.P.m.parent;
  g.hour(h);
  g.tp(40, 14);
  g.sim(0.016);
  let k = document.getElementById('shots');
  if (!k) {
    k = document.createElement('div');
    k.id = 'shots';
    k.style.cssText =
      'position:fixed;inset:0;z-index:99;background:#222;display:grid;gap:4px;align-content:start';
    document.body.append(k);
  }
  k.innerHTML = '';
  for (const r of rangs) {
    const l = r.map((q, i) => {
      const p = new Pe(q.o, sc);
      Object.assign(p, {
        x: 40 + (i - (r.length - 1) / 2) * pas,
        z: 0,
        yaw: q.yaw || 0,
        mode: q.mode || 'walk',
        v: q.v || 0,
        ph: q.ph ?? p.ph,
      });
      if (q.emo) p.sent(q.emo, 99, q.geste);
      p.cl = 99;
      p.net(0);
      for (let j = 0; j < t / 0.033; j++) p.pose(0.033);
      return p;
    });
    g.sim(0.016);
    g.R.setPixelRatio(1);
    g.R.setSize(1100, H, false);
    g.cv.aspect = 1100 / H;
    g.cv.fov = fov;
    g.cv.position.set(40, y, d);
    g.cv.lookAt(40, ty, 0);
    g.cv.updateProjectionMatrix();
    g.cv.updateMatrixWorld();
    g.draw();
    const i = new Image();
    i.src = g.R.domElement.toDataURL('image/jpeg', 0.92);
    i.style.width = '100%';
    k.append(i);
    l.forEach((p) => {
      sc.remove(p.m);
      p.m.skeleton.dispose();
    });
  }
};

// Poids d'une image en jeu, par niveau : poids([0,1,2],[[x,z,yaw],…]) — triangles, appels et millisecondes à la définition choisie
window.poids = async (niv, pts) => {
  const g = __g,
    I = g.R.info,
    gl = g.R.getContext(),
    px = new Uint8Array(4),
    o = {};
  I.autoReset = false;
  for (const n of niv) {
    g.qualite(n);
    o[n] = [];
    for (const [x, z, y] of pts) {
      await g.va(x, z, y);
      o[n].push(
        (() => {
          g.hour(12);
          g.tp(x, z, y);
          g.step(60);
          const ts = [];
          let t3 = 0,
            c = 0;
          for (let i = 0; i < 20; i++) {
            I.reset();
            const t = performance.now();
            g.sim(0.016);
            g.draw();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            ts.push(performance.now() - t);
            t3 = Math.max(t3, I.render.triangles);
            c = Math.max(c, I.render.calls);
          }
          ts.sort((a, b) => a - b);
          return [((t3 / 1e3) | 0) + 'k', c, +ts[10].toFixed(1) + 'ms'];
        })(),
      );
    }
  }
  I.autoReset = true;
  return JSON.stringify(o);
};
