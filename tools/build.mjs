// Assemble le jeu : retire les types, réunit tous les fichiers de src/ et le plan dans une seule page, galette-connexion.html
import fs from 'fs';
import crypto from 'crypto';
import { build } from 'esbuild';
const S = 'data/secteurs/',
  h = crypto.createHash('sha1');
for (const f of fs.readdirSync(S).sort()) h.update(fs.readFileSync(S + f));
const VERSION = h.digest('hex').slice(0, 8);
const r = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
  target: 'es2022',
  // les types sont retirés tels quels : aucune ligne n'est ajoutée au jeu
  tsconfigRaw: { compilerOptions: { alwaysStrict: false, useDefineForClassFields: false, target: 'ES2022' } },
  define: { VERSION: JSON.stringify(VERSION) },
});
// la page contient le plan de la ville et les quatre secteurs du centre ; les autres sont téléchargés en jouant
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'),
  sur = (t) => t.replace(/</g, '\\u003c'),
  plan = fs.readFileSync('data/plan.json', 'utf8'),
  depart =
    '{' +
    ['-1_-1', '0_-1', '-1_0', '0_0'].map((k) => `"${k}":` + fs.readFileSync(S + k + '.json', 'utf8')).join() +
    '}';
fs.writeFileSync(
  'galette-connexion.html',
  fs
    .readFileSync('src/page.html', 'utf8')
    .replace(
      '<!--JS-->',
      () =>
        `<script type="application/json" id="plan">${sur(plan)}</script><script type="application/json" id="depart">${sur(depart)}</script><script>${js}</script>`,
    ),
);
console.log((fs.statSync('galette-connexion.html').size / 1e6).toFixed(2) + ' Mo');
