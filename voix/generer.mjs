// Fabrique les voix du jeu avec Gemini (Google), à partir de repliques-gemini.json.
//
//   node voix/generer.mjs                  la suite : l'histoire d'abord, puis tout le reste
//   node voix/generer.mjs b c              seulement ces lots : a histoire, b Piccante, c passants et marchands, d métro, e cris
//   node voix/generer.mjs a1-03-mado       refait une réplique précise
//
// La clé Google est lue dans le fichier .env, à la racine du projet : GOOGLE_AUDIO_AI=ta_clé
// Ce fichier est ignoré par Git. Sans lui, la clé est demandée au clavier, sans s'afficher.
// Les sons déjà faits ne sont pas refaits : on peut arrêter et relancer quand on veut.
// L'offre gratuite de Google donne 10 sons par jour : relancer la même commande chaque jour.
import fs from 'fs';
import path from 'path';

const ICI = import.meta.dirname,
  SONS = path.join(ICI, 'sons'),
  TOUT = JSON.parse(fs.readFileSync(path.join(ICI, 'repliques-gemini.json'), 'utf8')),
  // les essais du programme passent par un faux service, sur cette machine seulement
  ESSAI = /^http:\/\/localhost:\d+$/.test(process.env.GEMINI_ESSAI || '') && process.env.GEMINI_ESSAI,
  ADRESSE = (ESSAI || 'https://generativelanguage.googleapis.com') + '/v1beta/interactions',
  MODELE = 'gemini-3.8-flash-tts',
  attendre = (secondes) => new Promise((r) => setTimeout(r, (ESSAI ? 0.01 : 1) * secondes * 1000));

const demandes = process.argv.slice(2).length ? process.argv.slice(2) : ['a', 'b', 'c', 'd', 'e'],
  precise = (r) => demandes.includes(r.fichier),
  inconnues = demandes.filter((d) => !TOUT.some((r) => r.lot == d || r.fichier == d));
if (inconnues.length) fin(`Je ne connais pas : ${inconnues.join(', ')}`);

const fichier = (r) => path.join(SONS, r.fichier + '.wav'),
  aFaire = TOUT.filter((r) => precise(r) || (demandes.includes(r.lot) && !fs.existsSync(fichier(r))));
if (!aFaire.length) fin('Tous ces sons sont déjà faits.', 0);

const ENV = path.join(ICI, '..', '.env');
if (fs.existsSync(ENV)) process.loadEnvFile(ENV);
const cle = (process.env.GOOGLE_AUDIO_AI || (await demandeCle())).trim();
if (!cle) fin('Aucune clé saisie.');
fs.mkdirSync(SONS, { recursive: true });
console.log(`${aFaire.length} réplique(s) à fabriquer.`);
let faits = 0;
for (const r of aFaire) {
  const son = await fabrique(r);
  // on écrit d'abord à côté : un arrêt brutal ne laisse jamais un son coupé
  fs.writeFileSync(fichier(r) + '.tmp', son);
  fs.renameSync(fichier(r) + '.tmp', fichier(r));
  faits++;
  console.log(`✓ ${r.fichier}  (${faits}/${aFaire.length})`);
}
console.log('Terminé. À écouter : http://localhost:5188/voix/ecouter.html');
process.exit(0);

/** Demande un son à Google. En cas de surcharge, patiente et réessaie. */
async function fabrique(r) {
  for (let essai = 1; ; essai++) {
    let reponse, corps;
    try {
      reponse = await fetch(ADRESSE, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': cle },
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          model: MODELE,
          input: [
            {
              type: 'user_input',
              content: [
                { type: 'text', text: r.texte, annotations: [{ type: 'speech_metadata', style: r.style }] },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice: r.voix }] },
        }),
      });
      corps = await reponse.json().catch(() => ({}));
    } catch {
      reponse = { ok: false, status: 0 };
    }
    if (reponse.ok) {
      const blocs = (corps.steps || [])
          .filter((s) => s.type == 'model_output')
          .flatMap((s) => s.content || [])
          .filter((c) => c.type == 'audio' && c.data),
        son = blocs.length && Buffer.from(blocs.at(-1).data, 'base64');
      if (son && son.length > 44 && son.toString('latin1', 0, 4) == 'RIFF') return son;
    }
    const message = String(corps?.error?.message || '')
        .replaceAll(cle, '…')
        .slice(0, 300),
      passager = reponse.ok || !reponse.status || reponse.status == 429 || reponse.status >= 500;
    if (!passager) fin(`Google refuse la demande (${reponse.status}). ${message}`);
    if (/per day/i.test(message)) {
      const reste = TOUT.filter((x) => !fs.existsSync(fichier(x))).length;
      fin(
        `C'est tout pour aujourd'hui : ${faits} son(s) fait(s), il en reste ${reste}.\n` +
          `Relance la même commande demain. Google précise : ${message}`,
        0,
      );
    }
    if (essai == 4)
      fin(
        reponse.status == 429
          ? `Limite de Google atteinte. Relance la même commande plus tard : elle reprendra ici. ${message}`
          : `Pas de son pour ${r.fichier} après 4 essais. ${message}`,
      );
    console.log(`… Google fait patienter (${reponse.status || 'réseau'}), nouvel essai dans ${essai * 20} s`);
    await attendre(essai * 20);
  }
}

/** Lit la clé au clavier sans l'afficher. */
function demandeCle() {
  if (!process.stdin.isTTY) fin('Lance cette commande dans un terminal, pour pouvoir y coller ta clé.');
  process.stdout.write('Colle ta clé Google puis appuie sur Entrée (elle ne s’affiche pas) : ');
  return new Promise((rend) => {
    let saisie = '';
    process.stdin.setRawMode(true).setEncoding('utf8').resume();
    process.stdin.on('data', function lit(t) {
      for (const c of t) {
        if (c == '\u0003') process.exit(1);
        if (c == '\r' || c == '\n') {
          process.stdin.off('data', lit).setRawMode(false).pause();
          console.log();
          return rend(saisie.replace(/\x1b?\[20[01]~/g, ''));
        }
        saisie = c == '\u007f' ? saisie.slice(0, -1) : saisie + c;
      }
    });
  });
}

function fin(message, code = 1) {
  console.log(message);
  process.exit(code);
}
