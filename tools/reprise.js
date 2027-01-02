// Essai de la reprise : reprise(texte) continue une partie enregistrée puis la finit avec auto() (auto.js).
// À lancer juste après le chargement de la page, sur 127.0.0.1 pour ne pas toucher à la partie de localhost.
window.reprise = async (texte, fin = true) => {
  const erreurs = [],
    $ = (id) => document.getElementById(id);
  addEventListener('error', (e) => erreurs.push(e.message));
  addEventListener('unhandledrejection', (e) => erreurs.push(String(e.reason)));
  while ($('menu').hidden) await new Promise((r) => setTimeout(r, 50));
  localStorage.galettePartie = texte;
  const t0 = performance.now();
  $('play').click();
  while ($('menu').hidden === false && performance.now() - t0 < 20000)
    await new Promise((r) => setTimeout(r, 50));
  const g = __g,
    c = g.car || g.P,
    o = {
      attente: Math.round(performance.now() - t0),
      step: g.G.step,
      volant: !!g.car && g.car == g.G.van,
      x: Math.round(c.x),
      z: Math.round(c.z),
      coince: g.city.inBuilding(c.x, c.z) || g.city.inWater(c.x, c.z),
      argent: g.G.money,
      dialogue: !!g.G.talk,
      objectif: $('obj').textContent,
      temps: Math.round(g.G.timer),
    };
  if (fin) {
    await new Promise((r) => {
      const s = document.createElement('script');
      s.src = '/tools/auto.js';
      s.onload = r;
      document.head.append(s);
    });
    auto(600);
    o.fin = g.G.step;
  }
  return { ...o, erreurs };
};
