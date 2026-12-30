// Faux navigateur minimal, pour utiliser hors de la page des bibliothèques qui en attendent un (voir map.mjs)
globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.document = { currentScript: { src: 'http://x/' } };
