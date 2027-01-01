import { chromium } from 'playwright-core';
import { preview } from 'astro';
import { officialOrigin } from '../src/lib/seo/routes.mjs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const failures = [];
try {
  for (const mode of ['production', 'en']) {
    const server = await preview({ server: { host: '127.0.0.1' }, logLevel: 'error' });
    const page = await browser.newPage();
    const base = 'http://127.0.0.1:' + server.port + '/';
    const origin = base + (mode === 'en' ? 'en/' : '');
    page.on('pageerror', error => failures.push(error.message));
    if (!process.env.ONLINE) await page.route('**/*', route => route.request().url().startsWith(base)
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
        assert.deepEqual(await page.locator('link[rel="canonical"]').evaluateAll(nodes => nodes.map(n => n.href)),
          path === '404.html' ? [] : [officialOrigin + new URL(origin + path).pathname]);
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
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(origin + '404.html');
      const menuButton = page.locator('[data-nav-toggle]');
      const mobileNav = page.locator('[data-nav-mobile]');
      const openLabel = await menuButton.getAttribute('aria-label');
      await menuButton.focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      assert.ok(await mobileNav.locator('a').evaluate(el => el === document.activeElement));
      await page.keyboard.press('Escape');
      assert.ok(await menuButton.evaluate(el => el === document.activeElement));
      assert.equal(await menuButton.getAttribute('aria-expanded'), 'false');
      assert.equal(await menuButton.getAttribute('aria-label'), openLabel);
      assert.ok(await mobileNav.isHidden());
      await menuButton.click();
      assert.ok(await mobileNav.isVisible());
      await page.setViewportSize({ width: 900, height: 844 });
      await page.waitForFunction(() => document.querySelector('[data-nav-toggle]').getAttribute('aria-expanded') === 'false');
      await page.setViewportSize({ width: 899, height: 844 });
      assert.ok(await mobileNav.isHidden());
      assert.equal(await menuButton.getAttribute('aria-label'), openLabel);
      await page.evaluate(() => localStorage.removeItem('rowadi-theme'));
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(origin + 'home/');
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
        for (const theme of ['dark', 'light']) {
          if (width < 1100) await page.locator('[data-nav-toggle]').click();
          await page.locator('[data-theme-toggle]').click();
          const language = page.locator('a.studio-control');
          const target = new URL(await language.getAttribute('href'), base).href;
          assert.notEqual(page.url(), target);
          await language.click();
          await page.waitForURL(target);
          await page.reload();
          assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
          assert.equal(await page.locator('html').getAttribute('lang'), target.endsWith('/en/home/') ? 'en' : 'ar');
          assert.equal(await page.locator('link[rel="canonical"]').count() <= 1, true);
        }
      }
      const plain = await browser.newPage({ javaScriptEnabled: false });
      await plain.route('**/*', route => route.request().url().startsWith(base)
        ? route.continue() : route.abort());
      for (const path of ['', 'home/', '404.html']) {
        await plain.goto(origin + path);
        assert.ok(await plain.locator('#preloader').isHidden());
        assert.ok(await plain.locator('h1').isVisible());
      }
      await plain.close();
    } finally {
      await page.close();
      await server.stop();
    }
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
