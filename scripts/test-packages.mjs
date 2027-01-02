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
      const plain = theme === 'plain';
      const page = await browser.newPage({ reducedMotion: 'reduce', javaScriptEnabled: !plain, hasTouch: true });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => {
        if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) errors.push(m.text());
      });
      await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      await page.addInitScript(t => localStorage.setItem('rowadi-theme', t), theme);
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      if (!plain) assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
      const section = page.locator('#services + #packages');
      const panels = section.locator('article'), links = section.locator('nav a');
      const records = content.getPackages(locale);
      assert.equal(await links.count(), 4);
      assert.equal(await panels.locator('.story:visible').count(), 4);
      assert.deepEqual(await panels.evaluateAll(nodes => nodes.map(a => a.id)), records.map(p => p.id));
      const actions = await section.locator('.action').evaluateAll(nodes => nodes.map(a => a.href));
      assert.deepEqual(actions, Array(6).fill(content.getSiteSettings(locale).contact.whatsapp));
      const active = async i => {
        await page.waitForFunction(n => document.querySelectorAll('#packages nav a')[n].hasAttribute('aria-current'), i, {timeout:5000});
        assert.equal(await section.locator('[aria-current]').count(), 1);
        assert.equal(await section.locator('.layer[data-current=yes]').count(), 1);
        assert.equal(await section.locator('.stage').evaluate(s => s.style.getPropertyValue('--progress')), (i+1)*25+'%');
        assert.ok(await section.evaluate((s, n) => {
          const canvas = s.querySelector('.canvas');
          if (!canvas.offsetWidth) return s.querySelectorAll('.plate')[n].offsetHeight > 0;
          return [...canvas.children].some(layer => Number(getComputedStyle(layer).opacity) > 0);
        }, i));
      };
      for (const reducedMotion of plain ? ['reduce'] : ['reduce','no-preference']) {
        await page.emulateMedia({ reducedMotion });
        for (const width of [320,390,768,900,1024,1440]) {
          await page.setViewportSize({width,height:900});
          const height = await section.evaluate(s => s.offsetHeight);
          for (const i of [0,2,3,1]) {
            await panels.nth(i).evaluate(el => el.scrollIntoView({behavior:'instant'}));
            if (!plain) await active(i);
          }
          assert.equal(await section.evaluate(s => s.offsetHeight), height);
          assert.ok(await section.evaluate(s => s.scrollWidth <= s.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth));
          if (process.env.ROWADI_SCREENSHOTS && [390,1440].includes(width) && !plain) {
            await page.screenshot({path:process.env.ROWADI_SCREENSHOTS + '/offer-' + locale + theme + width + '.png'});
          }
        }
      }
      if (!plain) {
        await page.mouse.move(650,400);
        await page.mouse.wheel(0, 220);
        await page.waitForFunction(() => document.querySelector('#packages article:nth-child(2)').getBoundingClientRect().top < 0);
        await active(1);
        await page.mouse.wheel(0,-220);
        await active(1);
      }
      await links.nth(2).focus();
      await page.keyboard.press('Enter');
      await page.waitForURL(url + '#'+records[2].id);
      const settled = i => page.waitForFunction(index => {
          const article = document.querySelectorAll('#packages article')[index];
          return Math.abs(article.getBoundingClientRect().top - parseFloat(getComputedStyle(article).scrollMarginTop)) < 2;
      }, i, { timeout: 5000 });
      if (!plain) {
        await settled(2);
        await active(2);
      }
      await links.first().tap();
      await page.waitForURL(url + '#'+records[0].id);
      if (!plain) {
        await settled(0);
        await active(0);
        await page.goBack();
        await settled(2);
        await active(2);
        await page.goForward();
        await settled(0);
        await active(0);
        await page.evaluate(() => {
          window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
          window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
        });
        await panels.last().evaluate(el => el.scrollIntoView({behavior:'instant'}));
        await active(3);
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
