// Prépare les voix pour le jeu : voix/sons/*.wav (fabriqués par voix/generer.mjs) → data/voix/*.m4a, bien plus légers.
// À relancer après chaque série de nouveaux sons, puis « npm run build ». Utilise afconvert, fourni avec macOS.
// Les passants ont deux voix par réplique (fichiers en -f et -h) : le jeu ne sait pas encore choisir, on les laisse de côté.
import fs from 'fs';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
const DE = 'voix/sons/',
  VERS = 'data/voix/',
  fiches = {};
fs.mkdirSync(VERS, { recursive: true });
for (const r of JSON.parse(fs.readFileSync('voix/repliques-gemini.json', 'utf8'))) {
  const source = DE + r.fichier + '.wav',
    sortie = VERS + r.fichier + '.m4a';
  if (/-[fh]$/.test(r.fichier) || !fs.existsSync(source)) continue;
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', source, sortie]);
  fiches[r.affiche] = {
    f: r.fichier,
    // change avec le son : le navigateur du joueur ne garde pas une ancienne version
    v: crypto.createHash('sha1').update(fs.readFileSync(source)).digest('hex').slice(0, 8),
    g: volume(source),
  };
}
fs.writeFileSync(VERS + 'voix.json', JSON.stringify(fiches, null, 1) + '\n');
const poids = Object.values(fiches).reduce((s, q) => s + fs.statSync(VERS + q.f + '.m4a').size, 0);
console.log(`${Object.keys(fiches).length} voix, ${Math.round(poids / 1000)} ko`);

/** Réglage de volume qui met toutes les voix au même niveau, sans saturer. */
function volume(wav) {
  const b = fs.readFileSync(wav),
    debut = b.indexOf('data') + 8,
    pas = 480,
    forces = [];
  let pic = 0;
  for (let i = debut; i + pas * 2 <= b.length; i += pas * 2) {
    let s = 0;
    for (let j = 0; j < pas; j++) {
      const x = b.readInt16LE(i + j * 2) / 32768;
      s += x * x;
      pic = Math.max(pic, Math.abs(x));
    }
    const force = Math.sqrt(s / pas);
    if (force > 0.02) forces.push(force);
  }
  const moyenne = forces.reduce((a, x) => a + x, 0) / forces.length;
  return +Math.min(0.25 / moyenne, 1.8 / pic).toFixed(2);
}
