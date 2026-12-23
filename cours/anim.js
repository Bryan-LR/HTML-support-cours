/* Animations par étapes : bloc ```anim Légende … ``` (JSON) dessiné en SVG.
   Utilisé par le cours (lecture, diaporama, impression) et par l'éditeur de l'atelier.
   {w, h, n, items: [{id, t: rect|ellipse|fleche|texte|image, src?, e: [{x, y, w, h, c, v, txt, fs}, …]}]}
   Par élément : fx (effet en continu), fxt (texte des paquets). auto : 1 = les étapes défilent en boucle.
   e : un état par étape. Flèche : (x, y) départ, (w, h) vecteur jusqu'à la pointe. */
(function(){
"use strict";
const NS = 'http://www.w3.org/2000/svg';
const TYPES = ['rect', 'ellipse', 'fleche', 'texte', 'image'];
// effets en continu : « flux » (paquets qui circulent) pour les flèches, les autres pour le reste
const EFFETS = {flux: 'Paquets qui circulent', pulse: 'Pulsation', clignote: 'Clignotement', flotte: 'Flottement', tourne: 'Rotation'};
const effetsDe = t => t === 'fleche' ? ['flux', 'clignote'] : ['pulse', 'clignote', 'flotte', 'tourne'];
const el = (nom, attrs = {}, parent) => { const n = document.createElementNS(NS, nom);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if(parent) parent.append(n); return n; };
const nb = (v, d) => Number.isFinite(+v) ? +v : d;
const couleur = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#2b5c8a';
const contraste = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 150 ? '#14202a' : '#ffffff'; };
const etat = s => ({x: nb(s.x, 0), y: nb(s.y, 0), w: nb(s.w, 100), h: nb(s.h, 60), c: couleur(s.c), v: s.v === 0 ? 0 : 1, txt: String(s.txt || ''), fs: nb(s.fs, 22)});

// texte JSON → animation propre (lève une erreur si illisible)
function lire(src){
  const a = JSON.parse(src), n = Math.max(1, Math.min(30, nb(a.n, 1)));
  return {w: nb(a.w, 800), h: nb(a.h, 450), n, auto: a.auto ? 1 : 0, items: (a.items || []).filter(i => TYPES.includes(i.t) && i.e && i.e.length).map((i, k) => ({
    id: nb(i.id, k + 1), t: i.t, fx: effetsDe(i.t).includes(i.fx) ? i.fx : '', fxt: String(i.fxt || '').slice(0, 10), src: /^img\/[^"\s]+$/.test(i.src || '') ? i.src : '',
    e: Array.from({length: n}, (_, j) => etat(i.e[Math.min(j, i.e.length - 1)])),
  }))};
}
// un élément par ligne : le texte de la page reste lisible et les différences git aussi
const ecrire = a => `{"w":${a.w},"h":${a.h},"n":${a.n},${a.auto ? '"auto":1,' : ''}"items":[\n${a.items.map(({id, t, src, fx, fxt, e}) => JSON.stringify({id, t, src: src || undefined, fx: fx || undefined, fxt: fx === 'flux' && fxt ? fxt : undefined, e})).join(',\n')}\n]}`;

function noeud(item){
  const dehors = el('g', {'data-id': item.id, class: 'an-el'});
  const g = el('g', {class: 'an-in' + (item.fx && item.fx !== 'flux' ? ' fx-' + item.fx : '')}, dehors);   // l'effet bouge l'intérieur
  if(item.t === 'rect') el('rect', {rx: 8}, g);
  if(item.t === 'ellipse') el('ellipse', {}, g);
  if(item.t === 'fleche'){ el('line', {'stroke-width': 5, 'stroke-linecap': 'round'}, g); el('polygon', {}, g); }
  if(item.t === 'image') el('image', {preserveAspectRatio: 'xMidYMid meet', href: item.src}, g);
  if(item.fx === 'flux'){
    const paquets = el('g', {class: 'an-pqs'}, g);
    for(let k = 0; k < 3; k++){
      const p = el('g', {class: 'an-pq'}, paquets), l = Math.max(22, (item.fxt || '').length * 10 + 14);
      p.style.setProperty('--f', (k * 2 + 1) / 6); p.style.animationDelay = (-k * .8) + 's';
      el('rect', {x: -l / 2, y: -11, width: l, height: 22, rx: 4}, p);
      el('text', {'text-anchor': 'middle', 'dominant-baseline': 'central'}, p).textContent = item.fxt || '';
    }
  }
  el('text', {'text-anchor': 'middle', 'dominant-baseline': 'central'}, g);
  return dehors;
}
function placer(g, t, s){
  g.style.opacity = s.v; g.style.pointerEvents = s.v ? '' : 'none';
  const dedans = g.firstChild, f = dedans.firstChild, set = (n, o) => Object.entries(o).forEach(([k, v]) => n.setAttribute(k, v));
  if(t === 'rect') set(f, {x: s.x, y: s.y, width: Math.max(0, s.w), height: Math.max(0, s.h)});
  if(t === 'ellipse') set(f, {cx: s.x + s.w / 2, cy: s.y + s.h / 2, rx: Math.max(0, s.w / 2), ry: Math.max(0, s.h / 2)});
  if(t === 'rect' || t === 'ellipse') f.style.fill = s.c;
  if(t === 'image') set(f, {x: s.x, y: s.y, width: Math.max(0, s.w), height: Math.max(0, s.h)});
  if(t === 'fleche'){
    const l = Math.hypot(s.w, s.h) || 1, ux = s.w / l, uy = s.h / l, x = s.x + s.w, y = s.y + s.h, L = Math.min(18, l);
    set(f, {x1: s.x, y1: s.y, x2: x - ux * L * .8, y2: y - uy * L * .8}); f.style.stroke = s.c;
    const p = dedans.children[1];
    p.setAttribute('points', `${x},${y} ${x - ux * L - uy * L * .6},${y - uy * L + ux * L * .6} ${x - ux * L + uy * L * .6},${y - uy * L - ux * L * .6}`); p.style.fill = s.c;
  }
  const paquets = dedans.querySelector(':scope > .an-pqs');
  if(paquets){
    paquets.setAttribute('transform', `translate(${s.x},${s.y})`);
    paquets.style.setProperty('--dx', s.w + 'px'); paquets.style.setProperty('--dy', s.h + 'px');
    paquets.querySelectorAll('rect').forEach(r => r.style.fill = s.c);
    paquets.querySelectorAll('text').forEach(x => x.style.fill = contraste(s.c));
  }
  const tx = dedans.lastChild, lignes = s.txt.split('\n');
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2 + (t === 'fleche' ? -s.fs : 0);
  tx.style.fontSize = s.fs + 'px';
  tx.style.fill = t === 'rect' || t === 'ellipse' ? contraste(s.c) : t === 'texte' ? s.c : 'currentColor';
  tx.replaceChildren(...lignes.map((l, k) => { const sp = el('tspan', {x: cx, y: cy + (k - (lignes.length - 1) / 2) * s.fs * 1.25}); sp.textContent = l; return sp; }));
}
function svg(a, k){
  const s = el('svg', {viewBox: `0 0 ${a.w} ${a.h}`, width: '100%', class: 'an-svg', role: 'img'});
  a.items.forEach(i => { const g = noeud(i); placer(g, i.t, i.e[k]); s.append(g); });
  return s;
}
// passage fluide d'une étape à l'autre : positions et tailles interpolées, couleurs et visibilité en CSS
function aller(s, a, de, vers, fini){
  const groupes = [...s.querySelectorAll(':scope > .an-el')];
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  cancelAnimationFrame(s._anim);
  const image = t => {
    const p = calme ? 1 : Math.min(1, (t - t0) / 600), q = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
    a.items.forEach((i, k) => {
      const d = s._vu ? s._vu[k] : i.e[de], f = i.e[vers], m = {...f};
      ['x', 'y', 'w', 'h', 'fs'].forEach(c => m[c] = d[c] + (f[c] - d[c]) * q);
      placer(groupes[k], i.t, m); i._m = m;
    });
    if(p < 1) s._anim = requestAnimationFrame(image); else { s._vu = null; if(fini) fini(); }
  };
  if(a.items.every(i => i._m)) s._vu = a.items.map(i => i._m);
  s._anim = requestAnimationFrame(image);
}
function lecteur(src, legende, {auto = true} = {}){
  const fig = document.createElement('figure');
  fig.className = 'fig anim';
  let a;
  try{ a = lire(src); }catch(e){ fig.innerHTML = '<p>Animation illisible.</p>'; return fig; }
  const scene = svg(a, 0), nav = document.createElement('div'), papier = document.createElement('div');
  scene.setAttribute('aria-label', legende || 'Animation');
  let k = 0;
  nav.className = 'pas-nav';
  nav.innerHTML = '<button type="button" class="btn sm" aria-label="Étape précédente">◀</button><span aria-live="polite"></span><button type="button" class="btn sm" aria-label="Étape suivante">▶</button><button type="button" class="btn sm an-stop"></button>';
  const [avant, apres, stop] = nav.querySelectorAll('button'), compte = nav.querySelector('span');
  const maj = () => { compte.textContent = `${k + 1} / ${a.n}`; avant.disabled = !k; apres.disabled = k === a.n - 1; };
  const vers = n => { const de = k; k = Math.max(0, Math.min(a.n - 1, n)); maj(); aller(scene, a, de, k); };
  // mouvement : effets en continu et défilement automatique, arrêtés ensemble par le bouton pause
  const boucle = auto && a.auto && a.n > 1, bouge = boucle || a.items.some(i => i.fx);
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let minuterie = 0, montre = false;
  const jouer = oui => {
    clearInterval(minuterie);
    fig.classList.toggle('an-pause', !oui);
    stop.textContent = oui ? 'Pause' : 'Lire'; stop.setAttribute('aria-label', oui ? 'Mettre en pause' : "Lancer l'animation");
    if(oui && boucle) minuterie = setInterval(() => {
      if(fig.isConnected) montre = true; else if(montre) return clearInterval(minuterie);
      vers((k + 1) % a.n);
    }, 2500);
  };
  avant.onclick = () => { if(boucle) jouer(false); vers(k - 1); };
  apres.onclick = () => { if(boucle) jouer(false); vers(k + 1); };
  stop.onclick = () => jouer(fig.classList.contains('an-pause'));
  maj(); jouer(!calme);
  if(!bouge || calme) stop.hidden = true;
  if(a.n < 2) [avant, compte, apres].forEach(x => x.hidden = true);
  papier.className = 'an-papier';
  for(let j = 0; j < a.n; j++){
    const bloc = document.createElement('div'), titre = document.createElement('div');
    titre.textContent = `Étape ${j + 1} / ${a.n}`; bloc.append(titre, svg(a, j)); papier.append(bloc);
  }
  fig.append(scene);
  if(a.n > 1 || bouge) fig.append(nav);
  fig.append(papier);
  if(legende){ const c = document.createElement('figcaption'); c.textContent = legende; fig.append(c); }
  return fig;
}
window.ANIM = {lire, ecrire, svg, noeud, placer, lecteur, EFFETS, effetsDe};
})();
