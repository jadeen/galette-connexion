// Traversée de la ville : voyage({v m/s, ms par image, lag en secondes par secteur, pts}) — temps simulé à 30 images/s, réseau lent compris
window.voyage = async ({
  v = 22,
  ms = 4,
  lag = 3,
  pts = [
    [56, -4],
    [560, 810],
    [-20, 720],
    [-739, -60],
    [-1500, -300],
    [-2380, 470],
    [-1100, 300],
    [56, -4],
  ],
} = {}) => {
  const g = __g,
    C = g.city,
    I = g.R.info,
    pause = () =>
      new Promise((r) => {
        const m = new MessageChannel();
        m.port1.onmessage = r;
        m.port2.postMessage(0);
      });
  await g.va(...pts[0]);
  g.step(3);
  const vrai = window.fetch;
  let n = 0,
    reel = 0,
    att = [],
    dl = 0;
  window.fetch = (u) => {
    const t = n;
    reel++;
    dl++;
    return vrai(u).then(
      async (r) => {
        const j = await r.json();
        reel--;
        await new Promise((o) => att.push([t + lag * 30, o]));
        return { ok: true, json: () => j };
      },
      (e) => {
        reel--;
        throw e;
      },
    );
  };
  let absent = 0,
    vide = 0,
    pres = 0,
    pic = 0,
    ds = 0;
  const T = [],
    av = I.memory.geometries;
  try {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d < L; d += v / 30) {
        const x = a[0] + ((b[0] - a[0]) * d) / L,
          z = a[1] + ((b[1] - a[1]) * d) / L;
        while (reel) await pause();
        if (att.length && att.some((e) => e[0] <= n)) {
          att = att.filter((e) => e[0] > n || (e[1](), false));
          await pause();
        }
        if (n % 21 == 0) C.prochain = 0;
        else C.prochain = 1e12;
        const t = performance.now();
        C.avance(x, z, ms);
        T.push(performance.now() - t);
        if (n % 20 == 0) {
          g.P.x = x;
          g.P.z = z;
          g.draw();
          pic = Math.max(pic, I.memory.geometries);
          ds = Math.max(ds, [...C.sect.values()].filter((q) => q.etat == 2).length);
        }
        n++;
        if (C.attente(x, z)) absent++;
        if (C.file[0]?.[0] === 0) vide++;
        if (C.file.some((q) => q[0] < 100)) pres++;
      }
    }
  } finally {
    window.fetch = vrai;
    att.forEach((e) => e[1]());
    C.prochain = 0;
  }
  T.sort((p, q) => p - q);
  await g.va(...pts[0]);
  g.step(3);
  return JSON.stringify({
    images: n,
    telecharges: dl,
    secteurAbsent: absent,
    solPasPret: vide,
    a100m: pres,
    ms95: +T[(T.length * 0.95) | 0].toFixed(1),
    ms99: +T[(T.length * 0.99) | 0].toFixed(1),
    pire: +T.at(-1).toFixed(1),
    avant: av,
    pic,
    apres: I.memory.geometries,
    secteursMax: ds,
  });
};
window.TOUR = [
  [-300, -200],
  [-2006, -862],
  [-1605, -2242],
  [1475, -1869],
  [3006, -3000],
  [3013, -882],
  [2969, 2046],
  [1807, 2769],
  [-939, 2700],
  [-3533, 657],
  [-300, -200],
];
