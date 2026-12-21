/* owner.js — secret owner mode for the Dawn Frozen Foods site.
   Loaded only when the URL carries ?owner=1 (see the bootstrap in index.html).
   Passphrase: dawn-owner-2026   (regenerate hash: node tools/hash_pass.mjs)   */
(function () {
'use strict';

const OWNER_HASH = 'e4218a92c61a2ccd77812f263e5bf968f8110b7ae9c99ed2601a66154cbbb8a6';
const OWNER_PASS = 'dawn-owner-2026';            /* used only when crypto.subtle is unavailable */
const STORE = 'dawn.owner.content.v1';
const UNLOCK = 'dawn.owner.unlocked';

if (!/[?&]owner=1\b/.test(location.search)) return;

/* ============================================================ field map
   k key · s selector · m mode (html|text|first|last|attr) · i index into the
   NodeList (omit = apply to every match) · a attribute · t input|ta · r rows */
const F = [
  { g: 'Navigation', k: 'nav.0', l: 'Home', s: 'nav button', m: 'text', i: 0, t: 'in' },
  { g: 'Navigation', k: 'nav.1', l: 'About Us', s: 'nav button', m: 'text', i: 1, t: 'in' },
  { g: 'Navigation', k: 'nav.2', l: 'Products', s: 'nav button', m: 'text', i: 2, t: 'in' },
  { g: 'Navigation', k: 'nav.3', l: 'Recipes', s: 'nav button', m: 'text', i: 3, t: 'in' },
  { g: 'Navigation', k: 'nav.4', l: 'Contact Us', s: 'nav button', m: 'text', i: 4, t: 'in' },

  { g: 'Home hero', k: 'hero.made', l: '“Made ” (before the highlight)', s: '.mk .t', m: 'first', t: 'in' },
  { g: 'Home hero', k: 'hero.real', l: 'Highlight word', s: '.mk .t b', m: 'text', t: 'in' },
  { g: 'Home hero', k: 'hero.go', l: '“GO”', s: '.mk .g', m: 'first', t: 'in' },
  { g: 'Home hero', k: 'hero.d', l: '“D”', s: '.mk .g', m: 'last', t: 'in' },

  { g: 'About Us', k: 'about.title', l: 'Heading (HTML ok)', s: '#about h2', m: 'html', t: 'ta', r: 2 },
  { g: 'About Us', k: 'about.body', l: 'Body', s: '#about .two > div:first-child > p', m: 'html', t: 'ta', r: 7 },
  { g: 'About Us', k: 'about.cta', l: 'Button label', s: '#about .btn', m: 'first', t: 'in' },

  { g: 'Strong Roots', k: 'roots.title', l: 'Heading (HTML ok)', s: '#roots h2', m: 'html', t: 'ta', r: 2 },
  { g: 'Strong Roots', k: 'roots.body', l: 'Body', s: '#roots .two p', m: 'html', t: 'ta', r: 5 },
  { g: 'Strong Roots', k: 'roots.chip0', l: 'Chip 1', s: '#roots .chip', m: 'text', i: 0, t: 'in' },
  { g: 'Strong Roots', k: 'roots.chip1', l: 'Chip 2', s: '#roots .chip', m: 'text', i: 1, t: 'in' },
  { g: 'Strong Roots', k: 'roots.chip2', l: 'Chip 3', s: '#roots .chip', m: 'text', i: 2, t: 'in' },
  { g: 'Strong Roots', k: 'roots.chip3', l: 'Chip 4', s: '#roots .chip', m: 'text', i: 3, t: 'in' },

  { g: 'Our Products', k: 'products.title', l: 'Heading (HTML ok)', s: '#prod .band h2', m: 'html', t: 'ta', r: 2 },
  { g: 'Our Products', k: 'products.body', l: 'Intro paragraph', s: '#prod .band p', m: 'first', t: 'ta', r: 4 },
  { g: 'Our Products', k: 'products.card0', l: 'Card 1 label', s: '#prod .pc span', m: 'first', i: 0, t: 'in' },
  { g: 'Our Products', k: 'products.card1', l: 'Card 2 label', s: '#prod .pc span', m: 'first', i: 1, t: 'in' },

  { g: 'Product detail', k: 'detail.tab0', l: 'Tab 1', s: '#tabs button', m: 'text', i: 0, t: 'in' },
  { g: 'Product detail', k: 'detail.tab1', l: 'Tab 2', s: '#tabs button', m: 'text', i: 1, t: 'in' },
  { g: 'Product detail', k: 'label.desc', l: '“Product Description:”', s: '.info strong', m: 'text', i: 0, t: 'in' },
  { g: 'Product detail', k: 'label.ing', l: '“Ingredients:”', s: '.info strong', m: 'text', i: 1, t: 'in' },
  { g: 'Product detail', k: 'label.tips', l: '“Usage Tips & Cooking Suggestions:”', s: '.tbl b', m: 'text', i: 0, t: 'in' },
  { g: 'Product detail', k: 'label.weights', l: '“Available Weights:”', s: '.tbl b', m: 'text', i: 1, t: 'in' },
  { g: 'Product detail', k: 'label.life', l: '“Shelf Life / Storage:”', s: '.tbl b', m: 'text', i: 2, t: 'in' },

  { g: 'Engagement', k: 'eng.title', l: 'Heading (HTML ok)', s: '#eng h2', m: 'html', t: 'ta', r: 2 },
  { g: 'Engagement', k: 'eng.update', l: 'Side note', s: '.eng-update p', m: 'html', t: 'ta', r: 3 },
  { g: 'Engagement', k: 'eng.dt0', l: 'Card 1 · clip 1 title', s: '#engCards .eg-media video', m: 'attr', a: 'data-title', i: 0, t: 'in' },
  { g: 'Engagement', k: 'eng.dt1', l: 'Card 1 · clip 2 title', s: '#engCards .eg-media video', m: 'attr', a: 'data-title', i: 1, t: 'in' },
  { g: 'Engagement', k: 'eng.dt2', l: 'Card 2 · clip 1 title', s: '#engCards .eg-media video', m: 'attr', a: 'data-title', i: 2, t: 'in' },
  { g: 'Engagement', k: 'eng.dt3', l: 'Card 2 · clip 2 title', s: '#engCards .eg-media video', m: 'attr', a: 'data-title', i: 3, t: 'in' },
  { g: 'Engagement', k: 'eng.dt4', l: 'Card 3 · clip 1 title', s: '#engCards .eg-media video', m: 'attr', a: 'data-title', i: 4, t: 'in' },
  { g: 'Engagement', k: 'eng.dt5', l: 'Card 3 · clip 2 title', s: '#engCards .eg-media video', m: 'attr', a: 'data-title', i: 5, t: 'in' },

  { g: 'Contact / End', k: 'cap.0', l: 'Address', s: '.ph-cap span', m: 'text', i: 0, t: 'in' },
  { g: 'Contact / End', k: 'cap.1', l: 'Phone', s: '.ph-cap span', m: 'text', i: 1, t: 'in' },
  { g: 'Contact / End', k: 'cap.2', l: 'Email', s: '.ph-cap span', m: 'text', i: 2, t: 'in' },
  { g: 'Contact / End', k: 'menu.0', l: 'Menu 1 (About Us)', s: '.menu > a', m: 'text', i: 0, t: 'in' },
  { g: 'Contact / End', k: 'menu.1', l: 'Menu 2 (Our Products)', s: '.menu > a', m: 'text', i: 1, t: 'in' },
  { g: 'Contact / End', k: 'menu.2', l: 'Menu 3 (Recipes)', s: '.menu > a', m: 'text', i: 2, t: 'in' },
  { g: 'Contact / End', k: 'menu.3', l: 'Menu 4 (Customer Engagements)', s: '.menu > a', m: 'text', i: 3, t: 'in' },
  { g: 'Contact / End', k: 'menu.4', l: 'Menu 5 (Contact Us)', s: '.menu > a', m: 'text', i: 4, t: 'in' },
  { g: 'Contact / End', k: 'mail.href', l: 'Contact link (mailto:)', s: '.menu a[href^="mailto:"]', m: 'attr', a: 'href', t: 'in' },
  { g: 'Contact / End', k: 'soc.0', l: 'Facebook URL', s: '.socials a', m: 'attr', a: 'href', i: 0, t: 'in' },
  { g: 'Contact / End', k: 'soc.1', l: 'Instagram URL', s: '.socials a', m: 'attr', a: 'href', i: 1, t: 'in' },
  { g: 'Contact / End', k: 'soc.2', l: 'X URL', s: '.socials a', m: 'attr', a: 'href', i: 2, t: 'in' },
  { g: 'Contact / End', k: 'hint', l: 'Scroll hint', s: '#hint', m: 'text', t: 'in' }
];

const PROD_FIELDS = [
  { f: 'n', l: 'Name shown big (HTML — use <br> for a line break)', t: 'ta', r: 2 },
  { f: 't', l: 'Title (search / preview / detail heading)', t: 'in' },
  { f: 'r', l: 'Sub-range (e.g. “Nugget Range”)', t: 'in' },
  { f: 'pk', l: 'Available weights / pack sizes', t: 'in' },
  { f: 'd', l: 'Product description', t: 'ta', r: 4 },
  { f: 'u', l: 'Usage tips & cooking suggestions', t: 'ta', r: 4 },
  { f: 'g', l: 'Ingredients (blank = shared ingredients line)', t: 'ta', r: 2 }
];

/* ============================================================ helpers */
const deep = o => JSON.parse(JSON.stringify(o));
const $ = s => document.querySelector(s);

function safeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/<\s*(script|iframe|object|embed|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*\/?\s*(script|iframe|object|embed|style)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function readOne(e, m, a) {
  if (!e) return '';
  if (m === 'html') return e.innerHTML;
  if (m === 'text') return e.textContent;
  if (m === 'attr') return e.getAttribute(a) || '';
  if (m === 'first') { const n = e.firstChild; return n && n.nodeType === 3 ? n.nodeValue : ''; }
  if (m === 'last') { const n = e.lastChild; return n && n.nodeType === 3 ? n.nodeValue : ''; }
  return '';
}

function setOne(e, m, a, v) {
  if (!e) return;
  v = String(v == null ? '' : v);
  if (m === 'html') { e.innerHTML = safeHtml(v); return; }
  if (m === 'text') { e.textContent = v; return; }
  if (m === 'attr') {
    if (a === 'href' && /^\s*javascript:/i.test(v)) v = '#';
    e.setAttribute(a, v); return;
  }
  const doc = e.ownerDocument || document;
  if (m === 'first') {
    let n = e.firstChild;
    if (!n || n.nodeType !== 3) { n = doc.createTextNode(''); e.insertBefore(n, e.firstChild); }
    n.nodeValue = v;
  } else if (m === 'last') {
    let n = e.lastChild;
    if (!n || n.nodeType !== 3) { n = doc.createTextNode(''); e.appendChild(n); }
    n.nodeValue = v;
  }
}

function readCopy(doc) {
  const o = {};
  F.forEach(f => {
    const els = doc.querySelectorAll(f.s);
    const e = f.i == null ? els[0] : els[f.i];
    o[f.k] = readOne(e, f.m, f.a);
  });
  return o;
}
function writeCopy(doc, copy) {
  if (!copy) return;
  F.forEach(f => {
    if (!(f.k in copy)) return;
    const els = doc.querySelectorAll(f.s);
    const e = f.i == null ? els[0] : els[f.i];
    let v = copy[f.k];
    /* keep the separating space that sits before an inline element when the
       original text had one (e.g. "Made " + <b>Real</b>), but never invent one
       for fields like the hero's "GO" whose neighbour is the blob glyph. */
    const def = DEFAULTS && DEFAULTS.copy ? DEFAULTS.copy[f.k] : null;
    if (f.m === 'first' && typeof def === 'string' && /\s$/.test(def) &&
      typeof v === 'string' && v.length && !/\s$/.test(v)) v += ' ';
    setOne(e, f.m, f.a, v);
  });
}

/* ============================================================ model */
const live = () => typeof P !== 'undefined' && Array.isArray(P);

function snapshotProducts() {
  if (!live()) return { globals: { TIPS: '', LIFE: '', ING: '', CATS: ['Ready to Cook', 'Ready to Eat'] }, items: [] };
  return {
    globals: { TIPS: TIPS, LIFE: LIFE, ING: ING, CATS: CATS.slice() },
    items: P.map(p => ({ n: p.n, t: p.t, c: p.c, r: p.r, img: p.img, pk: p.pk, d: p.d, u: p.u, g: p.g || '' }))
  };
}
function snapshot() { return { v: 1, copy: readCopy(document), products: snapshotProducts() }; }

function merge(base, over) {
  const m = deep(base);
  if (!over) return m;
  if (over.copy) Object.keys(over.copy).forEach(k => { if (k in m.copy) m.copy[k] = String(over.copy[k]); });
  const og = over.products && over.products.globals;
  if (og) {
    ['TIPS', 'LIFE', 'ING'].forEach(k => { if (typeof og[k] === 'string') m.products.globals[k] = og[k]; });
    if (Array.isArray(og.CATS)) og.CATS.forEach((v, i) => { if (i < m.products.globals.CATS.length && typeof v === 'string') m.products.globals.CATS[i] = v; });
  }
  const oi = over.products && over.products.items;
  if (Array.isArray(oi)) oi.forEach((it, i) => {
    if (!it || !m.products.items[i]) return;
    ['n', 't', 'r', 'pk', 'd', 'u', 'g', 'img'].forEach(f => { if (typeof it[f] === 'string') m.products.items[i][f] = it[f]; });
    if (typeof it.c === 'number' && it.c >= 0 && it.c < m.products.globals.CATS.length) m.products.items[i].c = it.c;
    else if (typeof it.c === 'string') { const x = m.products.globals.CATS.indexOf(it.c); if (x >= 0) m.products.items[i].c = x; }
  });
  return m;
}

function loadStore() { try { const r = localStorage.getItem(STORE); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function saveStore() { try { localStorage.setItem(STORE, JSON.stringify(model)); } catch (e) { } }

let DEFAULTS = null, model = null, curProd = 0, curTab = 'copy';

function refresh() {
  try { if (typeof pick === 'function' && typeof sel === 'number') pick(sel, true); } catch (e) { }
  try { if (typeof buildPreviews === 'function') buildPreviews(); } catch (e) { }
  try { if (typeof syncEng === 'function') syncEng(); } catch (e) { }
}

function apply() {
  writeCopy(document, model.copy);
  const g = model.products.globals;
  if (live()) {
    try { g.CATS.forEach((v, i) => { if (i < CATS.length) CATS[i] = v; }); } catch (e) { }
    try { TIPS = g.TIPS; LIFE = g.LIFE; ING = g.ING; } catch (e) { }
    model.products.items.forEach((it, i) => {
      if (!P[i]) return;
      P[i].n = safeHtml(it.n); P[i].t = it.t; P[i].pk = it.pk;
      P[i].d = it.d; P[i].u = it.u; P[i].c = it.c;
      if (typeof it.r === 'string' && it.r) P[i].r = it.r;
      if (it.img) P[i].img = it.img;
      if (it.g) P[i].g = safeHtml(it.g); else delete P[i].g;
    });
  }
  refresh();
}

/* ============================================================ gate */
async function hashOf(s) {
  try {
    if (self.crypto && crypto.subtle && crypto.subtle.digest) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) { }
  return null;
}

/* ============================================================ UI */
const root = document.createElement('div');
root.id = 'owner-root';
root.innerHTML =
  '<div id="owner-gate" hidden><form class="ow-card" autocomplete="off">' +
  '<h1>Owner mode</h1><p>Enter the owner passphrase to open the content editor.</p>' +
  '<input type="password" id="owner-pass" placeholder="Passphrase" aria-label="Owner passphrase">' +
  '<button type="submit">Unlock</button><p class="ow-err" id="owner-err" role="alert"></p>' +
  '</form></div>' +
  '<button id="owner-toggle" type="button" hidden>Owner</button>' +
  '<div id="owner-panel" hidden>' +
  '<header class="ow-head"><strong>Owner mode</strong><span>' +
  '<button type="button" data-ow="lock" title="Lock">Lock</button>' +
  '<button type="button" data-ow="close" title="Close">Close</button></span></header>' +
  '<nav class="ow-tabs">' +
  '<button type="button" data-tab="copy" class="on">Site copy</button>' +
  '<button type="button" data-tab="products">Products</button>' +
  '<button type="button" data-tab="data">Data</button></nav>' +
  '<div class="ow-body">' +
  '<section data-pane="copy"></section>' +
  '<section data-pane="products" hidden></section>' +
  '<section data-pane="data" hidden></section>' +
  '</div></div>';
document.body.appendChild(root);

const gate = $('#owner-gate'), panel = $('#owner-panel'), toggle = $('#owner-toggle'),
  paneCopy = $('[data-pane="copy"]'), paneProd = $('[data-pane="products"]'), paneData = $('[data-pane="data"]');

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function fieldHtml(k, label, val, t, r) {
  const attr = 'data-k="' + k + '"';
  if (t === 'ta') return '<label class="of"><span>' + esc(label) + '</span><textarea ' + attr + ' rows="' + (r || 3) + '">' + esc(val) + '</textarea></label>';
  return '<label class="of"><span>' + esc(label) + '</span><input ' + attr + ' type="text" value="' + esc(val) + '"></label>';
}

function renderCopyPane() {
  let html = '', group = '';
  F.forEach(f => {
    if (f.g !== group) { if (group) html += '</div>'; group = f.g; html += '<fieldset class="owg"><legend>' + esc(group) + '</legend>'; }
    html += fieldHtml(f.k, f.l, model.copy[f.k] || '', f.t, f.r);
  });
  if (group) html += '</div>';
  paneCopy.innerHTML = html;
}

function renderProdSelect() {
  if (!paneProd.querySelector('#ow-prod')) {
    paneProd.innerHTML =
      '<label class="of"><span>Product</span><select id="ow-prod"></select></label>' +
      '<label class="of"><span>Category</span><select data-cat></select></label>' +
      '<div class="ow-pf"></div>';
  }
  buildProductSelect();
  buildCategorySelect();
  buildProdFields();
  buildGlobals();
}

function buildProductSelect() {
  const sel = $('#ow-prod'); if (!sel) return;
  let html = '';
  model.products.globals.CATS.forEach((c, ci) => {
    html += '<optgroup label="' + esc(c) + '">';
    model.products.items.forEach((p, i) => { if (p.c === ci) html += '<option value="' + i + '">' + (i + 1) + ' · ' + esc(p.t) + '</option>'; });
    html += '</optgroup>';
  });
  sel.innerHTML = html;
  sel.value = String(curProd);
}

function buildCategorySelect() {
  const sel = paneProd.querySelector('[data-cat]'); if (!sel) return;
  sel.innerHTML = model.products.globals.CATS.map((c, i) => '<option value="' + i + '">' + esc(c) + '</option>').join('');
  const it = model.products.items[curProd];
  sel.value = String(it ? it.c : 0);
}

function buildProdFields() {
  const wrap = paneProd.querySelector('.ow-pf'); if (!wrap) return;
  const it = model.products.items[curProd];
  wrap.innerHTML = PROD_FIELDS.map(p => fieldHtml('p:' + p.f, p.l, it ? (it[p.f] || '') : '', p.t, p.r)).join('');
}

function buildGlobals() {
  const g = model.products.globals;
  let host = paneProd.querySelector('.ow-gl');
  if (!host) {
    paneProd.insertAdjacentHTML('beforeend', '<details class="owg ow-gl"></details>');
    host = paneProd.querySelector('.ow-gl');
  }
  host.innerHTML =
    '<summary>Shared text (tips, storage, ingredients, category names)</summary>' +
    fieldHtml('g:TIPS', 'Shared usage-tips opening line', g.TIPS, 'ta', 3) +
    fieldHtml('g:LIFE', 'Shelf life / storage line', g.LIFE, 'ta', 2) +
    fieldHtml('g:ING', 'Default ingredients line', g.ING, 'ta', 2) +
    g.CATS.map((c, i) => fieldHtml('g:CATS.' + i, 'Category ' + (i + 1) + ' name', c, 'in')).join('');
}

function renderProdFieldsOnly() {
  const wrap = paneProd.querySelector('.ow-pf'); if (!wrap) return;
  const focused = document.activeElement;
  const it = model.products.items[curProd];
  PROD_FIELDS.forEach(p => {
    const el = wrap.querySelector('[data-k="p:' + p.f + '"]');
    if (el && el !== focused) el.value = it ? (it[p.f] || '') : '';
  });
}

function renderDataPane() {
  paneData.innerHTML =
    '<div class="ow-btns">' +
    '<button type="button" data-ow="export" class="primary">Export JSON</button>' +
    '<button type="button" data-ow="copyjson">Copy JSON</button>' +
    '<button type="button" data-ow="import">Import JSON</button>' +
    '<button type="button" data-ow="reset" class="danger">Reset to defaults</button>' +
    '<input type="file" id="ow-file" accept="application/json,.json" hidden>' +
    '</div>' +
    '<p class="ow-note">Edits are saved in this browser. To make them live for every visitor, export ' +
    '<code>dawn-content.json</code> into the project root and run:<br><code>npm run bake</code></p>' +
    '<pre class="ow-json" id="ow-json"></pre>';
  updateJson();
}

function updateJson() {
  const pre = $('#ow-json');
  if (pre) pre.textContent = JSON.stringify(model, null, 2);
}

/* ---- tabs / open / close ---- */
function setTab(t) {
  curTab = t;
  document.querySelectorAll('.ow-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('[data-pane]').forEach(s => { s.hidden = s.dataset.pane !== t; });
  if (t === 'data') updateJson();
}
function openPanel() {
  panel.hidden = false; toggle.hidden = true;
  document.documentElement.classList.add('owner-open');
  if (curTab === 'copy') renderCopyPane();
  if (curTab === 'products') renderProdSelect();
  if (curTab === 'data') renderDataPane();
}
function closePanel() {
  panel.hidden = true; toggle.hidden = false;
  document.documentElement.classList.remove('owner-open');
}
function lock() {
  try { sessionStorage.removeItem(UNLOCK); } catch (e) { }
  panel.hidden = true; toggle.hidden = true; gate.hidden = false;
  document.documentElement.classList.remove('owner-open');
}

/* ---- debounced apply/save ---- */
let applyT = 0, saveT = 0;
function schedule() {
  clearTimeout(applyT); applyT = setTimeout(() => { apply(); }, 200);
  clearTimeout(saveT); saveT = setTimeout(() => { saveStore(); updateJson(); }, 500);
}

function setCopy(k, v) { model.copy[k] = v; schedule(); }

function setGlobal(k, v) {
  const g = model.products.globals;
  if (k === 'TIPS') {
    const old = g.TIPS;
    g.TIPS = v;
    model.products.items.forEach(it => { if (typeof it.u === 'string' && old && it.u.indexOf(old) === 0) it.u = v + it.u.slice(old.length); });
    renderProdFieldsOnly();
  } else if (k.indexOf('CATS.') === 0) {
    const i = +k.slice(5);
    g.CATS[i] = v;
    try { if (typeof CATS !== 'undefined') CATS[i] = v; } catch (e) { }
    buildProductSelect();
    buildCategorySelect();
  } else g[k] = v;
  schedule();
}

function setProdField(f, v) {
  const it = model.products.items[curProd];
  if (!it) return;
  if (f === 'c') { it.c = +v; buildProductSelect(); }
  else it[f] = v;
  schedule();
}

/* ---- events ---- */
panel.addEventListener('input', e => {
  const t = e.target;
  if (!t.dataset) return;
  const k = t.dataset.k;
  if (!k) return;
  if (k.indexOf('g:') === 0) setGlobal(k.slice(2), t.value);
  else if (k.indexOf('p:') === 0) setProdField(k.slice(2), t.value);
  else setCopy(k, t.value);
});
panel.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'ow-prod') { curProd = +t.value; buildCategorySelect(); buildProdFields(); return; }
  if (t.hasAttribute && t.hasAttribute('data-cat')) { setProdField('c', t.value); return; }
});
panel.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { setTab(tab.dataset.tab); if (tab.dataset.tab === 'copy') renderCopyPane(); if (tab.dataset.tab === 'products') renderProdSelect(); if (tab.dataset.tab === 'data') renderDataPane(); return; }
  const act = e.target.closest('[data-ow]');
  if (!act) return;
  const a = act.dataset.ow;
  if (a === 'close') closePanel();
  else if (a === 'lock') lock();
  else if (a === 'export') exportJson();
  else if (a === 'copyjson') copyJson(act);
  else if (a === 'import') $('#ow-file').click();
  else if (a === 'reset') resetAll();
});
panel.addEventListener('change', e => {
  if (e.target.id !== 'ow-file') return;
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      model = merge(DEFAULTS, data);
      saveStore(); apply();
      renderCopyPane(); renderProdSelect(); renderDataPane();
      toast('Imported ' + f.name);
    } catch (err) { toast('Could not read that file'); }
    e.target.value = '';
  };
  r.readAsText(f);
});
toggle.addEventListener('click', openPanel);

function exportJson() {
  const blob = new Blob([JSON.stringify(model, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'dawn-content.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Exported dawn-content.json');
}
function copyJson(btn) {
  const txt = JSON.stringify(model, null, 2);
  const done = () => { const old = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = old; }, 1200); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, done);
  else {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta);
    ta.select(); try { document.execCommand('copy'); } catch (e) { } ta.remove(); done();
  }
}
function resetAll() {
  if (!confirm('Reset every edit back to the original site content?')) return;
  try { localStorage.removeItem(STORE); } catch (e) { }
  model = deep(DEFAULTS);
  apply();
  renderCopyPane(); renderProdSelect(); renderDataPane();
  toast('Reset to defaults');
}
let toastT = 0;
function toast(msg) {
  let t = $('#ow-toast');
  if (!t) { t = document.createElement('div'); t.id = 'ow-toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
}

/* gate submit */
$('.ow-card').addEventListener('submit', async e => {
  e.preventDefault();
  const input = $('#owner-pass'), err = $('#owner-err');
  const v = input.value;
  let ok = false;
  const h = await hashOf(v);
  if (h) ok = (h === OWNER_HASH);
  else ok = (v === OWNER_PASS);
  if (!ok) { err.textContent = 'Incorrect passphrase.'; input.select(); return; }
  err.textContent = '';
  input.value = '';
  try { sessionStorage.setItem(UNLOCK, '1'); } catch (e) { }
  gate.hidden = true;
  openPanel();
});

/* ============================================================ scroll isolation */
['wheel', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click', 'keydown', 'keyup']
  .forEach(t => root.addEventListener(t, e => e.stopPropagation(), false));

/* a pointer that started on the site and ends over the panel must not leave a
   half-finished drag behind in main.js */
addEventListener('pointerup', e => { if (root.contains(e.target)) { try { drag = null; sd = null; } catch (err) { } } }, true);
addEventListener('pointercancel', e => { if (root.contains(e.target)) { try { drag = null; sd = null; } catch (err) { } } }, true);

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!gate.hidden) return;
  if (panel.hidden) return;
  closePanel();
});

/* ============================================================ boot */
DEFAULTS = snapshot();
model = merge(DEFAULTS, loadStore());
apply();

let unlocked = false;
try { unlocked = sessionStorage.getItem(UNLOCK) === '1'; } catch (e) { }

if (unlocked) { gate.hidden = true; openPanel(); }
else { gate.hidden = false; toggle.hidden = true; panel.hidden = true; setTimeout(() => { const i = $('#owner-pass'); if (i) i.focus(); }, 60); }

if (curTab === 'copy') renderCopyPane();

/* ============================================================ exports for tools/bake_owner.mjs */
window.__OWNER_FIELDS = F;
window.__OWNER_DEFAULTS = DEFAULTS;
window.__OWNER_MERGE = function (over) { return merge(DEFAULTS, over); };
window.__OWNER_APPLY_COPY = function (doc, copy) { writeCopy(doc, copy); };
window.__OWNER_READ_COPY = function (doc) { return readCopy(doc); };
window.__OWNER_MODEL = function () { return model; };
window.__OWNER_SNAPSHOT = snapshot;

})();
