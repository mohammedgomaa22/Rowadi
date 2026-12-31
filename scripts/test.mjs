import { chromium } from 'playwright-core';
import { preview } from 'vite';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const failures = [];
try {
  for (const mode of ['production', 'en']) {
    const server = await preview({ mode, preview: { open: false, host: '127.0.0.1', port: 4173 } });
    const page = await browser.newPage();
    const origin = server.resolvedUrls.local[0];
    page.on('pageerror', error => failures.push(error.message));
    if (!process.env.ONLINE) await page.route('**/*', route => route.request().url().startsWith(origin)
      ? route.continue() : route.abort());
    try {
      for (const path of ['', 'home/', '404.html']) {
        await page.goto(origin + path);
        if (process.env.ONLINE) console.log(await page.evaluate(async () => {
          await document.fonts.ready;
          return { aos: !!window.AOS, fonts: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family) };
        }));
        await page.locator('#preloader').waitFor({ state: 'hidden' });
        assert.equal(await page.locator('html').getAttribute('lang'), mode === 'en' ? 'en' : 'ar');
        for (const [width, height] of [[320,568],[375,812],[430,932],[768,1024],[900,700],[1024,768],[1440,900]]) {
          await page.setViewportSize({ width, height });
          if (path && width < (path === 'home/' ? 1100 : 900)) {
            const toggle = page.locator('[data-nav-toggle]');
            await toggle.click();
            assert.ok(await page.locator('#mobile-nav').isVisible());
            if (path === 'home/') await page.locator('.studio-close').click();
            else await toggle.click();
          }
          const clipped = await page.evaluate(() => {
            const nodes = document.querySelectorAll('main, main *, header *, footer *');
            return [...nodes].filter(el => {
              const r = el.getBoundingClientRect();
              return r.width && (r.left < -1 || r.right > innerWidth + 1);
            }).map(el => el.className);
          });
          if (clipped.length) failures.push([mode, path, width, clipped]);
          if (path) {
            const insideDrawer = path === 'home/' && width < 1100;
            if (insideDrawer) await page.locator('[data-nav-toggle]').click();
            const before = await page.locator('html').getAttribute('data-theme');
            await page.locator('[data-theme-toggle]').click();
            assert.notEqual(await page.locator('html').getAttribute('data-theme'), before);
            if (insideDrawer) await page.locator('.studio-close').click();
          }
        }
        console.log(mode, path || '/', '7 sizes checked');
      }
      const plain = await browser.newPage({ javaScriptEnabled: false });
      await plain.route('**/*', route => route.request().url().startsWith(origin)
        ? route.continue() : route.abort());
      for (const path of ['', 'home/']) {
        await plain.goto(origin + path);
        assert.ok(await plain.locator('#preloader').isHidden());
        assert.ok(await plain.locator('h1').isVisible());
      }
      await plain.close();
    } finally {
      await page.close();
      await server.close();
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
