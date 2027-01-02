/**
 * Les commandes : clavier, souris, écran tactile, boutons du menu, et la touche E (use).
 */
import { partie, monde, vue, npcs, cars, peds, touches, star } from './etat.js';
import { nextLine, target, talk, finishStep, reprends, setStep } from './mission.js';
import { lis, oublie, save } from './sauvegarde.js';
import { golds } from './decor.js';
import { toast, dist, $, borne } from './outils.js';
import { poseVelo, prendsVelo } from './velo.js';
import { leave, enter } from './conduite.js';
import { STORY, QUIPS } from './histoire.js';
import { folk } from './passants.js';
import { parleAuxGratteurs, pretsAParler } from './gratteurs.js';
import { zoom, bigMap, montre } from './cartes.js';
import { radio, sfx, engine, hush, initAudio, snd } from '../commun/audio.js';
import { heure } from '../transports/star.js';
import { tactile, doigt as DOIGT } from './tactile.js';
import { choisir, etat as IMG } from '../image/qualite.js';
import { qualite } from './reglages.js';

/** La touche E, seule pour tout : continuer un dialogue, monter, descendre, prendre un vélo, parler. */
export function use() {
  if (partie.talk) return nextLine();
  if (monde.reseau?.bus)
    return monde.reseau.bus.arret
      ? monde.reseau.descend()
      : toast('Attends le prochain arrêt pour descendre.');
  if (monde.joueur.velo) return poseVelo();
  if (!monde.voiture) {
    if (monde.metro?.sous || monde.metro?.r) return;
    const b = monde.reseau?.proche(monde.joueur);
    if (b) {
      monde.joueur.m.visible = false;
      vue.repos = 2;
      return monde.reseau.monte(b);
    }
  }
  if (monde.voiture) {
    if (Math.abs(monde.voiture.v) < 6) leave();
    else toast('Ralentis avant de descendre !');
    return;
  }
  const s = STORY.steps[partie.step],
    T = target();
  if (s?.type == 'talk' && dist(T, monde.joueur) < 3.2) {
    const w = npcs[s.with];
    if (w) {
      monde.joueur.yaw = Math.atan2(w.x - monde.joueur.x, w.z - monde.joueur.z);
      w.yaw = Math.atan2(monde.joueur.x - w.x, monde.joueur.z - w.z);
    }
    monde.joueur.v = 0;
    return talk(s.lines, finishStep);
  }
  if (pretsAParler()) return parleAuxGratteurs();
  {
    const v = monde.reseau?.velo(monde.joueur);
    if (v && v.v > 0) return prendsVelo(v);
  }
  let b = null,
    d = 2.6;
  for (const c of cars) {
    if (c.star) continue;
    const f = (monde.joueur.x - c.x) * Math.sin(c.yaw) + (monde.joueur.z - c.z) * Math.cos(c.yaw),
      q =
        Math.abs((monde.joueur.x - c.x) * Math.cos(c.yaw) - (monde.joueur.z - c.z) * Math.sin(c.yaw)) -
        c.T.W / 2,
      e = Math.max(q, Math.abs(f) - c.T.L / 2);
    if (e < d && Math.abs(c.v) < 5) {
      d = e;
      b = c;
    }
  }
  if (b) return enter(b);
  const p = [...folk, ...peds].filter((q) => dist(q.p, monde.joueur) < 2.4 && q.st <= 0)[0];
  if (p) {
    p.st = 6;
    p.vy = 0;
    p.p.mode = 'walk';
    p.p.v = 0;
    p.p.yaw = Math.atan2(monde.joueur.x - p.p.x, monde.joueur.z - p.p.z);
    monde.joueur.yaw = p.p.yaw + Math.PI;
    monde.joueur.v = 0;
    monde.causeur = p.p;
    talk(
      [
        [
          p.f?.who || 'Rennais·e',
          ...(p.f?.line
            ? [p.f.line, ['joie', 'fier', 'malice', 'tendre'][(Math.random() * 4) | 0]]
            : QUIPS.talk[(Math.random() * QUIPS.talk.length) | 0]),
        ],
      ],
      () => (p.st = 1),
    );
  }
}
addEventListener('keydown', (e) => {
  if (/Arrow|Space|Tab/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  touches[e.code] = 1;
  if (!partie.on) return;
  if (e.code == 'KeyE' || (partie.talk && /Enter|Space/.test(e.code))) use();
  if (partie.map && /^[+=]$|^NumpadAdd$/.test(e.key.length > 1 ? e.code : e.key)) zoom(1 / 1.5);
  if (partie.map && /^[-_]$/.test(e.key)) zoom(1.5);
  if (e.code == 'KeyM' || e.key == 'm') bigMap(!partie.map);
  if (e.code == 'KeyR') toast('♪ ' + radio.next());
  if (e.code == 'KeyH' && monde.voiture) sfx.horn();
  if (e.code == 'KeyN') {
    if (monde.metro?.r || monde.reseau?.bus) toast('Impossible en plein trajet.');
    else {
      heure.dec = heure.dec > 64800 - 1 ? 0 : heure.dec + 21600;
      star.passe = 0;
      monde.envH = -9;
      toast(heure.dec ? `+ ${heure.dec / 3600} h : horaires prévus` : 'Retour à l’heure réelle, en direct');
    }
  }
  if (e.code == 'Escape') partie.map ? bigMap(false) : pause(true);
});
addEventListener('keyup', (e) => (touches[e.code] = 0));
addEventListener('blur', () => {
  for (const k in touches) touches[k] = 0;
});
export const toile = $('c');
let drag = false;
toile.addEventListener('pointerdown', (e: any) => {
  if (e.pointerType == 'touch') return;
  drag = true;
  if (partie.on && !partie.talk)
    try {
      toile.requestPointerLock()?.catch?.(() => {});
    } catch (e) {}
  if (partie.talk) nextLine();
});
addEventListener('pointerup', () => (drag = false));
addEventListener('pointermove', (e) => {
  if (e.pointerType == 'touch' || !partie.on || !(drag || document.pointerLockElement)) return;
  vue.cap -= borne(e.movementX, -120, 120) * 0.0024;
  vue.pente = borne(vue.pente + borne(e.movementY, -120, 120) * 0.002, -0.5, 1.15);
  vue.repos = 0;
});
addEventListener(
  'wheel',
  (e) => {
    if (partie.on && partie.map) zoom(Math.exp(borne(e.deltaY, -120, 120) * 0.0022));
    else if (partie.on) vue.recul = borne(vue.recul + e.deltaY * 0.003, 2.4, 8);
  },
  { passive: true },
);
const manette = tactile({
  cv: toile,
  K: touches,
  actif: () => partie.on,
  parler: () => (partie.talk ? (nextLine(), true) : false),
  tourner: (x, y) => {
    vue.cap -= x * 0.0055;
    vue.pente = borne(vue.pente + y * 0.0042, -0.5, 1.15);
    vue.repos = 0;
  },
});
export const ZMIN = 160,
  ZMAX = 9000,
  /** Zoom de la grande carte, en mètres visibles : vue (affiché) rejoint but (demandé) en douceur. */
  carte: { vue: number; but: number; doigts: Map<any, any>; t?: number } = {
    vue: 450,
    but: 450,
    doigts: new Map(),
  }; // mètres visibles sur le plus petit côté
const action = () => {
  if (partie.on) use();
};
$('ta').onclick = $('td').onclick = action;
$('tp').onclick = () => pause(true);
$('th').onclick = () => sfx.horn();
$('tr').onclick = () => toast('♪ ' + radio.next());
$('mm').onclick = () => {
  if (DOIGT.on) bigMap(true);
};
$('bx').onclick = () => bigMap(false);
$('bp').onclick = () => zoom(1 / 1.6);
$('bn').onclick = () => zoom(1.6);
{
  const F = carte.doigts,
    c = $('bc'),
    ecart = () => {
      const [a, b] = [...F.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    };
  c.addEventListener('pointerdown', (e: any) => {
    try {
      c.setPointerCapture(e.pointerId);
    } catch (_) {}
    F.set(e.pointerId, [e.clientX, e.clientY]);
  });
  c.addEventListener('pointermove', (e: any) => {
    if (!F.has(e.pointerId)) return;
    const a = F.size == 2 && ecart();
    F.set(e.pointerId, [e.clientX, e.clientY]);
    if (a) zoom(a / ecart());
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])
    c.addEventListener(t, (e: any) => F.delete(e.pointerId));
}
$('img').onclick = () => {
  choisir(IMG.choix === null ? 0 : IMG.choix < 2 ? IMG.choix + 1 : null);
  qualite();
};
document.addEventListener('pointerlockchange', () =>
  document.body.classList.toggle('visee', !!document.pointerLockElement),
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save();
  if (document.hidden && DOIGT.on && partie.on) pause(true);
});
addEventListener('pagehide', save);
toile.addEventListener('webglcontextlost', (e: any) => {
  e.preventDefault();
  try {
    localStorage.galetteAuto = 0;
  } catch (_) {}
  window.panne?.('La carte graphique a décroché.');
});
export function doigts() {
  const c = $('tc').classList,
    h = partie.hint || '',
    e = h.startsWith('E : ');
  c.toggle('passager', !!monde.reseau?.bus);
  c.toggle('auto', !!monde.voiture);
  $('tc').hidden = !DOIGT.on || !!partie.talk;
  $('ta').hidden = !e || !!monde.voiture;
  if (e) $('ta').textContent = h[4].toUpperCase() + h.slice(5);
  $('td').hidden = !monde.voiture || Math.abs(monde.voiture.v) >= 6;
  if (e && DOIGT.on) partie.hint = '';
}
function pause(active: boolean) {
  partie.on = !active;
  montre();
  manette.lache();
  $('menu').hidden = !active;
  $('hud').hidden = active;
  $('tc').hidden = active || !DOIGT.on;
  $('play').textContent = partie.begun ? 'Reprendre' : 'Jouer';
  if (active) {
    engine(false, 0, 0);
    radio.vol(0);
    document.exitPointerLock?.();
    hush();
    save();
  } else radio.vol(0.3);
}
/** Le menu d'accueil : « Jouer », ou « Continuer » et « Nouvelle partie » s'il y a une partie enregistrée. */
function accueil() {
  const s = lis(),
    fiche = s && STORY.steps[s.step];
  $('play').textContent = s ? 'Continuer' : 'Jouer';
  $('neuf').hidden = $('ou').hidden = !s;
  $('neuf').textContent = 'Nouvelle partie';
  if (s)
    $('ou').textContent =
      (fiche
        ? `Étape ${s.step + 1} sur ${STORY.steps.length} : ${fiche.txt}`
        : 'Histoire terminée, balade libre') + ` · ${s.money} € · ${partie.gold.size} / 40 galettes dorées`;
}
accueil();
/** Recommencer efface tout : on demande donc de toucher deux fois. */
$('neuf').onclick = () => {
  const b = $('neuf');
  if (b.dataset.sur) {
    delete b.dataset.sur;
    oublie();
    for (const g of golds) {
      g.got = false;
      g.m.visible = true;
    }
    accueil();
    return $('play').click();
  }
  b.dataset.sur = '1';
  b.textContent = 'Tout effacer ?';
  setTimeout(() => {
    if (!b.dataset.sur) return;
    delete b.dataset.sur;
    b.textContent = 'Nouvelle partie';
  }, 4000);
};
$('play').onclick = async () => {
  initAudio();
  if (DOIGT.on && !document.fullscreenElement)
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {});
  $('play').blur();
  const s = !partie.begun && lis();
  if (s) {
    const b = $('play') as HTMLButtonElement;
    b.disabled = ($('neuf') as HTMLButtonElement).disabled = true;
    b.textContent = 'On y retourne…';
    await reprends(s);
    b.disabled = false;
  }
  $('neuf').hidden = $('ou').hidden = true;
  pause(false);
  if (!partie.begun) {
    partie.begun = true;
    partie.t = 0;
    vue.cap = monde.joueur.yaw;
    setStep(0);
    talk(STORY.intro);
  }
};
$('keys').onclick = () => {
  $('kl').hidden = !$('kl').hidden;
  $('cl').hidden = true;
};
$('cred').onclick = () => {
  $('cl').hidden = !$('cl').hidden;
  $('kl').hidden = true;
};
$('voice').onclick = () => {
  snd.voice = !snd.voice;
  hush();
  $('voice').textContent = 'Voix : ' + (snd.voice ? 'oui' : 'non');
};
$('go').onclick = () => {
  $('end').hidden = true;
  setStep(STORY.steps.length);
};
$('again').onclick = () => {
  $('end').hidden = true;
  partie.t = 0;
  partie.knock = 0;
  npcs.juge.home = npcs.juge.mode = 'walk';
  setStep(0);
};
$('dlg').onclick = nextLine;
