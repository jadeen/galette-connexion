// trottoirs(vues) : des rues vues à hauteur d'homme. Chaque vue : [x, z, x visé, z visé, heure, hauteur]
window.trottoirs = (vues, colonnes = 2) => {
  shot(vues.map(([x, z, tx, tz, h = 11, y = 1.9]) => ({ x, z, tx, tz, y, ty: 0.5, h })));
  const s = document.getElementById('shots').style;
  s.gridTemplateColumns = `repeat(${colonnes},minmax(0,1fr))`;
  s.width = '82vw';
};
