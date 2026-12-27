// node studio/render.mjs <shots>.<theme>.<format> [out.mp4] [workers]   — needs playwright + ffmpeg
import { createRequire } from 'node:module';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), web = path.join(here, '../web'), require = createRequire(import.meta.url);
let pw; try { pw = require('../render/node_modules/playwright'); } catch { pw = require('playwright'); }
const [name, outArg, nArg] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(path.join(web, `studio/${name}.json`), 'utf8'));
const out = path.resolve(outArg || path.join(here, `../output/${name}.mp4`)); fs.mkdirSync(path.dirname(out), { recursive: true });
const { width, height } = d.cfg, total = Math.round(d.story.duration * d.fps), N = +(nArg || Math.max(1, os.cpus().length - 1));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(web, path.normalize(decodeURIComponent(q.url.split('?')[0])));
  if (!f.startsWith(web + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wsm-')), t0 = Date.now(); let done = 0;
const launch = () => pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all([...Array(N).keys()].map(async w => {
  const from = Math.floor(total * w / N), to = Math.floor(total * (w + 1) / N);
  const browser = await launch();  // software GL runs on one core per browser, so each worker gets its own
  const page = await browser.newPage({ viewport: { width, height } }); page.on('pageerror', e => { console.error(e.message); process.exit(1); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/studio.html?render=1&c=${name}`);
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  const cdp = await page.context().newCDPSession(page);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', d.fps, '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', path.join(tmp, `${w}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = from; f < to; f++) {
    await page.evaluate(t => window.setTime(t), f / d.fps);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
    if (++done % 150 === 0) console.log(`${done}/${total} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end(); await new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r())); await browser.close();
}));
srv.close();
fs.writeFileSync(path.join(tmp, 'l.txt'), [...Array(N).keys()].map(w => `file '${w}.mp4'`).join('\n'));
// raise the gain into a limiter until the mix measures -14 LUFS; one-pass loudnorm lands about 2 LU low on short clips
const wav = path.join(web, `studio/${name}.wav`); let gain = 0, af;
for (let i = 0; i < 6; i++) {
  af = `volume=${gain.toFixed(2)}dB,alimiter=limit=0.8:attack=2:release=60:level=false`;
  const m = spawnSync('ffmpeg', ['-hide_banner', '-i', wav, '-af', af + ',ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/I:\s+(-?[\d.]+) LUFS/g).at(-1), lufs = +m.match(/-?[\d.]+/)[0];
  if (Math.abs(-14 - lufs) < .3) break; gain += -14 - lufs;
}
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-i', path.join(tmp, 'l.txt'), '-i', wav, '-c:v', 'copy', '-af', af, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true });
const n = +execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', out]).toString().trim().replace(',', '');
if (n !== total) { console.error(`frame count ${n}, expected ${total}`); process.exit(1); }
console.log(`${out} ${n} frames ${((Date.now() - t0) / 1000).toFixed(0)}s`);
