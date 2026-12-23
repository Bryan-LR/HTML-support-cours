/* Animations par étapes : bloc ```anim Légende … ``` (JSON) dessiné en SVG.
   Utilisé par le cours (lecture, diaporama, impression) et par l'éditeur de l'atelier.
   {w, h, n, items: [{id, t: rect|ellipse|fleche|texte|image, src?, e: [{x, y, w, h, c, v, txt, fs}, …]}]}
   e : un état par étape. Flèche : (x, y) départ, (w, h) vecteur jusqu'à la pointe. */
(function(){
"use strict";
const NS = 'http://www.w3.org/2000/svg';
const TYPES = ['rect', 'ellipse', 'fleche', 'texte', 'image'];
const el = (nom, attrs = {}, parent) => { const n = document.createElementNS(NS, nom);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if(parent) parent.append(n); return n; };
const nb = (v, d) => Number.isFinite(+v) ? +v : d;
const couleur = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#2b5c8a';
const contraste = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 150 ? '#14202a' : '#ffffff'; };
const etat = s => ({x: nb(s.x, 0), y: nb(s.y, 0), w: nb(s.w, 100), h: nb(s.h, 60), c: couleur(s.c), v: s.v === 0 ? 0 : 1, txt: String(s.txt || ''), fs: nb(s.fs, 22)});

// texte JSON → animation propre (lève une erreur si illisible)
function lire(src){
  const a = JSON.parse(src), n = Math.max(1, Math.min(30, nb(a.n, 1)));
  return {w: nb(a.w, 800), h: nb(a.h, 450), n, items: (a.items || []).filter(i => TYPES.includes(i.t) && i.e && i.e.length).map((i, k) => ({
    id: nb(i.id, k + 1), t: i.t, src: /^img\/[^"\s]+$/.test(i.src || '') ? i.src : '',
    e: Array.from({length: n}, (_, j) => etat(i.e[Math.min(j, i.e.length - 1)])),
  }))};
}
// un élément par ligne : le texte de la page reste lisible et les différences git aussi
const ecrire = a => `{"w":${a.w},"h":${a.h},"n":${a.n},"items":[\n${a.items.map(i => JSON.stringify(i.src ? i : {id: i.id, t: i.t, e: i.e})).join(',\n')}\n]}`;

function noeud(item){
  const g = el('g', {'data-id': item.id, class: 'an-el'});
  if(item.t === 'rect') el('rect', {rx: 8}, g);
  if(item.t === 'ellipse') el('ellipse', {}, g);
  if(item.t === 'fleche'){ el('line', {'stroke-width': 5, 'stroke-linecap': 'round'}, g); el('polygon', {}, g); }
  if(item.t === 'image') el('image', {preserveAspectRatio: 'xMidYMid meet', href: item.src}, g);
  el('text', {'text-anchor': 'middle', 'dominant-baseline': 'central'}, g);
  return g;
}
function placer(g, t, s){
  g.style.opacity = s.v; g.style.pointerEvents = s.v ? '' : 'none';
  const f = g.firstChild, set = (n, o) => Object.entries(o).forEach(([k, v]) => n.setAttribute(k, v));
  if(t === 'rect') set(f, {x: s.x, y: s.y, width: Math.max(0, s.w), height: Math.max(0, s.h)});
  if(t === 'ellipse') set(f, {cx: s.x + s.w / 2, cy: s.y + s.h / 2, rx: Math.max(0, s.w / 2), ry: Math.max(0, s.h / 2)});
  if(t === 'rect' || t === 'ellipse') f.style.fill = s.c;
  if(t === 'image') set(f, {x: s.x, y: s.y, width: Math.max(0, s.w), height: Math.max(0, s.h)});
  if(t === 'fleche'){
    const l = Math.hypot(s.w, s.h) || 1, ux = s.w / l, uy = s.h / l, x = s.x + s.w, y = s.y + s.h, L = Math.min(18, l);
    set(f, {x1: s.x, y1: s.y, x2: x - ux * L * .8, y2: y - uy * L * .8}); f.style.stroke = s.c;
    const p = g.children[1];
    p.setAttribute('points', `${x},${y} ${x - ux * L - uy * L * .6},${y - uy * L + ux * L * .6} ${x - ux * L + uy * L * .6},${y - uy * L - ux * L * .6}`); p.style.fill = s.c;
  }
  const tx = g.lastChild, lignes = s.txt.split('\n');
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
function lecteur(src, legende){
  const fig = document.createElement('figure');
  fig.className = 'fig anim';
  let a;
  try{ a = lire(src); }catch(e){ fig.innerHTML = '<p>Animation illisible.</p>'; return fig; }
  const scene = svg(a, 0), nav = document.createElement('div'), papier = document.createElement('div');
  scene.setAttribute('aria-label', legende || 'Animation');
  let k = 0;
  nav.className = 'pas-nav';
  nav.innerHTML = '<button type="button" class="btn sm" aria-label="Étape précédente">◀</button><span aria-live="polite"></span><button type="button" class="btn sm" aria-label="Étape suivante">▶</button>';
  const [avant, apres] = nav.querySelectorAll('button'), compte = nav.querySelector('span');
  const maj = () => { compte.textContent = `${k + 1} / ${a.n}`; avant.disabled = !k; apres.disabled = k === a.n - 1; };
  const vers = n => { const de = k; k = Math.max(0, Math.min(a.n - 1, n)); maj(); aller(scene, a, de, k); };
  avant.onclick = () => vers(k - 1); apres.onclick = () => vers(k + 1);
  maj();
  papier.className = 'an-papier';
  for(let j = 0; j < a.n; j++){
    const bloc = document.createElement('div'), titre = document.createElement('div');
    titre.textContent = `Étape ${j + 1} / ${a.n}`; bloc.append(titre, svg(a, j)); papier.append(bloc);
  }
  fig.append(scene);
  if(a.n > 1) fig.append(nav);
  fig.append(papier);
  if(legende){ const c = document.createElement('figcaption'); c.textContent = legende; fig.append(c); }
  return fig;
}
window.ANIM = {lire, ecrire, svg, noeud, placer, lecteur};
})();
