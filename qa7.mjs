import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(ROOT, 'public');
const IDX = path.join(PUB, 'index.html');
const MAIN = path.join(PUB, 'js', 'main.js');
const OUT = path.join(ROOT, 'qa');
const JSON_FILE = path.join(ROOT, 'dawn-content.json');
fs.mkdirSync(OUT, { recursive: true });

const MARK = 'OWNER-QA-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const results = [];
const problems = [];
const check = (name, ok, detail) => {
  const line = `${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`;
  results.push(line); console.log(line);
};
const stage = s => console.log('\n=== ' + s + ' ===');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

const idxBackup = fs.readFileSync(IDX, 'utf8');
const mainBackup = fs.readFileSync(MAIN, 'utf8');

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=9447', '--window-size=1600,900',
  '--user-data-dir=C:\\Users\\Dell\\dawn-work\\cprofile7', 'about:blank'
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
const evA = expression => send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  .then(r => { if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; });
const pxOf = tr => { const m = /translate3d\((-?[\d.]+)px/.exec(tr || ''); return m ? parseFloat(m[1]) : NaN; };
const near = (tr, px) => { const m = /translate3d\((-?[\d.]+)px/.exec(tr || ''); return !!m && Math.abs(parseFloat(m[1]) - px) < 1; };
const settlePanel = async (i, ms = 10000) => {
  const t0 = Date.now(); let a = null;
  while (Date.now() - t0 < ms) {
    try {
      a = JSON.parse(await ev(`JSON.stringify({tr:document.getElementById('track').style.transform,w:innerWidth})`));
      if (near(a.tr, -i * a.w)) break;
    } catch { }
    await sleep(150);
  }
  if (!a) throw new Error('track never measurable');
  return a;
};
const go = async url => { console.log('  navigate ' + url); await send('Page.navigate', { url }); await sleep(2600); };

const PW = 'dawn-owner-2026';
const submitPass = pass => evA(`(async()=>{
  const f=document.querySelector('.ow-card');
  f.querySelector('#owner-pass').value=${JSON.stringify(pass)};
  f.requestSubmit();
  await new Promise(r=>setTimeout(r,450));
  return {err:document.querySelector('#owner-err').textContent,
          gate:document.querySelector('#owner-gate').hidden,
          panel:!document.querySelector('#owner-panel').hidden};
})()`);

/* ============================================================ A · gate */
stage('A gate');
await go('http://localhost:3001/?owner=1');
let v = await ev(`JSON.stringify({
  root: !!document.getElementById('owner-root'),
  gate: !document.getElementById('owner-gate').hidden,
  panel: !document.getElementById('owner-panel').hidden,
  open: document.documentElement.classList.contains('owner-open'),
  fields: document.querySelectorAll('#owner-panel [data-k]').length
})`);
let o = JSON.parse(v);
check('owner root injected', o.root);
check('gate shown before unlock', o.gate);
check('panel hidden before unlock', !o.panel);
check('no owner-open while locked', !o.open);
check('site copy fields rendered', o.fields >= 40, `fields=${o.fields}`);

o = await submitPass('definitely-wrong');
check('wrong passphrase rejected', o.err.length > 0 && !o.gate, JSON.stringify(o));

o = await submitPass(PW);
check('correct passphrase unlocks', o.gate && o.panel && o.err === '', JSON.stringify(o));

v = await ev(`JSON.stringify({
  open: document.documentElement.classList.contains('owner-open'),
  touch: getComputedStyle(document.body).touchAction
})`);
o = JSON.parse(v);
check('owner-open set after unlock', o.open);
check('touch-action becomes auto', o.touch === 'auto', o.touch);

/* ============================================================ B · live edits */
stage('B live edits');
await ev(`(()=>{const t=document.querySelector('[data-k="about.body"]');
  t.value='ABOUT-MARKER ${MARK}<br>second line';
  t.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
await sleep(600);
v = await ev(`document.querySelector('#about .two > div:first-child > p').textContent`);
check('about body edits live', String(v).indexOf('ABOUT-MARKER ' + MARK) >= 0, String(v).slice(0, 60));

await ev(`(()=>{document.querySelector('.ow-tabs [data-tab="products"]').click();return 1})()`);
await sleep(400);
v = await ev(`JSON.stringify({sel:!!document.querySelector('#ow-prod'),
  pf:document.querySelectorAll('.ow-pf [data-k]').length})`);
o = JSON.parse(v);
check('products pane renders', o.sel && o.pf === 7, JSON.stringify(o));

await ev(`(()=>{const t=document.querySelector('[data-k="p:d"]');
  t.value='PRODUCT-MARKER ${MARK}';
  t.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
await sleep(700);
v = await ev(`JSON.stringify({d:P[0].d, pdesc:document.getElementById('pdesc').textContent})`);
o = JSON.parse(v);
check('product description reaches P[]', String(o.d).indexOf('PRODUCT-MARKER ' + MARK) >= 0, String(o.d).slice(0, 50));
check('product description reaches detail panel', String(o.pdesc).indexOf('PRODUCT-MARKER ' + MARK) >= 0, String(o.pdesc).slice(0, 50));

/* shared tips line propagates into every usage tip that starts with it */
await ev(`(()=>{const t=document.querySelector('[data-k="g:TIPS"]');
  t.value='TIPS-MARKER ${MARK} ';
  t.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
await sleep(700);
v = await ev(`JSON.stringify({tips:TIPS, u0:P[0].u.slice(0,30), u7:P[7].u.slice(0,30)})`);
o = JSON.parse(v);
check('shared tips line updates TIPS', String(o.tips).indexOf('TIPS-MARKER ' + MARK) === 0, String(o.tips).slice(0, 40));
check('shared tips line composes into usage tips', String(o.u0).indexOf('TIPS-MARKER ' + MARK) === 0 && String(o.u7).indexOf('TIPS-MARKER ' + MARK) === 0,
  o.u0 + ' | ' + o.u7);

/* ============================================================ C · persistence */
stage('C persistence');
await sleep(900);
const defaults = await ev('window.__OWNER_DEFAULTS');
await go('http://localhost:3001/?owner=1&p=3');
v = await ev(`JSON.stringify({d:P[0].d, about:document.querySelector('#about .two > div:first-child > p').textContent,
  panel:!document.getElementById('owner-panel').hidden})`);
o = JSON.parse(v);
check('edits survive a reload', String(o.d).indexOf('PRODUCT-MARKER ' + MARK) >= 0 &&
  String(o.about).indexOf('ABOUT-MARKER ' + MARK) >= 0, JSON.stringify(o).slice(0, 120));
check('unlocked state survives a reload', o.panel);

/* ============================================================ D · scroll isolation */
stage('D scroll isolation');
let a = await settlePanel(3);
const before = a.tr;
await ev(`(()=>{const p=document.getElementById('owner-panel');
  for(let i=0;i<6;i++) p.dispatchEvent(new WheelEvent('wheel',{deltaY:500,bubbles:true,cancelable:true}));
  return 1})()`);
await sleep(500);
a = JSON.parse(await ev(`JSON.stringify({tr:document.getElementById('track').style.transform})`));
check('wheel over panel does not move the site', near(a.tr, pxOf(before)), before + ' -> ' + a.tr);

await ev(`(()=>{const p=document.getElementById('owner-panel');
  p.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
  return 1})()`);
await sleep(500);
a = JSON.parse(await ev(`JSON.stringify({tr:document.getElementById('track').style.transform})`));
check('arrow key over panel does not move the site', near(a.tr, pxOf(before)), a.tr);

await ev(`document.querySelector('nav button[data-i="0"]').click()`);
a = await settlePanel(0);
check('nav still works while panel is open', near(a.tr, 0), a.tr);

/* ============================================================ E · close / reopen */
stage('E close/reopen');
await ev(`document.querySelector('#owner-panel [data-ow="close"]').click()`);
await sleep(250);
v = await ev(`JSON.stringify({
  panel:!document.getElementById('owner-panel').hidden,
  toggle:!document.getElementById('owner-toggle').hidden,
  open:document.documentElement.classList.contains('owner-open'),
  touch:getComputedStyle(document.body).touchAction})`);
o = JSON.parse(v);
check('close hides panel', !o.panel);
check('close shows the Owner pill', o.toggle);
check('close removes owner-open', !o.open);
check('close restores touch-action none', o.touch === 'none', o.touch);

await ev(`document.getElementById('owner-toggle').click()`);
await sleep(250);
v = await ev(`JSON.stringify({panel:!document.getElementById('owner-panel').hidden,
  open:document.documentElement.classList.contains('owner-open')})`);
o = JSON.parse(v);
check('pill reopens the panel', o.panel && o.open, JSON.stringify(o));

/* ============================================================ F · reset */
stage('F reset');
await ev(`localStorage.removeItem('dawn.owner.content.v1')`);
await go('http://localhost:3001/?owner=1');
v = await ev(`JSON.stringify({d:P[0].d,
  about:document.querySelector('#about .two > div:first-child > p').innerHTML,
  tips:TIPS})`);
o = JSON.parse(v);
check('reset restores product copy', o.d === defaults.products.items[0].d, String(o.d).slice(0, 50));
check('reset restores page copy', o.about === defaults.copy['about.body'], String(o.about).slice(0, 50));
check('reset restores shared tips', o.tips === defaults.products.globals.TIPS, String(o.tips).slice(0, 50));

/* ============================================================ G · secret */
stage('G secret');
await go('http://localhost:3001/');
v = await ev(`JSON.stringify({
  root: !!document.getElementById('owner-root'),
  fetched: performance.getEntriesByType('resource').some(r=>r.name.indexOf('owner.js')>=0)
})`);
o = JSON.parse(v);
check('no flag -> owner root absent', !o.root);
check('no flag -> owner.js never fetched', !o.fetched);

/* ============================================================ H · mobile */
stage('H mobile');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await go('http://localhost:3001/?owner=1');
v = await ev(`(()=>{const p=document.getElementById('owner-panel').getBoundingClientRect();
  return JSON.stringify({w:Math.round(p.width),right:Math.round(p.right),
    overflowX:document.documentElement.scrollWidth>innerWidth+1,
    panel:!document.getElementById('owner-panel').hidden,
    fields:document.querySelectorAll('#owner-panel [data-k]').length})})()`);
o = JSON.parse(v);
check('mobile panel fits the viewport', o.w <= 390 && o.right <= 391, JSON.stringify(o));
check('mobile no horizontal overflow', !o.overflowX);
check('mobile panel opens with fields', o.panel && o.fields >= 45, `fields=${o.fields}`);
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

/* ============================================================ I · bake */
stage('I bake');
const idxBefore = sha(IDX), mainBefore = sha(MAIN);
function runBake(file) {
  console.log('  bake ' + path.basename(file) + ' …');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'bake_owner.mjs'), file],
    { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
  console.log('    exit=' + r.status + (r.signal ? ' signal=' + r.signal : ''));
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
try {
  /* I1 — identity bake must not touch either file */
  fs.writeFileSync(JSON_FILE, JSON.stringify(defaults, null, 2), 'utf8');
  let r = runBake(JSON_FILE);
  check('bake runs', r.code === 0, r.out.split('\n').filter(l => /html|main\.js|ERROR/.test(l)).join(' | '));
  check('identity bake leaves index.html untouched', sha(IDX) === idxBefore);
  check('identity bake leaves main.js untouched', sha(MAIN) === mainBefore);

  /* I2 — a real copy change lands in index.html, then we roll back */
  const changed = JSON.parse(JSON.stringify(defaults));
  changed.copy['about.body'] = 'BAKE-MARKER ' + MARK + '<br>baked line';
  fs.writeFileSync(JSON_FILE, JSON.stringify(changed, null, 2), 'utf8');
  r = runBake(JSON_FILE);
  const baked = fs.readFileSync(IDX, 'utf8');
  check('bake writes the new copy into index.html', r.code === 0 && baked.indexOf('BAKE-MARKER ' + MARK) >= 0,
    r.out.split('\n').filter(l => /html|main\.js|ERROR/.test(l)).join(' | '));
  check('bake leaves main.js untouched for copy-only edits', sha(MAIN) === mainBefore);

  /* I3 — a product edit lands in main.js, then we roll back */
  const changed2 = JSON.parse(JSON.stringify(defaults));
  changed2.products.items[0].d = 'BAKE-PRODUCT ' + MARK;
  fs.writeFileSync(JSON_FILE, JSON.stringify(changed2, null, 2), 'utf8');
  r = runBake(JSON_FILE);
  const bakedJs = fs.readFileSync(MAIN, 'utf8');
  check('bake writes the new product copy into main.js', r.code === 0 && bakedJs.indexOf('BAKE-PRODUCT ' + MARK) >= 0,
    r.out.split('\n').filter(l => /html|main\.js|ERROR/.test(l)).join(' | '));
  const chk = spawnSync(process.execPath, ['--check', MAIN], { encoding: 'utf8' });
  check('baked main.js still parses', chk.status === 0, (chk.stderr || '').trim().split('\n')[0]);
  check('bake keeps the category comment rows', bakedJs.indexOf('/* Ready to Cook */') >= 0 &&
    bakedJs.indexOf('/* Ready to Eat */') >= 0 &&
    bakedJs.indexOf('/* Ready to Bake */') < 0);
  check('bake rewrites only the one product row',
    /const CATS=\['Ready to Cook','Ready to Eat'\];/.test(bakedJs) &&
    bakedJs.split('BAKE-PRODUCT ' + MARK).length === 2 &&
    bakedJs.split('{n:').length === 34);
} finally {
  fs.writeFileSync(IDX, idxBackup, 'utf8');
  fs.writeFileSync(MAIN, mainBackup, 'utf8');
  try { fs.unlinkSync(JSON_FILE); } catch { }
}

check('index.html restored after bake tests', sha(IDX) === idxBefore);
check('main.js restored after bake tests', sha(MAIN) === mainBefore);

console.log(results.length + ' checks, ' + results.filter(r => r.startsWith('FAIL')).length + ' failed');
console.log(problems.length ? 'PAGE ERRORS:\n' + problems.join('\n') : 'no page errors');
ws.close(); chrome.kill();
process.exit(results.some(r => r.startsWith('FAIL')) || problems.length ? 1 : 0);
