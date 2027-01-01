import assert from 'node:assert/strict';
import { preview } from 'astro';
import { chromium } from 'playwright-core';
import { createContentProvider } from '../src/lib/content/provider.mjs';

const content = await createContentProvider();
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const server = await preview({ server: { host: '127.0.0.1' }, logLevel: 'error' });
const base = 'http://127.0.0.1:' + server.port + '/';
try {
  for (const locale of ['ar','en']) {
    const url = base + (locale === 'en' ? 'en/' : '') + 'home/';
    for (const theme of ['light','dark','plain']) {
      const page = await browser.newPage({ reducedMotion: 'reduce', javaScriptEnabled: theme !== 'plain' });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      await page.addInitScript(t => localStorage.setItem('rowadi-theme', t), theme);
      await page.goto(url);
      if (theme !== 'plain') assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
      const section = page.locator('#services + #packages');
      assert.equal(await section.locator('summary').count(), 4);
      const links = await section.locator('a').evaluateAll(nodes => nodes.map(a => a.href));
      assert.deepEqual(links, Array(5).fill(content.getSiteSettings(locale).contact.whatsapp));
      for (const width of [320,390,768,900,1440]) {
        await page.setViewportSize({width,height:900});
        if (width === 320) {
          for (const summary of (await section.locator('summary').all()).slice(1)) {
            await summary.focus();
            await page.keyboard.press('Enter');
          }
          assert.equal(await section.locator('details[open]').count(), 4);
        }
        assert.ok(await section.evaluate(s => s.scrollWidth <= s.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth));
        if (process.env.ROWADI_SCREENSHOTS && [390,1440].includes(width) && theme !== 'plain') {
          await page.locator('#packages details').first().screenshot({path:process.env.ROWADI_SCREENSHOTS + '/offer-' + locale + theme + width + '.png'});
        }
      }
      assert.deepEqual(errors, []);
      await page.close();
      console.log(locale, theme, 'packages passed');
    }
  }
} finally {
  await server.stop();
  await browser.close();
}
