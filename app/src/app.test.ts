import { describe, expect, it } from 'vitest';
import { createText } from './i18n';
import { initialSelection, selectedBytes } from './platform';
import { createSampleScanner } from './sample';
import { treemap } from './treemap';

describe('selection', () => {
  it('starts without opt-in, admin or blocked categories', async () => {
    const { categories } = await createSampleScanner(0).scan();
    expect([...initialSelection(categories)].sort()).toEqual(['chrome', 'crash-dumps', 'thumbnails', 'user-temp']);
  });
  it('never counts a blocked category', async () => {
    const { categories } = await createSampleScanner(0).scan();
    expect(selectedBytes(categories, new Set(['brave']))).toBe(0);
  });
});

describe('cleaning', () => {
  it('frees exactly what was selected and leaves the rest', async () => {
    const s = createSampleScanner(0);
    const { scanId, categories } = await s.scan();
    const before = await s.drive();
    const result = await s.clean(scanId, ['chrome', 'brave']);
    expect(result.freedBytes).toBe(categories.find((c) => c.id === 'chrome')!.bytes);
    expect((await s.drive()).freeBytes).toBe(before.freeBytes + result.freedBytes);
    const after = (await s.scan()).categories;
    expect(after.find((c) => c.id === 'chrome')!.bytes).toBe(0);
    expect(after.find((c) => c.id === 'brave')!.bytes).toBeGreaterThan(0);
  });
  it('refuses an outdated scan', async () => {
    const s = createSampleScanner(0);
    const { scanId } = await s.scan();
    await s.scan();
    await expect(s.clean(scanId, ['chrome'])).rejects.toThrow();
  });
});

it('formats sizes the way File Explorer does', () => {
  const { size } = createText('en');
  expect([0, 1023, 1024 ** 2, 1.5 * 1024 ** 3].map(size)).toEqual(['0 B', '1,023 B', '1 MB', '1.5 GB']);
});

it('uses the singular for one file', () => {
  const { files } = createText('en');
  expect([0, 1, 1953].map(files)).toEqual(['0 files', '1 file', '1,953 files']);
});

describe('Windows folders', () => {
  it('can be cleaned only after permission is given', async () => {
    const s = createSampleScanner(0);
    const { scanId } = await s.scan();
    const fresh = await s.includeAdmin(scanId);
    expect(fresh?.map((c) => c.id)).toEqual(['windows-temp', 'windows-update']);
    expect((await s.clean(scanId, ['windows-temp'])).freedBytes).toBe(fresh?.[0]?.bytes);
  });
  it('stay out when permission was not given', async () => {
    const s = createSampleScanner(0);
    const { scanId } = await s.scan();
    expect((await s.clean(scanId, ['windows-temp'])).freedBytes).toBe(0);
  });
});

it('draws folders in proportion to their size without overlap', () => {
  const sizes = [50, 25, 12, 8, 5];
  const boxes = treemap(sizes, { x: 0, y: 0, w: 100, h: 50 });
  boxes.forEach((b, i) => expect(b.w * b.h).toBeCloseTo((sizes[i] ?? 0) * 50));
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    const apart = a.x + a.w <= b.x + 1e-9 || b.x + b.w <= a.x + 1e-9 || a.y + a.h <= b.y + 1e-9 || b.y + b.h <= a.y + 1e-9;
    expect(apart).toBe(true);
  }));
});
