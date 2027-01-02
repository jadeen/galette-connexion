/**
 * Sons, musiques et voix. Bruitages et musiques sont entièrement fabriqués par le navigateur ;
 * seules les voix des personnages sont des fichiers, dans data/voix/.
 *
 * Deux briques suffisent : une note (tone), produite par un oscillateur, et un souffle (hiss), découpé
 * dans du bruit au hasard. Pas, chocs, klaxon et radio sont des assemblages de ces deux briques.
 */
import VOIX from '../../data/voix/voix.json';

/**
 * Moteur audio du navigateur. Il ne démarre qu'après un clic du joueur, c'est une règle des navigateurs.
 */
let contexte: AudioContext,
  /** Volume général. */
  sortie: GainNode,
  /** Les deux oscillateurs du bruit de moteur, et leur volume. */
  moteurSons: OscillatorNode[],
  moteurVolume: GainNode,
  /** Une seconde de bruit au hasard, réutilisée partout. */
  bruit: AudioBuffer,
  radioVolume: GainNode,
  /** Station de radio écoutée ; −1 si elle est éteinte. */
  station = -1,
  minuterie: number,
  temps = 0,
  prochain = 0;

/** Réglages du son : on (son général), voice (voix des personnages). */
export const snd = { on: true, voice: true };

/** Prépare le son au premier clic ; les fois suivantes, le remet simplement en marche. */
export function initAudio() {
  if (contexte) return contexte.resume();
  contexte = new (window.AudioContext || window.webkitAudioContext)();
  sortie = contexte.createGain();
  sortie.gain.value = 0.5;
  const compresseur = contexte.createDynamicsCompressor();
  sortie.connect(compresseur).connect(contexte.destination);
  const tampon = contexte.createBuffer(1, contexte.sampleRate, contexte.sampleRate),
    donnees = tampon.getChannelData(0);
  for (let i = 0; i < donnees.length; i++) donnees[i] = Math.random() * 2 - 1;
  bruit = tampon;
  moteurSons = [contexte.createOscillator(), contexte.createOscillator()];
  moteurSons[0].type = 'sawtooth';
  moteurSons[1].type = 'square';
  const filtre = contexte.createBiquadFilter();
  filtre.type = 'lowpass';
  filtre.frequency.value = 420;
  moteurVolume = contexte.createGain();
  moteurVolume.gain.value = 0;
  moteurSons.forEach((o) => {
    o.connect(filtre);
    o.start();
  });
  filtre.connect(moteurVolume).connect(sortie);
  radioVolume = contexte.createGain();
  radioVolume.gain.value = 0.3;
  radioVolume.connect(sortie);
}

/** Coupe ou rétablit tout le son. */
export const mute = (muet: boolean) => {
  snd.on = !muet;
  if (sortie) sortie.gain.value = muet ? 0 : 0.5;
};

/** Règle le bruit du moteur : allumé ou non, vitesse, et pédale enfoncée de 0 à 1. */
export function engine(allume: any, vitesse: number, pedale: number) {
  if (!contexte) return;
  const t = contexte.currentTime,
    rapport = (vitesse % 9) / 9,
    frequence = 42 + rapport * 55 + Math.min(vitesse, 30) * 1.4;
  moteurSons[0].frequency.setTargetAtTime(frequence, t, 0.06);
  moteurSons[1].frequency.setTargetAtTime(frequence / 2, t, 0.06);
  moteurVolume.gain.setTargetAtTime(allume ? 0.07 + pedale * 0.07 : 0, t, 0.08);
}

/**
 * Joue une note.
 * hauteur : hauteur en hertz ; duree : durée ; force : force ; quand : retard ; arrivee : hauteur d'arrivée si la note glisse ; vers : sortie.
 */
function note(
  hauteur: number,
  duree: number,
  type: OscillatorType = 'sine',
  force: number = 0.2,
  quand: number = 0,
  arrivee: number | null = null,
  vers: AudioNode = sortie,
) {
  if (!contexte) return;
  quand += contexte.currentTime;
  const oscillateur = contexte.createOscillator(),
    volume = contexte.createGain();
  oscillateur.type = type;
  oscillateur.frequency.setValueAtTime(hauteur, quand);
  if (arrivee) oscillateur.frequency.exponentialRampToValueAtTime(arrivee, quand + duree);
  volume.gain.setValueAtTime(0, quand);
  volume.gain.linearRampToValueAtTime(force, quand + 0.012);
  volume.gain.exponentialRampToValueAtTime(0.0008, quand + duree);
  oscillateur.connect(volume).connect(vers);
  oscillateur.start(quand);
  oscillateur.stop(quand + duree + 0.02);
}

/**
 * Joue un souffle : du bruit filtré autour d'une fréquence. finesse : finesse du filtre (plus grand = plus sifflant).
 */
function souffle(
  duree: number,
  frequence: number,
  force: number,
  quand: number = 0,
  finesse: number = 1,
  vers: AudioNode = sortie,
) {
  if (!contexte) return;
  quand += contexte.currentTime;
  const source = contexte.createBufferSource();
  source.buffer = bruit;
  const filtre = contexte.createBiquadFilter();
  filtre.type = 'bandpass';
  filtre.frequency.value = frequence;
  filtre.Q.value = finesse;
  const volume = contexte.createGain();
  volume.gain.setValueAtTime(force, quand);
  volume.gain.exponentialRampToValueAtTime(0.0008, quand + duree);
  source.connect(filtre).connect(volume).connect(vers);
  source.start(quand, Math.random() * 0.5);
  source.stop(quand + duree);
}

/** Bruitages, rangés par nom : sfx.coin() joue le son d'une pièce ramassée. */
export const sfx = {
  step: () => souffle(0.06, 900 + Math.random() * 500, 0.1),
  hit: (k = 1) => {
    souffle(0.3, 320, 0.8 * k);
    note(90, 0.25, 'triangle', 0.4 * k, 0, 40);
  },
  coin: () => {
    note(880, 0.12, 'triangle', 0.2);
    note(1320, 0.3, 'triangle', 0.2, 0.08);
  },
  ok: () => [523, 659, 784, 1047].forEach((f, i) => note(f, 0.35, 'triangle', 0.18, i * 0.1)),
  bad: () => [330, 262, 196].forEach((f, i) => note(f, 0.4, 'sawtooth', 0.1, i * 0.16)),
  horn: () => {
    note(410, 0.4, 'square', 0.07);
    note(515, 0.4, 'square', 0.07);
  },
  splash: () => {
    souffle(0.9, 700, 0.9, 0, 0.5);
    souffle(0.5, 1800, 0.4, 0.1);
  },
  door: () => {
    souffle(0.1, 250, 0.7);
    note(120, 0.1, 'square', 0.1);
  },
  wings: () => {
    for (let i = 0; i < 7; i++) souffle(0.05, 1500, 0.14, i * 0.07);
  },
  skid: () => souffle(0.12, 1700, 0.09, 0, 6),
  blip: () => note(660, 0.05, 'square', 0.04),
  ouch: () => note(330, 0.22, 'sawtooth', 0.09, 0, 180),
};

// Deux airs originaux : une danse à la bombarde et un morceau électro
/** Stations de radio : n (nom), bpm (battements par minute), k (genre de musique). */
const STATIONS = [
  { n: 'Radio Roazhon', bpm: 126, k: 'dans' },
  { n: 'Vilaine FM', bpm: 112, k: 'electro' },
];

/** Airs originaux : chaque nombre est un demi-ton au-dessus de la note de base, null est un silence. */
const airDanse = [
    7, 7, 9, 10, 9, 7, 5, 7, 3, 3, 5, 7, 5, 3, 2, 0, 7, 9, 10, 12, 10, 9, 7, 9, 5, 7, 5, 3, 2, 3, 0, 0,
  ],
  airElectro = [0, null, 7, null, 10, 7, null, 12, null, 10, 7, null, 5, null, 3, 5];

/** Hauteur en hertz d'une note située n demi-tons au-dessus de la note de base. */
const hz = (demiTons: number, base: number = 220): number => base * 2 ** (demiTons / 12);

/**
 * La radio. next() passe à la station suivante, start() l'allume, vol() règle son volume.
 * La musique est écrite en direct : toutes les 90 ms, on programme les notes des 300 ms à venir.
 */
export const radio = {
  next() {
    station = station >= STATIONS.length - 1 ? -1 : station + 1;
    this.run();
    return station < 0 ? 'Radio éteinte' : STATIONS[station].n;
  },
  start() {
    if (station < 0) {
      station = 0;
      this.run();
      return STATIONS[0].n;
    }
    return null;
  },
  run() {
    clearInterval(minuterie);
    if (station < 0 || !contexte) return;
    prochain = contexte.currentTime + 0.1;
    temps = 0;
    minuterie = setInterval(() => {
      const s = STATIONS[station],
        d = 60 / s.bpm / 2;
      if (prochain < contexte.currentTime - 0.5) prochain = contexte.currentTime + 0.05;
      while (prochain < contexte.currentTime + 0.3) {
        const t = prochain - contexte.currentTime,
          i = temps;
        if (s.k == 'dans') {
          const n = airDanse[i % 32],
            oct = (i >> 5) % 2 ? 2 : 1;
          note(hz(n, 220 * oct), d * 1.05, 'sawtooth', 0.13, t, null, radioVolume);
          note(hz(n, 440 * oct), d, 'square', 0.035, t, null, radioVolume);
          if (i % 8 == 0) {
            note(110, d * 8, 'sawtooth', 0.07, t, null, radioVolume);
            note(165, d * 8, 'sawtooth', 0.05, t, null, radioVolume);
          }
          if (i % 4 == 0) note(120, 0.16, 'sine', 0.55, t, 48, radioVolume);
          if (i % 4 == 2) souffle(0.09, 2400, 0.22, t, 1, radioVolume);
          if (i % 2) souffle(0.03, 7000, 0.1, t, 1, radioVolume);
        } else {
          const c = [0, 0, -4, -2][(i >> 4) % 4],
            n = airElectro[i % 16];
          if (n !== null) note(hz(n + c, 330), d * 1.5, 'triangle', 0.16, t, null, radioVolume);
          note(hz(c, i % 2 ? 110 : 55), d * 0.8, 'square', 0.11, t, null, radioVolume);
          if (i % 2 == 0) note(130, 0.16, 'sine', 0.6, t, 45, radioVolume);
          if (i % 4 == 2) souffle(0.13, 1700, 0.3, t, 0.7, radioVolume);
          souffle(0.03, 8000, 0.09, t + d / 2, 1, radioVolume);
          if (i % 16 == 0)
            for (const q of [0, 3, 7]) note(hz(q + c, 165), d * 14, 'sawtooth', 0.025, t, null, radioVolume);
        }
        prochain += d;
        temps++;
      }
    }, 90);
  },
  vol(v: number) {
    if (radioVolume) radioVolume.gain.setTargetAtTime(v, contexte.currentTime, 0.3);
  },
};

/** Une voix enregistrée : f (fichier), v (version), g (volume). Rangées par texte, par tools/voix.mjs. */
type Voix = { f: string; v: string; g: number };
const voixDe = (texte: string): Voix | undefined => (VOIX as Record<string, Voix>)[texte];

/** Voix déjà demandées, prêtes à jouer. */
const chargees = new Map<string, Promise<AudioBuffer>>();
let /** Change à chaque réplique : une voix arrivée trop tard ne parle pas par-dessus la suivante. */
  tour = 0,
  /** La voix enregistrée en train de parler, et de quoi mesurer sa force. */
  source: AudioBufferSourceNode = null,
  mesure: AnalyserNode,
  onde: Float32Array<ArrayBuffer>,
  /** La réplique en cours a-t-elle une voix enregistrée ? */
  enregistree = false;

/** Télécharge une voix, une seule fois. */
function charge(voix: Voix) {
  let son = chargees.get(voix.f);
  if (!son) {
    son = fetch(`data/voix/${voix.f}.m4a?v=${voix.v}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('voix absente'))))
      .then((octets) => contexte.decodeAudioData(octets));
    son.catch(() => chargees.delete(voix.f));
    chargees.set(voix.f, son);
  }
  return son;
}

/** Prépare les voix d'un dialogue, pour qu'elles partent sans attendre. */
export function prepareVoix(textes: string[]) {
  if (!contexte || !snd.voice || !snd.on) return;
  for (const voix of textes.map(voixDe)) if (voix) charge(voix).catch(() => {});
}

/**
 * Fait dire un texte : par sa voix enregistrée si elle existe, sinon par la synthèse du navigateur.
 * hauteur : hauteur de la voix de synthèse.
 */
export function say(texte: string, hauteur: number = 1) {
  hush();
  if (!snd.voice || !snd.on) return;
  const voix = contexte && voixDe(texte);
  if (!voix) return synthese(texte, hauteur);
  const moi = tour,
    trop = new Promise<never>((_, non) => setTimeout(non, 2500));
  enregistree = true;
  Promise.race([charge(voix), trop]).then(
    (son) => moi == tour && joue(son, voix.g),
    () => {
      if (moi != tour) return;
      enregistree = false;
      synthese(texte, hauteur);
    },
  );
}

/** Joue une voix enregistrée, en mesurant sa force au passage. */
function joue(son: AudioBuffer, force: number) {
  if (!mesure) {
    mesure = contexte.createAnalyser();
    mesure.fftSize = 1024;
    onde = new Float32Array(mesure.fftSize);
    mesure.connect(sortie);
  }
  const volume = contexte.createGain(),
    s = (source = contexte.createBufferSource());
  volume.gain.value = force;
  s.buffer = son;
  s.connect(volume).connect(mesure);
  s.onended = () => {
    volume.disconnect();
    if (source == s) source = null;
  };
  s.start();
}

/** Fait lire un texte par la voix de synthèse du navigateur. */
function synthese(texte: string, hauteur: number) {
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(texte.replace(/[«»]/g, ''));
  u.lang = 'fr-FR';
  const v = speechSynthesis.getVoices().filter((q) => q.lang.startsWith('fr'));
  if (v.length) u.voice = v[Math.floor(hauteur * 7) % v.length];
  u.pitch = hauteur;
  u.rate = 1.08;
  speechSynthesis.speak(u);
}

/**
 * Force de la voix enregistrée, pour ouvrir la bouche : de 0,03 à 1 quand elle parle, 0 quand elle a fini.
 * null si la réplique n'a pas de voix enregistrée : le personnage fait alors semblant.
 */
export function forceVoix(): number | null {
  if (!enregistree) return null;
  if (!source) return 0;
  mesure.getFloatTimeDomainData(onde);
  let somme = 0;
  for (const x of onde) somme += x * x;
  return Math.max(0.03, Math.min(1, Math.sqrt(somme / onde.length) / 0.32));
}

/** Fait taire la voix. */
export function hush() {
  tour++;
  enregistree = false;
  source?.stop();
  source = null;
  window.speechSynthesis?.cancel();
}

// métro : carillon des portes, souffle des portes palières, roulement
Object.assign(sfx, {
  carillon: () => [784, 659, 523].forEach((f, i) => note(f, 0.5, 'sine', 0.16, i * 0.16)),
  portes: () => {
    souffle(0.45, 900, 0.28, 0, 0.6);
    note(150, 0.12, 'square', 0.05, 0.42);
  },
  gong: () => [523, 784].forEach((f, i) => note(f, 0.7, 'sine', 0.15, i * 0.22)),
  rampe: () => souffle(0.05, 420, 0.06, 0, 3),
});

/** Roulement du métro : la source, son volume et son filtre. */
let roulement: AudioBufferSourceNode, roulementVolume: GainNode, roulementFiltre: BiquadFilterNode;

/** Règle le bruit de roulement du métro d'après sa vitesse. */
export function roule(vitesse: number) {
  if (!contexte) return;
  if (!roulement) {
    if (!vitesse) return;
    roulement = contexte.createBufferSource();
    roulement.buffer = bruit;
    roulement.loop = true;
    roulementFiltre = contexte.createBiquadFilter();
    roulementFiltre.type = 'lowpass';
    roulementVolume = contexte.createGain();
    roulementVolume.gain.value = 0;
    roulement.connect(roulementFiltre).connect(roulementVolume).connect(sortie);
    roulement.start();
  }
  const t = contexte.currentTime;
  roulementFiltre.frequency.setTargetAtTime(140 + vitesse * 38, t, 0.15);
  roulementVolume.gain.setTargetAtTime(Math.min(0.3, vitesse * 0.022), t, 0.15);
}
