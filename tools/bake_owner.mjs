import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const JSON_FILE = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'dawn-content.json');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PROFILE = process.env.BAKE_PROFILE || path.join(ROOT, '.bake-profile');
const PORTS = (process.env.BAKE_PORT ? [process.env.BAKE_PORT] : ['3001', '3000']);

const START = '/*owner-data-start*/';
const END = '/*owner-data-end*/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

function fail(msg) { console.error('\nERROR: ' + msg); process.exit(1); }

/* ---------------------------------------------------------------- server */
async function findPort() {
  for (const p of PORTS) {
    try { const r = await fetch(`http://localhost:${p}/js/owner.js`); if (r.ok) return p; } catch (e) { }
  }
  fail('No server found on ' + PORTS.join('/') +
    '.\nStart it with:\n  node node_modules/serve/build/main.js public -l 3001');
}

/* ---------------------------------------------------------------- chrome */
async function launchChrome(port) {
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--remote-debugging-port=9449', '--window-size=1600,900',
    `--user-data-dir=${PROFILE}`, 'about:blank'
  ], { stdio: 'ignore' });
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch('http://127.0.0.1:9449/json/version'); if (r.ok) return chrome; } catch (e) { }
    await sleep(150);
  }
  chrome.kill();
  fail('Chrome remote-debugging port did not open');
}

function connect(wsUrl) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    let id = 0;
    ws.onopen = () => res({
      ws,
      send: (method, params = {}) => new Promise((r, j) => {
        const i = ++id; pending.set(i, { r, j });
        ws.send(JSON.stringify({ id: i, method, params }));
      })
    });
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) {
        const { r, j } = pending.get(m.id); pending.delete(m.id);
        m.error ? j(new Error(JSON.stringify(m.error))) : r(m.result);
      }
    };
    ws.onerror = e => rej(new Error('websocket error'));
  });
}

/* ---------------------------------------------------------------- js emit */
function jsStr(s) {
  return "'" + String(s == null ? '' : s)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, '\\n') + "'";
}

function rebuildBlock(rawLines, def, cur) {
  const lines = rawLines.slice();
  let iTips = -1, iLife = -1, iIng = -1, iCats = -1, iPs = -1, iPe = -1;
  lines.forEach((l, i) => {
    if (/^\s*(?:let|const)\s+TIPS\s*=/.test(l)) iTips = i;
    else if (/^\s*(?:let|const)\s+LIFE\s*=/.test(l)) iLife = i;
    else if (/^\s*(?:let|const)\s+ING\s*=/.test(l)) iIng = i;
    else if (/^\s*const\s+CATS\s*=/.test(l)) iCats = i;
    else if (/^\s*const\s+P\s*=\s*\[\s*$/.test(l)) iPs = i;
    else if (iPs >= 0 && iPe < 0 && /^\s*\]\s*;\s*$/.test(l)) iPe = i;
  });
  if (iTips < 0 || iLife < 0 || iIng < 0 || iCats < 0 || iPs < 0 || iPe < 0)
    fail('Could not locate TIPS/LIFE/ING/P/CATS inside the owner-data block.');

  const g = cur.products.globals, dg = def.products.globals;
  const items = cur.products.items || [], dItems = def.products.items || [];
  if (JSON.stringify([g, items]) === JSON.stringify([dg, dItems]))
    return { lines, changed: [] };

  const changed = [];
  if (g.TIPS !== dg.TIPS) { lines[iTips] = 'let TIPS=' + jsStr(g.TIPS) + ';'; changed.push('TIPS'); }
  if (g.LIFE !== dg.LIFE) { lines[iLife] = 'let LIFE=' + jsStr(g.LIFE) + ';'; changed.push('LIFE'); }
  if (g.ING !== dg.ING) { lines[iIng] = 'let ING=' + jsStr(g.ING) + ';'; changed.push('ING'); }
  if (JSON.stringify(g.CATS) !== JSON.stringify(dg.CATS)) {
    lines[iCats] = 'const CATS=[' + g.CATS.map(jsStr).join(',') + '];';
    changed.push('CATS');
  }

  const EDIT = ['n', 't', 'c', 'r', 'pk', 'd', 'u', 'g'];
  const norm = v => (v === undefined || v === null ? '' : v);
  let pi = 0, nProd = 0;
  const out = lines.slice(iPs + 1, iPe).map(line => {
    if (/^\s*\/\*/.test(line)) return line;            /* group header comments */
    const it = items[pi], d = dItems[pi], idx = pi; pi++;
    if (it !== undefined && d && EDIT.every(f => norm(it[f]) === norm(d[f]))) return line;
    nProd++;
    if (it === undefined) return line;
    return productLine(it, g, idx < items.length - 1);
  });
  if (nProd) changed.push(nProd + ' product row' + (nProd === 1 ? '' : 's'));
  lines.splice(iPs + 1, iPe - iPs - 1, ...out);
  return { lines, changed };
}

function productLine(it, g, comma) {
  const parts = [];
  parts.push('n:' + jsStr(it.n));
  parts.push('t:' + jsStr(it.t));
  parts.push('c:' + (Number(it.c) || 0));
  parts.push('r:' + jsStr(it.r || ''));
  parts.push('img:' + jsStr(it.img || ''));
  parts.push('pk:' + jsStr(it.pk));
  parts.push('d:' + jsStr(it.d));
  const u = (g.TIPS && typeof it.u === 'string' && it.u.indexOf(g.TIPS) === 0)
    ? 'TIPS+' + jsStr(it.u.slice(g.TIPS.length))
    : jsStr(it.u);
  parts.push('u:' + u);
  if (it.g) parts.push('g:' + jsStr(it.g));
  return '{' + parts.join(',') + '}' + (comma ? ',' : '');
}

/* ---------------------------------------------------------------- main */
async function main() {
  if (!fs.existsSync(JSON_FILE)) fail(
    'Missing ' + JSON_FILE + '\n' +
    'Open http://localhost:PORT/?owner=1  →  Data  →  Export JSON,\n' +
    'then save the file as dawn-content.json in the project root.');

  let json;
  try { json = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8')); }
  catch (e) { fail('Could not parse ' + JSON_FILE + ': ' + e.message); }

  const port = await findPort();
  log('server  : http://localhost:' + port);
  log('content : ' + path.relative(ROOT, JSON_FILE));

  const indexFile = path.join(PUB, 'index.html');
  const mainFile = path.join(PUB, 'js', 'main.js');
  const rawHtml = fs.readFileSync(indexFile, 'utf8');
  const rawJs = fs.readFileSync(mainFile, 'utf8');

  if (rawJs.indexOf(START) < 0 || rawJs.indexOf(END) < 0)
    fail('main.js is missing the ' + START + ' / ' + END + ' markers.');

  const chrome = await launchChrome(port);
  let c;
  try {
    const list = await (await fetch('http://127.0.0.1:9449/json/list')).json();
    const page = list.find(t => t.type === 'page');
    c = await connect(page.webSocketDebuggerUrl);
    await c.send('Runtime.enable');
    await c.send('Page.enable');

    await c.send('Page.navigate', { url: `http://localhost:${port}/?owner=1` });

    const ev = async expression => {
      const r = await c.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };

    let ready = false;
    for (let i = 0; i < 75 && !ready; i++) {
      try { ready = (await ev('typeof window.__OWNER_MERGE')) === 'function'; } catch (e) { }
      if (!ready) await sleep(200);
    }
    if (!ready) fail('owner.js never initialised — is public/js/owner.js served correctly?');

    const defaults = await ev('window.__OWNER_DEFAULTS');
    const merged = await ev('window.__OWNER_MERGE(' + JSON.stringify(json) + ')');

    /* ---- 1. index.html (only when copy actually changed) ---- */
    const copyKeys = Object.keys(merged.copy || {});
    const changedCopy = copyKeys.filter(k => merged.copy[k] !== (defaults.copy || {})[k]);
    if (!changedCopy.length) {
      log('html    : no copy changes — left untouched');
    } else {
      const outHtml = await ev(
        '(function(){' +
        'var raw=' + JSON.stringify(rawHtml) + ';' +
        'var doc=new DOMParser().parseFromString(raw,"text/html");' +
        'window.__OWNER_APPLY_COPY(doc,window.__OWNER_MERGE(' + JSON.stringify(json) + ').copy);' +
        'return doc.documentElement.outerHTML;})()');
      if (typeof outHtml !== 'string' || outHtml.indexOf('<html') !== 0)
        fail('Could not serialise the rewritten document.');
      const nl = rawHtml.endsWith('\n') ? '\n' : '';
      fs.writeFileSync(indexFile, '<!DOCTYPE html>\n' + outHtml + nl, 'utf8');
      log('html    : ' + changedCopy.length + ' field(s) updated');
      changedCopy.forEach(k => log('          · ' + k));
    }

    /* ---- 2. main.js product block ---- */
    const s = rawJs.indexOf(START), e = rawJs.indexOf(END);
    const head = rawJs.slice(0, s + START.length);
    const tail = rawJs.slice(e);
    const inner = rawJs.slice(s + START.length, e);
    /* keep each line's own terminator — main.js mixes CRLF and LF */
    const segs = [];
    const re = /\r?\n/g;
    let m, last = 0;
    while ((m = re.exec(inner)) !== null) {
      segs.push([inner.slice(last, m.index), m[0]]);
      last = m.index + m[0].length;
    }
    segs.push([inner.slice(last), '']);
    if (segs[0][0] !== '' || segs[segs.length - 1][1] !== '')
      fail('Unexpected layout around the owner-data markers.');
    const texts = segs.slice(1, -1).map(x => x[0]);
    const res = rebuildBlock(texts, defaults, merged);
    res.lines.forEach((t, i) => { segs[i + 1][0] = t; });
    const nextJs = head + segs.map(x => x[0] + x[1]).join('') + tail;
    if (nextJs === rawJs) log('main.js : product data unchanged');
    else {
      fs.writeFileSync(mainFile, nextJs, 'utf8');
      log('main.js : ' + (res.changed.length ? res.changed.join(', ') + ' updated' : 'formatting refreshed'));
    }

    log('\nbake complete — reload http://localhost:' + port + ' to see it live.');
  } finally {
    try { c.ws.close(); } catch (err) { }
    try { chrome.kill(); } catch (err) { }
  }
}

main().catch(err => { console.error(err); process.exit(1); });
