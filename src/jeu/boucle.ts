/**
 * Le cœur du jeu : loop() est appelée à chaque image, et step(dt) fait avancer le monde de dt secondes.
 */
import { star, monde, partie, touches, cars, traffic, vue, npcs, peds } from './etat.js';
import { moi, borne, toast, dist, $, aBord } from './outils.js';
import { doigt as DOIGT } from './tactile.js';
import { drive, carCar, collide } from './conduite.js';
import { sfx, engine } from '../commun/audio.js';
import { STORY } from './histoire.js';
import { walk, solid, wet } from './joueur.js';
import { night, daylight } from './ciel.js';
import { roulVelo } from './velo.js';
import { runTraffic } from './circulation.js';
import { runPeds, runFolk, folk } from './passants.js';
import { runBirds, petals } from './pigeons.js';
import { pretsAParler, runGratteurs } from './gratteurs.js';
import { mission } from './mission.js';
import { save } from './sauvegarde.js';
import { golds } from './decor.js';
import { camera, closeup } from './camera.js';
import { mini, drawMap } from './cartes.js';
import { doigts, toile } from './commandes.js';
import { heure } from '../transports/star.js';
import { cam, rendu } from './scene.js';
import { hallAt } from '../lieux/halles.js';
import { definition, baisser } from '../image/qualite.js';
import { draw } from './dessin.js';
import { qualite } from './reglages.js';

/**
 * Fait avancer tout le jeu de dt secondes. L'ordre compte : on bouge d'abord le joueur, puis le monde
 * autour de lui, et la caméra en dernier, une fois que plus rien ne bouge.
 */
export function step(dt: number) {
  star.actif(dt);

  // 1. La ville : charger les secteurs proches, et arrêter le joueur aux limites de Rennes.
  if (monde.metro?.sous) monde.city.avance(monde.joueur.x, monde.joueur.z);
  else {
    const c = moi(),
      B = monde.city.D.B;
    if (!monde.metro?.on && !monde.reseau?.bus)
      if (c.x < B[0] || c.x > B[2] || c.z < B[1] || c.z > B[3]) {
        c.x = borne(c.x, B[0], B[2]);
        c.z = borne(c.z, B[1], B[3]);
        if (monde.voiture) monde.voiture.vx = monde.voiture.vz = monde.voiture.v = 0;
        if (partie.t - (partie.bord || -9) > 6) {
          partie.bord = partie.t;
          toast('Rennes s’arrête ici. Après, c’est la campagne.');
        }
      }
    monde.city.avance(c.x, c.z);
    if (monde.city.attente(c.x, c.z) && partie.t - (partie.att || -9) > 6) {
      partie.att = partie.t;
      toast('Le quartier se télécharge…');
    }
  }

  // 2. Le joueur : en voiture, en bus, dans le métro ou à pied.
  partie.hint = '';
  if (partie.on) {
    deplaceJoueur(dt);
    $('sb').hidden = !monde.voiture;
    animeMonde(dt);
    proposeActions(dt);
    afficheTout(dt);
  } else if (!partie.begun) {
    partie.t += dt;
    const a = partie.t * 0.045 + 2.2;
    cam.position.set(50 + Math.cos(a) * 95, 42, -5 + Math.sin(a) * 95);
    cam.lookAt(30, 12, -5);
    daylight(0, { x: 40, z: 0 });
  }
  petals(partie.t, moi() || { x: 0, z: 0 }, !!hallAt(monde.city, moi()?.x ?? 0, moi()?.z ?? 0));
  monde.matieres.water.map.offset.set(partie.t * 0.012, partie.t * 0.006);
}

/** 2. Le joueur : en voiture, en bus, dans le métro ou à pied. */
function deplaceJoueur(dt: number) {
  if (monde.voiture) {
    const thr = partie.talk
        ? 0
        : (touches.KeyW || touches.ArrowUp ? 1 : 0) - (touches.KeyS || touches.ArrowDown ? 1 : 0),
      st = borne(
        (touches.KeyA || touches.ArrowLeft ? 1 : 0) -
          (touches.KeyD || touches.ArrowRight ? 1 : 0) -
          Math.sign(DOIGT.x) * DOIGT.x ** 2,
        -1,
        1,
      );
    let choc = drive(monde.voiture, dt, thr, st, touches.Space);
    for (const c of cars)
      if (c != monde.voiture && dist(c, monde.voiture) < 13) {
        const i = carCar(monde.voiture, c);
        if (i > 1) {
          const q = traffic.find((t) => t.c == c);
          if (q) {
            q.stop = 3;
            if (i > 3) sfx.horn();
          }
        }
        choc = Math.max(choc, i);
      }
    if (choc > 2.5) {
      sfx.hit(borne(choc / 12, 0.2, 1));
      vue.choc = Math.min(3, choc * 0.3);
      if (STORY.steps[partie.step]?.start == 'load' && monde.voiture == partie.van) {
        partie.fresh = Math.max(0, partie.fresh - choc * 1.7);
      }
    }
    monde.voiture.sync(dt);
    engine(true, Math.abs(monde.voiture.v), Math.abs(thr));
    $('sp').textContent = Math.round(Math.abs(monde.voiture.v) * 3.6);
    monde.joueur.x = monde.voiture.x;
    monde.joueur.z = monde.voiture.z;
    monde.joueur.y = 0;
  } else if (monde.reseau?.bus) {
    monde.joueur.x = monde.reseau.bus.x;
    monde.joueur.z = monde.reseau.bus.z;
    monde.joueur.y = 0;
    monde.joueur.m.visible = false;
  } else if (monde.metro?.on) {
    monde.metro.marche(dt, touches, DOIGT, vue.cap);
    monde.joueur.pose(dt);
    monde.pasFaits += monde.joueur.sol && monde.joueur.v > 0.5 ? monde.joueur.v * dt : 0;
    if (monde.pasFaits > 1.1) {
      monde.pasFaits = 0;
      sfx.step();
    }
  } else {
    walk(dt);
  }
  if (monde.voiture && monde.metro?.st) monde.metro.st = null;
  const libre = !monde.metro?.on && !monde.reseau?.bus;
  if (libre) {
    solid(moi());
    wet();
  }
}

/** 3. Le monde : métro, bus, circulation, passants et mission. */
function animeMonde(dt: number) {
  // 3. Le monde : métro, bus, circulation, passants, mission.
  if (monde.metro) {
    monde.metro.step(dt, 1 - night);
    if (monde.joueur.velo) roulVelo();
  }
  if (monde.metro?.sous) partie.t += dt;
  else {
    monde.reseau?.runBus(dt, moi(), [
      ...cars.filter((c) => c != monde.reseau.bus),
      ...(aBord() ? [] : [monde.joueur]),
    ]);
    runTraffic(dt);
    runPeds(dt);
    runFolk(dt);
    runBirds(dt);
    runGratteurs(dt);
    for (const c of cars)
      if (c != monde.voiture && !c.star && !traffic.some((t) => t.c == c) && (c.vx || c.vz)) {
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        c.vx *= 0.94;
        c.vz *= 0.94;
        collide(c);
        if (Math.hypot(c.vx, c.vz) < 0.05) c.vx = c.vz = 0;
        c.v = 0;
        c.sync(dt);
      }
    for (const k in npcs) if (npcs[k].m.visible && dist(npcs[k], monde.joueur) < 90) npcs[k].pose(dt);
    mission(dt);
    if (monde.reseau && (monde.reseau.tm = (monde.reseau.tm || 0) - dt) <= 0) {
      monde.reseau.tm = 1.2;
      monde.reseau.mobilier(moi());
    }
  }
}

/** 4 et 5. Ramasse les galettes proches, puis dit ce que ferait la touche E. */
function proposeActions(dt: number) {
  // 4. Les galettes dorées à ramasser.
  if (!monde.metro?.sous)
    for (const g of golds)
      if (!g.got) {
        if (!g.vu && dist(g, moi()) < 200 && !monde.city.attente(g.x, g.z)) {
          g.vu = 1;
          if (monde.city.inBuilding(g.x, g.z) || monde.city.inWater(g.x, g.z)) {
            Object.assign(g, monde.city.free(g.x, g.z, 0.8));
            g.m.position.x = g.x;
            g.m.position.z = g.z;
          }
        }
        g.m.rotation.y += dt * 2;
        if (dist(g, moi()) < (monde.voiture ? 2.6 : 1.4)) {
          g.got = true;
          g.m.visible = false;
          partie.gold.add(g.i);
          partie.money += 10;
          save();
          sfx.coin();
          monde.joueur.sent('rire', 2.4, 'victoire');
          toast(`Galette dorée ${partie.gold.size} / 40 (+ 10 €)`);
          if (partie.gold.size == 40) toast('Toutes les galettes dorées ! Rennes te doit une statue.', 6);
        }
      }

  // 5. Ce que ferait la touche E, affiché en bas de l'écran.
  if (monde.reseau?.bus) partie.hint = monde.reseau.aBord();
  else if (monde.joueur.velo) partie.hint = 'E : descendre du vélo';
  else if (monde.metro?.sous || monde.metro?.r) partie.hint = '';
  else if (!monde.voiture && !partie.hint && !partie.talk) {
    const b = monde.reseau?.proche(monde.joueur),
      v = monde.reseau?.velo(monde.joueur),
      duo = pretsAParler();
    if (duo) partie.hint = duo;
    else if (b) partie.hint = `E : monter dans le ${b.r.l.n} vers ${b.r.p.d}`;
    else if (v?.v > 0) partie.hint = 'E : prendre un vélo';
    else if (cars.some((c) => !c.star && dist(c, monde.joueur) < c.T.L / 2 + 1.7 && Math.abs(c.v) < 5))
      partie.hint = 'E : monter';
    else if ([...folk, ...peds].some((q) => q.st <= 0 && dist(q.p, monde.joueur) < 2.2))
      partie.hint = 'E : papoter';
  }
}

/** 6. La caméra, les cartes et les compteurs. */
function afficheTout(dt: number) {
  // 6. La caméra, les cartes et les compteurs.
  camera(dt);
  monde.metro?.voit();
  closeup(dt);
  mini(dt);
  drawMap(dt);
  doigts();
  $('hi').textContent = partie.hint;
  $('mo').textContent = partie.money + ' €';
  $('gd').textContent = partie.gold.size + ' / 40';
  $('fb').style.width = partie.fresh + '%';
  $('hr').textContent = heure.hm();
  $('rt').hidden = !star.enDirect;
  monde.reseau?.fiche(monde.voiture ? null : monde.joueur, monde.metro?.sous || monde.metro?.r, dt);
  daylight(dt, moi());
}

/** Adapte l'image à la taille de la fenêtre. */
export function size() {
  const w = innerWidth,
    h = innerHeight;
  if (
    toile.clientWidth != w ||
    toile.clientHeight != h ||
    Math.abs(rendu.domElement.width - w * monde.finesse) > 1.5 ||
    monde.finesse != definition(w, h)
  ) {
    monde.finesse = definition(w, h);
    rendu.setPixelRatio(monde.finesse);
    rendu.setSize(w, h);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
}
let avant = 0;

/** Appelée par le navigateur à chaque image. heureMs : heure, en millisecondes. */
export function loop(heureMs: number) {
  requestAnimationFrame(loop);
  const ecoule = (heureMs - avant) / 1000;
  avant = heureMs;
  if (document.hidden || ecoule > 2) return;
  size();
  let dt = Math.min(0.12, ecoule || 0.016);

  // Un pas de calcul ne dépasse jamais 50 ms, sinon les objets rapides traverseraient les murs.
  const pas = Math.ceil(dt / 0.05);
  for (let i = 0; i < pas; i++) step(dt / pas);
  draw();

  // Toutes les 3 secondes, si l'image est trop lente, la qualité baisse d'un cran.
  monde.mesure += ecoule;
  if (monde.mesure > 0) monde.images++;
  if (monde.mesure > 3) {
    const parSeconde = (partie.fps = monde.images / monde.mesure);
    monde.mesure = monde.images = 0;
    if (parSeconde < 40) {
      const baisse = baisser();
      if (baisse == 2) qualite();
      else if (baisse) monde.mesure = -1;
    }
  }
}
