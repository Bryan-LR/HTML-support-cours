/* =========================================================================
   COMMANDES DE CLASSE — annonces plein écran pour l'enseignant qui projette.
   Aucun contenu de cours ici. Disponible sur toutes les pages, sans mot de passe :
   une commande n'agit que sur l'écran où elle est tapée.
   Commandes : dans la console du menu, ou touche C (aussi en diaporama).
     _silence       « Reprise du cours » en grand
     _silence!      « chut » sonore, voile rouge, « On reprend le cours »
     _volontaire    roue qui tire une personne au sort
     _eleves        saisir la liste des prénoms (gardée dans CE navigateur, jamais publiée) ;
                    « Prénom/G » : étiquette facultative, pour des groupes mixtes
     _groupes 3     tire au sort trois groupes
     _pause 15      compte à rebours plein écran, heure de reprise, gong
     _chrono 5      minuteur discret dans un coin (_chrono 0 : arrêt)
     _bravo · _pouce · _question · _cafe · _fin
     _bonne_annee   « Bonne année !! » doré
   Sons synthétisés (Web Audio) : aucun fichier, fonctionne hors ligne.
   Un clic ou une touche ferme l'annonce (le minuteur _chrono : clic dessus).
   ========================================================================= */
(function(){
"use strict";
const GEO = window.GEO;
let calque = null, minuteries = [];

// ---------------------------------------------------------------- son
let audio = null;
function ctxAudio(){
  const A = window.AudioContext || window.webkitAudioContext;
  if(!A) return null;
  audio = audio || new A();
  if(audio.state === 'suspended') audio.resume();
  return audio;
}
function chut(){                                    // bruit blanc filtré : « chuuuuttt »
  const a = ctxAudio(); if(!a) return;
  const d = 2.4, t = a.currentTime, buf = a.createBuffer(1, Math.ceil(a.sampleRate * d), a.sampleRate), x = buf.getChannelData(0);
  for(let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 4200; f.Q.value = .9;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + .25);
  g.gain.setValueAtTime(.7, t + 1.5); g.gain.linearRampToValueAtTime(0, t + d);
  src.connect(f); f.connect(g); g.connect(a.destination); src.start(t);
}
function note(freq, duree, type = 'triangle', vol = .25, dans = 0){
  const a = ctxAudio(); if(!a) return;
  const t = a.currentTime + dans, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + duree);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + duree);
}

// ---------------------------------------------------------------- calque
function fermer(){
  minuteries.forEach(m => { clearTimeout(m); cancelAnimationFrame(m); });   // clearTimeout arrête aussi les setInterval minuteries = [];
  if(calque){ calque.remove(); calque = null; }
}
function ouvrir(classe, html, duree){
  fermer();
  calque = document.createElement('div');
  calque.className = 'classe ' + classe;
  calque.setAttribute('role', 'alert');
  calque.innerHTML = html;
  calque.addEventListener('click', fermer);
  document.body.append(calque);
  if(duree) minuteries.push(setTimeout(fermer, duree));
  return calque;
}

// ---------------------------------------------------------------- roue
const eleves = () => GEO.store.get('classe.eleves', []);
const prenom = x => x.split('/')[0].trim();
const etiquette = x => (x.split('/')[1] || '').trim().toUpperCase();
const hasard = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
function melanger(l){ const m = l.slice(); for(let i = m.length - 1; i > 0; i--){ const j = hasard(i + 1); [m[i], m[j]] = [m[j], m[i]]; } return m; }
function lireSession(k, d){ try{ const v = sessionStorage.getItem('geo.' + k); return v === null ? d : JSON.parse(v); }catch(e){ return d; } }
function poserSession(k, v){ try{ if(v === null) sessionStorage.removeItem('geo.' + k); else sessionStorage.setItem('geo.' + k, JSON.stringify(v)); }catch(e){} }
function saisirEleves(){
  const t = prompt('Prénoms, séparés par des virgules.\nLa liste reste dans ce navigateur, sur cet ordinateur seulement.', eleves().join(', '));
  if(t === null) return eleves();
  const l = t.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  GEO.store.set('classe.eleves', l);
  return l;
}
function roue(){
  let noms = eleves();
  if(noms.length < 2) noms = saisirEleves();
  if(noms.length < 2) return 'Il faut au moins deux prénoms (commande _eleves).';
  ctxAudio();
  noms = noms.map(prenom);
  let passes = lireSession('classe.passes', []).filter(x => noms.includes(x));
  if(noms.every(x => passes.includes(x))) passes = [];
  const n = noms.length, part = 360 / n, esc = GEO.esc;
  const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; };
  const secteurs = noms.map((nom, i) => `<path d="M0 0L${pt(i * part, 100)}A100 100 0 ${part > 180 ? 1 : 0} 1 ${pt((i + 1) * part, 100)}Z" fill="hsl(${Math.round(i * 360 / n)} 62% 42%)" stroke="#fff" stroke-width=".6"/>
    <text transform="rotate(${(i + .5) * part - 90})" x="94" y="2.5" text-anchor="end" font-size="${Math.max(4, Math.min(9, 130 / n))}" fill="#fff" font-weight="600">${esc(nom)}</text>`).join('');
  const c = ouvrir('classe-roue', `<div class="classe-disque"><span class="classe-fleche">▼</span>
    <svg viewBox="-102 -102 204 204"><g>${secteurs}</g><circle r="9" fill="#fff"/></svg></div><p class="classe-gagne">&nbsp;</p>`);
  const g = c.querySelector('g'), res = c.querySelector('.classe-gagne');
  const restants = noms.map((x, i) => i).filter(i => !passes.includes(noms[i]));
  const elu = restants[hasard(restants.length)];
  poserSession('classe.passes', [...passes, noms[elu]]);
  const fin = 360 * 6 + 360 - (elu + .15 + Math.random() * .7) * part;   // le secteur tiré s'arrête sous la flèche
  const D = 5500, t0 = performance.now();
  let cran = 0;
  const tourner = t => {
    const p = Math.min(1, (t - t0) / D), angle = fin * (1 - Math.pow(1 - p, 3));
    g.setAttribute('transform', `rotate(${angle})`);
    const k = Math.floor(angle / part);
    if(k !== cran){ cran = k; note(1100, .03, 'square', .12); }      // cliquetis de la roue
    if(p < 1){ minuteries.push(requestAnimationFrame(tourner)); return; }
    res.textContent = noms[elu];
    [523, 659, 784, 1047].forEach((f, i) => note(f, .45, 'triangle', .25, i * .12));
    minuteries.push(setTimeout(fermer, 6000));
  };
  minuteries.push(requestAnimationFrame(tourner));
}

// ---------------------------------------------------------------- groupes
function groupes(arg){
  let l = eleves();
  if(l.length < 2) l = saisirEleves();
  const k = Math.floor(+arg || 2);
  if(k < 2 || k > l.length) return `_groupes : un nombre entre 2 et ${Math.max(2, l.length)}.`;
  // mélange, puis tri stable par étiquette et distribution à tour de rôle : chaque étiquette se répartit
  const m = melanger(l).sort((a, b) => etiquette(a).localeCompare(etiquette(b)));
  const g = Array.from({length: k}, () => []);
  m.forEach((x, i) => g[i % k].push(prenom(x)));
  ouvrir('classe-groupes', '<div>' + g.map((noms, i) => `<section><h2>Groupe ${i + 1}</h2>${noms.map(x => `<span>${GEO.esc(x)}</span>`).join('')}</section>`).join('') + '</div>');
}

// ---------------------------------------------------------------- pause et minuteur
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const gong = () => [196, 294, 392].forEach((f, i) => note(f, 2.5, 'sine', .3, i * .05));
function pause(arg){
  const min = +arg || 15;
  if(!(min > 0 && min <= 180)) return '_pause : une durée en minutes (1 à 180).';
  ctxAudio();
  const fin = Date.now() + min * 6e4, h = new Date(fin).toLocaleTimeString('fr-CH', {hour: '2-digit', minute: '2-digit'});
  const c = ouvrir('classe-pause', `<p class="classe-petit">Pause</p><p class="classe-temps"></p><p class="classe-petit">Reprise à ${h}</p>`);
  const t = c.querySelector('.classe-temps');
  let sonne = false;
  const maj = () => {
    const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
    t.textContent = s ? mmss(s) : 'On reprend !';
    if(!s && !sonne){ sonne = true; gong(); }
  };
  maj(); minuteries.push(setInterval(maj, 250));
}
// minuteur : ne bloque pas la page et survit au changement de chapitre (heure de fin gardée dans l'onglet)
let chronoEl = null, chronoId = 0;
function arreterChrono(){ clearInterval(chronoId); if(chronoEl) chronoEl.remove(); chronoEl = null; poserSession('classe.chrono', null); }
function lancerChrono(fin){
  arreterChrono(); poserSession('classe.chrono', fin);
  chronoEl = document.createElement('button');
  chronoEl.type = 'button'; chronoEl.className = 'classe-chrono'; chronoEl.title = 'Arrêter le minuteur';
  chronoEl.onclick = arreterChrono;
  document.body.append(chronoEl);
  let sonne = fin <= Date.now();
  const maj = () => {
    const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
    chronoEl.textContent = '⏱ ' + mmss(s); chronoEl.classList.toggle('fini', !s);
    if(!s && !sonne){ sonne = true; gong(); }
  };
  chronoId = setInterval(maj, 250); maj();
}
function chrono(arg){
  if(arg === '0'){ arreterChrono(); return 'Minuteur arrêté.'; }
  const min = +arg || 5;
  if(!(min > 0 && min <= 180)) return '_chrono : une durée en minutes (1 à 180), ou 0 pour arrêter.';
  ctxAudio(); lancerChrono(Date.now() + min * 6e4);
}

// ---------------------------------------------------------------- annonces
const pluie = classe => Array.from({length: 90}, () => `<i class="${classe}" style="left:${(Math.random() * 100).toFixed(1)}%;animation-delay:${(Math.random() * 2).toFixed(2)}s;animation-duration:${(2.5 + Math.random() * 2).toFixed(2)}s"></i>`).join('');
function applaudir(){                               // claquements brefs, serrés puis espacés
  const a = ctxAudio(); if(!a) return;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * .03), a.sampleRate), x = buf.getChannelData(0);
  for(let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
  for(let i = 0; i < 160; i++){
    const src = a.createBufferSource(), g = a.createGain();
    src.buffer = buf; g.gain.value = .08 + Math.random() * .15; src.connect(g); g.connect(a.destination);
    src.start(a.currentTime + Math.pow(Math.random(), 1.5) * 2.8);
  }
}
// prochaine séance : config.js, champ « seances: ['2027-01-11', …] » (facultatif)
function prochaine(){
  const auj = new Date().toLocaleDateString('sv-SE');
  const s = ((GEO.COURSE && GEO.COURSE.seances) || []).filter(d => d > auj).sort()[0];
  return s ? 'Prochaine séance : ' + new Date(s + 'T12:00:00').toLocaleDateString('fr-CH', {weekday: 'long', day: 'numeric', month: 'long'}) : 'Bonne suite !';
}

// ---------------------------------------------------------------- commandes
const CMD = {
  '_silence'(){ ouvrir('classe-reprise', '<p>Reprise du cours</p>', 4000); },
  '_silence!'(){ chut(); ouvrir('classe-chut', '<p>Chuuuttt…<br>On reprend le cours</p>', 4500); },
  '_volontaire': roue,
  '_eleves'(){ const l = saisirEleves(); return `${l.length} prénom(s) enregistré(s) dans ce navigateur.`; },
  '_bonne_annee'(){
    [784, 988, 1175, 1568].forEach((f, i) => note(f, .9, 'sine', .2, i * .16));
    ouvrir('classe-annee', pluie('') + '<p>Bonne année !!</p>', 6000);
  },
  '_groupes': groupes,
  '_pause': pause,
  '_chrono': chrono,
  '_bravo'(){ applaudir(); ouvrir('classe-bravo', pluie('multi') + '<p>👏 Bravo !</p>', 4500); },
  '_pouce'(){ ouvrir('classe-sombre', '<p>C\u2019est clair ?</p><div class="classe-vote"><span>👍<b>Oui</b></span><span>✋<b>Moyen</b></span><span>👎<b>Non</b></span></div>'); },
  '_question'(){ ouvrir('classe-sombre', '<p>Des questions ?</p>', 6000); },
  '_cafe'(){ ouvrir('classe-sombre', '<p class="classe-tasse">☕</p><p>Café ?</p>', 6000); },
  '_fin'(){ ouvrir('classe-sombre', `<p>Merci, à la prochaine !</p><p class="classe-petit">${prochaine()}</p>`); },
};
// exécute une commande de classe ; renvoie null si inconnue, sinon le message à afficher
function executer(v){
  const [mot, arg] = String(v).trim().toLowerCase().replace(/é/g, 'e').split(/\s+/);
  if(!Object.prototype.hasOwnProperty.call(CMD, mot)) return null;
  return CMD[mot](arg) || '';
}
GEO.classe = {executer};

// ---------------------------------------------------------------- touche C : ligne de commande flottante
function ligne(message){
  const c = ouvrir('classe-ligne', '<label>Commande <input type="text" autocomplete="off" spellcheck="false" ></label>');
  c.removeEventListener('click', fermer);
  c.addEventListener('click', e => { if(e.target === c) fermer(); });
  const i = c.querySelector('input');
  let saisie = '';                                   // affichée en étoiles : l'écran est projeté
  i.addEventListener('beforeinput', e => {
    if(e.inputType === 'insertCompositionText') return;          // clavier de mobile : repris à compositionend
    e.preventDefault();
    if(e.inputType.startsWith('insert')) saisie += e.data ?? (e.dataTransfer && e.dataTransfer.getData('text/plain')) ?? '';
    else if(e.inputType.startsWith('delete')) saisie = /Word|Line/.test(e.inputType) ? '' : saisie.slice(0, -1);
    i.value = '*'.repeat(saisie.length);
  });
  i.addEventListener('compositionend', e => { saisie += e.data || ''; i.value = '*'.repeat(saisie.length); });
  i.addEventListener('keydown', e => {
    e.stopPropagation();
    if(e.key === 'Escape') fermer();
    else if(e.key === 'Enter'){ e.preventDefault(); const v = saisie; fermer(); const r = executer(v); if(r) ligne(r); }
  });
  if(typeof message === 'string') i.placeholder = message;   // le texte d'aide reste lisible, la saisie est masquée
  i.focus();
}
// en phase de capture : passe avant les raccourcis de la page (diaporama, flèches, télécommande)
addEventListener('keydown', e => {
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  if(calque){
    if(calque.classList.contains('classe-ligne')) return;
    e.preventDefault(); e.stopImmediatePropagation(); if(!e.repeat) fermer(); return;
  }
  if((e.key === 'c' || e.key === 'C') && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.target.isContentEditable){
    e.preventDefault(); e.stopImmediatePropagation(); ligne();
  }
}, true);
const reste = lireSession('classe.chrono', null);
if(reste) lancerChrono(reste);
})();
