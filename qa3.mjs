import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'qa');
fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=9446', '--window-size=1600,900',
  '--user-data-dir=C:\\Users\\Dell\\dawn-work\\cprofile4', 'about:blank'
], { stdio: 'ignore' });

async function ready() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch('http://127.0.0.1:9446/json/version'); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('no debug port');
}
await ready();
const list = await (await fetch('http://127.0.0.1:9446/json/list')).json();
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

await send('Page.navigate', { url: 'http://localhost:3001/' });
await sleep(3000);

// --- 1. frame cadence on home: must advance ~1 frame / 100ms and wrap 0..119
const samples = [];
for (let i = 0; i < 12; i++) { samples.push(await ev('fr')); await sleep(200); }
console.log('1 home cadence:', JSON.stringify(samples), '| delta range',
  Math.min(...samples.slice(1).map((v, i) => v - samples[i])),
  '..', Math.max(...samples.slice(1).map((v, i) => v - samples[i])),
  '| all in 0..119:', samples.every(v => v >= 0 && v <= 119));
await shot('H-home');

// --- 2. wrap across the 120-frame boundary must go 119 -> 0 (old code pinned 108..119)
await ev('hp=11900');
await sleep(60);
const wrapA = await ev('fr');
await sleep(320);
const wrapB = await ev('fr');
console.log('2 wrap 119->  :', { wrapA, wrapB }, '=> clean wrap:', wrapA === 119 && wrapB < 3);

// --- 3. jumping far ahead (simulates time passing while away) must still land in 0..119
await ev('hp=257300');
await sleep(60);
const far = await ev('fr');
console.log('3 long-run    :', { far }, '=> in 0..119:', far >= 0 && far <= 119);

// --- 4. playhead must PAUSE while another panel is shown, then RESUME
await ev('hp=5000;go(3)');
await sleep(1400);
const away = await ev('JSON.stringify({hp:Math.round(hp),fr,pos:+(off(cur)/W).toFixed(2)})');
await sleep(600);
const away2 = await ev('JSON.stringify({hp:Math.round(hp),fr})');
console.log('4 while away  :', away, '| +600ms ->', away2,
  '| paused:', JSON.parse(away).hp === JSON.parse(away2).hp);

await ev('go(0)');
await sleep(1400);
const back = await ev('JSON.stringify({hp:Math.round(hp),fr,pos:+(off(cur)/W).toFixed(2)})');
await sleep(700);
const back2 = await ev('JSON.stringify({hp:Math.round(hp),fr})');
console.log('5 back on home:', back, '| +700ms ->', back2,
  '| resumed:', JSON.parse(back2).hp > JSON.parse(back).hp);

await shot('I-home-back');

console.log(problems.length ? 'PAGE ERRORS:\n' + problems.join('\n') : 'no page errors');
ws.close(); chrome.kill(); process.exit(0);
