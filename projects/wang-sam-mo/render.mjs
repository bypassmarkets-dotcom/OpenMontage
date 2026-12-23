// Frame renderer: node render.mjs <from> <to>   (global frame indices, 24 fps)
import { chromium } from './render/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const FPS = 24, DUR = 281.74;
const from = parseInt(process.argv[2] ?? '0'), to = parseInt(process.argv[3] ?? String(Math.round(DUR * FPS)));
const outDir = process.argv[4] || 'frames'; fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/sysroot/usr/lib/x86_64-linux-gnu:/tmp/sysroot/lib/x86_64-linux-gnu', FONTCONFIG_FILE: '/tmp/fc/fonts.conf' },
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:8765/index.html?render=1&cs=0.5&aa=0', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
const cdp = await page.context().newCDPSession(page);
const t0 = Date.now();
for (let f = from; f < to; f++) {
  const name = `${outDir}/f_${String(f).padStart(5, '0')}.jpg`;
  if (fs.existsSync(name) && fs.statSync(name).size > 5000) continue;
  await page.evaluate(tt => window.setTime(tt), f / FPS);
  const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 85, optimizeForSpeed: true, fromSurface: true });
  fs.writeFileSync(name, Buffer.from(r.data, 'base64'));
  if ((f - from) % 100 === 0) console.log(`[${from}-${to}] frame ${f} el=${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await browser.close();
console.log(`[${from}-${to}] done ${((Date.now() - t0) / 1000).toFixed(0)}s`);
