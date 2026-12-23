/* =========================================================================
   PROJET DE COURS → FICHIERS DU SITE
   Fonctions pures, sans DOM : utilisées par atelier.html et par les outils Node
   (tests/generer.mjs). La source de l'atelier est projet.json ; config.js et
   les pages en sont tirés.
   ========================================================================= */
(function(G){
"use strict";

const LIBELLES = {retenir: 'À retenir', attention: 'Attention', terrain: 'Dans la pratique', exo: 'Exercice',
  arret: "Point d'arrêt", ticket: 'Exercice', feu: 'Exercice', solution: 'Solution', plus: 'Théorie +', fige: 'Version figée'};

const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escScript = s => String(s).replace(/<\/script/gi, '<\\/script');
const unescScript = s => s.replace(/<\\\/script/gi, '</script');

function slug(titre, pris){
  const base = String(titre).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'chapitre';
  const reserves = ['index', 'atelier', 'apercu', 'guide', 'bienvenue'];
  let f = base + '.html', k = 2;
  while(pris.includes(f) || reserves.includes(f.replace('.html', ''))) f = `${base}-${k++}.html`;
  return f;
}

// numéros : la première page (bienvenue.html) = '0', les annexes A, B…, les autres 1, 2…
function numeros(chapitres){
  let n = 0, a = 0;
  return chapitres.map(c => c.fichier === 'bienvenue.html' ? '0' : c.annexe ? String.fromCharCode(65 + a++) : String(++n));
}

function config(p){
  const nums = numeros(p.chapitres);
  const opt = (o, k, v) => { if(v) o[k] = v; };
  return {
    title: p.titre, subtitle: p.sousTitre, appName: p.titre, version: p.version, date: p.date, author: p.auteur,
    colophon: [p.titre, p.sousTitre].filter(Boolean).join(' · '), accent: p.accent,
    admin: p.admin, repo: p.depot || '', branch: p.branche || 'main', solutionsLibres: false, labels: LIBELLES,
    chapters: p.chapitres.map((c, i) => {
      const o = {file: c.fichier, num: nums[i], title: c.titre};
      opt(o, 'part', c.partie); opt(o, 'question', c.question); opt(o, 'lead', c.chapeau); opt(o, 'summary', c.chapeau);
      opt(o, 'prereq', c.prerequis); opt(o, 'activity', c.activite); if(c.diapo === 'continu') o.diapo = 'continu';
      return o;
    }).concat({file: 'guide.html', title: 'Guide de rédaction', hidden: true}),
  };
}

const configJs = p => `/* Configuration du cours. Généré par atelier.html : modifier de préférence dans l'atelier. */
var COURSE = ${JSON.stringify(config(p), null, 2)};
`;

const page = (p, c) => `<!doctype html>
<html lang="fr-CH">
<head>
<meta charset="utf-8">
${c.verrou ? `<meta name="verrou" content="${escHtml(c.verrou)}">\n` : ''}<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${escHtml(c.titre)} · ${escHtml(p.titre)}</title>
<script src="config.js"></script>
<script src="app.js"></script>
</head>
<body>
<main class="doc">

<script type="text/markdown">
${escScript(c.texte.replace(/\s+$/, ''))}
</script>

</main>
</body>
</html>
`;

// Page relue depuis le disque : {texte, verrou} si elle a la forme produite par page(), sinon null
// (composants HTML ajoutés à la main…) : l'atelier ne la réécrit alors jamais.
function lirePage(html){
  const t = html.replace(/\r\n/g, '\n');
  const m = t.match(/^<!doctype html>\n<html lang="[^"]*">\n<head>\n<meta charset="utf-8">\n(?:<meta name="verrou" content="([^"]*)">\n)?<meta name="viewport"[^>]*>\n<title>[^<]*<\/title>\n<script src="config\.js"><\/script>\n<script src="app\.js"><\/script>\n<\/head>\n<body>\n<main class="doc">\s*<script type="text\/markdown">\n([\s\S]*?)\n?<\/script>\s*<\/main>\s*<\/body>\s*<\/html>\s*$/);
  if(!m || /<\/script>/i.test(m[2])) return null;
  return {texte: unescScript(m[2]), verrou: m[1] || ''};
}

const redirection = p => `<!doctype html>
<html lang="fr-CH">
<head>
<meta charset="utf-8">
<meta http-equiv="refresh" content="0; url=bienvenue.html">
<title>${escHtml(p.titre)}</title>
<script>location.replace('bienvenue.html' + location.hash);</script>
</head>
<body><p><a href="bienvenue.html">Entrer dans le cours</a></p></body>
</html>
`;

// {nom de fichier : contenu}. Les chapitres « intouchables » (brut) ne sont pas réécrits.
function fichiers(p){
  const f = {'config.js': configJs(p), 'index.html': redirection(p), 'projet.json': JSON.stringify(p, null, 2) + '\n'};
  p.chapitres.forEach(c => { if(!c.brut) f[c.fichier] = page(p, c); });
  return f;
}

const MOTEUR = ['guide.html', 'anim.js', 'app.js', 'style.css', 'annotations.js', 'edition.js', 'classe.js', 'sw.js', 'manifest.webmanifest', 'icons/icon.svg'];

G.ATELIER = {slug, numeros, config, configJs, page, lirePage, fichiers, MOTEUR};
})(typeof window === 'undefined' ? globalThis : window);
