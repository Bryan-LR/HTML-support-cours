/* Images ajoutées dans l'atelier : gardées dans ce navigateur (IndexedDB), sous leur chemin « img/… »,
   jusqu'à l'enregistrement dans le dossier ou le ZIP. Utilisé par atelier.html et apercu.html. */
(function(){
"use strict";
const MAX = 1600, TYPES = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg'};
let base = null;
const ouvrir = () => base || (base = new Promise((ok, ko) => {
  const r = indexedDB.open('atelier', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('images');
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
}));
async function demande(mode, f){
  const db = await ouvrir();
  return new Promise((ok, ko) => { const t = db.transaction('images', mode), r = f(t.objectStore('images'));
    t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error); });
}
const lire = chemin => demande('readonly', s => s.get(chemin));
const poser = (chemin, blob) => demande('readwrite', s => s.put(blob, chemin));

// photos et captures trop larges : réduites ; SVG et GIF (animés) gardés tels quels
async function reduire(f){
  if(f.type === 'image/svg+xml' || f.type === 'image/gif') return f;
  const img = await createImageBitmap(f);
  if(img.width <= MAX) return f;
  const c = Object.assign(document.createElement('canvas'), {width: MAX, height: Math.round(img.height * MAX / img.width)});
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, f.type, .85));
}
// ajoute un fichier et renvoie son chemin ; le nom contient une empreinte : deux images ne s'écrasent jamais
async function ajouter(f){
  const ext = TYPES[f.type];
  if(!ext) throw new Error('format non pris en charge (PNG, JPEG, WebP, GIF ou SVG)');
  const blob = await reduire(f);
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].slice(0, 4).map(x => x.toString(16).padStart(2, '0')).join('');
  const nom = (f.name || 'image').replace(/\.[^.]*$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'image';
  const chemin = `img/${nom}-${h}.${ext}`;
  await poser(chemin, blob);
  return chemin;
}
// chemins « img/… » cités dans les textes du projet
const citees = textes => [...new Set(textes.flatMap(t => [...t.matchAll(/(?:!\[[^\]]*\]\(|"src":")(img\/[^)\s"]+)/g)].map(m => m[1])))];

window.IMAGES = {ajouter, lire, poser, citees};
})();
