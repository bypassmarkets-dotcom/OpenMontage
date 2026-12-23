// Preview stills: node shot.mjs 3 27 45 ...
import { chromium } from './render/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const times = process.argv.slice(2).map(Number);
const browser = await chromium.launch({ env: { ...process.env, LD_LIBRARY_PATH: '/tmp/sysroot/usr/lib/x86_64-linux-gnu:/tmp/sysroot/lib/x86_64-linux-gnu', FONTCONFIG_FILE: '/tmp/fc/fonts.conf' }, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('console', m => console.log('[console]', m.type(), m.text()));
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:8765/index.html?render=1', { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
fs.mkdirSync('previews', { recursive: true });
for (const t of times) {
  const t0 = Date.now();
  await page.evaluate(tt => window.setTime(tt), t);
  await page.screenshot({ path: `previews/t_${String(t).replace('.', '_')}.jpg`, type: 'jpeg', quality: 88 });
  console.log('shot', t, (Date.now() - t0) + 'ms');
}
await browser.close();
