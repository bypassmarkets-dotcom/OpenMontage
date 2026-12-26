// node sheet/render_sheet.js  -> out/design-sheet.png and .pdf (needs playwright and the stills in out/)
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2400, height: 1000 } });
  await p.goto('file://' + path.join(__dirname, 'sheet.html')); await p.evaluate(() => document.fonts.ready);
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  await p.screenshot({ path: path.join(__dirname, '../out/design-sheet.png'), fullPage: true });
  await p.pdf({ path: path.join(__dirname, '../out/design-sheet.pdf'), width: '2400px', height: h + 'px', printBackground: true });
  await b.close(); console.log('height', h);
})();
