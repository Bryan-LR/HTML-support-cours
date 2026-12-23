/* =========================================================================
   MOTEUR COMMUN D'UN COURS — ne contient aucun contenu de cours.
   Chargé dans le <head> de chaque page, après config.js.

   1. <head> : feuilles de style, polices, icônes, manifeste, annotations.js
   2. Outils (window.GEO) : stockage, formatage, blocs de code colorés
   3. Markdown : le texte des pages, écrit dans <script type="text/markdown">
   4. Mise en page : menu, en-tête de chapitre (depuis config.js), objectifs,
      numérotation des sections, pager, plan de l'accueil, quiz
   5. Thème, mode projection, raccourcis clavier
   6. Application installable / hors ligne (PWA)
   Une fois la page construite, l'événement « cours:ready » est émis.
   ========================================================================= */
(function(){
"use strict";
const C = window.COURSE;
const root = document.documentElement;

// ---------------------------------------------------------------- 1. <head>
const FONTS = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap';
document.write(`
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="style.css">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#14202a">
<link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<script src="anim.js"><\/script>
<script src="annotations.js"><\/script>
<script src="edition.js"><\/script>
<script src="classe.js" defer><\/script>`);

// ---------------------------------------------------------------- 2. outils
const store = {
  get(k, d){ try{ const v = localStorage.getItem('geo.' + k); return v === null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem('geo.' + k, JSON.stringify(v)); }catch(e){} }
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function dedent(s){
  s = s.replace(/^\n+/, '').replace(/\s+$/, '');
  const ind = Math.min(...s.split('\n').filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
  return s.split('\n').map(l => l.slice(isFinite(ind) ? ind : 0)).join('\n');
}
function fmtCH(v, dec = 3){                          // 2'600'000.000
  if(!isFinite(v)) return '–';
  const [i, d] = Math.abs(v).toFixed(dec).split('.');
  return (v < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, "'") + (d ? '.' + d : '');
}
const FILE = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
const CHAPTERS = C.chapters;
let IDX = CHAPTERS.findIndex(c => c.file === FILE); if(IDX < 0) IDX = 0;
const CH = CHAPTERS[IDX];
// pages du menu (une page « hidden: true » existe mais n'est accessible que par son adresse ;
// une page « admin: true » n'apparaît dans le menu qu'en mode édition, voir edition.js)
const NAV = CHAPTERS.filter(c => !c.hidden && !c.admin);
const FIL = NAV.filter(c => !c.horsFil), NIDX = FIL.indexOf(CH);   // fil précédent / suivant ; horsFil (Actualités) : dans le menu seulement

// Verrou d'un chapitre : balise en tête de page, posée par le mode édition (bouton du menu)
//   <meta name="verrou" content="ferme">              fermé aux étudiants jusqu'à nouvel ordre
//   <meta name="verrou" content="2026-12-22T08:30">   fermé jusqu'à cette date et heure (heure suisse), puis ouvert tout seul
//   <meta name="verrou" content="depublie">           dépublié : retiré du menu, de l'accueil et des liens précédent / suivant
// Un chapitre fermé est grisé dans le menu et sa page n'affiche qu'un avis. En mode édition, tout reste
// visible. Verrou symbolique (site statique) : le texte reste dans le fichier.
const enEdition = () => { try{ return sessionStorage.getItem('geo.edition') === 'true'; }catch(e){ return false; } };   // relu à chaque rendu
const ADMIN = enEdition();
function verrouEtat(v){
  if(!v) return null;
  if(v === 'ferme') return {v};
  if(v === 'depublie') return {v, depublie: true};
  const t = Date.parse(v);
  return isNaN(t) || t <= Date.now() ? null : {v, jusqua: new Date(t)};
}
const p2 = n => String(n).padStart(2, '0');
const fmtDate = d => `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()} à ${p2(d.getHours())}:${p2(d.getMinutes())}`;
const verrouTexte = e => e.depublie ? 'dépublié' : e.jusqua ? `s'ouvre le ${fmtDate(e.jusqua)}` : 'fermé';
let VERROU_V = (document.querySelector('meta[name="verrou"]') || {}).content || '';
if(verrouEtat(VERROU_V) && !ADMIN) root.classList.add('verrouille');

// coloration syntaxique (volontairement simple)
function tokenizer(re, kinds){
  return src => {
    let out = '', last = 0, m; re.lastIndex = 0;
    while((m = re.exec(src))){
      out += esc(src.slice(last, m.index)); last = re.lastIndex;
      const g = kinds.findIndex((_, i) => m[i+1] !== undefined), k = kinds[g];
      out += typeof k === 'function' ? k(m[g+1]) : `<span class="${k}">${esc(m[g+1])}</span>`;
    }
    return out + esc(src.slice(last));
  };
}
const SQL_KW = new Set('SELECT FROM WHERE AND OR NOT AS ON JOIN LEFT INNER GROUP BY ORDER HAVING LIMIT CREATE TABLE INDEX USING INSERT INTO VALUES UPDATE SET DELETE WITH DISTINCT COUNT IS NULL IN BETWEEN CASE WHEN THEN ELSE END GIST'.split(' '));
const PY_KW = new Set('import from as def return if elif else for in while with True False None and or not lambda print class'.split(' '));
const word = (set, up) => w => set.has(up ? w.toUpperCase() : w) ? `<span class="k">${w}</span>` : /^ST_/.test(w) ? `<span class="t">${w}</span>` : w;
const HL = {
  sql:  tokenizer(/(--.*$)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/gm, ['c','s','nb', word(SQL_KW, true)]),
  py:   tokenizer(/(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/gm, ['c','s','nb', word(PY_KW)]),
  json: tokenizer(/("(?:[^"\\]|\\.)*")(?=\s*:)|("(?:[^"\\]|\\.)*")|(-?\b\d+(?:\.\d+)?\b)|(\btrue\b|\bfalse\b|\bnull\b)/g, ['t','s','nb','k']),
  md:   src => src.split('\n').map(l => /^\s*(#{1,4} |:::|\?\?\?|\$\$|\|)/.test(l) ? `<span class="k">${esc(l)}</span>` : esc(l).replace(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g, '<span class="t">$1</span>')).join('\n'),
  sh:   src => src.split('\n').map(l => /^\s*#/.test(l) ? `<span class="c">${esc(l)}</span>` : esc(l).replace(/(^|\s)(--?[\w-]+)/g, '$1<span class="k">$2</span>').replace(/^(\s*)(git|node|npm|python|pip|java|psql|curl)\b/, '$1<span class="t">$2</span>')).join('\n'),
  html: src => { const re = /(<!--[\s\S]*?-->|<\?[\s\S]*?\?>)|<(\/?)([\w.:-]+)([^>]*?)(\/?)>/g; let out = '', last = 0, m;
    while((m = re.exec(src))){ out += esc(src.slice(last, m.index)); last = re.lastIndex;
      if(m[1]){ out += `<span class="c">${esc(m[0])}</span>`; continue; }
      out += `<span class="t">&lt;${m[2]}${m[3]}</span>${esc(m[4]).replace(/([\w.:-]+)=(&quot;.*?&quot;)/g, '<span class="nb">$1</span>=<span class="s">$2</span>')}<span class="t">${m[5]}&gt;</span>`; }
    return out + esc(src.slice(last)); },
};
HL.geojson = HL.json; HL.xml = HL.html;
const hl = (src, lang) => (HL[lang] || esc)(src);

function copyText(btn, text){
  const done = () => { btn.textContent = 'Copié'; setTimeout(() => btn.textContent = 'Copier', 1400); };
  const fallback = () => { const r = document.createRange(); r.selectNodeContents(btn.closest('.codeblock').querySelector('pre'));
    const s = getSelection(); s.removeAllRanges(); s.addRange(r); btn.textContent = 'Sélectionné'; };
  try{ navigator.clipboard.writeText(text).then(done, fallback); }catch(e){ fallback(); }
}
function makeCodeBlock(src, lang, fileName){
  const fig = document.createElement('figure');
  fig.className = 'codeblock';
  fig.innerHTML = `<div class="cb-bar"><span class="cb-file">${esc(fileName || lang || 'texte')}</span><button class="cb-copy" type="button">Copier</button></div><pre><code></code></pre>`;
  const code = fig.querySelector('code');
  fig.setCode = s => { src = s; code.innerHTML = hl(s, lang); };
  fig.setCode(src);
  fig.querySelector('.cb-copy').onclick = e => copyText(e.currentTarget, src);
  return fig;
}

// Mots reliés entre blocs de code : survoler un mot le surligne dans tous les blocs du même groupe.
// <script type="text/x-code" data-lang="ili" data-links="Arbre,Espece" data-group="m1">
function linkify(el, words, group){
  const re = new RegExp('\\b(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'g');
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
  while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n => {
    const t = n.nodeValue; re.lastIndex = 0;
    if(!re.test(t)) return;
    re.lastIndex = 0;
    const frag = document.createDocumentFragment(); let last = 0, m;
    while((m = re.exec(t))){
      frag.append(t.slice(last, m.index));
      const s = document.createElement('span');
      s.className = 'lnk'; s.dataset.w = m[1].toLowerCase(); s.dataset.g = group; s.textContent = m[1];   // même repère quelle que soit la casse
      frag.append(s); last = re.lastIndex;
    }
    frag.append(t.slice(last));
    n.replaceWith(frag);
  });
}
// Mots reliés (survol, ou clic/toucher qui fixe le repère) : chaque mot correspondant est mis en évidence,
// et un bloc de code voisin qui défile horizontalement est amené sur le mot s'il est hors de vue.
const linked = t => document.querySelectorAll(`.lnk[data-g="${t.dataset.g}"][data-w="${t.dataset.w}"]`);
// amène un élément dans la partie visible de son bloc qui défile horizontalement (pre, .scroll-x) ;
// sans effet s'il est déjà visible. Sert aussi aux pages : GEO.reveal(element).
function revealOne(x){
  const box = x.closest('pre, .scroll-x');
  if(!box || box.scrollWidth <= box.clientWidth) return;
  const b = box.getBoundingClientRect(), r = x.getBoundingClientRect();
  if(r.left < b.left + 8 || r.right > b.right - 8) box.scrollTo({left: Math.max(0, box.scrollLeft + r.left - b.left - 24), behavior: 'smooth'});
}
function reveal(t, xs){
  const home = t.closest('pre'), done = new Set();
  xs.forEach(x => { const box = x.closest('pre'); if(box && box !== home && !done.has(box)){ done.add(box); revealOne(x); } });
}
const setLink = (t, on) => { const xs = linked(t); xs.forEach(x => x.classList.toggle('on', on)); if(on) reveal(t, xs); };
document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('.lnk'); if(t) setLink(t, true); });
document.addEventListener('mouseout',  e => { const t = e.target.closest && e.target.closest('.lnk'); if(t) setLink(t, false); });
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('.lnk'), was = t && t.classList.contains('pin');
  document.querySelectorAll('.lnk.pin').forEach(x => x.classList.remove('pin'));
  if(t && !was){ const xs = linked(t); xs.forEach(x => x.classList.add('pin')); reveal(t, xs); }
});

// ---------------------------------------------------------------- 3. Markdown
/* Syntaxe (détaillée dans guide.html) :
   ## Section (numérotée automatiquement)   ### Sous-section
   paragraphes · **gras** · *italique* · `code` · [lien](page.html) · ++Ctrl++ (touche) · (rouge/texte/rouge) : rouge, bleu, vert, orange, gris ;
   (rouge/ en début de ligne … /rouge) plus loin : tout le passage en couleur (listes, gras, paragraphes)
   - liste · -- sous-puce · --- sous-sous-puce (jusqu'à 6 tirets) / 1. liste numérotée · | tableau | · $$ formule $$ · ![légende](image.png)
   ```sql fichier.sql … ```               bloc de code coloré avec bouton Copier
   :::retenir / :::attention / :::terrain / :::exo [précision]  …  :::
   :::arret … :::                          point d'arrêt : « si on s'arrête ici, vous savez… »
   :::ticket / :::feu  1. Question | Option | **Bonne** | Option // Explication  :::   mini-quiz autocorrigé
   :::info Titre libre … :::               encadré avec titre au choix
   :::carte Titre … :::                    carte (aide-mémoire), regroupées en grille
   ??? Solution … ???                      bloc dépliable (dans un exercice), VERROUILLÉ pour les étudiants
   ??? Solution {libre} … ???              le même, libéré (case « Solution libérée » en mode édition)
   :::plus [titre] … :::                   « Théorie + » : complément, visible partout (lecture, diaporama, impression)
   :::fige … :::                           version figée d'une animation : imprimée seulement
   :::etapes … === … :::                   étapes d'une animation, séparées par === : ◀ ▶ à l'écran, toutes imprimées
   ---                                     (ligne seule) nouvelle diapositive dans la même section
   ## Titre {continu} · --- {continu}       diapo en défilement continu (défaut : {bloc}, voir config.js « diapo »)
   Une ligne qui commence par < est du HTML, recopié tel quel. */
function frenchSpaces(s){ return s.replace(/ ([:;?!»])/g, '&nbsp;$1').replace(/« /g, '«&nbsp;'); }
function inline(s){
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
       .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>')
       .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
       .replace(/\+\+(.+?)\+\+/g, '<kbd>$1</kbd>')
       .replace(/\((rouge|bleu|vert|orange|gris)\/(.+?)\/\1\)/g, '<span class="tc tc-$1">$2</span>');   // (rouge/texte/rouge) : texte libre, parenthèses comprises
  return frenchSpaces(s).replace(/\u0000(\d+)\u0000/g, (_, k) => `<code>${esc(codes[k])}</code>`);
}
function markdown(src){
  const lines = dedent(src).split('\n'), codes = [];
  const LEAD = (src.match(/^\n+/) || [''])[0].length;      // lignes vides retirées par dedent : data-ln = ligne dans la source d'origine
  let i = 0, LIM = lines.length;                       // LIM : fin de la zone lue (passage en couleur sur plusieurs lignes)
  const START = /^\s*(===\s*$|#{2,4}\s|```|:::|\?\?\?|\$\$|\||-{1,6}\s|\*\s|\d+\.\s|!\[|<|-{3,}\s*(\{\w+\}\s*)?$)/;
  function box(type, title, body){
    if(type === 'etapes'){                          // une étape visible à la fois (style.css) ; à l'impression, toutes
      const pas = body.split('<hr class="et-sep">').filter(x => x.replace(/<!--[\s\S]*?-->/g, '').trim()), n = pas.length;
      return `<div class="pas">${title ? `<div class="pas-titre">${inline(title)}</div>` : ''}${pas.map((x, k) => `<div class="pas-etape${k ? '' : ' on'}"><div class="pas-n">Étape ${k + 1} / ${n}</div>${x}</div>`).join('')}<div class="pas-nav"><button type="button" class="btn sm" data-pas="-1" aria-label="Étape précédente" disabled>◀</button><span aria-live="polite">1 / ${n}</span><button type="button" class="btn sm" data-pas="1" aria-label="Étape suivante"${n < 2 ? ' disabled' : ''}>▶</button></div></div>`;
    }
    if(type === 'carte') return `<div class="card">${title ? `<h3>${inline(title)}</h3>` : ''}${body}</div>`;
    const DEF = {plus: 'Théorie +', fige: 'Version figée'};
    const lab = type === 'info' ? (title || 'Info') : (C.labels[type] || DEF[type] || type) + (title ? ' · ' + title : '');
    return `<div class="box ${esc(type)}"><span class="lab">${inline(lab)}</span>${body}</div>`;
  }
  function parse(end){
    let out = '';
    while(i < LIM){
      const l = lines[i], t = l.trim(); let m;
      if(end && end.test(t)){ i++; return out; }
      if(!t){ i++; continue; }
      out += `<!--L${i + LEAD}-->`;                  // repère : l'élément qui suit vient de cette ligne (mode édition)
      if(t === '==='){ out += '<hr class="et-sep">'; i++; continue; }
      if((m = t.match(/^\((rouge|bleu|vert|orange|gris)\/(.*)$/)) && !m[2].includes(`/${m[1]})`)){   // (rouge/ … plusieurs lignes … /rouge)
        const fin = `/${m[1]})`; let j = i + 1;
        while(j < LIM && !lines[j].includes(fin)) j++;
        if(j < LIM){
          lines[i] = m[2]; const k = lines[j].lastIndexOf(fin); lines[j] = lines[j].slice(0, k) + lines[j].slice(k + fin.length);
          const lim = LIM; LIM = j + 1; const body = parse(null); LIM = lim;
          out += `<div class="tc tc-${m[1]}">${body}</div>`; continue;
        }
      }
      if((m = t.match(/^(#{2,4})\s+(.*?)(?:\s+\{(bloc|continu)\})?$/))){         // ## Titre {continu} : mode de la diapo
        const n = m[1].length; out += `<h${n}${m[3] ? ` data-diapo="${m[3]}"` : ''}>${inline(m[2])}</h${n}>`; i++; continue; }
      if((m = t.match(/^```(\w*)\s*(.*)$/))){
        i++; const buf = [];
        while(i < LIM && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++]);
        i++; codes.push({src: dedent(buf.join('\n')), lang: m[1] || 'txt', file: m[2]});
        out += `<div class="md-code" data-k="${codes.length - 1}"></div>`; continue;
      }
      if((m = t.match(/^:::\s*(\w+)\s*(.*)$/))){ i++; out += box(m[1], m[2], parse(/^:::\s*$/)); continue; }
      if((m = t.match(/^\?\?\?\s+(.+?)(\s+\{libre\})?$/))){          // solution : verrouillée sauf {libre} ; les enseignants voient tout
        i++; const body = parse(/^\?\?\?\s*$/), libre = !!m[2] || C.solutionsLibres === true, ens = enEdition();
        if(libre || ens) out += `<details class="sol ${libre ? 'libre' : 'verrou'}"><summary>${inline(m[1])}${ens ? `<label class="sol-lib" aria-description="puis Publier sur GitHub"><input type="checkbox" data-sol${m[2] ? ' checked' : ''}> libérée pour les étudiants${C.solutionsLibres === true ? ' (déjà toutes libérées : config.js)' : ''}</label>` : ''}</summary>${body}</details>`;
        else out += `<div class="sol-verrou" role="note"><b>${inline(m[1])}</b> · disponible quand l'enseignant la libère</div>`;
        continue;
      }
      if((m = t.match(/^-{3,}(?:\s*\{(bloc|continu)\})?$/))){                      // --- [{continu}] : nouvelle diapositive
        out += `<hr class="slide-break"${m[1] ? ` data-diapo="${m[1]}"` : ''}>`; i++; continue; }
      if(/^\$\$.+\$\$$/.test(t)){ out += `<div class="formula">${t.slice(2, -2).trim()}</div>`; i++; continue; }
      if((m = t.match(/^!\[(.*?)\]\((.+?)\)$/))){ out += `<figure class="fig"><img src="${esc(m[2])}" alt="${esc(m[1])}"><figcaption>${inline(m[1])}</figcaption></figure>`; i++; continue; }
      if(t.startsWith('|')){
        const rows = []; while(i < LIM && lines[i].trim().startsWith('|')) rows.push(lines[i++].trim());
        const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const head = rows[1] && /^\|?[\s:|-]+$/.test(rows[1]) && rows[1].includes('-');
        const body = rows.slice(head ? 2 : 0);
        out += `<div class="tbl"><table>${head ? `<thead><tr>${cells(rows[0]).map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${body.map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        continue;
      }
      if(/^(-{1,6}|\*|\d+\.)\s+/.test(t)){             // - puce · -- sous-puce · --- sous-sous-puce…
        const tag = /^\d/.test(t) ? 'ol' : 'ul', items = [];
        while(i < LIM){
          const x = lines[i], mm = x.trim().match(/^(-{1,6}|\*|\d+\.)\s+(.*)$/);
          if(mm && !/^\s{4,}/.test(x)){ items.push({lvl: /^-/.test(mm[1]) ? mm[1].length : 1, s: mm[2]}); i++; }
          else if(x.trim() && /^\s{2,}/.test(x) && items.length && !(end && end.test(x.trim()))){ items[items.length - 1].s += ' ' + x.trim(); i++; }
          else break;
        }
        let k = 0;
        const nest = (lvl, tg) => {
          let h = `<${tg}>`;
          while(k < items.length && items[k].lvl >= lvl){
            h += `<li>${inline(items[k++].s)}`;
            if(k < items.length && items[k].lvl > lvl) h += nest(items[k].lvl, 'ul');
            h += '</li>';
          }
          return h + `</${tg}>`;
        };
        out += nest(1, tag); continue;
      }
      if(t.startsWith('<')){
        const buf = []; while(i < LIM && lines[i].trim() && !(end && end.test(lines[i].trim()))) buf.push(lines[i++]);
        out += buf.join('\n'); continue;
      }
      const buf = [];
      while(i < LIM && lines[i].trim() && !(end && end.test(lines[i].trim())) && (!buf.length || !START.test(lines[i]))) buf.push(lines[i++].trim());
      out += `<p>${inline(buf.join(' '))}</p>`;
    }
    return out;
  }
  const html = parse(null);
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  tpl.content.querySelectorAll('.md-code').forEach(d => { const c = codes[+d.dataset.k]; d.replaceWith(c.lang === 'anim' ? window.ANIM.lecteur(c.src, c.file) : makeCodeBlock(c.src, c.lang, c.file)); });
  const w = document.createTreeWalker(tpl.content, NodeFilter.SHOW_COMMENT), marks = [];
  while(w.nextNode()) marks.push(w.currentNode);
  marks.forEach(c => {                               // les repères deviennent data-ln sur l'élément suivant, puis disparaissent
    const m = /^L(\d+)$/.exec(c.data);
    if(!m) return;
    const el = c.nextElementSibling;
    if(el && el.dataset.ln === undefined) el.dataset.ln = m[1];
    c.remove();
  });
  return tpl.content;
}

// étapes (:::etapes) : boutons ◀ ▶
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-pas]'); if(!b) return;
  const bloc = b.closest('.pas'), pas = [...bloc.querySelectorAll(':scope > .pas-etape')];
  const k = Math.max(0, Math.min(pas.length - 1, pas.findIndex(x => x.classList.contains('on')) + +b.dataset.pas));
  pas.forEach((x, i) => x.classList.toggle('on', i === k));
  const [avant, apres] = bloc.querySelectorAll(':scope > .pas-nav button');
  avant.disabled = !k; apres.disabled = k === pas.length - 1;
  bloc.querySelector(':scope > .pas-nav span').textContent = `${k + 1} / ${pas.length}`;
});
// cartes consécutives → grille
function groupCards(doc){
  doc.querySelectorAll('.card').forEach(c => {
    if(c.parentElement.classList.contains('cards')) return;
    const grid = document.createElement('div'); grid.className = 'cards';
    if(c.dataset.md) grid.dataset.md = c.dataset.md;
    if(c.dataset.ln) grid.dataset.ln = c.dataset.ln;
    c.before(grid);
    let n = c; while(n && n.classList && n.classList.contains('card')){ const next = n.nextElementSibling; grid.append(n); n = next; }
  });
}
// numérotation des sections : 3.1, 3.2… (refaite après une modification en mode édition)
function numberSections(doc){
  if(CH.admin) return;                                 // espace enseignants : pas de numéros
  let k = 0;
  doc.querySelectorAll(':scope > h2').forEach(h => {
    k++; h.querySelectorAll(':scope > .sn').forEach(x => x.remove());
    if(!CH.horsFil) h.insertAdjacentHTML('afterbegin', `<span class="sn">${CH.num || '0'}.${k}</span>`);
  });
}
const MD_SRC = [];
window.GEO = {store, esc, dedent, fmtCH, hl, makeCodeBlock, linkify, markdown, inline, CHAPTERS, COURSE: C, FILE, HL, tokenizer, reveal: revealOne,
  MD_SRC, groupCards, numberSections, CH};
// Composants animés ou interactifs : la page les déclare avec les états à montrer dans la version
// étendue (choisis composant par composant : voir le guide). À l'impression, chaque état est affiché
// puis RECOPIÉ (HTML et SVG, donc vectoriel, pas une image) dans une planche « Étape i / n · titre »
// qui remplace le composant ; les commandes (boutons, curseurs) n'y figurent pas.
//   GEO.etapes(element, { n: 4, montrer: i => …, titre: i => '…', retour: () => … })   montrer peut être async ;
//   retour (facultatif) remet l'état d'écran après la construction des planches (sinon montrer(0))
const ETAPES = [];
GEO.ETAPES = ETAPES;
GEO.etapes = (el, o = {}) => {
  if(!el) return;
  ETAPES.push({el, n: Math.max(1, o.n || 1), montrer: o.montrer || (() => {}), titre: o.titre || (() => ''), retour: o.retour});
  el.classList.add('etapes');
};
// copie figée d'un composant : valeurs des champs écrites dans le HTML, canevas en image, sans ancres d'annotation
function figer(el){
  const c = el.cloneNode(true);
  const src = el.querySelectorAll('input, select, textarea, canvas'), dst = c.querySelectorAll('input, select, textarea, canvas');
  src.forEach((s, k) => {
    const d = dst[k];
    if(s.tagName === 'CANVAS'){ try{ const img = document.createElement('img'); img.src = s.toDataURL(); img.style.width = s.offsetWidth + 'px'; d.replaceWith(img); }catch(e){} }
    else if(s.tagName === 'SELECT') [...d.options].forEach((o, j) => o.toggleAttribute('selected', j === s.selectedIndex));
    else if(s.type === 'checkbox' || s.type === 'radio') d.toggleAttribute('checked', s.checked);
    else if(s.tagName === 'TEXTAREA') d.textContent = s.value;
    else d.setAttribute('value', s.value);
  });
  c.classList.remove('etapes', 'capture-ok');
  c.querySelectorAll('[data-ak]').forEach(x => x.removeAttribute('data-ak')); c.removeAttribute('data-ak');
  c.querySelectorAll('.annots, .annot-form').forEach(x => x.remove());
  return c;
}
// construit les planches (une fois) ; attendre = false à l'impression du navigateur (événement synchrone)
GEO.planches = async (attendre = true) => {
  if(root.classList.contains('planches-ok')) return;
  root.classList.add('capture');
  for(const e of ETAPES){
    const pl = document.createElement('div');
    pl.className = 'planche';
    for(let i = 0; i < e.n; i++){
      const r = e.montrer(i);
      if(attendre){ await r; await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))); }
      const t = String(e.titre(i) || ''), step = document.createElement('div');
      step.className = 'pl-step';
      if(e.n > 1 || t) step.innerHTML = `<div class="pl-t">${e.n > 1 ? `<b>Étape ${i + 1} / ${e.n}</b>${t ? ' · ' : ''}` : ''}${esc(t)}</div>`;
      step.append(figer(e.el));
      pl.append(step);
    }
    if(e.retour) e.retour(); else e.montrer(0);
    if(e.el.dataset.ak) pl.dataset.ak = e.el.dataset.ak;       // les annotations du composant pointent sur la planche
    e.el.after(pl);
    e.el.classList.add('capture-ok');
  }
  root.classList.remove('capture');
  root.classList.add('planches-ok');
};
function retirerPlanches(){
  document.querySelectorAll('main.doc .planche').forEach(p => p.remove());
  ETAPES.forEach(e => e.el.classList.remove('capture-ok'));
  root.classList.remove('planches-ok');
}

// ---------------------------------------------------------------- 5a. thème (avant affichage)
// Thème : celui du système au départ ; le bouton bascule simplement entre clair et sombre (choix mémorisé).
let theme = store.get('theme', 'système');          // 'clair', 'sombre' ou 'système' (aucun choix)
function applyTheme(t){ if(t === 'clair') root.dataset.theme = 'light'; else if(t === 'sombre') root.dataset.theme = 'dark'; else delete root.dataset.theme; }
const isDark = () => theme === 'sombre' || (theme !== 'clair' && matchMedia('(prefers-color-scheme: dark)').matches);
applyTheme(theme);
root.classList.toggle('proj', !!store.get('proj', false));
// largeur du menu choisie par l'utilisateur (poignée, voir buildTocResize)
const TOC_MIN = 200, TOC_MAX = 480;
function setTocW(w){ if(w) root.style.setProperty('--toc-w', Math.round(Math.min(TOC_MAX, Math.max(TOC_MIN, w))) + 'px'); else root.style.removeProperty('--toc-w'); }
setTocW(store.get('tocw', null));
if(/^#[0-9a-f]{6}$/i.test(C.accent || '')){ root.style.setProperty('--accent', C.accent); root.style.setProperty('--accent-soft', `color-mix(in srgb,${C.accent} 13%,var(--paper))`); }
// menu replié en bandeau étroit (bouton du menu, touche M) ; écrans larges seulement
function paintFold(b){
  const on = root.classList.contains('toc-min');
  b.setAttribute('aria-expanded', String(!on));
  b.title = on ? 'Déplier le menu (M)' : 'Replier le menu (M)';
  b.setAttribute('aria-label', b.title);
}
function setTocMin(on){ root.classList.toggle('toc-min', on); store.set('tocmin', on); const b = document.getElementById('tFold'); if(b) paintFold(b); syncParts(); }
root.classList.toggle('toc-min', !!store.get('tocmin', false));

// ---------------------------------------------------------------- 4. mise en page
const label = c => (c.num ? c.num + '. ' : '') + c.title;
const isNumbered = c => /^\d+$/.test(c.num || '') && c.num !== '0';   // '0' : chapitre d'accueil (Bienvenue), hors décompte

function buildHeader(doc){
  if(!CH.num) return;
  const total = CHAPTERS.filter(isNumbered).length;
  const annex = !/^\d/.test(CH.num);   // '3b' = chapitre intercalé, 'A' = annexe
  const zero = CH.num === '0';
  const kicker = CH.horsFil ? 'Suivi du cours' : zero ? (CH.part || 'Avant de commencer') : (CH.part ? CH.part + ' · ' : '') + (annex ? 'Annexe ' + CH.num : 'Chapitre ' + CH.num) + (CH.duration ? ' · ' + CH.duration : '');
  const cells = [
    zero || CH.horsFil ? [] : [annex ? 'Annexe' : 'Chapitre', annex ? CH.num : `${CH.num} / ${total}`],
    ['Durée', CH.duration], ['Prérequis', CH.prereq], ['Activité', CH.activity],
    ...Object.entries(CH.info || {}),                // cases libres : info: {'Fichiers': '.ili, .itf'}
  ].filter(c => c[1]);
  const q = CH.question;
  const h = document.createElement('header');
  h.className = 'chap';
  h.innerHTML = `<div><div class="kicker">${esc(kicker)}</div><h1>${esc(CH.title)}</h1>${CH.lead ? `<p class="lead">${inline(esc(CH.lead))}</p>` : ''}
    <div class="row chap-act"><button class="btn sm" type="button" data-a="pres" title="Présenter ce chapitre en diapositives (touche D)">▶ Diaporama</button><button class="btn sm" type="button" data-a="etendu" title="Chapitre complet (compléments et solutions) : imprimer ou enregistrer en PDF">⤓ Version imprimable (PDF)</button></div></div>
    <div class="cartouche">${cells.map((c, k) => {
      const lastCell = k === cells.length - 1, cls = [lastCell && cells.length % 2 ? 'full' : '', lastCell && !q ? 'last' : ''].filter(Boolean).join(' ');
      return `<div${cls ? ` class="${cls}"` : ''}><i>${c[0]}</i><b>${esc(c[1])}</b></div>`; }).join('')}${q ? `<div class="full last"><i>Question clé</i><b>${esc(q)}</b></div>` : ''}</div>`;
  h.querySelector('[data-a="pres"]').onclick = () => setPres(true, 0);
  h.querySelector('[data-a="etendu"]').onclick = printExtended;
  doc.prepend(h);
  // CH.goals (objectifs) reste dans config.js comme référence pour les auteurs : il n'est plus affiché.
  document.title = CH.title + ' · ' + C.title;
}

function buildPlan(doc){
  doc.querySelectorAll('[data-plan]').forEach(el => {
    const list = CHAPTERS.filter(c => /^\d/.test(c.num || ''));
    const card = c => `<li><a href="${c.file}"><span class="n">${c.num}</span><b>${esc(c.title)}</b>${c.summary ? `<p>${esc(c.summary)}</p>` : ''}<div class="meta">${[c.duration, ...(c.tags || [])].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')}</div></a></li>`;
    let k = 0;                                       // parties numérotées : seulement celles qui ont un titre
    el.outerHTML = parts(list).map(g => (g.title ? `<h3 class="plan-part"><span>Partie ${++k}</span>${esc(g.title)}</h3>` : '') + `<ol class="plan">${g.items.map(card).join('')}</ol>`).join('');
  });
}

// Quiz : <script type="application/json" data-quiz>[{q, o:[…], a:index, w:"explication", ch:"page.html", code:["ili", "…"]}]</script>
// (code est facultatif : un extrait affiché sous la question)
// :::ticket et :::feu (titre affiché : « Exercice ») : mini-quiz sans mémoire, écrit dans la page.
//   :::ticket (ou :::feu)   1. Question | Option | **Bonne option** | Option // Explication   :::
// Écran : on clique, la réponse et l'explication apparaissent. Papier : bonnes réponses et explications visibles.
function buildTickets(doc){
  doc.querySelectorAll('.box.ticket, .box.feu').forEach(box => {
    const ol = box.querySelector('ol'); if(!ol || box.dataset.tk) return;
    box.dataset.tk = '1';
    const L = 'ABCDEF', qs = [...ol.children].map(li => {
      const [main, why = ''] = li.innerHTML.split(/\s\/\/\s/), parts = main.split(/\s\|\s/);
      const o = parts.slice(1);
      return {q: parts[0], o: o.map(x => x.replace(/<\/?strong>/g, '')), a: o.findIndex(x => /<strong>/.test(x)), w: why};
    });
    const list = document.createElement('ol'); list.className = 'quiz tk';
    list.innerHTML = qs.map((q, i) => `<li class="q" data-i="${i}"><h3><span>${q.q}</span></h3>
      <div class="opts" role="group" aria-label="Réponses à la question ${i + 1}">${q.o.map((o, k) => `<button type="button" data-k="${k}" data-ok="${k === q.a ? 1 : 0}"><span class="l">${L[k]}</span><span>${o}</span></button>`).join('')}</div>
      <p class="why">${q.w}</p></li>`).join('');
    const bar = document.createElement('div'); bar.className = 'tk-bar';
    bar.innerHTML = '<span class="mono small tk-score"></span><button class="btn sm" type="button">Recommencer</button>';
    ol.replaceWith(list); box.append(bar);
    const score = () => {
      const done = list.querySelectorAll('li.done').length, ok = list.querySelectorAll('li.done button.pick[data-ok="1"]').length;
      bar.querySelector('.tk-score').textContent = done ? `${ok} / ${qs.length}` + (done < qs.length ? ` · ${qs.length - done} restante${qs.length - done > 1 ? 's' : ''}` : ' · terminé') : '';
    };
    list.addEventListener('click', e => {
      const b = e.target.closest('button[data-k]'); if(!b) return;
      const li = b.closest('li'); if(li.classList.contains('done')) return;
      li.classList.add('done'); b.classList.add('pick');
      li.querySelectorAll('.opts button').forEach(x => {
        x.disabled = true;
        x.classList.toggle('right', x.dataset.ok === '1');
        x.classList.toggle('wrong', x === b && x.dataset.ok !== '1');
        x.classList.toggle('dim', x !== b && x.dataset.ok !== '1');
      });
      score();
    });
    bar.querySelector('button').onclick = () => {
      list.querySelectorAll('li').forEach(li => { li.classList.remove('done'); li.querySelectorAll('button').forEach(x => { x.disabled = false; x.className = ''; }); });
      score();
    };
    list.querySelectorAll('button[data-ok="1"]').forEach(x => x.classList.add('truth'));   // pour l'impression
  });
}
function buildQuiz(doc){
  doc.querySelectorAll('script[data-quiz]').forEach(s => {
    let Q; try{ Q = JSON.parse(s.textContent); }catch(e){ s.outerHTML = '<p class="chip err">Quiz : JSON invalide</p>'; return; }
    const key = 'quiz.' + FILE, L = 'ABCDEF';
    const box = document.createElement('div');
    box.innerHTML = `<div class="qbar"><div class="dots">${Q.map(() => '<span></span>').join('')}</div>
      <div class="row"><span class="mono small qscore"></span><button class="btn sm qreset" type="button">Recommencer</button></div></div>
      <ol class="quiz">${Q.map((q, i) => `<li class="q" data-i="${i}"><h3><span>${inline(esc(q.q))}</span></h3>
        <div class="opts" role="group" aria-label="Réponses à la question ${i + 1}">${q.o.map((o, k) => `<button type="button" data-k="${k}"><span class="l">${L[k]}</span><span>${inline(esc(o))}</span></button>`).join('')}</div>
        <p class="why"></p></li>`).join('')}</ol>
      <div class="res" hidden><div class="big"></div><p class="rtxt"></p><ul class="rlist"></ul></div>`;
    box.querySelectorAll('.quiz .q').forEach(li => { const c = Q[+li.dataset.i].code;
      if(c) li.querySelector('h3').after(makeCodeBlock(c[1], c[0], c[2] || 'extrait.' + c[0])); });
    s.replaceWith(...box.childNodes);
    let ans = store.get(key, {});
    const $ = sel => doc.querySelector(sel);
    function paint(){
      let ok = 0, n = 0;
      doc.querySelectorAll('.quiz .q').forEach(li => {
        const i = +li.dataset.i, q = Q[i], a = ans[i], done = a !== undefined;
        li.querySelectorAll('.opts button').forEach(b => {
          const k = +b.dataset.k; b.disabled = done;
          b.classList.toggle('right', done && k === q.a);
          b.classList.toggle('wrong', done && k === a && a !== q.a);
          b.classList.toggle('dim', done && k !== q.a && k !== a);
        });
        const ch = CHAPTERS.find(c => c.file === q.ch);
        li.querySelector('.why').innerHTML = done ? `<strong>${a === q.a ? 'Juste.' : 'Faux.'}</strong> ${inline(esc(q.w || ''))}${ch ? ` <a href="${ch.file}">Revoir : ${esc(label(ch))}</a>` : ''}` : '';
        if(done){ n++; if(a === q.a) ok++; }
        $('.dots').children[i].className = done ? (a === q.a ? 'ok' : 'ko') : '';
      });
      $('.qscore').textContent = `${ok} / ${Q.length}` + (n < Q.length ? ` · ${Q.length - n} restante${Q.length - n > 1 ? 's' : ''}` : '');
      const res = $('.res'); res.hidden = n < Q.length;
      if(n === Q.length){
        res.querySelector('.big').textContent = `${ok} / ${Q.length}`;
        res.querySelector('.rtxt').textContent = ok === Q.length ? 'Parfait.' : ok >= Math.ceil(Q.length * .8) ? 'Objectif atteint. Revoyez le(s) point(s) ci-dessous.' : 'Pas encore. Revoyez les chapitres ci-dessous, puis recommencez.';
        const bad = [...new Set(Q.filter((q, i) => ans[i] !== q.a).map(q => q.ch))].map(f => CHAPTERS.find(c => c.file === f)).filter(Boolean);
        res.querySelector('.rlist').innerHTML = bad.map(c => `<li><a href="${c.file}">${esc(label(c))}</a></li>`).join('');
      }
    }
    doc.querySelectorAll('.quiz .opts button').forEach(b => b.onclick = () => { ans[b.closest('.q').dataset.i] = +b.dataset.k; store.set(key, ans); paint(); });
    $('.qreset').onclick = () => { ans = {}; store.set(key, ans); paint(); scrollTo({top: 0, behavior: 'smooth'}); };
    paint();
  });
}

const LOGO = `<svg class="brand-mark" viewBox="0 0 62 62" aria-hidden="true"><rect width="62" height="62" rx="12" class="logo-b"/><path d="M14 17h14l3 3 3-3h14v28H34l-3 3-3-3H14z" fill="#fff"/></svg>`;
const FOLD_ICON = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 3.5v13" stroke="currentColor" stroke-width="1.5"/><path class="chev" d="M13.5 8l-2 2 2 2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// Menu : titres = parties (champ `part` de config.js), sous-titres = chapitres.
// Les chapitres qui se suivent avec le même `part` sont regroupés sous ce titre ; sans `part`
// (l'accueil), le chapitre est affiché seul, comme un titre.
function parts(list){
  const groups = [];
  list.forEach(c => {
    const t = c.part || '', g = groups[groups.length - 1];
    if(t && g && g.title === t) g.items.push(c); else groups.push({title: t, items: [c]});
  });
  return groups;
}
const PARTS_KEY = 'tocshut';                       // parties repliées par le lecteur
function syncParts(scope){                          // la partie de la page affichée reste ouverte ; bandeau : tout ouvert
  const shut = store.get(PARTS_KEY, []), min = root.classList.contains('toc-min');
  (scope || document).querySelectorAll('.toc-part[data-part]').forEach(d => { d.open = min || !!d.querySelector('[aria-current]') || !shut.includes(d.dataset.part); });
}
function tocNav(){
  // horsFil (Actualités) : pas de numéro ; pastille tant que la dernière nouvelle (config.js, maj) n'a pas été vue dans ce navigateur
  if(CH.horsFil && CH.maj) store.set('actuvue', CH.maj);
  const neuf = c => c.maj && c !== CH && store.get('actuvue', '') < c.maj ? '<span class="neuf">nouveau</span>' : '';
  const a = c => `<a href="${c.file}" title="${esc(c.horsFil ? c.title : label(c))}"${c === CH ? ' aria-current="page"' : ''}><span class="n">${c.horsFil ? '•' : esc(c.num || '·')}</span><span class="lb">${esc(c.title)}${neuf(c)}</span></a>`;
  // index.html (redirection vers Bienvenue) n'est jamais dans la liste
  return parts(NAV.filter(c => c.file !== 'index.html')).map(g => g.title
    ? `<details class="toc-part" data-part="${esc(g.title)}" open><summary><span class="lb">${esc(g.title)}</span><svg class="chev" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3.5 4.5L6 7l2.5-2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></summary>
        <ol class="toc-sub">${g.items.map(c => `<li>${a(c)}</li>`).join('')}</ol></details>`
    : `<div class="toc-solo">${g.items.map(a).join('')}</div>`).join('');
}

function buildToc(){
  const toc = document.createElement('aside');
  toc.className = 'toc'; toc.id = 'toc';
  toc.innerHTML = `
    <div class="toc-head">
      <a class="brand" href="bienvenue.html">${LOGO}<span><b>${esc(C.title)} <span class="ver" title="Version du cours (${esc(C.date)})">v${esc(C.version)}</span></b><small>${esc(C.subtitle)}</small></span></a>
      <button class="toc-fold" type="button" id="tFold">${FOLD_ICON}</button>
    </div>
    <button class="btn sm toc-toggle" type="button" aria-expanded="false">Menu</button>
    <nav aria-label="Chapitres">${CHAPTERS.filter(c => c.admin).map(c =>
      `<div class="toc-admin"><a href="${c.file}" title="${esc(c.title)} : agenda, séances, notes (visible en mode édition seulement)"${c === CH ? ' aria-current="page"' : ''}><span class="n" aria-hidden="true">✎</span><span class="lb"><small>Réservé à l'équipe</small>${esc(c.title)}</span></a></div>`).join('')}${(G => G ? `<div class="toc-admin toc-guide"><a href="${G.file}" title="Guide de rédaction : syntaxe, mode édition, jeton GitHub (visible en mode édition seulement)"${G === CH ? ' aria-current="page"' : ''}><span class="n" aria-hidden="true">?</span><span class="lb">${esc(G.title)}</span></a></div>` : '')(CHAPTERS.find(c => c.file === 'guide.html'))}${tocNav()}</nav>
    <div class="toc-tools">
      <div class="tool-row" role="toolbar" aria-label="Outils">
        <button class="tool" type="button" id="tTheme"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M10 3.5v13" /><path d="M10 3.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" stroke="none"/></svg><span class="st"></span></button>
        <button class="tool" type="button" id="tPres" title="Diaporama (D)" aria-label="Diaporama (D)"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="4" width="15" height="10.5" rx="1.5"/><path d="M8.5 7.2v4.2l3.5-2.1z" fill="currentColor" stroke="none"/><path d="M7 17h6"/></svg><span class="st"></span></button>
        <button class="tool" type="button" id="tProj" title="Mode projection (P)" aria-label="Mode projection (P)"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5"/><path d="M12.3 12.3L17 17M6.3 8.5h4.4M8.5 6.3v4.4"/></svg><span class="st"></span></button>
        <button class="tool" type="button" id="tApp" hidden title="Installer l'appli (fonctionne ensuite hors ligne)" aria-label="Installer l'appli"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9M6.5 8.5L10 12l3.5-3.5M4 15.5h12"/></svg><span class="st"></span></button>
      </div>
      <div class="toc-off" id="tOff"></div>
    </div>`;
  const q = s => toc.querySelector(s);
  const paint = () => {
    const tt = q('#tTheme'), proj = root.classList.contains('proj');
    const dark = isDark(); tt.title = dark ? 'Passer en thème clair' : 'Passer en thème sombre'; tt.setAttribute('aria-label', tt.title);
    q('#tProj').setAttribute('aria-pressed', proj);
  };
  q('#tTheme').onclick = () => { theme = isDark() ? 'clair' : 'sombre'; applyTheme(theme); store.set('theme', theme); paint(); };
  q('#tProj').onclick = () => { store.set('proj', root.classList.toggle('proj')); paint(); };
  q('#tPres').onclick = () => setPres(true);
  q('.toc-toggle').onclick = e => { const o = toc.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); };
  q('#tFold').onclick = () => setTocMin(!root.classList.contains('toc-min'));
  paintFold(q('#tFold'));
  toc.addEventListener('click', e => {             // mémorise les parties repliées (état d'après le clic)
    const s = e.target.closest('.toc-part > summary'); if(!s) return;
    const d = s.parentNode, shut = store.get(PARTS_KEY, []).filter(t => t !== d.dataset.part);
    if(d.open) shut.push(d.dataset.part);          // ouverte maintenant : elle va se refermer
    store.set(PARTS_KEY, shut);
  });
  syncParts(toc);
  toc.addEventListener('click', e => { if(e.target.closest('.toc nav a') && matchMedia('(max-width:920px)').matches) toc.classList.remove('open'); });
  toc.addEventListener('click', e => { if(e.target === toc && root.classList.contains('toc-min')) setTocMin(false); });   // clic sur le bandeau : déplier
  addEventListener('geo:proj', paint);
  paint();
  return toc;
}

// poignée verticale au bord droit du menu : glisser pour élargir / rétrécir, double-clic pour revenir
// à la largeur par défaut ; au clavier, flèches gauche/droite (Origine = défaut). Écrans larges seulement.
function buildTocResize(){
  const h = document.createElement('div');
  h.className = 'toc-resize';
  Object.assign(h, {tabIndex: 0, title: 'Glisser pour régler la largeur du menu (double-clic : largeur par défaut)'});
  h.setAttribute('role', 'separator'); h.setAttribute('aria-orientation', 'vertical');
  h.setAttribute('aria-label', 'Largeur du menu'); h.setAttribute('aria-valuemin', TOC_MIN); h.setAttribute('aria-valuemax', TOC_MAX);
  const cur = () => document.getElementById('toc').getBoundingClientRect().width;
  const sync = () => h.setAttribute('aria-valuenow', Math.round(cur()));
  const save = () => { store.set('tocw', root.style.getPropertyValue('--toc-w') ? parseInt(root.style.getPropertyValue('--toc-w')) : null); sync(); };
  h.addEventListener('pointerdown', e => {
    if(e.button !== 0) return;
    e.preventDefault(); h.setPointerCapture(e.pointerId);
    h.classList.add('drag'); root.classList.add('toc-dragging');
    const move = ev => setTocW(ev.clientX);
    const up = () => { h.classList.remove('drag'); root.classList.remove('toc-dragging'); h.removeEventListener('pointermove', move); save(); };
    h.addEventListener('pointermove', move);
    h.addEventListener('pointerup', up, {once: true}); h.addEventListener('pointercancel', up, {once: true});
  });
  h.addEventListener('dblclick', () => { setTocW(null); save(); });
  h.addEventListener('keydown', e => {
    const step = e.shiftKey ? 48 : 16;
    if(e.key === 'ArrowLeft') setTocW(cur() - step);
    else if(e.key === 'ArrowRight') setTocW(cur() + step);
    else if(e.key === 'Home') setTocW(null);
    else return;
    e.preventDefault(); e.stopPropagation(); save();
  });
  requestAnimationFrame(sync);
  return h;
}

function buildPager(doc){
  const p = NIDX > 0 && FIL[NIDX - 1], n = NIDX >= 0 && FIL[NIDX + 1];
  const nav = document.createElement('nav');
  nav.className = 'pager'; nav.setAttribute('aria-label', 'Chapitre précédent et suivant');
  nav.innerHTML = (p ? `<a class="prev" href="${p.file}"><small>← Précédent</small><b>${esc(label(p))}</b></a>` : '') +
                  (n ? `<a class="next" href="${n.file}"><small>Suivant →</small><b>${esc(label(n))}</b></a>` : '');
  const col = document.createElement('p');
  col.className = 'colophon';
  col.textContent = `${C.colophon} · version ${C.version} (${C.date})`;
  doc.append(nav, col);
}

// ---- verrous (voir VERROU_V plus haut) : avis en tête de page, chapitres grisés dans le menu
function bandeauVerrou(){
  const doc = document.querySelector('main.doc'), e = verrouEtat(VERROU_V);
  let b = document.getElementById('verrouMsg');
  if(!e){ if(b) b.remove(); return; }
  if(!b){ b = document.createElement('div'); b.id = 'verrouMsg'; b.className = 'box verrou-msg'; doc.prepend(b); }
  b.innerHTML = ADMIN || root.classList.contains('edit')
    ? (e.depublie
      ? `<span class="lab">Dépublié</span><p>Les étudiants ne voient plus ce chapitre : il est retiré du menu, de l'accueil et des liens précédent / suivant. Vous le voyez parce que le mode édition est actif.</p>`
      : `<span class="lab">Verrouillé</span><p>Les étudiants ne voient pas ce chapitre : ${esc(verrouTexte(e))}. Vous le voyez parce que le mode édition est actif.</p>`)
    : e.depublie
    ? `<span class="lab">${esc(CH.title)}</span><p><b>Ce chapitre n'est plus en ligne.</b></p><p><a href="bienvenue.html">Retour à l'accueil</a></p>`
    : `<span class="lab">${esc(CH.title)}</span><p><b>Ce chapitre n'est pas encore ouvert.</b> ${e.jusqua ? `Il s'ouvrira le ${esc(fmtDate(e.jusqua))}.` : 'Il sera ouvert au moment voulu par vos enseignants.'}</p><p><a href="bienvenue.html">Retour à l'accueil</a></p>`;
  // ouverture automatique : la page se recharge à l'heure dite si elle est restée ouverte
  if(e.jusqua && !ADMIN && e.jusqua - Date.now() < 864e5) setTimeout(() => location.reload(), e.jusqua - Date.now() + 1500);
}
// verrous des autres pages : lus en tête de chaque fichier (le cache hors ligne les sert sans réseau)
async function lireVerrous(force){
  if(location.protocol === 'file:') return {[FILE]: VERROU_V};
  let m = null; try{ m = JSON.parse(sessionStorage.getItem('geo.verrous') || 'null'); }catch(e){}
  if(!force && m && Date.now() - m.t < 120000) return Object.assign(m.v, {[FILE]: VERROU_V});
  const v = {};
  await Promise.all(CHAPTERS.filter(c => c.file !== FILE && c.file !== 'index.html' && !c.admin).map(async c => {
    try{ const x = (await (await fetch(c.file)).text()).split(/<\/head>/i)[0].match(/<meta name="verrou" content="([^"]*)"/); if(x) v[c.file] = x[1]; }catch(e){}
  }));
  try{ sessionStorage.setItem('geo.verrous', JSON.stringify({t: Date.now(), v})); }catch(e){}
  return Object.assign(v, {[FILE]: VERROU_V});
}
function marquerVerrous(v){
  const admin = ADMIN || root.classList.contains('edit');
  document.querySelectorAll('.toc nav a[href], .pager a[href], .plan a[href]').forEach(a => {
    const e = verrouEtat(v[a.getAttribute('href')]);
    if(!a.dataset.t) a.dataset.t = a.title || '';
    a.classList.toggle('verrou', !!e);
    a.classList.toggle('depublie', !!(e && e.depublie));
    (a.closest('.toc-sub > li, .plan > li') || a).hidden = !!(e && e.depublie && !admin);   // dépublié : absent pour les étudiants
    a.title = e ? `${a.dataset.t || (a.querySelector('b') || a).textContent.trim()} ·${admin ? 'verrouillé pour les étudiants : ' : ''}${verrouTexte(e)}` : a.dataset.t;
    if(e && !admin) a.setAttribute('aria-disabled', 'true'); else a.removeAttribute('aria-disabled');
  });
}
document.addEventListener('click', e => { if(e.target.closest('a.verrou[aria-disabled="true"]')) e.preventDefault(); }, true);
// liens externes (http/https vers un autre site) : nouvel onglet par défaut, sans accès à cette page (noopener).
// Marqués au rendu, et au clic pour les liens ajoutés plus tard (annotations, mode édition, composants).
const lienExterne = a => /^https?:$/.test(a.protocol) && a.host !== location.host && !a.hasAttribute('download');
function ouvrirExternes(racine = document){
  racine.querySelectorAll('a[href]').forEach(a => {
    if(!lienExterne(a) || a.hasAttribute('target')) return;
    a.target = '_blank';
    a.relList.add('noopener', 'noreferrer');
  });
}
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href]');
  if(a && lienExterne(a) && !a.hasAttribute('target')){ a.target = '_blank'; a.relList.add('noopener', 'noreferrer'); }
}, true);
GEO.ouvrirExternes = ouvrirExternes;
document.addEventListener('cours:ready', () => ouvrirExternes());

// mode édition : nouvel état du verrou de cette page (avant enregistrement)
function changerVerrou(v){
  VERROU_V = v || '';
  bandeauVerrou();
  try{ sessionStorage.removeItem('geo.verrous'); }catch(e){}
  lireVerrous().then(marquerVerrous);
}
Object.assign(window.GEO, {verrou: {etat: () => verrouEtat(VERROU_V), valeur: () => VERROU_V, changer: changerVerrou, texte: verrouTexte, date: fmtDate,
  rafraichir: () => lireVerrous(true).then(marquerVerrous)}});

document.addEventListener('DOMContentLoaded', () => {
  const doc = document.querySelector('main.doc') || document.body.appendChild(Object.assign(document.createElement('main'), {className: 'doc'}));
  // ossature : <div class="site"><aside class="toc"/><main class="doc"/></div>
  const site = document.createElement('div');
  site.className = 'site';
  doc.before(site);
  site.append(buildToc(), buildTocResize(), doc);
  // définitions SVG partagées (effet crayon, flèches)
  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
    <filter id="crayon" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>
    <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fillink"/></marker>
    <marker id="arr-acc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="fillaccent"/></marker>
    <marker id="tri" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="13" markerHeight="13" orient="auto"><path d="M1 1L11 6L1 11z" class="fillsheet strokeink" stroke-width="1.2"/></marker>
    <marker id="dia" viewBox="0 0 14 10" refX="1" refY="5" markerWidth="15" markerHeight="11" orient="auto"><path d="M1 5L7 1L13 5L7 9z" class="fillsheet strokeink" stroke-width="1.2"/></marker></defs></svg>`);

  // contenu Markdown ; chaque élément produit garde le numéro de son bloc (data-md) et la source
  // est conservée (MD_SRC) : le mode édition (edition.js) s'en sert pour modifier puis réécrire la page.
  doc.querySelectorAll('script[type="text/markdown"]').forEach((s, k) => {
    MD_SRC[k] = s.textContent;
    if(s.dataset.demo !== undefined){              // démo du guide : rendu + source
      const d = document.createElement('div');
      d.className = 'demo'; d.dataset.md = k;          // mode édition : la démo se met à jour avec sa source
      d.innerHTML = `<div class="demo-hd"><b>${esc(s.dataset.demo)}</b><span>Markdown</span></div><div class="demo-body"></div>`;
      d.querySelector('.demo-body').append(markdown(s.textContent));
      d.append(makeCodeBlock(dedent(s.textContent), 'md', 'à écrire dans la page'));
      s.replaceWith(d);
    } else { const f = markdown(s.textContent); [...f.children].forEach(el => el.dataset.md = k); s.replaceWith(f); }
  });
  // blocs de code écrits en HTML : <script type="text/x-code" data-lang="sql" data-file="x.sql">
  doc.querySelectorAll('script[type="text/x-code"]').forEach(s => {
    const fig = makeCodeBlock(dedent(s.textContent), s.dataset.lang, s.dataset.file);
    if(s.id) fig.id = s.id;
    if(s.className) fig.classList.add(...s.className.split(/\s+/));
    if(s.dataset.links) linkify(fig.querySelector('code'), s.dataset.links.split(','), s.dataset.group || 'g');
    s.replaceWith(fig);
  });
  groupCards(doc);
  buildHeader(doc);
  buildPlan(doc);
  buildQuiz(doc);
  buildTickets(doc);
  numberSections(doc);
  buildPager(doc);
  scaleFigures(doc);
  buildSlides(doc);
  bandeauVerrou();
  lireVerrous().then(marquerVerrous);
  document.dispatchEvent(new Event('cours:ready'));
  const h = location.hash.match(/^#diapo-(\d+|fin)$/);
  if(h || sess.get()) setPres(true, h ? (h[1] === 'fin' ? SLIDES.length - 1 : +h[1] - 1) : 0);
});

// ---------------------------------------------------------------- 5c. diaporama et version étendue
/* Une page, trois usages (voir PRINCIPE-MULTI-ROLES.md) :
   - lecture : tout est visible, sauf les versions figées (.fige) ;
   - diaporama : une diapositive 16:9 à la fois ; chaque ## ou --- commence une diapo ;
     les compléments « Théorie + » (.plus) sont affichés, les versions figées sont cachées ;
   - impression : toujours la version étendue (.plus et .fige visibles, composants .ecran cachés),
     même depuis le diaporama ; les diapos ne s'impriment pas.
   Les éléments ne sont jamais déplacés (les annotations restent rattachées) : chaque enfant
   de main.doc reçoit data-s = numéro de sa diapo, et les autres sont masqués. */
const SLIDE_W = 1280, SLIDE_H = 720;
// Échelle fixe des figures SVG : la largeur suit le viewBox (--vbw), pas la place disponible ;
// le texte d'un schéma a ainsi la même taille dans toutes les figures (diaporama et PDF, voir style.css).
function scaleFigures(doc){
  doc.querySelectorAll('svg[viewBox]').forEach(s => {
    if(s.closest('button, .tool, .annots') || s.hasAttribute('width')) return;
    const w = s.viewBox.baseVal && s.viewBox.baseVal.width;
    if(w >= 100){ s.style.setProperty('--vbw', w); s.classList.add('vb'); }
  });
}
const sess = {                                      // le diaporama ne dure que le temps de la session
  get(){ try{ return sessionStorage.getItem('geo.pres') === '1'; }catch(e){ return false; } },
  set(v){ try{ sessionStorage.setItem('geo.pres', v ? '1' : '0'); }catch(e){} }
};
if(/^#diapo-/.test(location.hash) || sess.get()) root.classList.add('pres');
let SLIDES = [], CUR = 0;
const docEl = () => document.querySelector('main.doc');
const onSlide = el => !el.matches('.fige');

// Mode d'une diapo : « bloc » (une page fixe de 1280 × 720, jamais réduite) ou « continu » (défilement,
// pour un atelier, une longue liste, le quiz…). Défaut de la page : config.js « diapo » ; pour une
// section : ## Titre {continu} ; pour une coupure : --- {continu}.
const PAGE_MODE = CH.diapo === 'continu' ? 'continu' : 'bloc';
let MODES = [];
function buildSlides(doc){
  const groups = [[]], modes = [PAGE_MODE]; let used = false;
  [...doc.children].forEach(el => {
    if(el.matches('script, style, .pager, .colophon')) return;
    const brk = el.matches('hr.slide-break'), start = brk || el.tagName === 'H2';
    if(start && used){ groups.push([]); modes.push(PAGE_MODE); used = false; }
    if(start && el.dataset.diapo) modes[modes.length - 1] = el.dataset.diapo;
    if(brk) return;
    groups[groups.length - 1].push(el);
    if(onSlide(el)) used = true;
  });
  const keep = groups.map(g => g.some(onSlide));
  SLIDES = groups.filter((_, i) => keep[i]);
  MODES = modes.filter((_, i) => keep[i]);
  if(!SLIDES.length){ SLIDES = [groups.flat()]; MODES = [PAGE_MODE]; }
  SLIDES.forEach((g, i) => { g.forEach(el => el.dataset.s = i); const f = g.find(onSlide); if(f) f.classList.add('s-first'); });
  document.body.insertAdjacentHTML('beforeend', `<div class="pres-bar" role="toolbar" aria-label="Diaporama">
    <button type="button" data-a="prev" aria-label="Diapositive précédente">‹</button><span class="pres-n" aria-live="polite"></span>
    <button type="button" data-a="next" aria-label="Diapositive suivante">›</button>
    <button type="button" data-a="exit" title="Revenir à la lecture (Échap)">Quitter</button></div>`);
  const bar = document.querySelector('.pres-bar');
  bar.querySelector('[data-a="prev"]').onclick = () => go(-1);
  bar.querySelector('[data-a="next"]').onclick = () => go(1);
  bar.querySelector('[data-a="exit"]').onclick = () => setPres(false);
  addEventListener('resize', () => { if(root.classList.contains('pres')) fitSlide(); });
  // règle : une diapo dont le contenu grandit après l'affichage (solution dépliée, « Théorie + » ouvert,
  // composant interactif) redevient défilante si elle dépasse 720 px ; la position de lecture est gardée
  const refit = () => { if(!root.classList.contains('pres')) return; const d = docEl(), y = d.scrollTop; fitSlide(); d.scrollTop = y; };
  document.addEventListener('toggle', refit, true);
  if(window.ResizeObserver){ const ro = new ResizeObserver(refit); SLIDES.flat().forEach(el => ro.observe(el)); }
  if(document.fonts) document.fonts.ready.then(() => { if(root.classList.contains('pres')) fitSlide(); });
}
// Gabarit fixe : chaque diapo est une page de 1280 × 720 px, toujours à la même échelle
// (seul l'agrandissement à l'écran, --sc, est commun à toutes). Aucune réduction au cas par cas :
// une diapo trop longue défile et est signalée (data-overflow) ; renvoie false dans ce cas.
function fitSlide(){
  const doc = docEl();
  const cont = MODES[CUR] === 'continu';
  root.classList.toggle('pres-continu', cont);
  root.style.setProperty('--sc', Math.min(innerWidth / SLIDE_W, innerHeight / SLIDE_H));
  if(cont){ doc.classList.add('s-over'); return true; }      // défilement voulu
  doc.classList.remove('s-over');
  const over = doc.scrollHeight > SLIDE_H + 1;
  doc.classList.toggle('s-over', over);
  return !over;
}
function showSlide(n){
  CUR = Math.max(0, Math.min(SLIDES.length - 1, n));
  SLIDES.forEach((g, i) => g.forEach(el => el.classList.toggle('s-off', i !== CUR)));
  docEl().scrollTop = 0;
  const ok = fitSlide();
  document.querySelector('.pres-n').textContent = `${CUR + 1} / ${SLIDES.length}` + (MODES[CUR] === 'continu' ? ' ↕' : '');
  try{ history.replaceState(null, '', '#diapo-' + (CUR + 1)); }catch(e){}
  return ok;
}
// page : en défilement continu, Page suivante / espace font d'abord défiler la diapo, puis changent de diapo
function page(d){
  const doc = docEl();
  if(MODES[CUR] === 'continu'){
    const atEnd = d > 0 ? doc.scrollTop + doc.clientHeight >= doc.scrollHeight - 2 : doc.scrollTop <= 1;
    if(!atEnd){ doc.scrollBy({top: d * doc.clientHeight * .85, behavior: 'smooth'}); return; }
  }
  go(d);
}
function go(d){
  const n = CUR + d;
  if(n >= SLIDES.length){ if(NIDX >= 0 && FIL[NIDX + 1]) location.href = FIL[NIDX + 1].file + '#diapo-1'; }
  else if(n < 0){ if(NIDX > 0) location.href = FIL[NIDX - 1].file + '#diapo-fin'; }
  else showSlide(n);
}
function setPres(on, start){
  if(!SLIDES.length) return;
  if(on && root.classList.contains('verrouille')) return;
  if(on && root.classList.contains('edit')){ alert("Quittez d'abord le mode édition (commande « quitter » dans la console du menu)."); return; }
  if(on && start === undefined){                   // depuis la lecture : la diapo de ce qu'on regarde
    const el = SLIDES.flat().find(x => onSlide(x) && x.getBoundingClientRect().bottom > 80);
    start = el ? +el.dataset.s : 0;
  }
  root.classList.toggle('pres', on); sess.set(on);
  if(on){
    // diapos trop longues, même réduites : signalées pour les auteurs (tests/render.mjs)
    const over = SLIDES.map((_, i) => showSlide(i) ? 0 : i + 1).filter(Boolean);
    root.dataset.overflow = over.join(',');
    showSlide(start);
  } else {
    root.classList.remove('pres-continu');
    SLIDES.flat().forEach(el => el.classList.remove('s-off'));
    docEl().classList.remove('s-over');
    try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){}
    const first = SLIDES[CUR] && SLIDES[CUR].find(onSlide);
    if(first) requestAnimationFrame(() => first.scrollIntoView());
  }
  const b = document.getElementById('tPres'); if(b) b.setAttribute('aria-pressed', on);
}
// version imprimable : impression du navigateur (« Enregistrer au format PDF »), nom : cours, numéro, titre
const nomPdf = () => `${C.title} - ${CH.num ? CH.num + ' - ' : ''}${CH.title} (v${C.version})`.replace(/[\\/:*?"<>|]+/g, '');
function printExtended(){
  if(root.classList.contains('pres')) setPres(false);
  const t = document.title;
  document.title = nomPdf();
  addEventListener('afterprint', () => document.title = t, {once: true});
  print();
}
// toute impression (bouton ou Ctrl+P, même en diaporama) donne la version étendue :
// les solutions et blocs dépliables sont imprimés ouverts (format de page : style.css, @page)
let opened = [];
addEventListener('beforeprint', () => {
  GEO.planches(false);                             // composants animés : planches d'étapes 
  opened = [...document.querySelectorAll('main.doc details:not([open])')]; opened.forEach(d => d.open = true);
  // blocs longs (plus d'un demi-page A4) : autorisés à continuer sur la page suivante (style.css, .brk)
  document.querySelectorAll('main.doc .box, main.doc .fig, main.doc .tbl').forEach(el => el.classList.toggle('brk', el.offsetHeight > 480));
  // zones à hauteur limitée qui défilent à l'écran (code, console…) : dépliées, sinon le contenu
  // déborderait sur ce qui suit (style.css, .unclip)
  document.querySelectorAll('main.doc *').forEach(el => {
    if(el.closest('svg') || /^(TEXTAREA|INPUT|SELECT|CANVAS|IMG|VIDEO)$/.test(el.tagName)) return;
    if(el.scrollHeight <= el.clientHeight + 2) return;
    const cs = getComputedStyle(el);
    // limité en hauteur (max-height, height fixe) ou à défilement, quel que soit l'overflow déjà forcé par l'impression
    if(/auto|scroll|hidden/.test(cs.overflowY) || cs.maxHeight !== 'none' || /px$/.test(el.style.height || '')) el.classList.add('unclip');
  });
});
addEventListener('afterprint', () => {
  opened.forEach(d => d.open = false); opened = [];
  document.querySelectorAll('main.doc .unclip').forEach(el => el.classList.remove('unclip'));
  retirerPlanches();
});

// ---------------------------------------------------------------- 5b. clavier
addEventListener('keydown', e => {
  if(e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return;
  if(root.classList.contains('pres')){             // diaporama
    const k = e.key, onCtrl = /BUTTON|^A$|SUMMARY/.test(e.target.tagName);
    if(k === 'ArrowRight') go(1);
    else if(k === 'ArrowLeft') go(-1);
    else if(k === 'PageDown' || (k === ' ' && !e.shiftKey && !onCtrl)) page(1);
    else if(k === 'PageUp' || (k === ' ' && e.shiftKey && !onCtrl)) page(-1);
    else if((k === 'ArrowDown' || k === 'ArrowUp') && MODES[CUR] === 'continu') docEl().scrollBy({top: k === 'ArrowDown' ? 60 : -60});
    else if(k === 'Home') showSlide(0);
    else if(k === 'End') showSlide(SLIDES.length - 1);
    else if(k === 'Escape' || k === 'd' || k === 'D') setPres(false);
    else if(k === 'p' || k === 'P'){ store.set('proj', root.classList.toggle('proj')); dispatchEvent(new Event('geo:proj')); return; }
    else return;
    e.preventDefault(); return;
  }
  if(e.key === 'd' || e.key === 'D') setPres(true);
  else if(e.key === 'm' || e.key === 'M') setTocMin(!root.classList.contains('toc-min'));
  else if(e.key === 'ArrowRight' || e.key === 'ArrowLeft'){   // comme les liens du bas de page (sans les chapitres dépubliés)
    const a = document.querySelector(`.pager a.${e.key === 'ArrowRight' ? 'next' : 'prev'}:not([hidden])`);
    if(a && !a.matches('[aria-disabled="true"]')) location.href = a.getAttribute('href');
  }
  else if(e.key === 'p' || e.key === 'P'){ store.set('proj', root.classList.toggle('proj')); dispatchEvent(new Event('geo:proj')); }
});

// ---------------------------------------------------------------- 6. PWA
// Ne fonctionne que servi en http(s) (GitHub Pages) ; ouvert en file://, le cours marche déjà sans réseau.
let installEvt = null;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
document.addEventListener('cours:ready', () => {
  const appBtn = document.getElementById('tApp'), off = document.getElementById('tOff');
  if('serviceWorker' in navigator && !C.apercu && /^https?:$/.test(location.protocol)){
    // nouvelle version déployée : le nouveau service worker prend la main, la page se recharge une fois
    // pour exécuter le nouveau code (sinon elle garderait l'ancien app.js jusqu'au prochain rechargement)
    if(navigator.serviceWorker.controller){
      let recharge = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if(!recharge && !document.documentElement.classList.contains('ed-open')){ recharge = true; location.reload(); } });
    }
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
      .then(() => { off.textContent = standalone ? '✓ appli installée · hors ligne prêt' : '✓ disponible hors ligne'; }).catch(() => {});
    if(installEvt) appBtn.hidden = false;
    if(!standalone && /iP(hone|ad|od)/.test(navigator.userAgent)) appBtn.hidden = false;
  }
  appBtn.onclick = async () => {
    if(installEvt){ installEvt.prompt(); await installEvt.userChoice; installEvt = null; appBtn.hidden = true; }
    else alert("Sur iPhone / iPad : bouton Partager, puis « Sur l'écran d'accueil ».\nSur ordinateur (Edge, Chrome) : icône d'installation dans la barre d'adresse.");
  };
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; const b = document.getElementById('tApp'); if(b) b.hidden = false; });
addEventListener('appinstalled', () => { installEvt = null; const b = document.getElementById('tApp'); if(b) b.hidden = true; });
})();
