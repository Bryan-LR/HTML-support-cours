/* =========================================================================
   ANNOTATIONS PERSONNELLES — chacun (élève, formateur) peut annoter n'importe
   quel bloc de n'importe quelle page. Aucun contenu de cours ici.

   - Stockage automatique dans ce navigateur (localStorage, clé geo.annotations).
   - Export / import d'un fichier JSON simple : sauvegarde, changement de poste,
     partage (le formateur distribue ses annotations à la classe).
   - Une annotation est rattachée à un bloc par une « ancre » calculée depuis son
     contenu stable (id, titre, légende, texte). Si le bloc change trop, elle n'est
     pas perdue : elle s'affiche en bas de page, « Annotations non rattachées ».
   Démarre à l'événement « cours:ready » émis par app.js.
   ========================================================================= */
(function(){
"use strict";
document.addEventListener('cours:ready', init);

function init(){
const doc = document.querySelector('.doc');
if(!doc || !window.GEO) return;
const S = GEO.store, esc = GEO.esc, root = document.documentElement, PAGE = GEO.FILE;
const FORMAT = 'cours-annotations', OLD_FORMATS = [], VERSION = 1;
// Chaque annotation a un titre (son importance) et une couleur. Le format JSON n'a pas changé : title + type,
// où type est la couleur (n1 à n3 depuis l'origine, n4 et n5 ajoutés). Les anciennes annotations restent telles quelles.
const TYPES = {n1: 'Bleu', n2: 'Orange', n3: 'Vert', n4: 'Rouge', n5: 'Violet'};
const PROPOSES = [{title: 'Important', type: 'n4'}, {title: 'À retenir', type: 'n3'}, {title: 'À revoir', type: 'n2'}, {title: 'Question', type: 'n5'}, {title: 'Note', type: 'n1'}];
const OLD_TYPES = {note: 'n1', rem: 'n1', q: 'n2', cor: 'n2', idee: 'n3'};   // anciens fichiers (rétrocompatibilité)
const fixType = t => TYPES[t] ? t : (OLD_TYPES[t] || 'n1');

let items = S.get('annotations', null);
if(items === null){ items = (S.get('notes', []) || []).map(n => ({...n, type: fixType(n.type)})); S.set('annotations', items); }
root.classList.toggle('annot', !!S.get('annotations.mode', false));
const couleurs = choisie => Object.entries(TYPES).map(([k, t]) => `<label class="t-${k}" title="${t}"><input type="radio" name="type" value="${k}" aria-label="${t}"${k === choisie ? ' checked' : ''}></label>`).join('');
// titres personnels, réutilisables (clé geo.annotations.titres) ; au premier passage, repris des annotations existantes
const memeTitre = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
let titres = S.get('annotations.titres', null);
function ajouterTitre(title, type){
  title = String(title || '').trim();
  if(!title || PROPOSES.some(t => memeTitre(t.title, title))) return;
  const t = titres.find(t => memeTitre(t.title, title));
  if(t) t.type = type; else titres.push({title, type});
}
if(!Array.isArray(titres)){ titres = []; items.forEach(n => ajouterTitre(n.title, fixType(n.type))); S.set('annotations.titres', titres); }

// ------------------------------------------------------------------ ancres
const NESTED = '.box, .card, .quiz .q, .plan li';
const norm = s => (s || '').replace(/\s+/g, ' ').trim();
const hash = s => { let h = 5381; for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
function label(el){
  if(el.id) return '#' + el.id;
  if(el.matches('p, h1, h2, h3, h4, .plan li')) return norm(el.textContent);
  const head = el.querySelector('h1, h2, h3, h4, .lab, figcaption, .cap, .cb-file, th, summary');
  const p = el.querySelector('p, li');
  return norm([head && head.textContent, p && p.textContent].filter(Boolean).join(' · ')) || el.className || el.tagName;
}
const meta = new Map();                     // élément → {key, sec, excerpt}
{
  const list = [...doc.children].filter(el => !el.matches('script, style, .pager, .colophon, .annots, .annots-orph, hr.slide-break'));
  doc.querySelectorAll(NESTED).forEach(el => { if(el.parentElement !== doc) list.push(el); });
  list.sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  let sec = '', seen = {};
  list.forEach(el => {
    if(el.parentElement === doc && el.tagName === 'H2'){ const sn = el.querySelector('.sn'); sec = sn ? sn.textContent : ''; }
    const lab = String(label(el)).replace(/^\d+\.\d+\s*/, '');      // sans le numéro de section (il peut changer)
    let key = hash(el.tagName + '|' + lab.slice(0, 200));
    seen[key] = (seen[key] || 0) + 1;
    if(seen[key] > 1) key += '-' + seen[key];
    const excerpt = norm(el.matches('header') ? (el.querySelector('h1') || el).textContent : lab.replace(/^#/, '')).slice(0, 90);
    meta.set(el, {key, sec, excerpt});
    el.dataset.ak = key;                  // ancre lisible par tests/pdf.mjs (position des blocs dans le PDF)
  });
}
const byKey = new Map([...meta].map(([el, m]) => [m.key, el]));

// ------------------------------------------------------------------ affichage
const fmtDate = iso => { try{ return new Date(iso).toLocaleString('fr-CH', {dateStyle: 'short', timeStyle: 'short'}); }catch(e){ return iso; } };
function container(el){
  const key = meta.get(el).key;
  let c = doc.querySelector(`.annots[data-for="${key}"]`);
  if(c) return c;
  c = document.createElement('div');
  c.className = 'annots'; c.dataset.for = key;
  if(el.parentElement === doc) el.after(c); else el.appendChild(c);
  return c;
}
function itemHTML(n){
  return `<div class="annot t-${esc(fixType(n.type))}" id="annot-${esc(n.id)}">
    <div class="annot-hd"><b>${esc(n.title || 'Note')}</b><span>${esc(fmtDate(n.updated || n.created))}</span>
      <span class="act"><button type="button" data-a="edit">modifier</button><button type="button" data-a="del">supprimer</button></span></div>
    <p class="annot-tx">${esc(n.text)}</p></div>`;
}
function render(){
  doc.querySelectorAll('.annots, .annots-orph').forEach(e => e.remove());
  const orphans = [];
  items.filter(n => n.page === PAGE).sort((a, b) => (a.created || '').localeCompare(b.created || '')).forEach(n => {
    const el = byKey.get(n.anchor);
    if(el) container(el).insertAdjacentHTML('beforeend', itemHTML(n)); else orphans.push(n);
  });
  if(orphans.length){
    const s = document.createElement('section');
    s.className = 'annots-orph';
    s.innerHTML = `<h3>Annotations non rattachées</h3><p class="small muted">Le passage auquel elles se rapportaient a changé. Elles sont conservées ici (et dans l'export).</p>` +
      orphans.map(n => `<p class="small muted" style="margin:.8rem 0 .2rem">Sur : « ${esc(n.excerpt || '?')} »</p><div class="annots">${itemHTML(n)}</div>`).join('');
    const pager = doc.querySelector('.pager');
    pager ? pager.before(s) : doc.appendChild(s);
  }
  refreshCount();
}

// ------------------------------------------------------------------ édition
// brouillon : saisie en cours, reprise après « Gérer mes titres » {texte, choix (titre choisi) ou nouveau {title, type}}
let reprise = null;
function openEditor(el, n, brouillon){
  doc.querySelectorAll('.annot-form').forEach(f => f.remove());
  const node = n && doc.querySelector('#annot-' + CSS.escape(n.id));
  const c = node ? node.parentElement : container(el);
  const f = document.createElement('form');
  f.className = 'annot-form';
  // titre et couleur actuels : toujours proposés tels quels, même s'ils ne sont pas (ou plus) dans la liste
  const actuel = n ? {title: n.title || '', type: fixType(n.type)} : PROPOSES[PROPOSES.length - 1];
  const memeChoix = t => t.type === actuel.type && (t.title === actuel.title);
  const choix = [...PROPOSES, ...titres];
  if(!choix.some(memeChoix)) choix.unshift(actuel);
  const opt = t => `<option value="${choix.indexOf(t)}"${memeChoix(t) ? ' selected' : ''}>${esc(t.title || 'Sans titre')}</option>`;
  const perso = choix.filter(t => titres.includes(t)), autre = choix.filter(t => t === actuel && !PROPOSES.includes(t) && !titres.includes(t));
  f.innerHTML = `
    <label class="af-l"><span>Importance</span><span class="af-sel"><i class="af-dot" aria-hidden="true"></i><select name="choix">
      ${autre.length ? `<optgroup label="Titre actuel">${autre.map(opt).join('')}</optgroup>` : ''}
      <optgroup label="Titres proposés">${PROPOSES.map(opt).join('')}</optgroup>
      ${perso.length ? `<optgroup label="Mes titres">${perso.map(opt).join('')}</optgroup>` : ''}
      <option value="new">＋ Nouveau titre…</option></select></span>${titres.length ? '<button class="af-gerer" type="button" data-a="gerer">Gérer mes titres</button>' : ''}</label>
    <div class="af-new" hidden>
      <input name="title" type="text" maxlength="60" placeholder="Votre titre, par exemple : Pour l'oral" aria-label="Nouveau titre">
      <span class="af-cols" role="radiogroup" aria-label="Couleur">${couleurs('n1')}</span>
      <small class="muted">Il s'ajoute à « Mes titres » et reste disponible pour les prochaines annotations.</small>
    </div>
    <textarea name="text" required placeholder="Votre annotation…" aria-label="Texte de l'annotation">${n ? esc(n.text) : ''}</textarea>
    <div class="row">
      <button class="btn sm primary" type="submit">Enregistrer</button>
      <button class="btn sm" type="button" data-a="cancel">Annuler</button>
    </div>
    <p class="small muted" style="margin:0">Enregistrée dans ce navigateur. Pensez à exporter vos annotations (menu « Annotations »).</p>`;
  const nouveau = () => f.elements.choix.value === 'new';
  const choisi = () => nouveau() ? {title: f.elements.title.value.trim(), type: f.elements.type.value} : choix[+f.elements.choix.value];
  const peindre = () => { f.querySelector('.af-new').hidden = !nouveau(); f.elements.title.required = nouveau(); f.dataset.t = choisi().type; };
  f.addEventListener('change', e => { peindre(); if(e.target.name === 'choix' && nouveau()) f.elements.title.focus(); });
  if(brouillon){
    f.elements.text.value = brouillon.texte;
    const i = brouillon.choix ? choix.findIndex(t => t.title === brouillon.choix.title && t.type === brouillon.choix.type) : -1;
    if(i >= 0) f.elements.choix.value = i;
    if(brouillon.nouveau){ f.elements.choix.value = 'new'; f.elements.title.value = brouillon.nouveau.title; f.elements.type.value = brouillon.nouveau.type; }
  }
  const g = f.querySelector('[data-a="gerer"]');
  if(g) g.onclick = () => {
    reprise = {el, n, brouillon: {texte: f.elements.text.value, choix: nouveau() ? null : choisi(), nouveau: nouveau() ? choisi() : null}};
    ouvrirPanneau(true);
  };
  peindre();
  if(node) node.after(f); else c.appendChild(f);
  const ta = f.querySelector('textarea'); ta.focus();
  ta.addEventListener('keydown', e => { if(e.key === 'Enter' && (e.ctrlKey || e.metaKey)) f.requestSubmit(); if(e.key === 'Escape') f.querySelector('[data-a="cancel"]').click(); });
  f.querySelector('[data-a="cancel"]').onclick = () => { f.remove(); if(!c.children.length) c.remove(); };
  f.onsubmit = e => {
    e.preventDefault();
    const text = ta.value.trim(); if(!text) return;
    const {title, type} = choisi();
    if(nouveau()){ if(!title) return; ajouterTitre(title, type); S.set('annotations.titres', titres); }
    const now = new Date().toISOString();
    if(n) Object.assign(n, {title, text, type, updated: now});
    else { const m = meta.get(el); items.push({id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), page: PAGE, anchor: m.key, section: m.sec, excerpt: m.excerpt, type, title, text, created: now, updated: now}); }
    save(); render();
  };
}
doc.addEventListener('click', e => {
  const b = e.target.closest('div.annot .act button'); if(!b) return;
  const n = items.find(x => 'annot-' + x.id === b.closest('.annot').id); if(!n) return;
  if(b.dataset.a === 'del'){ if(confirm('Supprimer cette annotation ?')){ items = items.filter(x => x !== n); save(); render(); } }
  else openEditor(null, n);
});

// ------------------------------------------------------------------ bouton « + » (mode annotation)
const add = document.createElement('button');
add.type = 'button'; add.className = 'annot-add'; add.textContent = '+';
add.title = 'Annoter ce bloc'; add.setAttribute('aria-label', add.title);
add.style.display = 'none';
document.body.appendChild(add);
let current = null, hoverTimer = null;
function target(node){
  for(let n = node; n && n !== doc; n = n.parentElement){
    if(n.classList && (n.classList.contains('annots') || n.classList.contains('annots-orph'))) return null;
    if(meta.has(n)) return n;
  }
  return null;
}
function setCurrent(el){
  if(current === el) return;
  if(current) current.classList.remove('annot-target');
  current = el;
  if(!el){ add.style.display = 'none'; return; }
  el.classList.add('annot-target');
  const r = el.getBoundingClientRect();
  add.style.display = '';
  add.style.top = (r.top + scrollY - 2) + 'px';
  add.style.left = Math.max(2, r.left + scrollX - 40) + 'px';      // à gauche du bloc et de son contour, sans masquer le texte
}
// On ne cache jamais le bouton en passant sur une marge, et on ne change de bloc
// qu'après un court arrêt, pour pouvoir traverser un bloc voisin en allant vers « + ».
doc.addEventListener('mouseover', e => {
  if(!root.classList.contains('annot')) return;
  const t = target(e.target);
  clearTimeout(hoverTimer);
  if(!t || t === current) return;
  if(!current) setCurrent(t); else hoverTimer = setTimeout(() => setCurrent(t), 160);
});
add.addEventListener('mouseenter', () => clearTimeout(hoverTimer));
doc.addEventListener('click', e => { if(root.classList.contains('annot') && !e.target.closest('button, a, input, select, textarea, label')) setCurrent(target(e.target)); });
add.onclick = () => { if(current) openEditor(current); };
addEventListener('resize', () => { const c = current; current = null; setCurrent(c); });

function setMode(on){
  root.classList.toggle('annot', on); S.set('annotations.mode', on);
  if(!on) setCurrent(null);
  paintTools();
}
addEventListener('keydown', e => {
  if(e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return;
  if(e.key === 'n' || e.key === 'N') setMode(!root.classList.contains('annot'));
});

// ------------------------------------------------------------------ export / import
function exportJSON(){
  const data = {format: FORMAT, version: VERSION, course: GEO.COURSE.appName, exported: new Date().toISOString(), count: items.length, titles: titres, annotations: items};
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
  a.download = `annotations-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importJSON(text){
  let data;
  try{ data = JSON.parse(text); }catch(e){ return "Fichier illisible : ce n'est pas du JSON."; }
  const list = Array.isArray(data) ? data : data && (data.annotations || data.notes);
  if(!Array.isArray(list) || (data.format && data.format !== FORMAT && !OLD_FORMATS.includes(data.format))) return "Ce fichier n'est pas un export d'annotations.";
  let added = 0, updated = 0, skipped = 0;
  list.forEach(n => {
    if(!n || typeof n.id !== 'string' || typeof n.page !== 'string' || typeof n.anchor !== 'string' || typeof n.text !== 'string'){ skipped++; return; }
    const clean = {id: n.id, page: n.page, anchor: n.anchor, section: String(n.section || ''), excerpt: String(n.excerpt || ''),
      type: fixType(n.type), title: String(n.title || ''), text: n.text, created: String(n.created || ''), updated: String(n.updated || n.created || '')};
    const i = items.findIndex(x => x.id === clean.id);
    if(i < 0){ items.push(clean); added++; }
    else if(clean.updated > (items[i].updated || '')){ items[i] = clean; updated++; }
  });
  const recus = data.titles;                         // absent des anciens fichiers : titres repris des annotations
  (Array.isArray(recus) ? recus : list).forEach(t => { if(t && typeof t.title === 'string') ajouterTitre(t.title, fixType(t.type)); });
  S.set('annotations.titres', titres);
  save(); render();
  return `${added} ajoutée(s), ${updated} mise(s) à jour` + (skipped ? `, ${skipped} ignorée(s)` : '') + '.';
}

// ------------------------------------------------------------------ panneau et menu
const panel = document.createElement('dialog');
panel.className = 'annots-panel';
panel.innerHTML = `
  <div class="np-hd"><b>Mes annotations</b><button class="btn sm" type="button" data-a="close">Fermer</button></div>
  <div class="row">
    <label class="check"><input type="checkbox" data-a="mode"> Mode annotation <kbd>N</kbd></label>
  </div>
  <div class="row">
    <button class="btn sm primary" type="button" data-a="export">Exporter (.json)</button>
    <label class="btn sm">Importer…<input type="file" accept=".json,application/json" data-a="import" hidden></label>
    <button class="btn sm" type="button" data-a="clear">Tout effacer</button>
  </div>
  <p class="small" data-a="msg" role="status"></p>
  <label class="np-filtre small">Afficher <select data-a="filtre"></select></label>
  <details class="np-titres"><summary>Mes titres</summary><div></div></details>
  <div class="np-list"></div>
  <p class="small muted">Les annotations restent dans ce navigateur uniquement (rien n'est envoyé). Exportez régulièrement ; l'import fusionne avec l'existant (la version la plus récente de chaque annotation gagne).</p>`;
document.body.appendChild(panel);
const q = s => panel.querySelector(`[data-a="${s}"]`);
let enCours = -1;                                   // titre personnel en cours de modification
const usages = t => items.filter(n => memeTitre(n.title || '', t.title)).length;
// renomme (et recolore) un titre personnel, dans la liste et dans les annotations qui l'utilisent ;
// si le nouveau nom existe déjà (titre proposé ou personnel), les deux titres sont réunis
function modifierTitre(t, title, type){
  const propose = PROPOSES.find(p => memeTitre(p.title, title)), double = titres.find(x => x !== t && memeTitre(x.title, title));
  if((propose || double) && !confirm(`Le titre « ${(propose || double).title} » existe déjà. Réunir les deux ?`)) return false;
  const nv = propose || {title: double ? double.title : title, type}, now = new Date().toISOString();
  items.forEach(n => { if(memeTitre(n.title || '', t.title) || (double && memeTitre(n.title || '', double.title))) Object.assign(n, {title: nv.title, type: nv.type, updated: now}); });
  if(reprise && reprise.brouillon.choix && memeTitre(reprise.brouillon.choix.title, t.title)) reprise.brouillon.choix = nv;
  if(propose || double) titres.splice(titres.indexOf(t), 1);
  if(double) double.type = type; else if(!propose) Object.assign(t, nv);
  S.set('annotations.titres', titres); save(); render();
  return true;
}
function list(){
  const pages = GEO.CHAPTERS.map(c => c.file), groups = {}, nom = n => n.title || 'Note';
  const noms = [...new Set(items.map(nom))].sort((a, b) => a.localeCompare(b, 'fr')), sel = q('filtre');
  const voulu = noms.includes(sel.value) ? sel.value : '';
  sel.innerHTML = `<option value="">toutes les annotations (${items.length})</option>` + noms.map(t => `<option value="${esc(t)}"${t === voulu ? ' selected' : ''}>${esc(t)} (${items.filter(n => nom(n) === t).length})</option>`).join('');
  panel.querySelector('.np-titres').hidden = !titres.length;
  if(enCours >= titres.length) enCours = -1;
  panel.querySelector('.np-titres > div').innerHTML = titres.map((t, i) => {
    const n = usages(t), nb = n ? `${n} annotation${n > 1 ? 's' : ''}` : 'pas encore utilisé';
    return i === enCours
      ? `<form class="nt-form"><input name="title" type="text" maxlength="60" required aria-label="Titre" value="${esc(t.title)}"><span class="af-cols" role="radiogroup" aria-label="Couleur">${couleurs(fixType(t.type))}</span>
          <button class="btn sm primary" type="submit">Enregistrer</button><button class="btn sm" type="button" data-t="annuler">Annuler</button>
          ${n ? `<small class="muted">Le nom et la couleur changent aussi dans ${n > 1 ? `les ${n} annotations qui utilisent` : "l'annotation qui utilise"} ce titre.</small>` : ''}</form>`
      : `<div class="nt-l"><span class="chip t-${esc(fixType(t.type))}">${esc(t.title)}</span><small class="muted">${nb}</small>
          <button type="button" data-t="modifier" data-i="${i}" aria-label="Modifier « ${esc(t.title)} »">✎ modifier</button><button type="button" data-t="retirer" data-i="${i}" aria-label="Supprimer « ${esc(t.title)} » de la liste">✕ supprimer</button></div>`;
  }).join('');
  items.filter(n => !voulu || nom(n) === voulu).forEach(n => (groups[n.page] = groups[n.page] || []).push(n));
  const keys = Object.keys(groups).sort((a, b) => (pages.indexOf(a) + 1 || 99) - (pages.indexOf(b) + 1 || 99));
  panel.querySelector('.np-list').innerHTML = keys.length ? keys.map(p => {
    const ch = GEO.CHAPTERS.find(c => c.file === p);
    return `<h4>${esc(ch ? (ch.num ? ch.num + '. ' : '') + ch.title : p)}</h4><ul>${groups[p].map(n =>
      `<li><a href="${esc(p)}#annot-${esc(n.id)}"><span class="chip t-${esc(fixType(n.type))}">${esc(nom(n))}</span> ${esc(n.text.slice(0, 80))}${n.text.length > 80 ? '…' : ''}</a>
       <small class="muted">${esc(n.section ? '§ ' + n.section : '')}</small></li>`).join('')}</ul>`;
  }).join('') : "<p class=\"muted\">Aucune annotation pour l'instant. Activez le mode annotation, survolez un bloc et cliquez sur « + ».</p>";
}
q('close').onclick = () => panel.close();
q('mode').onchange = e => setMode(e.target.checked);
q('export').onclick = exportJSON;
q('filtre').onchange = list;
const boite = panel.querySelector('.np-titres');
boite.addEventListener('click', e => {
  const b = e.target.closest('[data-t]'); if(!b) return;
  const i = +b.dataset.i;
  if(b.dataset.t === 'retirer'){
    const n = usages(titres[i]);
    if(n && !confirm(`Supprimer « ${titres[i].title} » de la liste ? ${n > 1 ? `Les ${n} annotations qui l'utilisent gardent` : "L'annotation qui l'utilise garde"} ce titre.`)) return;
    titres.splice(i, 1); enCours = -1; S.set('annotations.titres', titres);
  } else enCours = b.dataset.t === 'modifier' ? i : -1;
  list();
  const c = boite.querySelector('.nt-form input'); if(c){ c.focus(); c.select(); }
});
boite.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, title = f.elements.title.value.trim(); if(!title) return;
  if(modifierTitre(titres[enCours], title, f.elements.type.value)){ enCours = -1; list(); }
});
function ouvrirPanneau(surTitres){
  q('msg').textContent = ''; enCours = -1; list(); paintTools();
  if(surTitres) boite.open = true;
  panel.showModal();
}
panel.addEventListener('close', () => { if(reprise){ const r = reprise; reprise = null; const n = r.n && items.find(x => x.id === r.n.id); if(n || r.el) openEditor(r.el, n, r.brouillon); } });
q('import').onchange = e => {
  const file = e.target.files[0]; if(!file) return;
  file.text().then(t => { q('msg').textContent = importJSON(t); list(); e.target.value = ''; });
};
q('clear').onclick = () => {
  if(!items.length || !confirm(`Effacer les ${items.length} annotation(s) de ce navigateur ? Exportez d'abord si besoin.`)) return;
  items = []; save(); render(); list();
};
panel.addEventListener('click', e => { if(e.target === panel || e.target.closest('.np-list a')) panel.close(); });

const tools = document.querySelector('.tool-row') || document.querySelector('.toc-tools');
if(tools){
  tools.insertAdjacentHTML('afterbegin', `<button class="tool" type="button" id="tAnnots" aria-label="Annotations"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 4.5h13v9h-6l-3.5 3v-3h-3.5z"/><path d="M6.5 8h7M6.5 10.5h4.5"/></svg><span class="st"></span></button>
    <button class="tool" type="button" id="tAnnot" title="Mode annotation (N)" aria-label="Mode annotation (N)"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13.5 3.5l3 3L7 16H4v-3z"/><path d="M11.5 5.5l3 3"/></svg><span class="st"></span></button>`);
  tools.querySelector('#tAnnots').onclick = () => ouvrirPanneau();
  tools.querySelector('#tAnnot').onclick = () => setMode(!root.classList.contains('annot'));
}
function refreshCount(){
  const t = document.querySelector('#tAnnots .st'), b = document.querySelector('#tAnnots');
  if(t){
    const here = items.filter(n => n.page === PAGE).length;
    t.textContent = items.length || '';                                  // pastille : nombre d'annotations
    b.title = items.length ? `Annotations : ${here} sur cette page, ${items.length} en tout` : 'Annotations (aucune pour l\u2019instant)';
  }
}
function paintTools(){
  const on = root.classList.contains('annot'), b = document.querySelector('#tAnnot');
  if(b) b.setAttribute('aria-pressed', on);
  q('mode').checked = on;
}
function save(){ S.set('annotations', items); refreshCount(); }

render(); paintTools();
if(location.hash.startsWith('#annot-')){
  const t = document.getElementById(location.hash.slice(1));
  if(t){ t.scrollIntoView({block: 'center'}); t.classList.add('flash'); }
}
}
})();
