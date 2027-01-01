// Ouvre chaque écran, relève les erreurs JavaScript et prend des captures.
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch();
  const url = 'file://' + path.resolve(__dirname, '..', 'index.html');
  const errors = [];
  for (const [label, opts] of [['desktop', { viewport: { width: 1440, height: 1000 } }], ['mobile', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const ctx = await browser.newContext(Object.assign({ locale: 'fr-FR', timezoneId: 'Europe/Paris' }, opts));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[${label}] ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${label}] console: ${m.text()}`); });
    await page.goto(url);
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    for (const v of ['aujourdhui', 'agenda', 'agenda?vue=jour', 'agenda?vue=mois', 'taches', 'objectifs', 'bienetre', 'freya', 'maison', 'reglages']) {
      await page.goto(url + '#/' + v);
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${OUT}/${label}-${v.replace(/[?=]/g, '_')}.png`, fullPage: label === 'desktop' && v === 'aujourdhui' });
    }
    await ctx.close();
  }
  await browser.close();
  console.log(errors.length ? errors.join('\n') : 'Aucune erreur JavaScript');
})();
