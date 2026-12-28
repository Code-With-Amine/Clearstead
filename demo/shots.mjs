// Screenshots of every view for review. Usage: node shots.mjs <out dir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const out = process.argv[2] ?? 'shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const problems = [];
async function tour(name, { width, height, colorScheme }) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme });
  page.on('console', (m) => m.type() === 'error' && problems.push(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  await page.goto('http://localhost:1420');
  await page.evaluate(() => document.fonts.ready);
  const shot = async (id) => {
    await page.waitForTimeout(700);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) problems.push(`${name}/${id}: ${wide}px too wide`);
    await page.screenshot({ path: `${out}/${name}-${id}.png` });
  };
  const nav = (label) => page.locator('nav').getByRole('button', { name: label, exact: true }).click();
  await shot('1-start');
  await page.locator('footer').getByRole('button', { name: 'Scan' }).click();
  await page.locator('footer').getByRole('button', { name: 'Clean' }).waitFor();
  await shot('2-found');
  await nav('Cleanup'); await shot('3-cleanup');
  await nav('Applications'); await shot('4-apps');
  await nav('My Clutter'); await shot('5-clutter');
  await nav('Space Lens'); await shot('6-lens');
  await nav('Maintenance & Recovery'); await shot('7-maintenance');
  await nav('Settings'); await shot('8-settings');
  await page.close();
}
await Promise.all([
  tour('light', { width: 1280, height: 800, colorScheme: 'light' }),
  tour('dark', { width: 1280, height: 800, colorScheme: 'dark' }),
  tour('small', { width: 420, height: 760, colorScheme: 'light' }),
]);
await browser.close();
console.log(problems.length ? problems.join('\n') : 'no errors, no sideways overflow');
