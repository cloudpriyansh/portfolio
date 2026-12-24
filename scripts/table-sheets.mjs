/**
 * Photographs the home page's sections for the drafting table at its end (components/enhance/table.ts):
 *   public/table/<sheet>-<light|dark>-<600|1200>.webp
 * Each picture is taken where the table's own link lands, with the header hidden, so opening a sheet meets the page.
 * Run it against a running site after a section changes its look:
 *
 *   npm run sheets                                  # http://localhost:3000
 *   npm run sheets -- http://localhost:4000 stack   # another address, one sheet
 *
 * Uses the installed Chrome (CHROME_PATH), nothing is downloaded.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const site = args.find(arg => arg.startsWith('http')) ?? 'http://localhost:3000';
const only = args.filter(arg => !arg.startsWith('http'));
const PORT = 9777, OUT = 'public/table', wait = ms => new Promise(resolve => setTimeout(resolve, ms));

mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(path.join(tmpdir(), 'table-sheets-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
try {
  let target;
  for (let i = 0; i < 100 && !target; i++) { await wait(200); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(item => item.type === 'page'); } catch {} }
  if (!target) throw new Error('Chrome did not start');
  const socket = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map();
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let id = 0;
  socket.addEventListener('message', ({ data }) => { const message = JSON.parse(data); waiting.get(message.id)?.(message.result); waiting.delete(message.id); });
  const send = (method, params = {}) => new Promise(resolve => { waiting.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });
  const run = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const theme of ['light', 'dark']) {
    const script = await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('portfolio-theme','${theme}')` });
    await send('Page.navigate', { url: site });
    await wait(3000);
    // A first movement starts the page's late effects; then let the hero finish drawing.
    for (let i = 0; i < 40 && !(await run(`!!document.querySelector('[data-table]')`)); i++) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700, y: 880 - i % 2 });
      await wait(500);
    }
    await wait(4000);
    await run(`document.documentElement.dataset.rendered='all'`);
    await wait(500);
    const sheets = await run(`[...document.querySelectorAll('[data-table] a[data-sheet]')].map(link=>link.dataset.sheet).filter(name=>name!=='contact')`);
    if (!sheets?.length) throw new Error(`No drafting table on ${site}: is the page running, with motion on?`);
    for (const name of sheets.filter(sheet => !only.length || only.includes(sheet))) {
      const at = await run(`new Promise(done=>{addEventListener('portfolio:sheet-top',event=>done(event.detail),{once:true});dispatchEvent(new CustomEvent('portfolio:sheet-where',{detail:'${name}'}))})`);
      // Down in steps, as a reader would arrive, so every entrance on the way has played.
      for (let y = Math.max(0, at - 1800); y < at; y += 300) { await run(`scrollTo({top:${y},behavior:'instant'})`); await wait(90); }
      await run(`scrollTo({top:${at},behavior:'instant'})`);
      await wait(1800);
      await run(`document.querySelectorAll('.site-header,.ink-pen,nextjs-portal,[data-dock]').forEach(item=>item.style.visibility='hidden')`);
      await wait(120);
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await run(`document.querySelectorAll('.site-header,.ink-pen,nextjs-portal,[data-dock]').forEach(item=>item.style.visibility='')`);
      for (const width of [600, 1200]) {
        const { size } = await sharp(Buffer.from(data, 'base64')).resize({ width }).webp({ quality: width > 600 ? 74 : 78, effort: 6 }).toFile(`${OUT}/${name}-${theme}-${width}.webp`);
        console.log(`${name} ${theme} ${width}: ${(size / 1024).toFixed(1)} KiB`);
      }
    }
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
  }
  socket.close();
} finally {
  chrome.kill();
  await wait(500);
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
}
