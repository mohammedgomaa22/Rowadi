import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { preview } from 'astro';

const sizes = [320, 360, 390, 768, 1024, 1440, 1920];
const screenshots = process.env.ROWADI_SCREENSHOTS;
if (screenshots) mkdirSync(screenshots, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  for (const mode of ['production', 'en']) {
    const server = await preview({ server: { host: '127.0.0.1' }, logLevel: 'error' });
    const base = 'http://127.0.0.1:' + server.port + '/';
    const origin = base + (mode === 'en' ? 'en/' : '');
    const rtl = mode === 'production';
    const output = rtl ? 'dist' : 'dist/en';
    const html = readFileSync(output + '/home/index.html', 'utf8');
    const launch = readFileSync(output + '/index.html', 'utf8');
    assert.doesNotMatch(html, /{{t:|data-layout=/);
    assert.doesNotMatch(launch, /home-services|services-animations|hero-scene/);
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const errors = [];
    if (!process.env.ONLINE) await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    page.on('pageerror', error => errors.push(error.message));
    try {
      for (const theme of ['light', 'dark']) {
        await page.addInitScript(value => localStorage.setItem('rowadi-theme', value), theme);
        await page.setViewportSize({ width: 1440, height: 950 });
        await page.goto(origin + 'home/', { waitUntil: 'domcontentloaded' });
        await page.evaluate(theme => {
          localStorage.setItem('rowadi-theme', theme);
          document.documentElement.dataset.theme = theme;
        }, theme);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator('html').getAttribute('dir'), rtl ? 'rtl' : 'ltr');
        assert.equal(await page.locator('#services h2').count(), 1);
        assert.equal(await page.locator('#services h3').count(), 4);
        assert.equal(await page.locator('#services .service-art[aria-hidden="true"] svg').count(), 4);
        assert.equal(await page.locator('#services [role="link"][aria-disabled="true"]:not([href])').count(), 5);

        for (const width of sizes) {
          await page.setViewportSize({ width, height: width < 720 ? 844 : 950 });
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
          const cards = await page.locator('.service-entry').evaluateAll(elements => elements.map(element => {
            const { x, y, width } = element.getBoundingClientRect();
            return { x, y, width };
          }));
          if (width < 720) assert.ok(cards.every((card, i) => !i || card.y > cards[i - 1].y));
          else assert.equal(cards[0].y, cards[1].y);
          if (width >= 1180) {
            assert.ok(cards[0].width > cards[1].width);
            assert.ok(cards[3].width > cards[2].width);
          }
          const link = page.locator('.hero-actions a[href="#services"]');
          await link.focus();
          await page.keyboard.press('Enter');
          assert.ok(page.url().endsWith('#services'));
          await page.locator('.services-jumps a').last().focus();
          await page.keyboard.press('Enter');
          assert.ok(await page.locator('#service-support').evaluate(element => element === document.activeElement));
          if (screenshots && (width === 390 || width === 1440)) {
            await page.evaluate(() => {
              document.activeElement.blur();
              history.replaceState(null, '', location.pathname);
            });
            await page.locator('#services').screenshot({
              path: join(screenshots, mode + '-' + theme + '-' + width + '.png'),
              style: '.studio-header { visibility: hidden }',
            });
          }
        }
        if (screenshots && rtl && theme === 'dark') {
          await page.setViewportSize({ width: 1440, height: 950 });
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
          await page.screenshot({ path: join(screenshots, 'production-home-transition.png'), fullPage: true });
        }
        console.log(mode, theme, '7 sizes, CTA and keyboard section navigation passed');
      }

      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.setViewportSize({ width: 1440, height: 950 });
      await page.goto(origin + 'home/', { waitUntil: 'domcontentloaded' });
      await page.locator('[data-hero-art][data-rendered]').waitFor();
      const website = page.locator('#service-website');
      await website.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => {
        const card = document.querySelector('#service-website');
        return !card.style.opacity && !card.style.transform;
      });
      const before = await website.evaluate(el => ({ width: el.offsetWidth, height: el.offsetHeight }));
      await website.hover();
      await page.waitForFunction(() => parseFloat(document.querySelector('#service-website .art-foreground').style.translate.split(' ').at(-1)) < -4.9);
      assert.deepEqual(await website.evaluate(el => ({ width: el.offsetWidth, height: el.offsetHeight })), before);
      await page.mouse.move(0, 0);
      await page.waitForFunction(() => Math.abs(parseFloat(document.querySelector('#service-website .art-foreground').style.translate.split(' ').at(-1))) < .1);
      await website.focus();
      await page.waitForFunction(() => parseFloat(document.querySelector('#service-website .art-foreground').style.translate.split(' ').at(-1)) < -4.9);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => parseFloat(document.querySelector('#service-website .art-foreground').style.translate.split(' ').at(-1)) === 0);
      assert.deepEqual(errors, []);

      const plain = await browser.newPage({ javaScriptEnabled: false });
      await plain.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
      await plain.goto(origin + 'home/');
      assert.equal(await plain.locator('#services h3:visible').count(), 4);
      await plain.locator('.hero-actions a[href="#services"]').click();
      assert.ok(plain.url().endsWith('#services'));
      await plain.close();
      console.log(mode, 'hero WebGL, interaction, reduced motion and no-JS passed');
    } finally {
      await page.close();
      await server.stop();
    }
  }
} finally {
  await browser.close();
}
