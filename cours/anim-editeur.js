/* Éditeur d'animations de l'atelier. ANIM_EDITEUR.ouvrir(src, legende, rendre) ;
   rendre(src, legende) est appelé quand l'utilisateur valide. */
(function(){
"use strict";
const A = window.ANIM, NS = 'http://www.w3.org/2000/svg';
const dlg = document.querySelector('#dAnim'), q = s => dlg.querySelector(s);
const zone = q('.an-zone'), panneau = q('.an-props'), barre = q('.an-etapes');
const MODELE = {
  rect: {w: 180, h: 90, c: '#2b5c8a', txt: 'Boîte'}, ellipse: {w: 130, h: 130, c: '#f08a24', txt: ''},
  fleche: {w: 160, h: 0, c: '#14202a', txt: ''}, texte: {w: 200, h: 40, c: '#14202a', txt: 'Texte'}, image: {w: 200, h: 150, c: '#2b5c8a', txt: ''},
};
let a, k = 0, choisi = null, rendre = null, passe = [], initial = '', scene = null, joue = 0;
const item = () => a.items.find(i => i.id === choisi);
const copie = o => JSON.parse(JSON.stringify(o));
const propre = () => { a.items.forEach(i => delete i._m); return A.ecrire(a); };
function memoire(){ const s = propre(); if(passe[passe.length - 1] !== s){ passe.push(s); if(passe.length > 100) passe.shift(); } }

// Une retouche à l'étape k se répercute sur les étapes suivantes restées identiques pour cette propriété.
function regler(i, cle, valeur, base = i.e[k][cle]){
  const ancien = i.e[k][cle];
  for(let j = k + 1; j < a.n; j++){ if(i.e[j][cle] !== ancien) break; i.e[j][cle] = valeur; }
  i.e[k][cle] = valeur;
  return base;
}

function dessiner(){
  scene = A.svg(a, k);
  // dans l'éditeur, un élément caché reste visible en transparence pour pouvoir le choisir
  a.items.forEach((i, n) => { if(!i.e[k].v){ const g = scene.children[n]; g.style.opacity = .18; g.style.pointerEvents = ''; } });
  const i = item();
  if(i){
    const s = i.e[k], poignee = (x, y, r) => { const c = document.createElementNS(NS, 'circle');
      Object.entries({cx: x, cy: y, r: 9, class: 'an-poignee', 'data-p': r}).forEach(([n, v]) => c.setAttribute(n, v)); scene.append(c); };
    if(i.t === 'fleche'){ poignee(s.x, s.y, 'debut'); poignee(s.x + s.w, s.y + s.h, 'fin'); }
    else {
      const r = document.createElementNS(NS, 'rect');
      Object.entries({x: s.x, y: s.y, width: s.w, height: s.h, class: 'an-cadre'}).forEach(([n, v]) => r.setAttribute(n, v));
      scene.append(r); poignee(s.x + s.w, s.y + s.h, 'taille');
    }
  }
  zone.replaceChildren(scene);
  scene.querySelectorAll('image').forEach(async im => { const h = im.getAttribute('href'), b = h && await window.IMAGES.lire(h); if(b) im.setAttribute('href', URL.createObjectURL(b)); });
}
function proprietes(){
  const i = item();
  panneau.querySelectorAll('input, textarea, select, button').forEach(x => x.disabled = !i);
  q('[name=txt]').value = i ? i.e[k].txt : '';
  q('[name=c]').value = i ? i.e[k].c : '#2b5c8a';
  q('[name=fs]').value = i ? i.e[k].fs : 22;
  q('[name=v]').checked = !!i && !!i.e[k].v;
  q('[name=fx]').innerHTML = '<option value="">aucun</option>' + (i ? A.effetsDe(i.t).map(f => `<option value="${f}">${A.EFFETS[f]}</option>`).join('') : '');
  q('[name=fx]').value = i ? i.fx || '' : '';
  q('[name=fxt]').value = i ? i.fxt || '' : '';
  q('[name=fxt]').closest('label').hidden = !i || i.fx !== 'flux';
}
function etapes(){
  barre.innerHTML = Array.from({length: a.n}, (_, j) => `<button type="button" data-etape="${j}"${j === k ? ' class="p" aria-current="step"' : ''}>${j + 1}</button>`).join('') +
    `<button type="button" data-a="plus">+ Étape</button><button type="button" data-a="moins"${a.n < 2 ? ' disabled' : ''}>Retirer l'étape</button><button type="button" data-a="jouer">▶ Aperçu</button><label><input type="checkbox" name="auto"${a.auto ? ' checked' : ''}${a.n < 2 ? ' disabled' : ''}> Défiler en boucle</label>`;
}
function tout(){ dessiner(); proprietes(); etapes(); }
function arreter(){ clearInterval(joue); joue = 0; }

function nouveau(t, src){
  memoire();
  const id = Math.max(0, ...a.items.map(i => i.id)) + 1, d = (id % 6) * 22;
  const m = MODELE[t], s = {x: 260 + d, y: 160 + d, w: m.w, h: m.h, c: m.c, v: 1, txt: m.txt, fs: 22};
  // ajouté à l'étape k : absent des étapes précédentes
  a.items.push({id, t, src: src || '', e: Array.from({length: a.n}, (_, j) => ({...s, v: j < k ? 0 : 1}))});
  choisi = id; tout();
}
function action(nom){
  const i = item();
  if(nom === 'annuler'){ const s = passe.pop(); if(s){ a = A.lire(s); k = Math.min(k, a.n - 1); tout(); } return; }
  if(nom === 'plus'){ if(a.n >= 30) return; memoire(); a.items.forEach(x => x.e.splice(k + 1, 0, copie(x.e[k]))); a.n++; k++; }
  else if(nom === 'moins'){ if(a.n < 2) return; memoire(); a.items.forEach(x => x.e.splice(k, 1)); a.n--; k = Math.min(k, a.n - 1); }
  else if(nom === 'jouer'){
    arreter(); choisi = null; k = 0; tout();
    const lecteur = A.lecteur(propre(), '', {auto: false});
    zone.replaceChildren(lecteur);
    const suivant = lecteur.querySelectorAll('.pas-nav button')[1];
    joue = setInterval(() => { if(a.n > 1 && suivant.disabled){ arreter(); tout(); } else suivant.click(); }, 1300);
    return;
  }
  else if(!i) return;
  else if(nom === 'supprimer'){ memoire(); a.items = a.items.filter(x => x !== i); choisi = null; }
  else if(nom === 'dupliquer'){ memoire(); const c = copie(i); c.id = Math.max(...a.items.map(x => x.id)) + 1; c.e.forEach(s => { s.x += 24; s.y += 24; }); a.items.push(c); choisi = c.id; }
  else if(nom === 'devant' || nom === 'derriere'){ memoire(); a.items = a.items.filter(x => x !== i); nom === 'devant' ? a.items.push(i) : a.items.unshift(i); }
  tout();
}

dlg.addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b) return;
  if(joue){ arreter(); tout(); if(b.dataset.a === 'jouer') return; }
  if(b.dataset.ajout){
    if(b.dataset.ajout === 'image') q('[type=file]').click(); else nouveau(b.dataset.ajout);
  }
  else if(b.dataset.etape !== undefined){ k = +b.dataset.etape; tout(); }
  else if(b.dataset.a === 'ok'){ const s = propre(), l = q('[name=legende]').value.replace(/\n/g, ' ').trim(); dlg.close(); rendre(s, l); }
  else if(b.dataset.a === 'fermer') fermer();
  else if(b.dataset.a) action(b.dataset.a);
});
q('[type=file]').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if(f) try{ nouveau('image', await window.IMAGES.ajouter(f)); }catch(err){ alert('Image non ajoutée : ' + err.message); }
};
panneau.addEventListener('focusin', () => { if(item()) memoire(); });
panneau.addEventListener('input', e => {
  const i = item(), n = e.target.name; if(!i || !n) return;
  if(n === 'fx' || n === 'fxt'){ i[n] = e.target.value; q('[name=fxt]').closest('label').hidden = i.fx !== 'flux'; dessiner(); return; }
  regler(i, n, n === 'v' ? (e.target.checked ? 1 : 0) : n === 'fs' ? Math.max(8, Math.min(96, +e.target.value || 22)) : e.target.value);
  dessiner();
});

barre.addEventListener('change', e => { if(e.target.name === 'auto'){ memoire(); a.auto = e.target.checked ? 1 : 0; } });

// souris / doigt : déplacer un élément, ou tirer une poignée
zone.addEventListener('pointerdown', e => {
  if(joue) return;
  const p = e.target.closest('.an-poignee'), g = e.target.closest('.an-el');
  if(!p){ choisi = g ? +g.dataset.id : null; tout(); }
  const i = item(); if(!i) return;
  e.preventDefault(); zone.focus();
  const m = scene.getScreenCTM().inverse(), point = ev => new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m);
  const d = point(e), s0 = copie(i.e[k]), avant = propre(), r = v => Math.round(v / 5) * 5, mode = p ? p.dataset.p : 'bouger';
  let bouge = false;
  const move = ev => {
    const n = point(ev), dx = r(n.x - d.x), dy = r(n.y - d.y);
    if(!bouge && !dx && !dy) return;
    bouge = true;
    if(mode === 'bouger'){ regler(i, 'x', s0.x + dx); regler(i, 'y', s0.y + dy); }
    else if(mode === 'taille'){ regler(i, 'w', Math.max(20, s0.w + dx)); regler(i, 'h', Math.max(20, s0.h + dy)); }
    else if(mode === 'fin'){ regler(i, 'w', s0.w + dx); regler(i, 'h', s0.h + dy); }
    else { regler(i, 'x', s0.x + dx); regler(i, 'y', s0.y + dy); regler(i, 'w', s0.w - dx); regler(i, 'h', s0.h - dy); }
    dessiner();
  };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if(bouge) passe.push(avant); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
zone.addEventListener('keydown', e => {
  const i = item(), pas = e.shiftKey ? 20 : 5, dir = {ArrowLeft: ['x', -pas], ArrowRight: ['x', pas], ArrowUp: ['y', -pas], ArrowDown: ['y', pas]}[e.key];
  if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'){ e.preventDefault(); action('annuler'); }
  else if(i && dir){ e.preventDefault(); memoire(); regler(i, dir[0], i.e[k][dir[0]] + dir[1]); dessiner(); }
  else if(i && (e.key === 'Delete' || e.key === 'Backspace')){ e.preventDefault(); action('supprimer'); }
});
function fermer(){
  if(propre() !== initial && !confirm('Fermer sans garder les modifications de l\'animation ?')) return;
  arreter(); dlg.close();
}
dlg.addEventListener('cancel', e => { e.preventDefault(); fermer(); });

window.ANIM_EDITEUR = {ouvrir(src, legende, retour){
  try{ a = src ? A.lire(src) : {w: 800, h: 450, n: 1, items: []}; }
  catch(e){ return alert('Cette animation est illisible : ' + e.message); }
  k = 0; choisi = null; passe = []; rendre = retour; initial = propre();
  q('[name=legende]').value = legende || '';
  dlg.showModal(); tout(); zone.focus();
}};
})();
