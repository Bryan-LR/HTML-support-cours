// Réécrit config.js, index.html et les pages à partir de cours/projet.json.
//   node tests/generer.mjs
import { readFileSync, writeFileSync } from 'node:fs';
await import('../cours/atelier-export.js');
const d = new URL('../cours/', import.meta.url);
const p = JSON.parse(readFileSync(new URL('projet.json', d), 'utf8'));
for(const [n, c] of Object.entries(globalThis.ATELIER.fichiers(p))) if(n !== 'projet.json') writeFileSync(new URL(n, d), c);
console.log(`${p.chapitres.length} chapitres écrits.`);
