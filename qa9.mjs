import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'qa');
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const problems = [];
const check = (name, ok, detail) => {
  const line = `${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`;
  results.push(line); console.log(line);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=9447', '--window-size=1600,900',
  '--user-data-dir=C:\\Users\\Dell\\dawn-work\\cprofile6', 'about:blank'
], { stdio: 'ignore' });

async function ready() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch('http://127.0.0.1:9447/json/version'); if (r.ok) return; } catch { }
    await sleep(150);
  }
  throw new Error('no debug port');
}
await ready();
const list = await (await fetch('http://127.0.0.1:9447/json/list')).json();
const page = list.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map();
let id = 0;
const send = (method, params = {}) => new Promise(res => {
  const i = ++id; pending.set(i, res);
  ws.send(JSON.stringify({ id: i, method, params }));
});
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') problems.push(JSON.stringify(m.params.exceptionDetails));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    problems.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')
    problems.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
};
await new Promise(r => ws.onopen = r);
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

const ev = async expression => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};
const go = async url => { await send('Page.navigate', { url }); await sleep(3000); };
const shot = async name => {
  const s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.data, 'base64'));
};
const moveTo = async (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });
/* the flying packs float above the cards, so find a point on the trigger that is not covered */
const freePoint = async sel => JSON.parse(await ev(`(()=>{
  const e=document.querySelector(${JSON.stringify(sel)});if(!e)return 'null';
  const r=e.getBoundingClientRect(),pts=[];
  for(let fy=.08;fy<=.95;fy+=.07)for(let fx=.06;fx<=.94;fx+=.06)pts.push([r.x+r.width*fx,r.y+r.height*fy]);
  for(const p of pts){const t=document.elementFromPoint(p[0],p[1]);
    if(t&&t.closest(${JSON.stringify(sel)})===e)return JSON.stringify({x:p[0],y:p[1]})}
  return 'null'})()`));
const hover = async sel => {
  /* park the pointer off-trigger first: a pointer sitting on the card will not
     re-fire pointerenter, and an explicit close blocks re-entry for 500ms */
  await moveTo(1580, 8);
  await sleep(580);
  const p = await freePoint(sel);
  if (p === 'null') return null;
  await moveTo(p.x, p.y);
  await sleep(480);
  return p;
};
const tap = async (x, y) => {
  await moveTo(x, y); await sleep(80);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(60);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(150);
};

/* ============================================================ A · two-range data model */
console.log('=== A two-range data model ===');
await go('http://localhost:3001/?p=3');

let o = JSON.parse(await ev(`JSON.stringify({
  n:P.length, cats:CATS.slice(), art:ART.length, packs:PK.length,
  c0:P.filter(p=>p.c===0).length, c1:P.filter(p=>p.c===1).length,
  c2:P.filter(p=>p.c===2).length,
  noR:P.filter(p=>typeof p.r!=='string'||!p.r).length,
  ranges0:[...new Set(P.filter(p=>p.c===0).map(p=>p.r))],
  ranges1:[...new Set(P.filter(p=>p.c===1).map(p=>p.r))],
  pc:document.querySelectorAll('.pc').length,
  tabs:document.querySelectorAll('#tabs button').length,
  bake:document.body.innerText.indexOf('Ready to Bake')>=0
})`));
check('33 products', o.n === 33, `n=${o.n}`);
check('exactly 2 categories', o.cats.length === 2 && o.cats[0] === 'Ready to Cook' && o.cats[1] === 'Ready to Eat', JSON.stringify(o.cats));
check('2 category art packs', o.art === 2 && o.packs === 2, `art=${o.art} packs=${o.packs}`);
check('27 ready-to-cook / 6 ready-to-eat', o.c0 === 27 && o.c1 === 6, `${o.c0}/${o.c1}`);
check('no product left in category 2', o.c2 === 0, `c2=${o.c2}`);
check('every product carries a sub-range', o.noR === 0, `missing=${o.noR}`);
check('5 ready-to-cook ranges in order',
  o.ranges0.join('|') === 'Nugget Range|Patties Range|Snack Range|Paratha Range|Toppings', o.ranges0.join('|'));
check('1 ready-to-eat range', o.ranges1.join('|') === 'Kabab Range', o.ranges1.join('|'));
check('2 range cards + 2 tabs', o.pc === 2 && o.tabs === 2, `pc=${o.pc} tabs=${o.tabs}`);
check('no "Ready to Bake" copy anywhere', o.bake === false);

const packs = JSON.parse(await ev(`(async()=>{
  const want=[...new Set(P.flatMap(p=>['assets/images/packs/'+p.img+'.webp','assets/images/packs/'+p.img+'-t.webp']))];
  const bad=[];
  for(const s of want){ try{const r=await fetch(s,{method:'HEAD'}); if(r.status!==200)bad.push([s,r.status])}catch(e){bad.push([s,'ERR'])} }
  return JSON.stringify({total:want.length,bad})})()`));
check('all 66 pack shots return 200', packs.bad.length === 0, `total=${packs.total} bad=${JSON.stringify(packs.bad)}`);

const cats = JSON.parse(await ev(`(async()=>{
  const bad=[];
  for(const id of SHORTS.slice(0,6)){const s='assets/images/shorts/'+id.id+'.jpg';
    try{const r=await fetch(s,{method:'HEAD'});if(r.status!==200)bad.push([s,r.status])}catch(e){bad.push([s,'ERR'])}}
  return JSON.stringify({n:SHORTS.length,bad})})()`));
check('shorts thumbnails are served', cats.n === 45 && cats.bad.length === 0, JSON.stringify(cats));

const cardImg = JSON.parse(await ev(`(()=>{const cs=[...document.querySelectorAll('.pc')];
  const after=cs.map(c=>getComputedStyle(c,'::after'));
  return JSON.stringify({n:cs.length,imgs:cs.reduce((a,c)=>a+c.querySelectorAll('img').length,0),
    scrim:after.some(a=>a.content!=='none'&&a.content!=='normal')})})()`));
check('range cards are plain cream, no photo, no scrim',
  cardImg.n === 2 && cardImg.imgs === 0 && cardImg.scrim === false, JSON.stringify(cardImg));

/* ============================================================ B · hover menu on the detail tabs */
console.log('\n=== B range menu on the detail tabs ===');
await go('http://localhost:3001/?p=4');
await hover('#tabs button[data-k="0"]');
await shot('range-menu-rtc.png');

o = JSON.parse(await ev(`(()=>{const m=document.getElementById('rangeMenu');if(!m)return JSON.stringify({exists:false});
  const items=m.querySelectorAll('.rm-i');
  return JSON.stringify({exists:true,open:RM.open,hidden:m.hidden,
    heads:[...m.querySelectorAll('.rm-h')].map(e=>e.textContent),
    items:items.length,
    first:items[0]&&items[0].textContent.trim(),
    last:items[items.length-1]&&items[items.length-1].textContent.trim(),
    expanded:document.querySelector('#tabs button[data-k="0"]').getAttribute('aria-expanded'),
    haspopup:document.querySelector('#tabs button[data-k="0"]').getAttribute('aria-haspopup')})})()`));
check('hovering the Ready to Cook tab opens the menu', o.exists && o.open && !o.hidden, JSON.stringify(o));
check('menu lists 5 sub-ranges', (o.heads || []).length === 5, JSON.stringify(o.heads));
check('menu lists 27 products', o.items === 27, `items=${o.items}`);
check('first item is Chicken Nuggets', o.first === 'Chicken Nuggets', o.first);
check('last item is Tikka Toppings', o.last === 'Tikka Toppings', o.last);
check('trigger reports aria-haspopup/expanded', o.haspopup === 'menu' && o.expanded === 'true', `${o.haspopup}/${o.expanded}`);

o = JSON.parse(await ev(`(()=>{const m=document.getElementById('rangeMenu').getBoundingClientRect(),
  r=document.querySelector('#tabs button[data-k="0"]').getBoundingClientRect();
  return JSON.stringify({below:m.top>=r.bottom-1,overlap:m.left<=r.right&&m.right>=r.left})})()`));
check('menu drops down from the hovered tab', o.below === true && o.overlap === true, JSON.stringify(o));

const thumbs = JSON.parse(await ev(`(()=>{const im=[...document.querySelectorAll('#rangeMenu .rm-i img')];
  return JSON.stringify({n:im.length,loaded:im.filter(i=>i.complete&&i.naturalWidth>0).length,
    broken:im.filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.getAttribute('src'))})})()`));
check('all 27 menu thumbnails load', thumbs.n === 27 && thumbs.loaded === 27, JSON.stringify(thumbs));

/* the Ready to Eat tab opens its own, shorter menu */
await hover('#tabs button[data-k="1"]');
await shot('range-menu-rte.png');
o = JSON.parse(await ev(`(()=>{const m=document.getElementById('rangeMenu');if(!m)return JSON.stringify({items:-1,heads:-1});
  const items=m.querySelectorAll('.rm-i');
  return JSON.stringify({open:RM.open,items:items.length,heads:[...m.querySelectorAll('.rm-h')].map(e=>e.textContent),
    first:items[0]&&items[0].textContent.trim(),last:items[items.length-1]&&items[items.length-1].textContent.trim(),
    expanded0:document.querySelector('#tabs button[data-k="0"]').getAttribute('aria-expanded'),
    expanded1:document.querySelector('#tabs button[data-k="1"]').getAttribute('aria-expanded')})})()`));
check('hovering the Ready to Eat tab re-renders the menu for its range',
  o.open && o.items === 6 && o.heads.join('|') === 'Kabab Range', JSON.stringify(o));
check('first ready-to-eat item is Chicken Seekh Kabab', /^Chicken Seekh Kabab/.test(o.first || ''), o.first);
check('last ready-to-eat item is Chicken Kofta', o.last === 'Chicken Kofta', o.last);
check('only the hovered tab reports aria-expanded', o.expanded0 === 'false' && o.expanded1 === 'true', `${o.expanded0}/${o.expanded1}`);

/* ============================================================ C · pick through the menu */
console.log('\n=== C picking a product from the menu ===');
await hover('#tabs button[data-k="0"]');
const tgt = JSON.parse(await ev(`(()=>{const it=[...document.querySelectorAll('#rangeMenu .rm-i')].pop();
  it.scrollIntoView({block:'center'});
  return JSON.stringify({i:+it.dataset.i,t:it.textContent.trim()})})()`));
await sleep(350);
const tgtC = JSON.parse(await ev(`(()=>{const it=[...document.querySelectorAll('#rangeMenu .rm-i')].pop();
  const r=it.getBoundingClientRect();return JSON.stringify({x:r.x+r.width/2,y:r.y+r.height/2})})()`));
await tap(tgtC.x, tgtC.y);
await sleep(2000);

o = JSON.parse(await ev(`(()=>{const m=document.getElementById('rangeMenu');
  return JSON.stringify({sel,cat:P[sel].c,name:P[sel].t,panel:Math.round(tg/W),
    menuOpen:RM.open,menuHidden:!m||m.hidden,
    word:document.getElementById('word').innerHTML.replace(/<br\\s*\\/?>/gi,' ').replace(/\\s+/g,' ').trim()})})()`));
check('menu click selects that product', o.sel === tgt.i, `sel=${o.sel} want=${tgt.i} (${tgt.t})`);
check('panel scrolls to the detail view', o.panel === 4, `panel=${o.panel}`);
check('menu closes after picking', o.menuOpen === false && o.menuHidden, JSON.stringify(o));
check('detail headline matches the product', o.word === o.name, `${o.name} vs "${o.word}"`);

await shot('detail-after-pick.png');

/* ============================================================ D · products cards must NOT open a menu */
console.log('\n=== D products cards do not open a menu ===');
await go('http://localhost:3001/?p=3');
await hover('.pc[data-cat="0"]');
await shot('products-cards-no-menu.png');

o = JSON.parse(await ev(`(()=>{const m=document.getElementById('rangeMenu');
  const t=document.querySelector('.pc[data-cat="0"]');
  return JSON.stringify({open:RM.open,hidden:!m||m.hidden,bound:!!t._rm,
    haspopup:t.getAttribute('aria-haspopup'),expanded:t.getAttribute('aria-expanded')})})()`));
check('hovering a products card does not open the menu', o.open === false && o.hidden, JSON.stringify(o));
check('products cards are not menu triggers', o.bound === false && o.haspopup === null, JSON.stringify(o));

o = JSON.parse(await ev(`(()=>{const ts=[...document.querySelectorAll('#tabs button')];
  return JSON.stringify({n:ts.length,bound:ts.map(t=>!!t._rm),haspopup:ts.map(t=>t.getAttribute('aria-haspopup'))})})()`));
check('the detail tabs are the menu triggers',
  o.n === 2 && o.bound.every(Boolean) && o.haspopup.every(h => h === 'menu'), JSON.stringify(o));

/* ============================================================ E · dismissal + isolation */
console.log('\n=== E dismissal and wheel isolation ===');
await go('http://localhost:3001/?p=4');
await hover('#tabs button[data-k="0"]');
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await sleep(300);
o = JSON.parse(await ev(`(()=>{const m=document.getElementById('rangeMenu');
  return JSON.stringify({open:RM.open,hidden:!m||m.hidden,
    expanded:document.querySelector('#tabs button[data-k="0"]').getAttribute('aria-expanded')})})()`));
check('Escape closes the menu', o.open === false && o.hidden, JSON.stringify(o));
check('Escape resets aria-expanded', o.expanded === 'false', o.expanded);

await hover('#tabs button[data-k="0"]');
o = JSON.parse(await ev(`JSON.stringify({open:RM.open,hidden:RM.el?RM.el.hidden:true})`));
check('hovering the tab again re-opens the menu after Escape', o.open === true && o.hidden === false, JSON.stringify(o));
const outside = JSON.parse(await ev(`(()=>{
  const pts=[[400,90],[700,90],[1000,90],[400,60],[1200,60],[40,60],[1500,400],[100,700]];
  for(const p of pts){
    const t=document.elementFromPoint(p[0],p[1]);
    if(t&&!t.closest('#rangeMenu,.pc,#tabs')&&!t.closest('nav')){
      return JSON.stringify({x:p[0],y:p[1],el:String(t.className||t.tagName)});
    }
  }
  return 'null';
})()`));
if (outside === 'null') {
  check('clicking outside closes the menu', false, 'no outside point found');
} else {
  await tap(outside.x, outside.y);
  await sleep(350);
  o = JSON.parse(await ev(`(()=>{const m=document.getElementById('rangeMenu');
    return JSON.stringify({open:RM.open,hidden:!m||m.hidden})})()`));
  check('clicking outside closes the menu', o.open === false && o.hidden, JSON.stringify(o) + ' hit=' + outside.el);
}

/* a wheel gesture over the menu must not pan the track */
await hover('#tabs button[data-k="0"]');
const beforeTg = await ev('tg');
const mb = await freePoint('#rangeMenu');
if (!mb) {
  check('wheel over the menu does not pan the track', false, 'menu never opened');
} else {
  await moveTo(mb.x, mb.y); await sleep(100);
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: mb.x, y: mb.y, deltaX: 0, deltaY: 120, pointerType: 'mouse' });
  await sleep(500);
  const afterTg = await ev('tg');
  check('wheel over the menu does not pan the track', beforeTg === afterTg, `tg ${beforeTg} -> ${afterTg}`);
}

/* clicking a products card still activates that category — and never opens the menu */
await go('http://localhost:3001/?p=3');
await sleep(700);
const cb = await freePoint('.pc[data-cat="1"]');
if (!cb) {
  check('clicking a range card still activates its category', false, 'no free point on card');
} else {
  await tap(cb.x, cb.y);
  await sleep(1400);
  o = JSON.parse(await ev(`JSON.stringify({selCat,firstOfCat:P.findIndex(p=>p.c===1),sel,panel:Math.round(tg/W),menuOpen:RM.open})`));
  check('clicking a range card still activates its category', o.sel === o.firstOfCat, `sel=${o.sel} first=${o.firstOfCat}`);
  check('clicking a range card does not open the menu', o.menuOpen === false && o.panel === 4, JSON.stringify(o));
}

/* a detail tab click closes the menu and switches the category */
await go('http://localhost:3001/?p=4');
await hover('#tabs button[data-k="1"]');
const tb = await freePoint('#tabs button[data-k="1"]');
if (!tb) {
  check('clicking a detail tab closes the menu and switches category', false, 'no free point on tab');
} else {
  await tap(tb.x, tb.y);
  await sleep(900);
  o = JSON.parse(await ev(`JSON.stringify({selCat,sel,firstOfCat:P.findIndex(p=>p.c===1),menuOpen:RM.open,
    expanded:document.querySelector('#tabs button[data-k="1"]').getAttribute('aria-expanded')})`));
  check('clicking a detail tab closes the menu and switches category',
    o.menuOpen === false && o.selCat === 1 && o.sel === o.firstOfCat && o.expanded === 'false', JSON.stringify(o));
}

/* ============================================================ F · Recipes overlay */
console.log('\n=== F recipes overlay ===');
const rnav = JSON.parse(await ev(`(()=>{const b=document.querySelector('nav button[data-recipes]'),m=document.querySelector('.menu a[data-recipes]');
  return JSON.stringify({nav:!!b,label:b&&b.textContent.trim(),hasDataI:!!(b&&b.dataset.i),menu:!!m})})()`));
check('Recipes sits in the header nav', rnav.nav === true && rnav.label === 'Recipes' && rnav.hasDataI === false, JSON.stringify(rnav));
check('Recipes sits in the footer menu', rnav.menu === true, JSON.stringify(rnav));

const tg0 = await ev('tg');
await ev(`document.querySelector('nav button[data-recipes]').click()`);
await sleep(700);
o = JSON.parse(await ev(`(()=>{const r=document.getElementById('recipes'),links=[...document.querySelectorAll('#rcGrid .rc')];
  return JSON.stringify({open:!r.hidden,cls:document.documentElement.classList.contains('recipes-open'),
    n:links.length,bad:links.filter(a=>!/^https:\\/\\/www\\.youtube\\.com\\/shorts\\/[\\w-]{6,}$/.test(a.href)).map(a=>a.href),
    blank:links.filter(a=>a.target!=='_blank'||a.rel.indexOf('noopener')<0).length,
    imgs:document.querySelectorAll('#rcGrid img').length})})()`));
check('Recipes opens as a full-screen overlay', o.open === true && o.cls === true, JSON.stringify(o));
check('Recipes lists 45 shorts', o.n === 45, `n=${o.n}`);
check('every card links to a YouTube short', o.bad.length === 0, JSON.stringify(o.bad));
check('every card opens in a new tab with a local thumbnail', o.blank === 0 && o.imgs === 45, JSON.stringify(o));

const tg1 = await ev('tg');
check('site does not scroll behind the overlay', tg0 === tg1, `${tg0} -> ${tg1}`);

await sleep(1800);
const rimg = JSON.parse(await ev(`(()=>{const im=[...document.querySelectorAll('#rcGrid img')];
  return JSON.stringify({n:im.length,loaded:im.filter(i=>i.complete&&i.naturalWidth>0).length,
    broken:im.filter(i=>i.complete&&i.naturalWidth===0).length})})()`));
check('shorts thumbnails load', rimg.n === 45 && rimg.loaded >= 40 && rimg.broken === 0, JSON.stringify(rimg));
await shot('recipes-overlay.png');

await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 800, y: 500, deltaX: 0, deltaY: 300, pointerType: 'mouse' });
await sleep(500);
const tg2 = await ev('tg');
check('wheel inside the overlay does not pan the track', tg1 === tg2, `${tg1} -> ${tg2}`);

await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await sleep(450);
o = JSON.parse(await ev(`JSON.stringify({open:!document.getElementById('recipes').hidden,cls:document.documentElement.classList.contains('recipes-open')})`));
check('Escape closes the Recipes overlay', o.open === false && o.cls === false, JSON.stringify(o));

await ev(`document.querySelector('nav button[data-recipes]').click()`);
await sleep(450);
await ev(`document.getElementById('rcClose').click()`);
await sleep(450);
o = JSON.parse(await ev(`JSON.stringify({open:!document.getElementById('recipes').hidden})`));
check('close button hides the Recipes overlay', o.open === false, JSON.stringify(o));

console.log('\n' + results.length + ' checks, ' + results.filter(r => r.startsWith('FAIL')).length + ' failed');
console.log(problems.length ? 'PAGE ERRORS:\n' + problems.join('\n') : 'no page errors');
ws.close(); chrome.kill();
process.exit(results.some(r => r.startsWith('FAIL')) || problems.length ? 1 : 0);
