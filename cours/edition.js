/* =========================================================================
   MODE ÉDITION — maintenir le cours sans outil de développement.
   Aucun contenu de cours ici. Démarre à l'événement « cours:ready » émis par app.js.

   1. Console (imitation de l'invite de commandes) en bas du menu. Le mot de passe
      active le mode édition ; config.js ne contient que son EMPREINTE (SHA-256).
      Commandes : aide · ver · cls · enregistrer · quitter.
   2. En mode édition, tout ce que la lecture cache devient visible : versions figées
      (:::fige), coupures de diapo (---), modes {continu}, composants « écran seulement ».
   3. Un volet à droite contient le texte Markdown de TOUTE la page, comme un seul document ;
      la page se met à jour en direct. Les composants HTML (figures, animations) qui séparent
      les blocs Markdown y sont remplacés par une ligne repère ⟦ composant interactif n ⟧, à ne
      pas toucher. Boutons pour insérer les blocs de la charte (Théorie +, version figée…).
      Le volet se redimensionne (poignée sur son bord gauche, flèches ← →) et se réduit.
   4. Aller-retour : un clic dans la page place le curseur sur sa source ; déplacer le curseur
      dans le texte (ou Ctrl+Entrée) met en évidence l'élément correspondant dans la page.
   5. « Enregistrer la page » réécrit le fichier .html : seuls les blocs modifiés changent,
      le reste du fichier est recopié tel quel. Enregistrement direct dans le fichier
      (Edge, Chrome), téléchargement, ou copie + éditeur de GitHub.
   Rien n'est publié tout seul : le fichier enregistré se publie avec git (pull, commit, push).
   Ce n'est pas une protection : le site est public et ce code est lisible par tous.
   ========================================================================= */
(function(){
"use strict";
document.addEventListener('cours:ready', init);

// SHA-256 (texte UTF-8 → hexadécimal), sans dépendance : fonctionne aussi en file://
function sha256(str){
  const rr = (v, n) => (v >>> n) | (v << (32 - n));
  const frac = x => ((x - Math.floor(x)) * 4294967296) | 0;
  const K = [], H = [];
  for(let c = 2, n = 0; n < 64; c++){
    let prime = true;
    for(let d = 2; d * d <= c; d++) if(c % d === 0){ prime = false; break; }
    if(!prime) continue;
    if(n < 8) H[n] = frac(Math.pow(c, 1 / 2));
    K[n++] = frac(Math.pow(c, 1 / 3));
  }
  const b = [...new TextEncoder().encode(str)], bits = b.length * 8;
  b.push(0x80); while(b.length % 64 !== 56) b.push(0);
  for(let i = 7; i >= 0; i--) b.push(i >= 4 ? 0 : (bits >>> (i * 8)) & 255);
  for(let o = 0; o < b.length; o += 64){
    const w = [];
    for(let i = 0; i < 16; i++) w[i] = (b[o + 4 * i] << 24) | (b[o + 4 * i + 1] << 16) | (b[o + 4 * i + 2] << 8) | b[o + 4 * i + 3];
    for(let i = 16; i < 64; i++){
      const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, bb, c, d, e, f, g, h] = H;
    for(let i = 0; i < 64; i++){
      const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    [a, bb, c, d, e, f, g, h].forEach((v, i) => H[i] = (H[i] + v) | 0);
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

// Recopie le fichier .html en ne remplaçant que le contenu des blocs Markdown modifiés.
// raw : texte du fichier ; src : sources des blocs telles que la page les a lues ;
// drafts : {numéro du bloc : nouvelle source}. Fonction pure (testée par tests/check.mjs).
function patchPage(raw, src, drafts){
  const re = /(<script type="text\/markdown"[^>]*>)([\s\S]*?)(<\/script>)/g;
  const n = (raw.match(re) || []).length;
  if(n !== src.length) throw new Error(`ce fichier contient ${n} blocs Markdown, la page en affiche ${src.length}. Est-ce le bon fichier ?`);
  const crlf = raw.includes('\r\n');
  let k = -1;
  return raw.replace(re, (m, open, body, close) => {
    k++;
    if(!(k in drafts)) return m;
    if(body.replace(/\r\n?/g, '\n') !== src[k])
      throw new Error(`le bloc ${k + 1} a changé dans le fichier depuis l'ouverture de la page (modifié par quelqu'un d'autre ?). Copiez votre texte, rechargez la page et recommencez.`);
    if(/<\/script/i.test(drafts[k])) throw new Error(`le bloc ${k + 1} contient « </script> », interdit dans une page.`);
    return open + (crlf ? drafts[k].replace(/\r?\n/g, '\r\n') : drafts[k]) + close;
  });
}
// La page entière en un seul texte : les blocs Markdown mis bout à bout, séparés par une ligne repère
// qui remplace le HTML intermédiaire. splitPage fait l'inverse : [{s : texte du bloc, at : position}],
// ou null si les repères ont été abîmés (nombre, ordre). Fonctions pures (testées par tests/check.mjs).
const MARK = i => `⟦ composant interactif ${i} · figure, animation ou HTML : à modifier dans le fichier ⟧`;
function pageText(blocks){ return blocks.map((s, k) => (k ? `\n${MARK(k)}\n` : '') + s).join(''); }
function splitPage(text, n){
  const re = /\n?^⟦ composant interactif (\d+) ·[^\n]*⟧[ \t]*(?:\n|$)/gm, parts = [];
  let last = 0, want = 1, m;
  while((m = re.exec(text))){
    if(+m[1] !== want++) return null;
    parts.push({s: text.slice(last, m.index), at: last}); last = m.index + m[0].length;
  }
  parts.push({s: text.slice(last), at: last});
  return parts.length === n ? parts : null;
}
// Verrou du chapitre : la balise <meta name="verrou" content="…"> juste après <meta charset>.
// v = 'ferme', une date « 2026-12-22T08:30 », ou '' (pas de verrou : la balise est retirée). Fonction pure.
function setVerrou(raw, v){
  if(v && !/^(ferme|depublie|\d{4}-\d\d-\d\dT\d\d:\d\d)$/.test(v)) throw new Error(`verrou invalide « ${v} »`);
  const nl = raw.includes('\r\n') ? '\r\n' : '\n';
  const fin = raw.search(/<\/head>/i);             // seulement dans <head> : un exemple écrit dans la page reste intact
  if(fin < 0) throw new Error('balise </head> introuvable');
  let out = raw.slice(0, fin).replace(/<meta name="verrou" content="[^"]*">\r?\n?/g, '') + raw.slice(fin);
  if(!v) return out;
  const m = out.match(/<meta charset="[^"]*">\r?\n?/i);
  if(!m) throw new Error('balise <meta charset> introuvable en tête de page');
  const at = m.index + m[0].length, sep = /\n$/.test(m[0]) ? '' : nl;
  return out.slice(0, at) + sep + `<meta name="verrou" content="${v}">` + nl + out.slice(at);
}

// Espace enseignants : le texte de la page est chiffré (AES-GCM) avec une clé tirée du mot de passe du mode
// édition (PBKDF2). Dans le fichier : <script type="application/json" id="chiffre">{"v":1,"iv":…,"d":…}</script>.
// Sans le mot de passe, le code source de la page ne montre que des caractères illisibles.
const SEL = 'atelier-cours/enseignants', TOURS = 200000;
const b64 = u8 => { let s = ''; for(let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(mdp){
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', salt: new TextEncoder().encode(SEL), iterations: TOURS, hash: 'SHA-256'},
    km, {name: 'AES-GCM', length: 256}, true, ['encrypt', 'decrypt']);
}
async function chiffrer(key, texte){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const d = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(texte)));
  return JSON.stringify({v: 1, iv: b64(iv), d: b64(d)});
}
async function dechiffrer(key, blob){
  const o = JSON.parse(blob);
  return new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(o.iv)}, key, unb64(o.d)));
}
const CHIFFRE = /(<script type="application\/json" id="chiffre">)([\s\S]*?)(<\/script>)/;
window.GEO_EDITION = {sha256, patchPage, pageText, splitPage, setVerrou, deriveKey, chiffrer, dechiffrer, CHIFFRE};

// blocs de la charte, insérés à la place du curseur
const SNIPS = [
  {l: '## Section', t: 'Nouvelle section (= nouvelle diapositive)', s: '\n## Titre de la section\n\nLe texte.\n'},
  {l: '---', t: 'Nouvelle diapositive dans la même section', s: '\n---\n'},
  {l: '{continu}', t: 'Diapo en défilement continu : à mettre au bout d\'un titre ## ou d\'une ligne ---', s: ' {continu}'},
  {l: 'Théorie +', t: 'Complément : lecture et impression, caché en diaporama', s: '\n:::plus Titre du complément\nLe texte du complément.\n:::\n'},
  {l: 'Étapes', t: 'Étapes d\'une animation, séparées par === : une à la fois à l\'écran, toutes à l\'impression', s: '\n:::etapes\nPremière étape.\n===\nDeuxième étape.\n:::\n'},
  {l: 'Version figée', t: 'Ce que montre une animation, pour l\'impression', s: '\n:::fige\n**Titre.** Ce que montre l\'animation, en tableau ou en liste.\n:::\n'},
  {l: 'Sous-puce', t: 'Sous-puce sous la puce précédente (--- pour un niveau de plus)', s: '\n-- '},
  {l: 'Rouge', t: 'Texte en couleur : sélectionner le texte (même plusieurs lignes) puis cliquer ; rouge, bleu, vert, orange, gris', w: 'rouge'},
  {l: 'Bleu', t: 'Texte en couleur : sélectionner le texte puis cliquer', w: 'bleu'},
  {l: 'À retenir', t: 'Encadré À retenir', s: '\n:::retenir\nL\'essentiel.\n:::\n'},
  {l: 'Attention', t: 'Encadré Attention', s: '\n:::attention\nLe piège.\n:::\n'},
  {l: 'Dans la pratique', t: 'Encadré lien avec le métier', s: '\n:::terrain\nLe lien avec le métier.\n:::\n'},
  {l: 'Exercice', t: 'Exercice avec solution', s: '\n:::exo\nLa consigne.\n\n??? Solution\nLa solution.\n???\n:::\n'},
];

function init(){
const doc = document.querySelector('main.doc'), tools = document.querySelector('.toc-tools');
if(!doc || !tools || !window.GEO) return;
const C = GEO.COURSE, esc = GEO.esc, root = document.documentElement, FILE = GEO.FILE, SRC = GEO.MD_SRC;
const ss = {
  get(k, d){ try{ const v = sessionStorage.getItem('geo.' + k); return v === null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ if(v === null) sessionStorage.removeItem('geo.' + k); else sessionStorage.setItem('geo.' + k, JSON.stringify(v)); }catch(e){} }
};
const DKEY = 'edition.brouillon.' + FILE;
let drafts = ss.get(DKEY, {}) || {};            // {numéro du bloc : source modifiée} (le bloc est une notion interne : l'utilisateur voit la page)
let handle = null;                               // fichier ouvert (enregistrement direct)
const N = SRC.length, shown = SRC.map((s, k) => k in drafts ? drafts[k] : s);   // texte actuellement affiché pour chaque bloc
let timer = 0, invalid = false, lastParts = null, hl = null;
const CH = GEO.CH, SECRET = !!document.getElementById('chiffre');          // page chiffrée : espace enseignants
const VERROUILLABLE = !!(CH && CH.file === FILE && CH.num && !CH.admin);
let verrouDraft;                                  // undefined : verrou inchangé ; sinon nouvelle valeur ('' = aucun verrou)
let secretBase = null;                            // texte déchiffré à l'ouverture : sert à détecter un conflit à l'enregistrement
const dirty = () => Object.keys(drafts).length > 0 || verrouDraft !== undefined;
// clé de l'espace enseignants, tirée du mot de passe, gardée le temps de l'onglet
const cle = {
  async depuis(mdp){ const k = await deriveKey(mdp); ss.set('cle', b64(new Uint8Array(await crypto.subtle.exportKey('raw', k)))); return k; },
  async lire(){ const r = ss.get('cle', null); return r ? crypto.subtle.importKey('raw', unb64(r), 'AES-GCM', false, ['encrypt', 'decrypt']) : null; }
};
// GitHub : publication directe (commit) avec un jeton personnel, gardé dans ce navigateur seulement
const GH = (m => m ? `https://api.github.com/repos/${m[1]}/${m[2].replace(/\.git$/, '')}/contents/cours/` : null)((C.repo || '').match(/github\.com\/([^/]+)\/([^/#?]+)/));
const BR = C.branch || 'main';
const jeton = () => GEO.store.get('gh', '');
function demanderJeton(){
  const t = prompt('PUBLIER SUR GITHUB : collez ici votre jeton GitHub personnel, puis OK.\n\n' +
    '- Jeton fine-grained (commence par github_pat_), « Contents : Read and write » sur ce dépôt.\n\n' +
    'Pas encore de jeton ? Cliquez sur Annuler : la marche à suivre s\'ouvrira.\n' +
    'Le jeton reste dans ce navigateur, sur cet ordinateur seulement.', '');
  if(t && t.trim()){ GEO.store.set('gh', t.trim()); return t.trim(); }
  if(confirm('Ouvrir la marche à suivre pour créer un jeton GitHub (guide de rédaction, nouvel onglet) ?'))
    window.open('guide.html#jeton-github', '_blank', 'noopener');
  return '';
}
const ghH = () => ({Authorization: 'Bearer ' + jeton(), Accept: 'application/vnd.github+json'});
const ghErr = (st, quoi) => new Error(st === 401 ? 'jeton refusé (expiré ?) : tapez « jeton » dans la console pour en donner un autre'
  : st === 403 || st === 404 ? 'ce jeton n\'a pas accès au dépôt (jeton classique : case « repo » ; fine-grained : « Contents : Read and write »)'
  : st === 409 || st === 422 ? 'le fichier a changé sur GitHub pendant l\'enregistrement : rechargez la page et recommencez'
  : `GitHub a répondu ${st} (${quoi})`);
async function ghGet(){                            // dernière version commitée du fichier de cette page
  const r = await fetch(`${GH}${encodeURIComponent(FILE)}?ref=${BR}`, {headers: ghH(), cache: 'no-store'});
  if(!r.ok) throw ghErr(r.status, 'lecture');
  const j = await r.json();
  return {sha: j.sha, text: new TextDecoder().decode(unb64(j.content.replace(/\s/g, '')))};
}
async function ghPut(text, sha, message){
  const r = await fetch(GH + encodeURIComponent(FILE), {method: 'PUT', headers: ghH(),
    body: JSON.stringify({message, sha, branch: BR, content: b64(new TextEncoder().encode(text))})});
  if(!r.ok) throw ghErr(r.status, 'écriture');
  return r.json();
}

// ------------------------------------------------------------------ 1. console
// Aucune suggestion du navigateur ni d'un gestionnaire de mots de passe : ce qu'on tape peut être
// le mot de passe, et la page est souvent projetée. Chrome et Edge ignorent autocomplete="off" pour
// leur remplissage automatique (identifiants, adresses) : la ligne n'est donc PAS un <input> mais un
// élément éditable dont on gère la saisie (beforeinput), jamais proposé au remplissage. Le texte tapé
// est gardé en mémoire et affiché en points ; pas de <form>, pas de name/id, correction coupée, et
// les attributs d'exclusion des gestionnaires courants (LastPass, 1Password, Bitwarden, Dashlane).
const cmd = document.createElement('div');
cmd.className = 'cmd';
cmd.innerHTML = `<div class="cmd-out" aria-live="polite"></div>
  <label class="cmd-line"><span class="cmd-ps">C:\\cours&gt;</span><span class="cmd-in" contenteditable="true" role="textbox" aria-multiline="false"
    autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" inputmode="text" translate="no"
    data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other"
    aria-label="Console (tapez aide)"></span></label>`;
tools.append(cmd);
const out = cmd.querySelector('.cmd-out'), input = cmd.querySelector('.cmd-in');
// saisie gérée à la main : value garde le texte, l'élément n'affiche que des points (caret en fin de ligne)
let value = '';
const afficher = () => {
  input.textContent = '•'.repeat(value.length);
  if(document.activeElement !== input) return;
  const r = document.createRange(); r.selectNodeContents(input); r.collapse(false);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
};
input.addEventListener('beforeinput', e => {
  if(e.inputType === 'insertCompositionText') return;          // clavier de mobile : repris à compositionend
  e.preventDefault();
  const t = e.inputType;
  if(t === 'insertParagraph' || t === 'insertLineBreak'){ executer(); return; }
  if(t.startsWith('insert')) value += (e.data ?? (e.dataTransfer && e.dataTransfer.getData('text/plain')) ?? '').replace(/[\r\n]+/g, ' ');
  else if(t.startsWith('delete')) value = t.includes('Word') || t.includes('Line') ? '' : value.slice(0, -1);
  afficher();
});
input.addEventListener('compositionend', e => { value += e.data || ''; afficher(); });
input.addEventListener('drop', e => e.preventDefault());
cmd.querySelector('.cmd-line').addEventListener('click', e => { if(e.target !== input){ input.focus(); afficher(); } });
const say = (...lines) => {
  lines.forEach(l => out.insertAdjacentHTML('beforeend', `<div>${esc(l)}</div>`));
  while(out.children.length > 14) out.firstChild.remove();
};
const COMMANDS = {
  aide(){ say('aide         cette liste', 'ver          version du cours', 'cls          efface la console',
    'enregistrer  enregistre la page (mode édition)', 'publier      commit direct sur GitHub (jeton)', 'jeton        donner son jeton GitHub',
    'oublier      effacer le jeton de ce navigateur', 'quitter      quitte le mode édition', '(mot de passe : active le mode édition)');
    say('_silence _silence! _volontaire _eleves', '_groupes 3  _pause 15  _chrono 5', '_bravo _pouce _question _cafe _fin', '_checker _bonne_annee   (touche C)'); },
  publier(){ if(root.classList.contains('edit')) save('api'); else say('Le mode édition n\'est pas actif.'); },
  jeton(){ say(demanderJeton() ? 'Jeton enregistré dans ce navigateur.' : 'Aucun jeton saisi.'); },
  oublier(){ GEO.store.set('gh', ''); say('Jeton effacé de ce navigateur.'); },
  ver(){ say(`${C.appName} · version ${C.version} (${C.date})`); },
  cls(){ out.innerHTML = ''; },
  enregistrer(){ if(root.classList.contains('edit')) save('fichier'); else say('Le mode édition n\'est pas actif.'); },
  quitter(){ if(root.classList.contains('edit')) setEdit(false); else say('Le mode édition n\'est pas actif.'); },
};
COMMANDS.help = COMMANDS.aide; COMMANDS.exit = COMMANDS.quitter; COMMANDS.save = COMMANDS.enregistrer;
input.addEventListener('keydown', e => {
  if(e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  executer();
});
function executer(){
  const v = value.trim(); value = ''; afficher();
  if(!v) return;
  if(C.admin && sha256(v) === C.admin){
    say('C:\\cours>********');
    GEO.store.set('nocount', true);               // navigateur d'un enseignant : exclu de la fréquentation (app.js)
    cle.depuis(v).catch(() => say('Espace enseignants : clé indisponible (navigateur trop ancien ?).')).then(() => setEdit(true));
    return;
  }
  if(v.startsWith('_')){                        // annonces de classe (classe.js), sans mot de passe
    const r = GEO.classe && GEO.classe.executer(v);
    if(r !== null && r !== undefined){ say('C:\\cours>********', ...(r ? [r] : [])); input.blur(); return; }   // console peut-être projetée : commande masquée
  }
  const c = COMMANDS[v.toLowerCase()];
  if(c){ say('C:\\cours>' + v.toLowerCase()); c(); }
  else say('C:\\cours>********', 'Commande inconnue. Tapez « aide ».');      // jamais d'écho : ce pouvait être un mot de passe
}

// ------------------------------------------------------------------ 2. barre, volet, onglet
const bar = document.createElement('div');
bar.className = 'ed-bar';
bar.innerHTML = `<b>Mode édition</b><span class="ed-st"></span>
  <span class="ed-act"><button type="button" class="btn sm primary" data-a="api" title="Commit direct sur GitHub, à partir de la dernière version commitée (jeton personnel)">Publier sur GitHub</button>
  <button type="button" class="btn sm" data-a="save" title="Ctrl+S">Enregistrer le fichier</button>
  <button type="button" class="btn sm" data-a="github" title="Copie la page, puis ouvre l'éditeur de GitHub">Copier + GitHub</button>
  <a class="btn sm" href="guide.html" target="_blank" rel="noopener">Syntaxe ↗</a>
  <button type="button" class="btn sm" data-a="quit">Quitter</button></span>`;
bar.querySelector('[data-a="api"]').onclick = () => save('api');
bar.querySelector('[data-a="save"]').onclick = () => save('fichier');

// verrou du chapitre : réglage dans le menu de gauche ; la balise est écrite en tête de page à l'enregistrement
const vbox = document.createElement('div');
vbox.className = 'ed-verrou';
vbox.innerHTML = `<b>Verrou de ce chapitre</b><span class="ev-st"></span>
  <label class="ev-pub"><input type="checkbox" data-v="publie"> Publié (visible par les étudiants)</label>
  <div class="row"><button type="button" data-v="ouvert">Ouvert</button><button type="button" data-v="ferme">Verrouillé</button></div>
  <label>Ouverture automatique le</label>
  <div class="row"><input type="datetime-local" step="60" aria-label="Date et heure d'ouverture automatique"><button type="button" data-v="date">Programmer</button></div>
  <small>Puis « Publier sur GitHub » (barre bleue).</small>`;
const vIn = vbox.querySelector('input[type="datetime-local"]'), vPub = vbox.querySelector('[data-v="publie"]');
function peindreVerrou(){
  const v = verrouDraft !== undefined ? verrouDraft : GEO.verrou.valeur(), e = GEO.verrou.etat();
  vbox.querySelector('.ev-st').textContent = (!v ? 'Ouvert à tous' : v === 'depublie' ? 'Dépublié : absent du menu et de l\'accueil' : v === 'ferme' ? 'Verrouillé (jusqu\'à nouvel ordre)' : e ? `Verrouillé, ${GEO.verrou.texte(e)}` : `Ouvert (date passée : ${v.replace('T', ' ')})`)
    + (verrouDraft !== undefined ? ' · à enregistrer' : '');
  vbox.querySelector('[data-v="ouvert"]').setAttribute('aria-pressed', !e);
  vbox.querySelector('[data-v="ferme"]').setAttribute('aria-pressed', v === 'ferme');
  vbox.querySelector('[data-v="date"]').setAttribute('aria-pressed', !!(e && e.jusqua));
  if(v && /^\d/.test(v)) vIn.value = v;
  vPub.checked = v !== 'depublie';
}
function poserVerrou(v){
  const avant = (document.querySelector('meta[name="verrou"]') || {}).content || '';
  verrouDraft = v === avant ? undefined : v;
  GEO.verrou.changer(v); peindreVerrou(); status();
}
vPub.addEventListener('change', () => poserVerrou(vPub.checked ? '' : 'depublie'));
vbox.addEventListener('click', e => {
  const b = e.target.closest('button[data-v]'); if(!b) return;
  let v = b.dataset.v === 'ouvert' ? '' : b.dataset.v === 'ferme' ? 'ferme' : vIn.value.slice(0, 16);
  if(b.dataset.v === 'date' && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v)){ vIn.focus(); return; }
  poserVerrou(v);
});
bar.querySelector('[data-a="github"]').onclick = () => save('github');
bar.querySelector('[data-a="quit"]').onclick = () => setEdit(false);

const panel = document.createElement('aside');
panel.className = 'ed-panel';
panel.setAttribute('aria-label', 'Éditeur de la page');
panel.innerHTML = `<div class="ed-grip" role="separator" aria-orientation="vertical" tabindex="0"
    title="Glisser pour changer la largeur (← →) · double-clic : réduire"></div>
  <div class="ed-hd"><div><b>Page entière · ${esc(FILE)}</b><small>Markdown · la page se met à jour en direct</small></div>
    <button type="button" class="btn sm" data-a="min" title="Réduire le volet">Réduire ▸</button></div>
  <div class="ed-tools">${SNIPS.map((s, i) => `<button type="button" data-i="${i}" title="${esc(s.t)}">${esc(s.l)}</button>`).join('')}</div>
  <div class="ed-sync"><label><input type="checkbox" checked> Suivre le curseur dans la page</label>
    <button type="button" class="btn sm" data-a="goto" title="Ctrl+Entrée">Voir dans la page ↗</button></div>
  <textarea spellcheck="true" lang="fr" aria-label="Texte Markdown de la page"></textarea>
  <div class="ed-ft"><button type="button" class="btn sm" data-a="revert">Annuler les modifications de la page</button>
    <span class="ed-msg small muted">Cliquez dans la page pour aller à sa source. Brouillon gardé jusqu'à la fermeture de l'onglet.</span></div>`;
const ta = panel.querySelector('textarea'), grip = panel.querySelector('.ed-grip'), follow = panel.querySelector('.ed-sync input'), msg = panel.querySelector('.ed-msg');
const tab = document.createElement('button');
tab.type = 'button'; tab.className = 'ed-tab'; tab.textContent = '◂ Éditeur'; tab.title = 'Rouvrir le volet d\'édition';

// largeur du volet : poignée à glisser, flèches au clavier ; trop étroit = réduit
const MINW = 300, store = GEO.store;
let width = store.get('ed.w', 0);
const curW = () => width || panel.offsetWidth;
function setWidth(px, keep){
  width = Math.round(Math.min(Math.max(MINW, innerWidth - 360), Math.max(MINW, px)));
  root.style.setProperty('--ed-w', width + 'px');
  if(keep) store.set('ed.w', width);
}
function showPanel(on){ root.classList.toggle('ed-open', on); store.set('ed.min', !on); }
if(width) setWidth(width);
tab.onclick = () => showPanel(true);
panel.querySelector('[data-a="min"]').onclick = () => showPanel(false);
grip.addEventListener('pointerdown', e => { e.preventDefault(); grip.setPointerCapture(e.pointerId); root.classList.add('ed-drag'); });
grip.addEventListener('pointermove', e => { if(grip.hasPointerCapture(e.pointerId)) setWidth(innerWidth - e.clientX); });
grip.addEventListener('pointerup', e => {
  root.classList.remove('ed-drag');
  if(innerWidth - e.clientX < 200) showPanel(false); else setWidth(innerWidth - e.clientX, true);
});
grip.addEventListener('pointercancel', () => root.classList.remove('ed-drag'));
grip.addEventListener('dblclick', () => showPanel(false));
grip.addEventListener('keydown', e => {
  if(e.key === 'ArrowLeft'){ e.preventDefault(); setWidth(curW() + 32, true); }
  if(e.key === 'ArrowRight'){ e.preventDefault(); setWidth(curW() - 32, true); }
});

panel.querySelector('[data-a="revert"]').onclick = () => {
  if(!Object.keys(drafts).length) return;
  if(!confirm('Abandonner toutes les modifications non enregistrées de cette page ?')) return;
  ta.value = pageText(SRC); update();
};
panel.querySelectorAll('.ed-tools button').forEach(b => b.onclick = () => {
  const sn = SNIPS[+b.dataset.i], a = ta.selectionStart, z = ta.selectionEnd;
  ta.focus(); ta.setRangeText(sn.w ? '(' + sn.w + '/' + (ta.value.slice(a, z) || 'texte') + '/' + sn.w + ')' : sn.s, a, z, 'end'); update();
});
ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 250); });

let ouvrant = false;
async function setEdit(on){
  if(on){
    if(root.classList.contains('edit') || ouvrant) return;
    ouvrant = true;
    ss.set('edition', true);
    root.classList.add('edit');
    root.classList.remove('verrouille');          // un chapitre verrouillé reste visible pour les enseignants
    GEO.verrou.changer(GEO.verrou.valeur());      // avis « verrouillé » version enseignant, menu dégrisé
    if(VERROUILLABLE){ tools.insertBefore(vbox, cmd); peindreVerrou(); }
    document.body.append(bar, panel, tab);
    if(SECRET) await ouvrirSecret();
    shown.forEach((s, k) => { if(!(k in drafts) && /^\s*\?\?\?\s/m.test(s)) render(k, s); });   // solutions verrouillées : visibles pour l'enseignant, avec leur case
    Object.entries(drafts).forEach(([k, s]) => render(+k, s));
    ta.value = pageText(shown);
    lastParts = splitPage(ta.value, N);
    showPanel(!store.get('ed.min', false));
    status();
    ouvrant = false;
    say('Mode édition activé.', 'Cliquez dans la page pour aller à sa source.');
  } else {
    if(dirty() && !confirm('Des modifications ne sont pas enregistrées. Quitter le mode édition et les abandonner ?')) return;
    ss.set('edition', null); ss.set(DKEY, null); ss.set('cle', null);
    location.reload();                            // la page se reconstruit proprement (diapos, annotations)
  }
}
// Espace enseignants : déchiffre le texte. Avec un jeton GitHub, part de la dernière version commitée
// (et non de la copie du site, qui peut avoir quelques minutes de retard).
async function ouvrirSecret(){
  const info = document.getElementById('secretInfo');
  const key = await cle.lire().catch(() => null);
  if(!key){ if(info) info.textContent = 'Clé absente : retapez le mot de passe dans la console.'; return; }
  let blob = document.getElementById('chiffre').textContent, origine = 'copie du site';
  if(jeton() && GH){
    try{ const m = (await ghGet()).text.match(CHIFFRE); if(m){ blob = m[2]; origine = 'dernière version commitée sur GitHub'; } }
    catch(e){ origine = `copie du site (GitHub : ${e.message})`; }
  }
  try{ secretBase = await dechiffrer(key, blob.trim()); }
  catch(e){ if(info) info.textContent = 'Déchiffrement impossible : le mot de passe a changé ? (voir le guide, « Espace enseignants »)'; return; }
  SRC[0] = secretBase;
  if(!(0 in drafts)) shown[0] = secretBase;
  render(0, shown[0]);
  const i2 = document.getElementById('secretInfo');
  if(i2) i2.textContent = `Texte déchiffré · source : ${origine}.`;
}
function status(){
  bar.querySelector('.ed-st').textContent = invalid ? 'repère ⟦ composant ⟧ abîmé : à corriger' : dirty() ? 'modifiée, non enregistrée' : 'aucune modification';
  bar.classList.toggle('dirty', dirty() || invalid);
}
function warn(t){ msg.textContent = t; msg.classList.toggle('bad', !!t); if(!t) msg.textContent = 'Cliquez dans la page pour aller à sa source. Brouillon gardé jusqu\'à la fermeture de l\'onglet.'; }

// ------------------------------------------------------------------ 3. texte ↔ page
function update(){
  clearTimeout(timer);
  const parts = splitPage(ta.value, N);
  invalid = !parts;
  if(invalid){ warn(`Les lignes ⟦ composant interactif n ⟧ doivent rester (${N - 1} attendue${N > 2 ? 's' : ''}, dans l'ordre). Annulez (Ctrl+Z) ou rétablissez-les.`); status(); return; }
  warn('');
  lastParts = parts;
  parts.forEach(({s}, k) => {
    if(s === SRC[k]) delete drafts[k]; else drafts[k] = s;
    if(s !== shown[k]){ render(k, s); shown[k] = s; }
  });
  ss.set(DKEY, Object.keys(drafts).length ? drafts : null);
  status();
  mark(targetAt(ta.selectionStart), false);
}
// remplace les éléments du bloc k par le rendu de la nouvelle source
function render(k, s){
  const old = [...doc.querySelectorAll(`:scope > [data-md="${k}"]`)];
  if(!old.length) return;
  if(old[0].classList.contains('demo')){          // démo du guide : rendu + source
    old[0].querySelector('.demo-body').replaceChildren(GEO.markdown(s));
    old[0].querySelector(':scope > .codeblock').replaceWith(GEO.makeCodeBlock(GEO.dedent(s), 'md', 'à écrire dans la page'));
    return;
  }
  const frag = GEO.markdown(s);
  const els = [...frag.children];
  if(!els.length){ const e = document.createElement('p'); e.className = 'ed-empty muted'; e.textContent = '(bloc vide)'; frag.append(e); els.push(e); }
  els.forEach(el => el.dataset.md = k);
  old[0].before(frag); old.forEach(el => el.remove());
  GEO.groupCards(doc); GEO.numberSections(doc);
}

// mise en évidence d'un élément de la page ; défile seulement s'il n'est pas bien visible
function mark(el, scroll){
  if(hl) hl.classList.remove('ed-on');
  hl = el || null;
  if(!el) return;
  el.classList.add('ed-on');
  if(scroll){
    const r = el.getBoundingClientRect();
    if(r.top < 70 || r.bottom > innerHeight - 20) el.scrollIntoView({block: r.height > innerHeight * .7 ? 'start' : 'center', behavior: 'smooth'});
  }
}
// texte → page : l'élément qui correspond à la position pos du texte
function targetAt(pos){
  const parts = splitPage(ta.value, N) || lastParts;
  if(!parts) return null;
  let j = 0; parts.forEach((p, i) => { if(p.at <= pos) j = i; });
  const p = parts[j];
  if(pos > p.at + p.s.length){                    // sur une ligne repère : le composant HTML qui suit le bloc
    const els = doc.querySelectorAll(`:scope > [data-md="${j}"]`), nx = els.length && els[els.length - 1].nextElementSibling;
    return nx && !nx.dataset.md ? nx : null;
  }
  const ln = p.s.slice(0, pos - p.at).split('\n').length - 1;
  let best = null, bl = -1;
  doc.querySelectorAll(`[data-md="${j}"][data-ln], [data-md="${j}"] [data-ln]`).forEach(el => {
    const n = +el.dataset.ln;
    if(n <= ln && n >= bl){ best = el; bl = n; }  // à égalité, le plus profond (il vient après dans le document)
  });
  return best || doc.querySelector(`[data-md="${j}"]`);
}
function followCaret(scroll){ mark(targetAt(ta.selectionStart), scroll); }
ta.addEventListener('mouseup', () => { if(follow.checked) followCaret(true); });
ta.addEventListener('keyup', e => { if(follow.checked && /^(Arrow|Page|Home|End)/.test(e.key)) followCaret(true); });
ta.addEventListener('keydown', e => { if((e.ctrlKey || e.metaKey) && e.key === 'Enter'){ e.preventDefault(); followCaret(true); } });
panel.querySelector('[data-a="goto"]').onclick = () => followCaret(true);

// page → texte : position verticale d'un caractère du textarea (retour à la ligne compris), pour y défiler
function yOf(pos){
  const cs = getComputedStyle(ta), m = document.createElement('div'), sp = document.createElement('span');
  ['fontFamily', 'fontSize', 'lineHeight', 'letterSpacing', 'tabSize', 'paddingTop', 'paddingLeft', 'paddingRight'].forEach(k => m.style[k] = cs[k]);
  Object.assign(m.style, {position: 'absolute', visibility: 'hidden', top: '0', left: '0', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', boxSizing: 'border-box', width: ta.clientWidth + 'px'});
  m.textContent = ta.value.slice(0, pos); sp.textContent = '​'; m.append(sp);
  document.body.append(m); const y = sp.offsetTop; m.remove();
  return y;
}
function select(a, b){
  if(!root.classList.contains('ed-open')) showPanel(true);
  ta.focus({preventScroll: true});
  ta.setSelectionRange(a, b);
  ta.scrollTop = Math.max(0, yOf(a) - ta.clientHeight / 3);
}
// ligne ln (dans la source d'origine) du bloc k
function goSource(k, ln, el){
  const parts = splitPage(ta.value, N) || lastParts;
  if(!parts || !parts[k]) return;
  const lines = parts[k].s.split('\n');
  let a = parts[k].at; for(let i = 0; i < ln && i < lines.length; i++) a += lines[i].length + 1;
  select(a, a + (lines[ln] || '').length);
  mark(el, true);
}
// composant HTML placé entre le bloc k-1 et le bloc k : sa ligne repère
function goMarker(k, el){
  const parts = splitPage(ta.value, N) || lastParts;
  if(!parts || !parts[k]) return;
  select(parts[k - 1].at + parts[k - 1].s.length + 1, parts[k].at - 1);
  mark(el, false);
}
// case « libérée pour les étudiants » d'une solution : ajoute ou retire {libre} sur sa ligne ??? (puis Publier sur GitHub)
doc.addEventListener('change', e => {
  const cb = e.target.closest && e.target.closest('input[data-sol]');
  if(!cb || !root.classList.contains('edit')) return;
  const det = cb.closest('details[data-ln]'), blk = det && det.closest('[data-md]'), parts = splitPage(ta.value, N) || lastParts;
  if(!det || !blk || !parts) return;
  const k = +blk.dataset.md, ln = +det.dataset.ln, lines = parts[k].s.split('\n');
  if(!/^\s*\?\?\?\s/.test(lines[ln] || '')){ cb.checked = !cb.checked; warn('Ligne de la solution introuvable : modifiez-la dans le volet ({libre}).'); return; }
  lines[ln] = lines[ln].replace(/\s+\{libre\}\s*$/, '') + (cb.checked ? ' {libre}' : '');
  ta.value = ta.value.slice(0, parts[k].at) + lines.join('\n') + ta.value.slice(parts[k].at + parts[k].s.length);
  update();
});
doc.addEventListener('click', e => {
  if(!root.classList.contains('edit') || e.target.closest('a, button, input, select, textarea, summary, label, .cb-bar')) return;
  const el = e.target.closest('[data-ln]'), blk = el && el.closest('[data-md]');
  if(el && blk){ goSource(+blk.dataset.md, +el.dataset.ln, el); return; }
  let c = e.target; while(c && c.parentElement !== doc) c = c.parentElement;     // composant HTML : sa ligne repère
  if(!c || c.dataset.md !== undefined) return;
  let p = c; while(p && p.dataset.md === undefined) p = p.previousElementSibling;
  if(p && +p.dataset.md + 1 < N) goMarker(+p.dataset.md + 1, c);
});

// ------------------------------------------------------------------ 4. enregistrer
// source brute de la page : le fichier déjà ouvert, sinon le serveur, sinon on le demande
async function rawPage(){
  if(handle) return (await handle.getFile()).text();
  try{ const r = await fetch(location.pathname, {cache: 'no-store'}); if(r.ok) return await r.text(); }catch(e){}
  alert(`Choisissez le fichier ${FILE} dans votre copie du dépôt (dossier cours).`);
  if(window.showOpenFilePicker){
    const [h] = await showOpenFilePicker({types: [{description: 'Page du cours', accept: {'text/html': ['.html']}}]});
    handle = h; return (await h.getFile()).text();
  }
  return new Promise((ok, ko) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.html';
    i.onchange = () => i.files[0] ? i.files[0].text().then(ok, ko) : ko(new Error('aucun fichier choisi'));
    i.click();
  });
}
// nouvelle version du fichier : blocs modifiés (ou texte chiffré de l'espace enseignants), puis verrou
async function patch(raw){
  let html;
  if(SECRET){
    const key = await cle.lire(), m = raw.match(CHIFFRE);
    if(!key || !m) throw new Error('clé ou texte chiffré introuvable : retapez le mot de passe dans la console');
    if(0 in drafts){
      if(await dechiffrer(key, m[2].trim()) !== secretBase){
        try{ await navigator.clipboard.writeText(drafts[0]); }catch(e){}
        throw new Error('un collègue a enregistré une autre version depuis l\'ouverture de la page. Votre texte est copié dans le presse-papiers : rechargez la page, puis reportez vos ajouts.');
      }
      const neu = await chiffrer(key, drafts[0]);
      html = raw.replace(CHIFFRE, (x, a, b, c) => a + neu + c);
    } else html = raw;
  } else html = patchPage(raw, SRC, drafts);
  return verrouDraft !== undefined ? setVerrou(html, verrouDraft) : html;
}
async function save(mode){
  update();
  if(invalid){ alert('Enregistrement impossible : les lignes ⟦ composant interactif n ⟧ du volet ont été modifiées. Rétablissez-les (Ctrl+Z).'); return; }
  if(!dirty()){ say('Rien à enregistrer.'); return; }
  if(mode === 'api'){
    if(!GH){ alert('Adresse du dépôt GitHub absente de config.js (champ repo).'); return; }
    if(!jeton() && !demanderJeton()) return;
    try{
      const g = await ghGet(), html = await patch(g.text);
      const r = await ghPut(html, g.sha, `${CH && CH.title ? CH.title : FILE} : modifié en mode édition`);
      apresEnregistrement();
      say(`Publié sur GitHub (${(r.commit && r.commit.sha || '').slice(0, 7)}).`, 'Le site se met à jour dans 2 à 3 minutes.');
    }catch(e){ alert('Publication impossible : ' + e.message); }
    return;
  }
  let html;
  try{ html = await patch(await rawPage()); }
  catch(e){ if(e.name !== 'AbortError') alert('Enregistrement impossible : ' + e.message); return; }
  try{
    if(mode === 'github'){
      await navigator.clipboard.writeText(html);
      window.open(`${C.repo}/edit/${C.branch || 'main'}/cours/${FILE}`, '_blank', 'noopener');
      say('Page copiée.', 'Sur GitHub : tout sélectionner, coller, « Commit changes ».');
      return;                                     // le brouillon reste : il n'est pas encore publié
    }
    if(handle && handle.createWritable){ const w = await handle.createWritable(); await w.write(html); await w.close(); }
    else if(window.showSaveFilePicker){
      const h = await showSaveFilePicker({suggestedName: FILE, types: [{description: 'Page du cours', accept: {'text/html': ['.html']}}]});
      const w = await h.createWritable(); await w.write(html); await w.close(); handle = h;
    } else {
      const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([html], {type: 'text/html'})), download: FILE});
      document.body.append(a); a.click(); a.remove();
    }
  }catch(e){ if(e.name !== 'AbortError') alert('Enregistrement impossible : ' + e.message); return; }
  apresEnregistrement();
  say(`${FILE} enregistré.`, 'Publier : git pull, puis commit et push.');
}
function apresEnregistrement(){                   // le fichier enregistré devient la référence
  Object.entries(drafts).forEach(([k, s]) => SRC[k] = s);
  if(SECRET && 0 in drafts) secretBase = drafts[0];
  if(verrouDraft !== undefined){
    let m = document.querySelector('meta[name="verrou"]');
    if(verrouDraft){ if(!m){ m = document.createElement('meta'); m.name = 'verrou'; document.head.prepend(m); } m.content = verrouDraft; }
    else if(m) m.remove();
    verrouDraft = undefined; peindreVerrou();
  }
  drafts = {}; ss.set(DKEY, null); status();
}
addEventListener('keydown', e => {
  if(root.classList.contains('edit') && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's'){ e.preventDefault(); save('fichier'); }
});

if(ss.get('edition', false)) setEdit(true);      // reprise après un rechargement ou un changement de page
}
})();
