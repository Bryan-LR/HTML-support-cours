/* Atelier de cours : écran d'édition. Le projet vit dans localStorage, puis dans projet.json
   à côté des pages. Aucun serveur. */
(function(){
"use strict";
const A = window.ATELIER, CLE = 'atelier.projet';
const $ = s => document.querySelector(s);
const texte = $('#texte'), arbre = $('#arbre'), vue = $('#vue');
const champs = [...document.querySelectorAll('[data-c]')];
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

const BLOCS = [
  ['Titre ##', '## Titre\n\nLe texte.'],
  ['Nouvelle diapo', '---'],
  ['Liste', '- premier point\n- deuxième point'],
  ['Tableau', '| Colonne | Colonne |\n|---|---|\n| valeur | valeur |'],
  ['Image', null],
  ['Étapes', ':::etapes\nPremière étape.\n===\nDeuxième étape.\n===\nTroisième étape.\n:::'],
  ['Animation', 'anim'],
  ['Modifier l\'animation', 'modif'],
  ['Code', '```sh fichier.sh\ncommande\n```'],
  ['À retenir', ":::retenir\nL'essentiel.\n:::"],
  ['Attention', ':::attention\nLe piège.\n:::'],
  ['Dans la pratique', ':::terrain\nLe lien avec le métier.\n:::'],
  ['Exercice', ':::exo 10 min\nLa consigne.\n\n??? Solution\nLa solution.\n???\n:::'],
  ['Quiz', ':::ticket\n1. La question ? | Une réponse | **La bonne** | Une autre // Explication.\n:::'],
  ['Carte', ':::carte Titre\nAide-mémoire.\n:::'],
  ['Théorie +', ':::plus Pour aller plus loin\nLe complément.\n:::'],
];

const MODELES = {
  'Théorie': {texte: "## L'idée\n\nUne idée par section.\n\n:::retenir\nL'essentiel.\n:::\n\n:::plus Pour aller plus loin\nLe complément.\n:::"},
  'Atelier': {diapo: 'continu', activite: 'pratique', texte: '## Objectif\n\nCe qu\'on sait faire à la fin.\n\n## Étapes\n\n1. Première étape\n2. Deuxième étape\n\n:::attention\nLe piège.\n:::'},
  'Exercices': {diapo: 'continu', activite: 'exercices', texte: '## Exercice 1\n\n:::exo 10 min\nLa consigne.\n\n??? Solution\nLa solution.\n???\n:::'},
  'Quiz': {diapo: 'continu', activite: 'quiz', texte: '## Vérifier\n\n:::ticket\n1. La question ? | Une réponse | **La bonne** | Une autre // Explication.\n2. Une autre question ? | **Oui** | Non // Explication.\n:::'},
  'Aide-mémoire': {diapo: 'continu', annexe: true, texte: '## En bref\n\n:::carte Premier thème\nL\'essentiel.\n:::\n\n:::carte Deuxième thème\nL\'essentiel.\n:::'},
  'Page vide': {texte: '## Première section\n\n'},
};

const aujourdhui = () => new Date().toLocaleDateString('fr-CH', {day: '2-digit', month: '2-digit', year: 'numeric'});
const chapitre = (fichier, titre, partie, modele) => Object.assign(
  {fichier, titre, partie, chapeau: '', question: '', prerequis: '', activite: '', diapo: '', annexe: false, verrou: '', brut: false},
  MODELES[modele]);
const neuf = (titre = 'Mon cours') => ({
  titre, sousTitre: '', auteur: '', accent: '#2b5c8a', version: '0.1.0', date: aujourdhui(),
  admin: 'f4d65b2483b34a8d50bcf2c9e053077c4dc7c00b65008ce1988ce4eca45741c8', depot: '', branche: 'main',
  chapitres: [
    Object.assign(chapitre('bienvenue.html', 'Bienvenue', '', 'Page vide'), {texte: '## Bienvenue\n\nPrésentez le cours ici.'}),
    chapitre('premier-chapitre.html', 'Premier chapitre', 'Introduction', 'Théorie'),
  ],
});

let P = lireLocal() || neuf();
const premiereFois = !lireLocal();
let cur = 0, minuterie = 0;
let dossier = null, empreintes = {};     // dossier ouvert et contenu des pages à l'ouverture (conflits)

function lireLocal(){ try{ const p = JSON.parse(localStorage.getItem(CLE)); return valide(p) ? p : null; }catch(e){ return null; } }
function valide(p){
  return !!p && typeof p.titre === 'string' && Array.isArray(p.chapitres) && p.chapitres.length > 0 &&
    p.chapitres.every(c => c && /^[a-z0-9-]+\.html$/.test(c.fichier) && typeof c.titre === 'string' && typeof c.texte === 'string');
}
function etat(t){ $('#etat').textContent = t; }
function garder(){
  try{ localStorage.setItem(CLE, JSON.stringify(P)); etat('Brouillon gardé dans ce navigateur. Pensez à enregistrer ou à télécharger le cours.'); }
  catch(e){ etat('Le navigateur ne peut pas garder le brouillon : téléchargez le cours.'); }
}
function apercu(){
  const c = P.chapitres[cur], course = A.config(P);
  course.chapters[cur].file = 'apercu.html';
  course.solutionsLibres = true; course.apercu = true; course.repo = '';
  try{ localStorage.setItem('atelier.apercu', JSON.stringify({course, texte: c.brut ? '' : c.texte})); }catch(e){ return; }
  vue.src = 'apercu.html?' + Date.now();
}
function change(){ garder(); clearTimeout(minuterie); minuterie = setTimeout(apercu, 500); }

function dessinerArbre(){
  const nums = A.numeros(P.chapitres);
  let h = '', partie = null;
  P.chapitres.forEach((c, i) => {
    if(c.partie !== partie){
      partie = c.partie;
      if(partie) h += `<div class="partie" data-debut="${i}"><input value="${esc(partie)}" data-partie="${i}" aria-label="Nom de la section">
        <button data-a="s-haut" title="Monter la section">↑</button><button data-a="s-bas" title="Descendre la section">↓</button><button data-a="s-apres" title="Ajouter une section après celle-ci">+</button></div>`;
      else if(i) h += '<div class="partie"></div>';
    }
    const fixe = c.fichier === 'bienvenue.html';
    h += `<div class="ch${i === cur ? ' on' : ''}" data-i="${i}" ${fixe ? '' : 'draggable="true"'} tabindex="0"><i>${nums[i]}</i><span>${esc(c.titre || 'Sans titre')}</span>${fixe ? '<button data-a="s-apres" title="Ajouter une section juste après Bienvenue">+</button>' :
      '<button data-a="haut" title="Monter">↑</button><button data-a="bas" title="Descendre">↓</button><button data-a="oter" title="Supprimer">×</button>'}</div>`;
  });
  h += `<div class="ajout"><select id="modele" aria-label="Mise en page du nouveau chapitre">${Object.keys(MODELES).map(m => `<option>${m}</option>`).join('')}</select>
    <button data-a="chapitre">+ Chapitre</button><button data-a="partie">+ Section</button></div>`;
  arbre.innerHTML = h;
}
function montrer(i){
  cur = Math.max(0, Math.min(P.chapitres.length - 1, i));
  const c = P.chapitres[cur];
  champs.forEach(f => f.value = f.dataset.c === 'annexe' ? (c.annexe ? '1' : '') : c[f.dataset.c] || '');
  texte.value = c.texte;
  texte.hidden = c.brut; $('#blocs').hidden = c.brut; $('#brut').hidden = !c.brut;
  dessinerArbre(); apercu();
}

// Les chapitres d'une partie restent groupés : un déplacement adopte la partie du voisin rejoint.
function deplacer(de, vers){
  if(de < 1 || vers < 1 || vers >= P.chapitres.length || de === vers) return;
  const voisin = P.chapitres[vers].partie;
  const [c] = P.chapitres.splice(de, 1);
  c.partie = voisin; P.chapitres.splice(vers, 0, c);
  cur = vers; garder(); montrer(cur);
}
// sections : suites de chapitres de même nom ; Bienvenue reste en tête
function sections(){
  const g = [];
  P.chapitres.slice(1).forEach(c => { const d = g[g.length - 1]; if(d && d[0].partie === c.partie) d.push(c); else g.push([c]); });
  return g;
}
const finSection = i => { let k = i + 1; if(i > 0) while(k < P.chapitres.length && P.chapitres[k].partie === P.chapitres[i].partie) k++; return k; };
function deplacerSection(i, sens){
  const g = sections(), courant = P.chapitres[cur], k = g.findIndex(s => s.includes(P.chapitres[i]));
  if(k < 0 || !g[k + sens]) return;
  [g[k], g[k + sens]] = [g[k + sens], g[k]];
  P.chapitres = [P.chapitres[0], ...g.flat()];
  garder(); montrer(P.chapitres.indexOf(courant));
}
function nouvelleSection(at){
  const nom = (prompt('Nom de la nouvelle section :') || '').trim();
  if(!nom) return;
  if(P.chapitres.some(c => c.partie === nom)) return alert('Une section porte déjà ce nom.');
  ajouter(nom, at);
}
function ajouter(partie, position){
  const m = $('#modele').value, pris = P.chapitres.map(c => c.fichier);
  const titre = prompt('Titre du nouveau chapitre :', m === 'Page vide' ? '' : m);
  if(!titre) return;
  // après le dernier chapitre de la section courante ; une nouvelle section va à la position demandée
  let at = position === undefined ? P.chapitres.length : position;
  if(partie === undefined){
    partie = P.chapitres[cur].partie || (P.chapitres[cur + 1] || {}).partie || '';
    const dernier = P.chapitres.map(c => c.partie).lastIndexOf(partie);
    if(partie && dernier >= 0) at = dernier + 1;
  }
  P.chapitres.splice(at, 0, chapitre(A.slug(titre, pris), titre, partie, m));
  garder(); montrer(at);
}

arbre.addEventListener('click', e => {
  const a = e.target.closest('[data-a]'), ligne = e.target.closest('.ch'), i = ligne ? +ligne.dataset.i : -1;
  if(a){
    const tete = a.closest('[data-debut]'), s = tete ? +tete.dataset.debut : i;
    if(a.dataset.a === 's-haut') deplacerSection(s, -1);
    else if(a.dataset.a === 's-bas') deplacerSection(s, 1);
    else if(a.dataset.a === 's-apres') nouvelleSection(finSection(s));
    else if(a.dataset.a === 'haut') deplacer(i, i - 1);
    else if(a.dataset.a === 'bas') deplacer(i, i + 1);
    else if(a.dataset.a === 'oter'){
      if(confirm(`Supprimer « ${P.chapitres[i].titre} » ? Son texte est retiré du projet.`)){ P.chapitres.splice(i, 1); garder(); montrer(cur >= i ? cur - 1 : cur); }
    }
    else if(a.dataset.a === 'chapitre') ajouter();
    else if(a.dataset.a === 'partie') nouvelleSection(P.chapitres.length);
  } else if(ligne) montrer(i);
});
arbre.addEventListener('keydown', e => { const l = e.target.closest('.ch'); if(l && e.target === l && e.key === 'Enter') montrer(+l.dataset.i); });
arbre.addEventListener('change', e => {
  if(e.target.dataset.partie === undefined) return;
  let i = +e.target.dataset.partie; const ancien = P.chapitres[i].partie, nom = e.target.value.trim();
  while(i < P.chapitres.length && P.chapitres[i].partie === ancien) P.chapitres[i++].partie = nom;
  change(); dessinerArbre();
});
let pris = -1;
arbre.addEventListener('dragstart', e => { const l = e.target.closest('.ch'); if(l){ pris = +l.dataset.i; e.dataTransfer.setData('text/plain', l.dataset.i); } });
arbre.addEventListener('dragover', e => { const l = e.target.closest('.ch'); if(l && pris > 0){ e.preventDefault(); arbre.querySelectorAll('.sur').forEach(x => x.classList.remove('sur')); l.classList.add('sur'); } });
arbre.addEventListener('drop', e => { const l = e.target.closest('.ch'); if(l && pris > 0){ e.preventDefault(); deplacer(pris, +l.dataset.i); } pris = -1; });
arbre.addEventListener('dragend', () => { pris = -1; dessinerArbre(); });

champs.forEach(f => f.addEventListener('input', () => {
  const c = P.chapitres[cur], k = f.dataset.c;
  c[k] = k === 'annexe' ? !!f.value : f.value;
  change(); if(k === 'titre' || k === 'annexe') dessinerArbre();
}));
texte.addEventListener('input', () => { P.chapitres[cur].texte = texte.value; change(); });
$('#blocs').innerHTML = BLOCS.map(([n], i) => `<button type="button" data-b="${i}">+ ${esc(n)}</button>`).join('');
function inserer(bloc){
  // un bloc s'insère toujours entre deux lignes, après celle du curseur
  const v = texte.value, fin = v.indexOf('\n', texte.selectionEnd), at = fin < 0 ? v.length : fin;
  const avant = v.slice(0, at).replace(/\n+$/, ''), apres = v.slice(at).replace(/^\n+/, '');
  const debut = avant ? avant + '\n\n' : '';
  texte.value = debut + bloc + '\n' + (apres ? '\n' + apres : '');
  texte.focus(); texte.setSelectionRange(debut.length, debut.length + bloc.length);
  P.chapitres[cur].texte = texte.value; change();
}
$('#blocs').addEventListener('click', e => {
  const b = e.target.closest('[data-b]'); if(!b) return;
  const bloc = BLOCS[+b.dataset.b][1];
  if(bloc === null) $('#image').click();
  else if(bloc === 'anim') window.ANIM_EDITEUR.ouvrir('', '', (src, l) => inserer(blocAnim(src, l)));
  else if(bloc === 'modif') modifierAnim();
  else inserer(bloc);
});

const blocAnim = (src, legende) => '```anim' + (legende ? ' ' + legende : '') + '\n' + src + '\n```';
// l'animation sous le curseur ; s'il n'y en a qu'une dans le chapitre, celle-là
function modifierAnim(){
  const tous = [...texte.value.matchAll(/^```anim[ \t]*(.*)\n([\s\S]*?)\n```[ \t]*$/gm)], c = texte.selectionStart;
  const m = tous.find(x => c >= x.index && c <= x.index + x[0].length) || (tous.length === 1 ? tous[0] : null);
  if(!m) return alert(tous.length ? 'Cliquez d\'abord dans le texte de l\'animation à modifier.' : 'Ce chapitre n\'a pas encore d\'animation.');
  const de = m.index, fin = de + m[0].length, chap = P.chapitres[cur];
  window.ANIM_EDITEUR.ouvrir(m[2], m[1], (src, l) => {
    chap.texte = texte.value = texte.value.slice(0, de) + blocAnim(src, l) + texte.value.slice(fin); change();
  });
}

// ---------------------------------------------------------------- images : choisir, glisser, coller
async function ajouterImages(fichiers){
  if(P.chapitres[cur].brut) return;
  for(const f of fichiers){
    try{
      const nom = /^image\.\w+$/.test(f.name) ? '' : f.name.replace(/\.[^.]*$/, '');
      const legende = prompt('Légende de l\'image :', nom);
      if(legende === null) continue;
      inserer(`![${legende.replace(/[\[\]]/g, '')}](${await window.IMAGES.ajouter(f)})`);
    }catch(e){ alert(`Image « ${f.name} » non ajoutée : ${e.message}`); }
  }
}
$('#image').onchange = e => { const f = [...e.target.files]; e.target.value = ''; ajouterImages(f); };
texte.addEventListener('paste', e => { const f = [...e.clipboardData.files]; if(f.length){ e.preventDefault(); ajouterImages(f); } });
texte.addEventListener('dragover', e => { if(e.dataTransfer.types.includes('Files')) e.preventDefault(); });
texte.addEventListener('drop', e => { const f = [...e.dataTransfer.files]; if(f.length){ e.preventDefault(); ajouterImages(f); } });
// images du projet, à joindre aux fichiers ; enLigne : reprendre aussi celles déjà publiées à côté de l'atelier
async function images(enLigne){
  const f = {};
  for(const chemin of window.IMAGES.citees(P.chapitres.map(c => c.texte))){
    let b = await window.IMAGES.lire(chemin);
    if(!b && enLigne){ const r = await fetch(chemin); if(r.ok) b = await r.blob(); }
    if(b) f[chemin] = new Uint8Array(await b.arrayBuffer());
  }
  return f;
}

// ---------------------------------------------------------------- réglages, nouveau cours
async function sha256(s){
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
}
const dlg = $('#dCours'), form = dlg.querySelector('form'), CHAMPS_COURS = ['titre', 'sousTitre', 'auteur', 'accent', 'depot'];
function reglages(){ CHAMPS_COURS.forEach(k => form.elements[k].value = P[k] || ''); form.elements.mdp.value = ''; dlg.returnValue = ''; dlg.showModal(); }
dlg.addEventListener('close', async () => {
  if(dlg.returnValue !== 'ok') return;
  CHAMPS_COURS.forEach(k => P[k] = form.elements[k].value.trim());
  if(form.elements.mdp.value) P.admin = await sha256(form.elements.mdp.value);
  P.date = aujourdhui(); garder(); montrer(cur);
});
$('#bCours').onclick = reglages;
$('#bNouveau').onclick = () => {
  if(!confirm('Commencer un cours vide ? Le brouillon actuel est remplacé (téléchargez-le d\'abord pour le garder).')) return;
  P = neuf(); dossier = null; empreintes = {}; cur = 0; garder(); montrer(0); reglages();
};

// ---------------------------------------------------------------- ouvrir, importer
function prendre(p){
  if(!valide(p)) throw new Error('ce fichier n\'est pas un projet de cours');
  P = p; cur = 0; garder(); montrer(0);
}
$('#bImporter').onclick = () => $('#fichier').click();
$('#fichier').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if(!f) return;
  try{ const p = JSON.parse(await f.text()); dossier = null; empreintes = {}; prendre(p); }catch(err){ alert('Import impossible : ' + err.message); }
};
async function lire(d, nom){
  try{ return await (await (await d.getFileHandle(nom)).getFile()).text(); }
  catch(e){ if(e.name === 'NotFoundError') return null; throw e; }
}
const sansDossier = () => alert('Ce navigateur ne sait pas ouvrir un dossier (Edge et Chrome le font). Utilisez « Importer projet.json » et « Télécharger (ZIP) ».');
$('#bOuvrir').onclick = async () => {
  if(!window.showDirectoryPicker) return sansDossier();
  try{
    const d = await showDirectoryPicker({mode: 'readwrite'}), json = await lire(d, 'projet.json');
    if(json === null) throw new Error('pas de projet.json dans ce dossier (choisissez le dossier « cours »)');
    const p = JSON.parse(json);
    if(!valide(p)) throw new Error('projet.json illisible');
    // le disque fait foi : une page corrigée avec le mode édition n'est pas écrasée par projet.json
    const lus = {};
    for(const c of p.chapitres){
      const html = await lire(d, c.fichier);
      if(html === null) continue;
      lus[c.fichier] = html;
      const x = A.lirePage(html);
      if(x){ c.texte = x.texte; c.verrou = x.verrou; c.brut = false; } else c.brut = true;
    }
    try{                                  // images du dossier, pour l'aperçu
      const dimg = await d.getDirectoryHandle('img'), types = {png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml'};
      for(const chemin of window.IMAGES.citees(p.chapitres.map(c => c.texte))){
        try{ const f = await (await dimg.getFileHandle(chemin.slice(4))).getFile(); await window.IMAGES.poser(chemin, new Blob([f], {type: types[chemin.split('.').pop()]})); }catch(e){}
      }
    }catch(e){}
    dossier = d; empreintes = lus; prendre(p); etat(`Dossier « ${d.name} » ouvert.`);
  }catch(e){ if(e.name !== 'AbortError') alert('Ouverture impossible : ' + e.message); }
};

// ---------------------------------------------------------------- enregistrer, télécharger
async function moteur(){
  const f = {};
  for(const n of [...A.MOTEUR, 'atelier.html', 'atelier.js', 'atelier-export.js', 'atelier-images.js', 'anim-editeur.js', 'apercu.html']){
    const r = await fetch(n, {cache: 'no-store'});
    if(!r.ok) throw new Error(n + ' introuvable');
    f[n] = new Uint8Array(await r.arrayBuffer());
  }
  return f;
}
async function ecrire(d, chemin, contenu){
  const parts = chemin.split('/'), nom = parts.pop();
  for(const p of parts) d = await d.getDirectoryHandle(p, {create: true});
  const w = await (await d.getFileHandle(nom, {create: true})).createWritable();
  await w.write(contenu); await w.close();
}
$('#bDossier').onclick = async () => {
  if(!window.showDirectoryPicker) return sansDossier();
  try{
    const d = dossier || await showDirectoryPicker({mode: 'readwrite'});
    const out = A.fichiers(P);
    const modifies = [];
    for(const n of Object.keys(out).filter(n => n.endsWith('.html') && n !== 'index.html')){
      const disque = await lire(d, n);
      if(disque !== null && disque !== out[n] && disque !== empreintes[n]) modifies.push(n);
    }
    if(modifies.length && !confirm(`Ces pages ont changé dans le dossier depuis son ouverture (ou existaient déjà) :\n${modifies.join('\n')}\n\nLes remplacer ? Sinon, annulez puis « Ouvrir un dossier » pour les reprendre.`)) return;
    if(location.protocol !== 'file:' && await lire(d, 'app.js') === null) Object.assign(out, await moteur());
    Object.assign(out, await images(false));
    for(const [n, c] of Object.entries(out)){ await ecrire(d, n, c); if(typeof c === 'string') empreintes[n] = c; }
    dossier = d;
    etat(`Cours enregistré dans « ${d.name} ». Les pages des chapitres supprimés restent dans le dossier.`);
  }catch(e){ if(e.name !== 'AbortError') alert('Enregistrement impossible : ' + e.message); }
};

// ZIP sans compression (aucune bibliothèque)
const CRC = Array.from({length: 256}, (_, n) => { for(let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = u => { let c = ~0; for(const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(fichiers){
  const enc = new TextEncoder(), parts = [], central = [];
  let pos = 0;
  const bloc = (champs, ...suite) => {
    const n = champs.reduce((s, [t]) => s + t, 0), v = new DataView(new ArrayBuffer(n));
    let o = 0; champs.forEach(([t, x]) => { t === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += t; });
    return [new Uint8Array(v.buffer), ...suite];
  };
  Object.entries(fichiers).forEach(([nom, contenu]) => {
    const n = enc.encode('cours/' + nom), u = typeof contenu === 'string' ? enc.encode(contenu) : contenu, crc = crc32(u);
    const commun = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc], [4, u.length], [4, u.length], [2, n.length], [2, 0]];
    const local = bloc([[4, 0x04034b50], ...commun], n, u);
    central.push(...bloc([[4, 0x02014b50], [2, 20], ...commun, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]], n));
    parts.push(...local); pos += local.reduce((s, x) => s + x.length, 0);
  });
  const nb = Object.keys(fichiers).length, taille = central.reduce((s, x) => s + x.length, 0);
  return new Blob([...parts, ...central, ...bloc([[4, 0x06054b50], [2, 0], [2, 0], [2, nb], [2, nb], [4, taille], [4, pos], [2, 0]])], {type: 'application/zip'});
}
$('#bZip').onclick = async () => {
  try{
    const out = A.fichiers(P), complet = location.protocol !== 'file:';
    if(complet) Object.assign(out, await moteur());
    Object.assign(out, await images(complet));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(zip(out)); a.download = 'cours.zip';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    etat(complet ? 'ZIP complet téléchargé.' : 'ZIP du contenu téléchargé : copiez-le par-dessus un dossier « cours » qui contient déjà le moteur.');
  }catch(e){ alert('Téléchargement impossible : ' + e.message); }
};

montrer(0);
// première visite, atelier servi en http : on repart du cours publié à côté (projet.json)
if(premiereFois && location.protocol !== 'file:') fetch('projet.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(p => { if(p && valide(p)){ P = p; montrer(0); } }).catch(() => {});
})();
