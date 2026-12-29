// Commandes au doigt : manette flottante à gauche, regard à droite, boutons contextuels.
const $ = (i) => document.getElementById(i);
export const T = { on: false, x: 0, y: 0, regarde: 0 };
export function tactile({ cv, K, tourner, parler, actif }) {
  let man = null, oeil = null; const jo = $('jo'), pt = jo.firstElementChild, RA = 52;
  const lache = () => { man = null; T.x = T.y = 0; jo.classList.remove('vif'); jo.style.left = jo.style.top = ''; pt.style.transform = ''; };
  const allume = () => { if (T.on) return; T.on = true; document.body.classList.add('tactile'); };
  addEventListener('pointerdown', (e) => { if (e.pointerType == 'touch') allume(); }, true); if (matchMedia('(pointer: coarse)').matches) allume();
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType != 'touch' || !actif()) return; if (parler()) return; try { cv.setPointerCapture(e.pointerId); } catch (_) { }
    if (e.clientX < innerWidth * .45 && !man) { man = { id: e.pointerId, x: Math.max(70, e.clientX), y: Math.min(innerHeight - 70, e.clientY) }; jo.style.left = man.x + 'px'; jo.style.top = man.y + 'px'; jo.classList.add('vif'); } else if (!oeil) oeil = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  cv.addEventListener('pointermove', (e) => {
    if (man?.id == e.pointerId) { let x = e.clientX - man.x, y = e.clientY - man.y; const l = Math.hypot(x, y), m = Math.min(l, RA); if (l > 0) { x *= m / l; y *= m / l; } pt.style.transform = `translate(${x}px,${y}px)`; const f = m < 8 ? 0 : 1 / RA; T.x = x * f; T.y = -y * f; }
    else if (oeil?.id == e.pointerId) { tourner(e.clientX - oeil.x, e.clientY - oeil.y); oeil.x = e.clientX; oeil.y = e.clientY; T.regarde = performance.now(); }
  });
  const fin = (e) => { if (man?.id == e.pointerId) lache(); if (oeil?.id == e.pointerId) oeil = null; }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, fin);
  // boutons maintenus : ils pressent les mêmes touches que le clavier
  for (const b of document.querySelectorAll('[data-k]')) { const k = b.dataset.k, off = () => { K[k] = 0; b.classList.remove('vif'); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); K[k] = 1; b.classList.add('vif'); try { b.setPointerCapture(e.pointerId); } catch (_) { } }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, off); }
  for (const t of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => { if (T.on) e.preventDefault(); });
  return { lache() { lache(); oeil = null; for (const b of document.querySelectorAll('[data-k]')) { K[b.dataset.k] = 0; b.classList.remove('vif'); } } };
}
