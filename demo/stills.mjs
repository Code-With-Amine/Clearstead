// Pictures for the website, taken from the real interface with sample data.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const media = resolve('../website/public/media');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1050, height: 700 }, deviceScaleFactor: 1.6, colorScheme: 'light' });
await page.goto('http://localhost:1420');
await page.evaluate(() => document.fonts.ready);
const save = async (name) => {
  await page.mouse.move(0, 0);
  await page.waitForTimeout(700);
  const png = await page.screenshot();
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'png_pipe', '-i', '-', '-c:v', 'libwebp', '-quality', '86', `${media}/${name}.webp`], { input: png });
  if (r.status !== 0) throw new Error(String(r.stderr));
};
const nav = (name) => page.locator('nav').getByRole('button', { name, exact: true }).click();
await page.locator('footer').getByRole('button', { name: 'Scan' }).click();
await page.locator('footer').getByRole('button', { name: 'Clean' }).waitFor();
await save('smart');
await nav('Applications'); await save('leftovers');
await page.getByRole('tab', { name: 'Unused apps' }).click(); await save('unused');
await nav('My Clutter'); await page.getByRole('checkbox').first().check(); await save('duplicates');
await nav('Space Lens'); await save('lens');
await nav('Maintenance & Recovery'); await page.getByRole('switch').check({ force: true }); await save('startup');

// Link preview picture and phone icon.
const art = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await art.goto('http://localhost:1420');
await art.evaluate(() => document.fonts.ready);
await art.evaluate(() => {
  document.body.innerHTML = `<div class="atmosphere" style="height:630px;display:grid;place-content:center;justify-items:center;text-align:center">
    <div id="mark" style="width:128px;height:128px"></div><p style="font-size:84px;font-weight:500;line-height:1.2;margin-top:28px">Clearstead</p>
    <p style="font-size:34px;color:var(--soft)">The Windows cleaner that shows you first</p></div>`;
});
const svg = (await import('node:fs')).readFileSync('../website/public/favicon.svg', 'utf8');
await art.evaluate((s) => { document.getElementById('mark').innerHTML = s; }, svg);
await art.screenshot({ path: `${media}/og.png` });
await art.setViewportSize({ width: 180, height: 180 });
await art.setContent(`<style>*{margin:0}svg{display:block;width:180px}rect:first-of-type{rx:0}</style>${svg}`);
await art.screenshot({ path: `${media}/../apple-touch-icon.png` });
await browser.close();
