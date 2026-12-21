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
  '--user-data-dir=C:\\Users\\Dell\\dawn-work\\cprofile5', 'about:blank'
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

/* ============================================================ A · opening frame reel */
console.log('=== A opening-frame reel ===');
await go('http://localhost:3001/?p=0');

let o = JSON.parse(await ev(`(async()=>{
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const v=document.getElementById('homeClip');
  for(let i=0;i<80&&(!v||v.readyState<2||!v.videoWidth);i++)await wait(150);
  await wait(1200);
  const c=document.querySelector('#blobRed canvas'),c2=document.querySelector('#blobCream canvas');
  const d=c.getContext('2d').getImageData(200,200,400,400).data;let n=0,s=0,s2=0;
  for(let i=0;i<d.length;i+=4){const y=.299*d[i]+.587*d[i+1]+.114*d[i+2];n++;s+=y;s2+=y*y}
  const m=s/n,sd=Math.sqrt(Math.max(0,s2/n-m*m));
  const a=c.toDataURL(),a2=c2.toDataURL(),t0=v.currentTime;
  await wait(700);
  const t1=v.currentTime;
  return JSON.stringify({src:v.getAttribute('src'),w:v.videoWidth,h:v.videoHeight,
    dur:Math.round(v.duration*10)/10,paused:v.paused,loop:v.loop,muted:v.muted,
    inBlob:v.parentElement&&v.parentElement.id,canvas:[c.width,c.height],canvas2:[c2.width,c2.height],
    drawn:a.length>20000&&sd>4,sd:Math.round(sd),sameLayers:a===a2,moving:a!==c.toDataURL(),
    advanced:+(t1-t0).toFixed(2),poster:[HP.naturalWidth,HP.naturalHeight]});
})()`));
check('hero reel video loads (home-clips.mp4)', /^assets\/video\/home-clips\.mp4\?v=/.test(o.src || ''), o.src);
check('hero reel is 1460x1080', o.w === 1460 && o.h === 1080, `${o.w}x${o.h}`);
check('hero reel is ~33 s, muted and looping', o.dur >= 30 && o.dur <= 36 && o.loop === true && o.muted === true, `dur=${o.dur} loop=${o.loop} muted=${o.muted}`);
check('video sits inside the red blob', o.inBlob === 'blobRed', o.inBlob);
check('both blobs use 1200x888 canvases', o.canvas.join('x') === '1200x888' && o.canvas2.join('x') === '1200x888', o.canvas.join('x') + ' / ' + o.canvas2.join('x'));
check('hero reel is actually drawn into the blob', o.drawn === true, `sd=${o.sd}`);
check('red and cream layers show the same frame', o.sameLayers === true);
check('hero reel plays and advances', o.paused === false && o.advanced > 0.3, `paused=${o.paused} +${o.advanced}s`);
check('poster image loads', o.poster[0] === 1095 && o.poster[1] === 810, o.poster.join('x'));

/* the reel must pause when the home panel is off screen and resume when back */
const away = JSON.parse(await ev(`(async()=>{
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const v=document.getElementById('homeClip');
  tg=3*W; await wait(1600);
  const pAway=v.paused,tAway=v.currentTime;
  tg=0; await wait(1600);
  return JSON.stringify({pAway,pBack:v.paused,resumed:v.currentTime>tAway});
})()`));
check('hero reel pauses when home is off screen', away.pAway === true);
check('hero reel resumes when home is back', away.pBack === false && away.resumed === true, JSON.stringify(away));

/* ============================================================ B · customer engagement */
console.log('\n=== B customer engagement ===');
await go('http://localhost:3001/?p=5');

o = JSON.parse(await ev(`(()=>{
  const cards=[...document.querySelectorAll('#engCards .eg')];
  const per=cards.map(c=>c.querySelectorAll('video').length);
  const srcs=cards.map(c=>[...c.querySelectorAll('video')].map(v=>v.getAttribute('src')));
  const on=cards.map(c=>{const v=c.querySelector('video.on');return v?v.getAttribute('src'):null});
  const uniq=a=>[...new Set(a)];
  return JSON.stringify({cards:cards.length,per,srcs,on,
    unique:uniq(srcs.flat()).length, onDistinct:uniq(on).length,
    bad:srcs.flat().filter(s=>!/eng-[1-4]\\.mp4\\?v=media-1$/.test(s)).length})})()`));

check('3 engagement cards', o.cards === 3, `cards=${o.cards}`);
check('each card rotates 2 videos', o.per.join(',') === '2,2,2', o.per.join(','));
check('all 4 new videos are used', o.unique === 4, `unique=${o.unique}`);
check('every video src is a new eng-1..4 file', o.bad === 0, `bad=${o.bad}`);
check('exactly one video visible per card', o.on.every(Boolean), JSON.stringify(o.on));
check('no two cards show the same clip at step 0', o.onDistinct === 3, JSON.stringify(o.on));

/* the step-1 assignment must also be collision-free */
const step1 = JSON.parse(await ev(`(()=>{
  const cards=[...document.querySelectorAll('#engCards .eg')];
  const s=cards.map(c=>{const v=[...c.querySelectorAll('video')];return v[1]&&v[1].getAttribute('src')});
  return JSON.stringify({s, d:[...new Set(s)].length})})()`));
check('no two cards show the same clip at step 1', step1.d === 3 && step1.s.every(Boolean), JSON.stringify(step1.s));

/* every referenced clip must actually be served */
const served = JSON.parse(await ev(`(async()=>{
  const srcs=[...new Set([...document.querySelectorAll('#engCards video')].map(v=>v.src))];
  const out=[];
  for(const s of srcs){ try{ const r=await fetch(s,{method:'HEAD'}); out.push([s.split('/').pop(),r.status]) }
    catch(e){ out.push([s,'ERR']) } }
  return JSON.stringify(out)})()`));
check('all engagement clips return 200', served.every(x => x[1] === 200), JSON.stringify(served));

/* the end panel loop must still be there */
o = JSON.parse(await ev(`(()=>{const v=document.querySelector('#end video');
  return JSON.stringify({src:v&&v.getAttribute('src'), err:v&&v.error?v.error.code:0})})()`));
check('end-loop video untouched', o.src === 'assets/video/end-loop.mp4' && o.err === 0, JSON.stringify(o));

console.log('\n' + results.length + ' checks, ' + results.filter(r => r.startsWith('FAIL')).length + ' failed');
console.log(problems.length ? 'PAGE ERRORS:\n' + problems.join('\n') : 'no page errors');
ws.close(); chrome.kill();
process.exit(results.some(r => r.startsWith('FAIL')) || problems.length ? 1 : 0);
