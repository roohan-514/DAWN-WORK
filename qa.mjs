import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'qa');
const URL = 'http://localhost:3001/?p=4';

fs.mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--remote-debugging-port=9444', '--window-size=1600,900',
  '--user-data-dir=C:\\Users\\Dell\\dawn-work\\cprofile2', 'about:blank'
], { stdio: 'ignore' });

async function ready() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch('http://127.0.0.1:9444/json/version'); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('chrome debug port never opened');
}
await ready();
const list = await (await fetch('http://127.0.0.1:9444/json/list')).json();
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
await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const evalJs = async expression => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { ERROR: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
  return r.result?.value;
};
const shot = async name => {
  const s = await send('Page.captureScreenshot', { format: 'png' });
  if (s.data) fs.writeFileSync(`${OUT}\\${name}.png`, Buffer.from(s.data, 'base64'));
  return `${OUT}\\${name}.png`;
};

await send('Page.navigate', { url: URL });
await sleep(3500);
console.log('1 loaded      :', await evalJs(`JSON.stringify({sel,cat:selCat,thumbs:document.querySelectorAll('#previews button').length,open:document.getElementById('detailTools').classList.contains('open')})`));
await shot('01-detail');

await evalJs(`document.getElementById('searchToggle').click()`);
await sleep(700);
console.log('2 opened      :', await evalJs(`JSON.stringify({open:document.getElementById('detailTools').classList.contains('open'),boxW:document.getElementById('searchSlide').getBoundingClientRect().width,expanded:document.getElementById('searchToggle').getAttribute('aria-expanded')})`));
await shot('02-search-open');

await evalJs(`(()=>{const i=document.getElementById('psearch');i.value='seekh';i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
await sleep(500);
console.log('3 filter seekh:', await evalJs(`JSON.stringify({thumbs:document.querySelectorAll('#previews button').length,labels:[...document.querySelectorAll('#previews button')].map(b=>b.getAttribute('aria-label')),cls:[...document.querySelectorAll('#previews button')].map(b=>b.dataset.selectPack+':'+b.className),active:document.activeElement.id})`));
await shot('03-filter-seekh');

await evalJs(`(()=>{const i=document.getElementById('psearch');i.value='samosa';i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
await sleep(500);
console.log('4 filter samosa:', await evalJs(`JSON.stringify({thumbs:document.querySelectorAll('#previews button').length,labels:[...document.querySelectorAll('#previews button')].map(b=>b.getAttribute('aria-label'))})`));
await shot('04-filter-samosa');

await evalJs(`document.querySelector('#previews button[data-select-pack]').click()`);
await sleep(1800);
console.log('5 clicked     :', await evalJs(`JSON.stringify({sel,cat:selCat,name:document.getElementById('pname').textContent,word:document.getElementById('word').textContent,thumbs:document.querySelectorAll('#previews button').length,open:document.getElementById('detailTools').classList.contains('open'),hero:PK[selCat].b.src.split('/').pop()})`));
await shot('05-picked');

await evalJs(`(()=>{const i=document.getElementById('psearch');i.value='zzz';i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
await sleep(400);
console.log('6 no results  :', await evalJs(`JSON.stringify({hits:document.querySelectorAll('#previews button').length,msg:document.querySelector('#previews .no-hits')?.textContent})`));
await shot('06-no-hits');

await evalJs(`document.getElementById('searchToggle').click()`);
await sleep(700);
console.log('7 closed      :', await evalJs(`JSON.stringify({open:document.getElementById('detailTools').classList.contains('open'),thumbs:document.querySelectorAll('#previews button').length,cat:selCat,q:document.getElementById('psearch').value})`));
await shot('07-closed');

await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await sleep(900);
console.log('8 mobile      :', await evalJs(`(()=>{const t=document.getElementById('detailTools').getBoundingClientRect(),p=document.getElementById('previews').getBoundingClientRect();return JSON.stringify({tools:{x:Math.round(t.x),y:Math.round(t.y),w:Math.round(t.width)},previews:{x:Math.round(p.x),y:Math.round(p.y)},gap:Math.round(p.y-t.bottom)})})()`));
await shot('08-mobile');
await evalJs(`document.getElementById('searchToggle').click()`);
await sleep(700);
console.log('9 mobile open :', await evalJs(`(()=>{const t=document.getElementById('detailTools').getBoundingClientRect(),s=document.getElementById('previews').getBoundingClientRect(),b=document.querySelector('#previews button.on'),r=b&&b.getBoundingClientRect();return JSON.stringify({toolsW:Math.round(t.width),box:Math.round(document.getElementById('searchSlide').getBoundingClientRect().width),onVisible:!!r&&r.left>=s.left-1&&r.right<=s.right+1,onLabel:b&&b.getAttribute('aria-label')})})()`));
await shot('09-mobile-open');

if (problems.length) console.log('PAGE ERRORS:\n' + problems.join('\n'));
else console.log('no page errors');
ws.close();
chrome.kill();
process.exit(0);
