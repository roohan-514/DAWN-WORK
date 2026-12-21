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
const shot = async (name, clip) => {
  const s = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip } : {}));
  if (s.data) fs.writeFileSync(`${OUT}\\${name}.png`, Buffer.from(s.data, 'base64'));
};

await send('Page.navigate', { url: 'http://localhost:3001/?p=1' });
await sleep(4000);
await send('Runtime.evaluate', { expression: `document.fonts?document.fonts.ready:true`, awaitPromise: true });
await sleep(2000);
await send('Runtime.evaluate', { expression: `document.querySelectorAll('.fp').forEach(e=>{e.style.animation='none';e.style.transform='none';e.style.marginTop='0'});document.querySelectorAll('.bw.px').forEach(e=>{e.style.transform='none'})` });
await sleep(600);
await shot('about-after');

const rect = await send('Runtime.evaluate', {
  expression: `(()=>{const r=document.querySelector('img.brand-base').getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y,width:r.width,height:r.height})})()`,
  returnByValue: true
});
const r = JSON.parse(rect.result.value);
const dbg = await send('Runtime.evaluate', {
  expression: `JSON.stringify({sy:window.scrollY, tr:document.getElementById('track').style.transform, bw:getComputedStyle(document.querySelector('.bw.px')).transform, rv:[...document.querySelectorAll('.p.act .rv')].map(e=>getComputedStyle(e).transform)})`,
  returnByValue: true
});
console.log('dbg', dbg.result.value);
console.log('brand-base rect', r);
await shot('about-photo', { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 });

console.log('screenshots written');
console.log(problems.length ? 'PAGE ERRORS:\n' + problems.join('\n') : 'no page errors');
ws.close(); chrome.kill(); process.exit(0);
