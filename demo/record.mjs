// Records the real interface with sample data. Needs the app's dev server on port 1420.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

// Everything runs this many times slower while recording, then plays back at normal speed.
const SLOW = 4;
const work = resolve('frames');
const media = resolve('../website/public/media');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(media, { recursive: true });

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'light' });
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.addInitScript((slow) => {
  window.SLOW = slow;
  const later = window.setTimeout.bind(window);
  window.setTimeout = (fn, ms = 0, ...rest) => later(fn, ms * slow, ...rest);
  (function tick() {
    for (const a of document.getAnimations()) if (a.playbackRate === 1) a.playbackRate = 1 / slow;
    requestAnimationFrame(tick);
  })();
}, SLOW);
await page.goto(`file:///${resolve('stage.html').replaceAll('\\', '/')}`);
const app = page.frameLocator('iframe');
await app.getByRole('heading', { level: 1 }).waitFor();
await page.evaluate(() => document.fonts.ready);
const stage = (fn, ...args) => page.evaluate(([f, a]) => window.stage[f](...a), [fn, args]);
page.setDefaultTimeout(20000);
const hold = (ms) => page.waitForTimeout(ms * SLOW);
await stage('card', 'Clearstead', 'See what your PC can let go of');
await hold(500);

const frames = [];
const cdp = await page.context().newCDPSession(page);
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  frames.push({ data, time: metadata.timestamp / SLOW });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 96, maxWidth: 1920, maxHeight: 1080 });
const now = () => Date.now() / 1000 / SLOW;
const began = now();
const chapters = [];
const chapter = (title) => chapters.push({ at: Math.round(now() - began), title });

async function click(target) {
  // The app sits in a window at 210,156, enlarged 1.2 times.
  await target.waitFor();
  const box = await target.evaluate((el) => {
    el.scrollIntoView({ block: 'nearest' });
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x, y, width, height };
  });
  const x = 210 + 1.2 * (box.x + Math.min(box.width / 2, 260));
  const y = 156 + 1.2 * (box.y + box.height / 2);
  await stage('glide', x, y);
  await page.mouse.move(x, y);
  await hold(140);
  await stage('pulse');
  await page.mouse.click(x, y);
}
const nav = (name) => click(app.locator('nav').getByRole('button', { name, exact: true }));
const round = (name) => app.locator('footer').getByRole('button', { name, exact: true });

await hold(2300);
chapter('Smart Care');
await stage('caption', 'One scan. Nothing is deleted.');
await stage('app');
await hold(1500);
await click(round('Scan'));
await round('Clean').waitFor();
await hold(2300);

chapter('Review and clean');
await stage('caption', 'Review what it found, then choose');
await click(app.getByRole('button', { name: /^Cleanup/ }).last());
await hold(1000);
await click(app.getByRole('button', { name: 'Show files in Temporary files' }));
await hold(1700);
await click(app.getByRole('checkbox', { name: 'Select Crash reports' }));
await hold(1000);
await stage('caption', 'Clean only what you keep ticked');
await click(round('Clean'));
await hold(1500);
await click(app.getByRole('dialog').getByRole('button', { name: /^Delete/ }));
await app.getByText(/^Freed/).waitFor();
await hold(2300);

chapter('Leftovers (planned)');
await stage('caption', 'Find what old apps left behind', 'Planned feature, shown with sample data');
await nav('Applications');
await hold(1500);
await click(round('Set aside'));
await hold(700);
await click(app.getByRole('tab', { name: 'Quarantine' }));
await hold(1900);

chapter('Duplicate folders (planned)');
await stage('caption', 'Spot folders that match exactly', 'Planned feature, shown with sample data');
await nav('My Clutter');
await hold(1400);
await click(app.getByRole('checkbox', { name: /Desktop/ }));
await hold(1700);

chapter('Space Lens (planned)');
await stage('caption', 'See what fills your drive', 'Planned feature, shown with sample data');
await nav('Space Lens');
await hold(1700);
await click(app.getByRole('button', { name: /^Users,/ }));
await hold(1300);
await click(app.getByRole('button', { name: /^Videos,/ }));
await hold(1700);

await stage('card', 'Clearstead', 'Free. Open source. No ads.');
await hold(3000);
const ended = now();
await cdp.send('Page.stopScreencast');
await page.close();
await browser.close();

// Frames arrive only when something changes, so each keeps its own duration.
const list = ['ffconcat version 1.0'];
frames.forEach((f, i) => {
  const name = `${String(i).padStart(5, '0')}.jpg`;
  writeFileSync(join(work, name), Buffer.from(f.data, 'base64'));
  const next = frames[i + 1]?.time ?? Math.max(ended, f.time + 0.04);
  list.push(`file ${name}`, `duration ${Math.max(0.001, next - f.time).toFixed(4)}`);
});
list.push(`file ${String(frames.length - 1).padStart(5, '0')}.jpg`);
writeFileSync(join(work, 'list.ffconcat'), list.join('\n'));
writeFileSync(resolve('../website/src/chapters.json'), JSON.stringify(chapters, null, 2) + '\n');
console.log(`${frames.length} frames, ${(ended - began).toFixed(1)} s`);
console.log(chapters);
