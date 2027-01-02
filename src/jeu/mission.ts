/**
 * Le déroulement de l'histoire : dialogues, étapes, réussite, échec et fin.
 *
 * Les textes sont dans histoire.ts ; ici, on trouve seulement ce qu'ils déclenchent.
 */
import { partie, monde, npcs, vue } from './etat.js';
import { $, dist, toast, moi, tourMin } from './outils.js';
import { hush, prepareVoix, sfx, say } from '../commun/audio.js';
import { STORY } from './histoire.js';
import { doigt as DOIGT } from './tactile.js';
import { leave, enter } from './conduite.js';
import { marker } from './decor.js';
import { save } from './sauvegarde.js';
import type { Sauvegarde } from './sauvegarde.js';

/** Ouvre un dialogue. repliques : répliques (histoire.ts) ; apres : ce qu'on fait après la dernière. */
export function talk(repliques: any[], apres?: () => void) {
  partie.talk = { l: repliques, i: -1, end: apres, ped: monde.causeur };
  monde.causeur = null;
  document.exitPointerLock?.();
  prepareVoix(repliques.map((r) => r[1]));
  nextLine();
}

/** Réplique suivante. Chacune donne : qui parle, le texte, son émotion, la réaction de l'autre. */
export function nextLine() {
  const dialogue = partie.talk;
  if (!dialogue) return;
  if (dialogue.i >= 0 && dialogue.who) dialogue.who.mode = dialogue.who.home || 'walk';
  dialogue.i++;
  if (dialogue.i >= dialogue.l.length) {
    for (const personne of new Set([monde.joueur, dialogue.autre, dialogue.who]))
      if (personne) {
        personne.vise = null;
        personne.emo = personne.geste = null;
      }
    partie.talk = null;
    $('dlg').hidden = true;
    hush();
    dialogue.end?.();
    return;
  }
  const [qui, texte, emotion, reaction] = dialogue.l[dialogue.i],
    voix = (STORY.who as any)[qui] || [qui, 1];
  $('dlg').hidden = false;
  $('dn').textContent = voix[0];
  $('dt').textContent = texte;
  dialogue.who = qui == 'nol' ? monde.joueur : npcs[qui] || dialogue.ped;
  if (dialogue.who) {
    dialogue.who.mode = 'talk';
    dialogue.who.sent(emotion || 'joie', 60);
    if (dialogue.who != monde.joueur) dialogue.autre = dialogue.who;
    const autre = dialogue.who == monde.joueur ? dialogue.autre : monde.joueur;
    if (autre && dist(autre, dialogue.who) < 8) {
      autre.vise = dialogue.who;
      dialogue.who.vise = autre;
      if (reaction || autre != monde.joueur) autre.sent(reaction || autre.emo || 'neutre', 60);
      else autre.sent('tendre', 60);
    }
  }
  sfx.blip();
  say(texte, voix[1]);
}

/** Lieu à atteindre pour l'étape en cours. */
export const target = () => {
  const s = STORY.steps[partie.step];
  return s && partie.places[s.at];
};
export function setStep(etape: number) {
  partie.step = etape;
  const fiche = STORY.steps[etape];
  partie.timer = fiche?.time || 0;
  partie.route = null;
  $('obj').textContent = fiche
    ? DOIGT.on
      ? fiche.txt.replace('(Maj pour courir)', '(manette à fond pour courir)')
      : fiche.txt
    : 'Balade libre : retrouve les 40 galettes dorées';
  $('ob').classList.remove('pop');
  void $('ob').offsetWidth;
  $('ob').classList.add('pop');
  if (fiche?.start) ACTIONS[fiche.start]();
  save();
}

/**
 * Reprend une partie enregistrée, au début de son étape. Les étapes minutées ou mises en scène
 * repartent de leur point de départ ; ailleurs, on retrouve le joueur là où il était.
 */
export async function reprends(s: Sauvegarde) {
  const fiche = STORY.steps[s.step],
    van = partie.van,
    auVolant = fiche?.start == 'load' || (s.auVolant && fiche?.type != 'chase'),
    placeVan = (fiche?.start == 'load' && s.depart) || s.van,
    ou = auVolant ? placeVan : fiche?.type == 'chase' ? partie.places.lices : s.joueur;
  // le quartier doit être là avant d'y poser quelqu'un ; sans réseau, on n'attend pas plus
  Object.assign(monde.joueur, { x: ou.x, z: ou.z });
  await monde.city.attends(ou.x, ou.z);
  Object.assign(partie, { begun: true, money: s.money, t: s.t, knock: s.knock, fresh: s.fresh });
  partie.vanLoad = s.depart;
  Object.assign(van, placeVan);
  van.vx = van.vz = van.v = 0;
  van.sync(0);
  Object.assign(monde.joueur, monde.city.free(ou.x, ou.z, 0.5), { y: 0, v: 0, yaw: s.joueur.yaw });
  if (auVolant) enter(van);
  vue.cap = auVolant ? van.yaw : s.joueur.yaw;
  if (!fiche) npcs.juge.home = npcs.juge.mode = 'cheer';
  setStep(s.step);
}

/** Ce qui se passe au début de certaines étapes (champ « start » de histoire.ts). */
const ACTIONS: Record<string, () => void> = {
  van() {
    const v = partie.van;
    v.keep = 1;
    if (dist(v, partie.places.lices) > 60 && v != monde.voiture) {
      Object.assign(v, partie.vanPos);
      v.vx = v.vz = v.v = 0;
      v.sync(0);
    }
  },
  load() {
    partie.vanLoad ||= { x: partie.van.x, z: partie.van.z, yaw: partie.van.yaw };
    partie.fresh = 100;
    monde.crate.visible = true;
    $('fr').hidden = false;
  },
  chase() {
    $('fr').hidden = true;
    monde.crate.visible = false;
    const k = npcs.kev;
    k.m.visible = true;
    const a = partie.places.lices;
    Object.assign(k, monde.city.free(a.x + 9, a.z - 7, 0.5));
    k.mode = 'carry';
    k.path = monde.city
      .route(monde.city.ped, k.x, k.z, partie.places.anne.x, partie.places.anne.z)
      .concat(
        monde.city
          .route(
            monde.city.ped,
            partie.places.anne.x,
            partie.places.anne.z,
            partie.places.hoche.x,
            partie.places.hoche.z,
          )
          .slice(1),
      );
    k.pi = 0;
    k.head = 0;
    {
      let l = 0;
      while (l < 24 && k.pi < k.path.length - 1) {
        const p = k.path[k.pi],
          q = k.path[++k.pi];
        l += Math.hypot(q[0] - p[0], q[1] - p[1]);
      }
      Object.assign(k, { x: k.path[k.pi][0], z: k.path[k.pi][1] });
    }
    partie.places.kev = k;
  },
  gavel() {
    npcs.kev.m.visible = false;
  },
};

/** Étape réussie. */
export function finishStep() {
  const s = STORY.steps[partie.step];
  sfx.ok();
  if (s.pay) {
    partie.money += s.pay;
    toast(`+ ${s.pay} €`);
  }
  if (s.end) {
    ending();
    return;
  }
  setStep(partie.step + 1);
}

/** Étape ratée : on remet tout en place et on recommence. */
function fail(texte: string) {
  sfx.bad();
  toast(texte, 5);
  const s = STORY.steps[partie.step];
  const b = s.back ?? partie.step;
  if (s.start == 'load') {
    const v = partie.van;
    if (monde.voiture && monde.voiture != v) leave();
    Object.assign(v, partie.vanLoad);
    v.vx = v.vz = v.v = 0;
    v.sync(0);
    if (!monde.voiture) enter(v);
    vue.cap = v.yaw;
  }
  if (s.type == 'chase') {
    if (monde.voiture) leave();
    Object.assign(monde.joueur, { x: partie.places.lices.x, z: partie.places.lices.z, v: 0 });
  }
  setStep(b);
}
function ending() {
  partie.step = STORY.steps.length;
  save();
  const m = Math.floor(partie.t / 60),
    s = Math.floor(partie.t % 60);
  $('efr').textContent = Math.round(partie.fresh) + ' %';
  $('et').textContent = `${m} min ${String(s).padStart(2, '0')}`;
  $('ek').textContent = partie.knock || 0;
  $('eg').textContent = `${partie.gold.size} / 40`;
  $('end').hidden = false;
  document.exitPointerLock?.();
  npcs.juge.home = npcs.juge.mode = 'cheer';
}

/** Vérifie, à chaque image, si l'étape en cours est réussie ou ratée. */
export function mission(dt: number) {
  partie.t += dt;
  const etape = STORY.steps[partie.step];
  if (!etape) {
    marker.visible = false;
    return;
  }
  const cible = target(),
    ici = moi(),
    distance = dist(cible, ici);
  marker.visible = !partie.talk;
  marker.position.set(cible.x, 0, cible.z);
  marker.b.position.y = 2.9 + Math.sin(partie.t * 3) * 0.15;
  marker.b.rotation.y = partie.t * 2;
  $('di').textContent = distance > 6 ? Math.round(distance) + ' m' : '';
  if (partie.talk) return;
  if (etape.time) {
    partie.timer -= dt;
    if (partie.timer <= 0) return fail('Trop tard ! Les saucisses ont refroidi. On recommence.');
  }
  $('ti').textContent = etape.time
    ? `${Math.floor(partie.timer / 60)}:${String(Math.floor(partie.timer % 60)).padStart(2, '0')}`
    : '';
  if (etape.start == 'load' && partie.fresh <= 0) return fail('Les saucisses sont en purée. On recommence.');
  if (etape.type == 'chase') {
    const k = npcs.kev;
    k.head -= dt;
    const n = k.path[k.pi];
    if (n && k.head < 0) {
      const dx = n[0] - k.x,
        dz = n[1] - k.z,
        d = Math.hypot(dx, dz),
        v = distance > 40 ? 3.4 : distance > 18 ? 5 : 6;
      if (d < 0.8) k.pi++;
      else {
        k.x += (dx / d) * v * dt;
        k.z += (dz / d) * v * dt;
        k.yaw += tourMin(Math.atan2(dx, dz) - k.yaw) * dt * 9;
        monde.city.push(k, 0.3);
      }
      k.v = v;
    } else k.v = 0;
    if (distance < 1.7 && !monde.voiture) {
      k.v = 0;
      k.mode = k.home = 'walk';
      k.yaw = Math.atan2(monde.joueur.x - k.x, monde.joueur.z - k.z);
      talk(etape.lines, finishStep);
    } else if (!n) fail('Kévin s’est évaporé place Hoche. On reprend la poursuite.');
    return;
  }
  if (etape.type == 'get') {
    if (monde.voiture == partie.van) finishStep();
    return;
  }
  if (etape.type == 'park') {
    if (distance < 9 && monde.voiture == partie.van && Math.abs(monde.voiture.v) < 1.5) {
      leave();
      talk(etape.lines, finishStep);
    } else if (distance < 9 && !monde.voiture) partie.hint = 'Il faut venir avec la camionnette de Mado';
    return;
  }
  if (etape.type == 'talk' && distance < 3.2 && !monde.voiture) partie.hint = 'E : parler';
}
