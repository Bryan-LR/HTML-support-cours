// Contrôles sans dépendance :  node tests/check.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
await import('../cours/atelier-export.js');
const A = globalThis.ATELIER, d = new URL('../cours/', import.meta.url);
const lire = f => readFileSync(new URL(f, d), 'utf8');

for(const f of readdirSync(d).filter(f => f.endsWith('.js'))) execFileSync(process.execPath, ['--check', fileURLToPath(new URL(f, d))]);

const p = JSON.parse(lire('projet.json'));
const noms = p.chapitres.map(c => c.fichier);
assert.equal(new Set(noms).size, noms.length, 'noms de fichiers en double');
assert.equal(noms[0], 'bienvenue.html');
for(const [n, c] of Object.entries(A.fichiers(p))) if(n !== 'projet.json') assert.equal(lire(n), c, `${n} : relancer node tests/generer.mjs`);
for(const c of p.chapitres){
  const x = A.lirePage(A.page(p, {...c, verrou: 'ferme', texte: c.texte + '\n</script>'}));
  assert.ok(x, `${c.fichier} : page non relisible`);
  assert.equal(x.texte, c.texte.replace(/\s+$/, '') + '\n</script>');
  assert.equal(x.verrou, 'ferme');
}
assert.equal(A.slug('Été & données', []), 'ete-donnees.html');
assert.equal(A.slug('Atelier', []), 'atelier-2.html');
for(const f of A.MOTEUR) lire(f);
console.log('Tout est bon.');
