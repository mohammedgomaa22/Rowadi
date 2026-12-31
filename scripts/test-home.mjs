import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { preview } from 'astro';

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const shots = process.env.ROWADI_SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });

try {
  for (const mode of ['production', 'en']) {
    const server = await preview({ server: { host: '127.0.0.1' }, logLevel: 'error' });
    const base = 'http://127.0.0.1:' + server.port + '/';
    const origin = base + (mode === 'en' ? 'en/' : '');
    const page = await browser.newPage();
    const errors = [];
    if (!process.env.ONLINE) await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    page.on('pageerror', error => errors.push(error.message));
    try {
      const rtl = mode === 'production';
      const output = rtl ? 'dist' : 'dist/en';
      const html = readFileSync(output + '/home/index.html', 'utf8');
      assert.doesNotMatch(html, /{{t:|data-layout=/);
      if (!rtl) assert.equal(html.match(/<nav id="studio-nav"[\s\S]*?<\/nav>/)?.[0].match(/Web Hosting/g).length, 1);

      for (const theme of ['light', 'dark']) {
        for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
          await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
          await page.evaluate(theme => localStorage.setItem('rowadi-theme', theme), theme).catch(() => {});
          await page.goto(origin + 'home/', { waitUntil: 'domcontentloaded' });
          assert.equal(await page.locator('html').getAttribute('dir'), rtl ? 'rtl' : 'ltr');
          assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
          await page.evaluate(() => document.fonts.ready);
          assert.ok(await page.locator('h1').isVisible());
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          const mobile = width < 1100;
          if (mobile) {
            await page.locator('.studio-menu').click();
            assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).overflow), 'hidden');
          }
          const summary = page.locator('.studio-dropdown summary').first();
          await summary.focus();
          await page.keyboard.press('Enter');
          await page.waitForFunction(() => document.querySelector('summary').getAttribute('aria-expanded') === 'true');
          await page.keyboard.press('Escape');
          assert.ok(await summary.evaluate(el => el === document.activeElement && !el.parentElement.open));
          if (mobile) {
            await page.keyboard.press('Escape');
            await page.waitForFunction(() => document.activeElement.matches('.studio-menu'));
          } else {
            await summary.click();
            await page.locator('.hero-eyebrow').click();
            assert.ok(await summary.evaluate(el => !el.parentElement.open));
          }
          if (width === 390 || width === 1440) {
            const art = page.locator('[data-hero-art]');
            await art.scrollIntoViewIfNeeded();
            await art.locator('canvas').waitFor();
            await page.waitForFunction(() => document.querySelector('[data-hero-art]').hasAttribute('data-rendered'));
            if (width === 1440) await art.hover();
            if (shots) await page.screenshot({ path: join(shots, mode + '-' + theme + '-' + width + '.png'), fullPage: true });
          }
        }
      }

      await page.setViewportSize({ width: 390, height: 510 });
      await page.evaluate(() => window.scrollTo({ top: 310, behavior: 'instant' }));
      const trigger = page.locator('.studio-menu');
      const drawer = page.locator('#mobile-nav');
      await trigger.evaluate(el => {
        el.addEventListener('click', () => { el.dataset.scrollBeforeTest = String(window.scrollY); }, { once: true, capture: true });
      });
      await trigger.click();
      const previousScroll = Number(await trigger.getAttribute('data-scroll-before-test'));
      assert.ok(await page.locator('.studio-close').evaluate(el => el === document.activeElement));
      const modalTheme = page.locator('#mobile-nav [data-theme-toggle]');
      const previousTheme = await page.locator('html').getAttribute('data-theme');
      await modalTheme.click();
      assert.notEqual(await page.locator('html').getAttribute('data-theme'), previousTheme);
      await modalTheme.click();
      await modalTheme.focus();
      await page.keyboard.press('Tab');
      assert.ok(await page.locator('.studio-drawer__top a').evaluate(el => el === document.activeElement));
      await page.keyboard.press('Shift+Tab');
      assert.ok(await page.locator('#mobile-nav [data-theme-toggle]').evaluate(el => el === document.activeElement));
      for (const summary of await drawer.locator('summary').all()) {
        await summary.click();
        await page.waitForFunction(el => el.getAttribute('aria-expanded') === 'true', await summary.elementHandle());
      }
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await drawer.waitFor({ state: 'hidden' });
      assert.equal(await page.evaluate(() => window.scrollY), previousScroll);
      for (let i = 0; i < 3; i++) {
        await trigger.click();
        await page.locator('.studio-close').evaluate(el => { el.click(); el.click(); });
        await drawer.waitFor({ state: 'hidden' });
      }
      await trigger.click();
      await page.setViewportSize({ width: 844, height: 390 });
      assert.ok(await drawer.isVisible());
      await page.setViewportSize({ width: 1440, height: 1000 });
      await drawer.waitFor({ state: 'hidden' });
      assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
      await page.locator('[data-theme-toggle]').click();
      await page.reload({ waitUntil: 'domcontentloaded' });
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
      await page.locator('canvas').waitFor();
      await page.evaluate(() => document.querySelector('canvas').dispatchEvent(new Event('webglcontextlost')));
      assert.equal(await page.locator('canvas').count(), 0);
      assert.ok(await page.locator('.hero-fallback').isVisible());
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await page.locator('canvas').count(), 0);
      assert.ok(await page.locator('.hero-fallback').isVisible());

      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.route('**/*hero-scene*.js', route => route.abort());
      await page.reload({ waitUntil: 'networkidle' });
      assert.ok(await page.locator('.hero-fallback').isVisible());
      assert.deepEqual(errors, []);
      const footer = page.locator('[data-site-footer]');
      assert.equal(await footer.locator('.footer-nav-grid > .footer-column').count(), 3);
      assert.equal(await footer.locator('.footer-social').count(), 0);
      assert.equal(await footer.locator('a[href^="tel:"]').getAttribute('href'), 'tel:+201026053956');
      assert.equal(await footer.locator('.footer-cta__link').getAttribute('href'), 'https://wa.me/201026053956');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await footer.locator('[data-back-to-top]').focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => window.scrollY), 0);

      const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
      await plain.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
      await plain.goto(origin + 'home/');
      assert.ok(await plain.locator('h1').isVisible());
      await plain.locator('.studio-dropdown summary').first().click();
      await plain.locator('.studio-dropdown li').first().waitFor({ state: 'visible' });
      await plain.close();
      console.log(mode, '16 viewport/theme combinations, keyboard, theme persistence, fallback and no JS passed');
    } finally {
      await page.close();
      await server.stop();
    }
  }
} finally {
  await browser.close();
}
