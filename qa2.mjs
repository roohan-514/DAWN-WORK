import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'qa');
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=9445', '--window-size=1600,900',
  '--user-data-dir=C:\\Users\\Dell\\dawn-work\\cprofile3', 'about:blank'
], { stdio: 'ignore' });

async function ready() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch('http://127.0.0.1:9445/json/version'); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('no debug port');
}
await ready();
const list = await (await fetch('http://127.0.0.1:9445/json/list')).json();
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
};
await new Promise(r => ws.onopen = r);
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async expression => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { ERROR: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
  return r.result?.value;
};
const shot = async name => {
  const s = await send('Page.captureScreenshot', { format: 'png' });
  if (s.data) fs.writeFileSync(`${OUT}\\${name}.png`, Buffer.from(s.data, 'base64'));
};
const mouse = async (type, x, y, extra = {}) =>
  send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });

const REPORT = `JSON.stringify({
 pos:+(off(cur)/W).toFixed(3),
 sel,cat:selCat,
 word:document.getElementById('word').innerText.replace(/\\n/g,' '),
 wordVisible:getComputedStyle(document.getElementById('word')).opacity,
 ptype:document.getElementById('ptype').textContent,
 pname:document.getElementById('pname').textContent,
 hero:(()=>{const e=PK[selCat].e,r=e.getBoundingClientRect();return{src:PK[selCat].b.src.split('/').pop(),cx:Math.round(r.x+r.width/2),cy:Math.round(r.y+r.height/2),w:Math.round(r.width),h:Math.round(r.height),op:getComputedStyle(e).opacity,flight:!!PK[selCat].flight}})(),
 thumbs:document.querySelectorAll('#previews button').length
})`;

await send('Page.navigate', { url: 'http://localhost:3001/?p=4' });
await sleep(3500);
console.log('A baseline   :', await ev(REPORT));
await shot('A-baseline');

const rects = await ev(`JSON.stringify([...document.querySelectorAll('#previews button')].map(b=>{const r=b.getBoundingClientRect();return{t:b.getAttribute('aria-label'),x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),vis:r.right>0&&r.left<innerWidth}}))`);
console.log('B thumbs     :', rects);
const list2 = JSON.parse(rects);
const target = list2[2];
console.log('C clicking   :', target.t, target.x, target.y);
console.log('C1 underPoint:', await ev(`(()=>{const e=document.elementFromPoint(${target.x},${target.y});return e?e.tagName+'.'+e.className+'#'+(e.id||'')+'|'+(e.parentElement?.id||''):'null'})()`));
console.log('C2 moved/prev:', await ev(`(()=>{window.__log=[];document.getElementById('previews').addEventListener('click',e=>{window.__log.push({moved,tag:e.target.tagName,tg:(e.target.closest('[data-select-pack]')||{}).dataset?.selectPack,k:+((e.target.closest('[data-select-pack]')||{}).dataset?.selectPack??-1),sel})},true);return JSON.stringify({moved, sd:!!sd, drag:!!drag})})()`));

await mouse('mouseMoved', target.x, target.y);
await sleep(60);
await mouse('mousePressed', target.x, target.y);
await sleep(60);
await mouse('mouseReleased', target.x, target.y);
console.log('C3 after up  :', await ev(`JSON.stringify({moved, sd:!!sd, drag:!!drag, sel, log:window.__log})`));

await sleep(350); console.log('D t=350ms    :', await ev(REPORT)); await shot('D-t350');
await sleep(500); console.log('E t=850ms    :', await ev(REPORT)); await shot('E-t850');
await sleep(900); console.log('F t=1750ms   :', await ev(REPORT)); await shot('F-t1750');

const before = await ev(`JSON.stringify({sl:Math.round(previews.scrollLeft),sel})`);
await mouse('mouseMoved', 1300, 782);
await sleep(50);
await mouse('mousePressed', 1300, 782);
await sleep(50);
for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', 1300 - i * 15, 782); await sleep(25); }
await mouse('mouseReleased', 1180, 782);
await sleep(300);
const after = await ev(`JSON.stringify({sl:Math.round(previews.scrollLeft),sel,moved})`);
console.log('G drag strip  :', before, '->', after, '=> scroll delta',
  JSON.parse(after).sl - JSON.parse(before).sl, '| selection kept:', JSON.parse(after).sel === JSON.parse(before).sel);
await shot('G-dragged');

console.log(problems.length ? 'PAGE ERRORS:\n' + problems.join('\n') : 'no page errors');
ws.close(); chrome.kill(); process.exit(0);
