// Mémoire de la ville, sans affichage : node --expose-gc tools/memoire.mjs [dossier] [niveau] — construit le centre, puis traverse, en Mo
import { build } from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
const base = path.resolve(process.argv[2] || '.'),
  niv = process.argv[3] || '0',
  lis = (f) => JSON.parse(fs.readFileSync(path.join(base, 'data', f))),
  neuf = fs.existsSync(path.join(base, 'data/plan.json'));
const nul = () =>
  new Proxy(function () {}, {
    get: (t, k) =>
      k === Symbol.toPrimitive ? () => 0 : k == 'width' ? 10 : k == 'data' ? new Uint8ClampedArray(4) : nul(),
    apply: () => nul(),
    set: () => true,
  });
const el = () => ({
  width: 1,
  height: 1,
  style: {},
  getContext: () =>
    new Proxy(
      {},
      {
        get: (t, k) =>
          k == 'getImageData'
            ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
            : k == 'createImageData'
              ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
              : k == 'measureText'
                ? () => ({ width: 10 })
                : k in t
                  ? t[k]
                  : nul(),
        set: (t, k, v) => ((t[k] = v), true),
      },
    ),
});
Object.assign(globalThis, {
  document: { createElement: el, createElementNS: el },
  matchMedia: () => ({ matches: true }),
  location: { search: '?image=' + niv },
  localStorage: {},
  devicePixelRatio: 2,
  window: globalThis,
});
globalThis.fetch = async (u) => ({
  ok: true,
  json: () => JSON.parse(fs.readFileSync(path.join(base, u.split('?')[0]))),
});
const out = path.join(os.tmpdir(), 'galette-' + process.pid + '.mjs');
await build({
  stdin: {
    contents: "export{City}from'./src/ville/ville.ts';export{makeMaterials}from'./src/image/textures.ts'",
    resolveDir: base,
  },
  bundle: true,
  format: 'esm',
  outfile: out,
  define: { VERSION: '"x"' },
  logLevel: 'error',
});
const { City, makeMaterials } = await import(pathToFileURL(out));
fs.rmSync(out);
const mem = () => {
    gc();
    gc();
    const m = process.memoryUsage();
    return Math.round((m.heapUsed + m.arrayBuffers) / 1e6);
  },
  libre = (C) =>
    C.group.traverse((m) => {
      const g = m.geometry;
      if (g && !m.isInstancedMesh)
        for (const a of [...Object.values(g.attributes), g.index]) a?.onUploadCallback?.();
    });
const o = { avant: mem() };
let D, dep;
if (neuf) {
  D = lis('plan.json');
  dep = Object.fromEntries(['-1_-1', '0_-1', '-1_0', '0_0'].map((k) => [k, lis('secteurs/' + k + '.json')]));
} else D = lis('map.json');
const M = makeMaterials();
o.matieres = mem();
const scene = { add() {}, remove() {} },
  C = new City(D, M, scene);
D = null;
const d = dep;
dep = null;
await C.build(() => {}, 56, -4, d);
libre(C);
if (d) for (const k in d) delete d[k];
o.centre = mem();
if (process.argv[4]) {
  const P = neuf
    ? [
        [-2006, -862],
        [1475, -1869],
        [3013, -882],
        [1807, 2769],
        [-939, 2700],
      ]
    : [
        [-1500, -300],
        [-2380, 470],
        [560, 810],
      ];
  let pic = 0;
  for (const [x, z] of P) {
    if (C.attends) await C.attends(x, z);
    else C.avance(x, z, Infinity);
    libre(C);
    pic = Math.max(pic, mem());
  }
  o.picTrajet = pic;
}
const pese = (n, f) => {
  const a = mem();
  f();
  o[n] = a - mem();
};
pese('grilleRues', () => {
  C.rgrid = 0;
});
pese('graphes', () => {
  C.car = C.ped = 0;
});
pese('relief', () => {
  C.relief.cells = C.relief.par = 0;
});
pese('blocs', () => {
  C.group.clear();
  C.fixes = 0;
  for (const t of C.tuiles.values()) t.blocs = 0;
});
pese('tuiles', () => {
  C.tuiles = C.actifs = C.file = 0;
});
pese('murs', () => {
  C.grid = C.circ = C.bgrid = 0;
});
pese('plan', () => {
  C.D = C.voies = C.waterP = C.parks = C.grands = C.sansJardin = 0;
});
console.log(path.basename(base), JSON.stringify(o));
process.exit(0);
