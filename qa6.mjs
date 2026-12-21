import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'qa');
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=9447', '--window-size=1600,900',
  '--user-data-dir=C:\\Users\\Dell\\dawn-work\\cprofile5', 'about:blank'
], { stdio: 'ignore' });

async function ready() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch('http://127.0.0.1:9447/json/version'); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('no debug port');
}
await ready();
const list = await (await fetch('http://127.0.0.1:9447/json/list')).json();
const page = list.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map();
const problems = [];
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

const sleep = ms => new Promise(r => setTimeout(r, ms));
const evalJs = async expression => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};
const results = [];
const check = (name, ok, detail) => { results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const near = (tr, px) => { const m = /translate3d\((-?[\d.]+)px/.exec(tr || ''); return !!m && Math.abs(parseFloat(m[1]) - px) < 1; };
const settlePanel = async (i, ms = 10000) => {
  const t0 = Date.now(); let a = null;
  while (Date.now() - t0 < ms) {
    try {
      a = JSON.parse(await evalJs(`JSON.stringify({tr:document.getElementById('track').style.transform,w:innerWidth})`));
      if (near(a.tr, -i * a.w)) break;
    } catch {}
    await sleep(150);
  }
  if (!a) throw new Error('track never became measurable');
  return a;
};

await send('Page.navigate', { url: 'http://localhost:3001/?p=6' });
await sleep(3500);

let v = await evalJs(`JSON.stringify({
  panels: document.getElementById('track').children.length,
  hasScope: !!document.getElementById('scope'),
  scopeText: /Design\\s*&?\\s*Development|360° Viewer|Deployment & Handover/i.test(document.body.innerText),
  navBtns: [...document.querySelectorAll('nav button')].map(b=>b.textContent.trim()),
  navHas7: !!document.querySelector('nav button[data-i="7"]'),
  menuHas7: !!document.querySelector('.menu a[data-i="7"]'),
  menuLinks: [...document.querySelectorAll('.menu a')].map(a=>a.textContent.trim()).filter(Boolean),
  cssScope: [...document.styleSheets].some(s=>{try{return [...s.cssRules].some(r=>/terms-wrap|tlist|nav-scope/.test(r.cssText))}catch{return false}}),
  tr: document.getElementById('track').style.transform,
  w: innerWidth
})`);
let o = JSON.parse(v);
check('7 panels in track', o.panels === 7, `n=${o.panels}`);
check('no #scope section', !o.hasScope);
check('no design/dev copy on page', !o.scopeText);
check('no nav button data-i=7', !o.navHas7, o.navBtns.join(' | '));
check('nav is Home/About/Products/Recipes/Contact', o.navBtns.join(',') === 'Home,About Us,Products,Recipes,Contact Us', o.navBtns.join(','));
check('no menu link data-i=7', !o.menuHas7, o.menuLinks.join(' | '));
check('no scope CSS left', !o.cssScope);
check('?p=6 lands on Contact', near(o.tr, -6 * o.w), o.tr);

// stale deep link ?p=7 must clamp to the last panel instead of breaking
await send('Page.navigate', { url: 'http://localhost:3001/?p=7' });
let a = await settlePanel(6);
check('?p=7 clamps to panel 6', near(a.tr, -6 * a.w), a.tr);

for (const p of [0, 1, 2, 3, 4, 5, 6]) {
  await send('Page.navigate', { url: `http://localhost:3001/?p=${p}` });
  await sleep(1200);
  a = await settlePanel(p);
  check(`deep link ?p=${p}`, near(a.tr, -p * a.w), a.tr);
}

// nav still drives the full range
await evalJs(`document.querySelector('nav button[data-i="0"]').click()`);
a = await settlePanel(0);
check('nav Home -> panel 0', near(a.tr, 0), a.tr);
await evalJs(`document.querySelector('nav button[data-i="6"]').click()`);
a = await settlePanel(6);
check('nav Contact -> panel 6', near(a.tr, -6 * a.w), a.tr);

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'http://localhost:3001/' });
await sleep(3000);
v = await evalJs(`JSON.stringify({panels:document.getElementById('track').children.length,overflowX:document.documentElement.scrollWidth>innerWidth+1})`);
o = JSON.parse(v);
check('mobile: 7 panels', o.panels === 7, `n=${o.panels}`);
check('mobile: no horizontal overflow', !o.overflowX);

console.log(results.join('\n'));
console.log(problems.length ? 'PAGE ERRORS:\n' + problems.join('\n') : 'no page errors');
ws.close(); chrome.kill(); process.exit(results.some(r => r.startsWith('FAIL')) || problems.length ? 1 : 0);
