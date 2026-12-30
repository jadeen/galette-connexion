// fuzz(n, loin) : n séries de courses au hasard en chaque lieu ; « bad » compte les fois où le joueur finit dans un bâtiment
window.fuzz = async (n, loin) => {
  const g = __g,
    K = g.K;
  let bad = 0,
    wet = 0;
  const pts = [
    [30, 0],
    [-300, -60],
    [60, 110],
    [-90, -300],
    [150, -100],
    [400, -40],
    [-340, -80],
    [25, 350],
    [-277, -150],
    [-300, -165],
    [14, -7],
    [162, -126],
    [75, -7],
    [-350, -160],
    [-524, -180],
    [-545, -262],
    [-566, -340],
    [-545, -425],
    [-500, -520],
    [-392, -268],
    [-370, -345],
    [-345, -405],
    [-317, -500],
    [560, 820],
    [400, 900],
    [-2443, 425],
    [-2380, 470],
    [-1500, -300],
    [-1100, 300],
    [-739, -60],
    [-20, 720],
    [860, -330],
    [1200, 800],
    [-1900, 900],
    [-2200, -300],
  ];
  if (loin)
    pts.splice(
      0,
      99,
      [-2006, -862],
      [-1605, -2242],
      [1475, -1869],
      [3006, -3000],
      [3013, -882],
      [2755, 237],
      [2969, 2046],
      [1807, 2769],
      [-939, 2700],
      [-1929, 1074],
      [-219, -1427],
      [957, 1731],
      [-3533, 657],
      [-2443, 425],
      [560, 820],
    );
  for (const [x, z] of pts) {
    await g.va(x, z);
    for (let r = 0; r < n; r++) {
      const o = g.city.free(x, z, 1);
      g.tp(o.x, o.z);
      for (let i = 0; i < 8; i++) {
        g.cam(Math.random() * 6.3, 0.1);
        K.KeyW = 1;
        K.ShiftLeft = 1;
        K.Space = Math.random() < 0.3;
        for (let j = 0; j < 40; j++) g.sim(0.05);
        const p = g.car || g.P;
        if (g.city.inBuilding(p.x, p.z)) bad++;
        if (!isFinite(p.x)) bad += 100;
      }
    }
  }
  K.KeyW = K.ShiftLeft = K.Space = 0;
  return JSON.stringify({ bad });
};
