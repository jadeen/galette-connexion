/**
 * Commandes au doigt, pour téléphone et tablette.
 *
 * La moitié gauche de l'écran fait apparaître une manette sous le pouce, la droite oriente le regard,
 * et les boutons affichés pressent les mêmes touches que le clavier.
 */
/**
 * Commandes au doigt, pour téléphone et tablette.
 *
 * La moitié gauche de l'écran fait apparaître une manette sous le pouce, la droite oriente le regard,
 * et les boutons affichés pressent les mêmes touches que le clavier.
 */
const $ = (id: string): HTMLElement => document.getElementById(id);

/**
 * État lu par la boucle de jeu : on (mode tactile actif), x et y (manette, de −1 à 1),
 * regarde (dernier instant où le joueur a tourné la tête).
 */
export const doigt = { on: false, x: 0, y: 0, regarde: 0 };

/**
 * Branche les commandes.
 * cv : la toile du jeu ; K : état des touches ; tourner : fait pivoter le regard ;
 * parler : fait avancer un dialogue (vrai s'il y en avait un) ; actif : la partie est-elle en cours ?
 */
export function tactile({
  cv,
  K,
  tourner,
  parler,
  actif,
}: {
  cv: HTMLCanvasElement;
  K: Record<string, any>;
  tourner: (dx: number, dy: number) => void;
  parler: () => any;
  actif: () => any;
}) {
  let manette: any = null,
    regard: any = null;
  const socle = $('jo'),
    pommeau = socle.firstElementChild as HTMLElement,
    RAYON = 52;
  const lacherManette = () => {
    manette = null;
    doigt.x = doigt.y = 0;
    socle.classList.remove('vif');
    socle.style.left = socle.style.top = '';
    pommeau.style.transform = '';
  };
  const activer = () => {
    if (doigt.on) return;
    doigt.on = true;
    document.body.classList.add('tactile');
  };
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType == 'touch') activer();
    },
    true,
  );
  if (matchMedia('(pointer: coarse)').matches) activer();
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType != 'touch' || !actif()) return;
    if (parler()) return;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    if (e.clientX < innerWidth * 0.45 && !manette) {
      manette = { id: e.pointerId, x: Math.max(70, e.clientX), y: Math.min(innerHeight - 70, e.clientY) };
      socle.style.left = manette.x + 'px';
      socle.style.top = manette.y + 'px';
      socle.classList.add('vif');
    } else if (!regard) regard = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  cv.addEventListener('pointermove', (e) => {
    if (manette?.id == e.pointerId) {
      let x = e.clientX - manette.x,
        y = e.clientY - manette.y;
      const l = Math.hypot(x, y),
        m = Math.min(l, RAYON);
      if (l > 0) {
        x *= m / l;
        y *= m / l;
      }
      pommeau.style.transform = `translate(${x}px,${y}px)`;
      const f = m < 8 ? 0 : 1 / RAYON;
      doigt.x = x * f;
      doigt.y = -y * f;
    } else if (regard?.id == e.pointerId) {
      tourner(e.clientX - regard.x, e.clientY - regard.y);
      regard.x = e.clientX;
      regard.y = e.clientY;
      doigt.regarde = performance.now();
    }
  });
  const relever = (e: any) => {
    if (manette?.id == e.pointerId) lacherManette();
    if (regard?.id == e.pointerId) regard = null;
  };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, relever);
  // boutons maintenus : ils pressent les mêmes touches que le clavier
  for (const b of document.querySelectorAll<HTMLElement>('[data-k]')) {
    const k = b.dataset.k,
      off = () => {
        K[k] = 0;
        b.classList.remove('vif');
      };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      K[k] = 1;
      b.classList.add('vif');
      try {
        b.setPointerCapture(e.pointerId);
      } catch (_) {}
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, off);
  }
  for (const t of ['contextmenu', 'gesturestart', 'dblclick'])
    document.addEventListener(t, (e) => {
      if (doigt.on) e.preventDefault();
    });
  return {
    lache() {
      lacherManette();
      regard = null;
      for (const b of document.querySelectorAll<HTMLElement>('[data-k]')) {
        K[b.dataset.k] = 0;
        b.classList.remove('vif');
      }
    },
  };
}
