// Checks the website at desktop and phone size. Usage: node site-check.mjs <url> <out dir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [url, out] = [process.argv[2], process.argv[3]];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
async function check(name, options) {
  const page = await browser.newPage(options);
  const bad = [];
  page.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
  page.on('pageerror', (e) => bad.push(e.message));
  page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${out}/${name}-top.png` });
  const hero = await page.evaluate(() => { const v = document.querySelector('video'); return { playing: !v.paused, at: v.currentTime, src: v.currentSrc.split('/').pop(), length: v.duration, fold: v.getBoundingClientRect().top < innerHeight }; });
  await page.locator('#demo').getByRole('button', { name: /Space Lens/ }).click();
  await page.waitForTimeout(2500);
  const seek = await page.evaluate(() => document.querySelectorAll('video')[1].currentTime);
  await page.getByRole('button', { name: 'Download for Windows' }).first().click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}-dialog.png` });
  await page.getByRole('button', { name: 'Close' }).click();
  for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 600) { await page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y); await page.waitForTimeout(60); }
  // Lazy pictures get up to 15 seconds each to arrive.
  for (const img of await page.locator('img').all()) { await img.scrollIntoViewIfNeeded(); await img.evaluate((i) => i.complete || new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 15000); })); }
  const broken = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: `${out}/${name}-full.png`, fullPage: true });
  console.log(name, JSON.stringify({ hero, seek, broken, wide, bad }));
}
await Promise.all([
  check('desktop', { viewport: { width: 1440, height: 900 } }),
  check('phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }),
]);
await browser.close();
