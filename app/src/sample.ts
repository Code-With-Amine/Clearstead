import { canClean, replaceCategories, type Category, type PlatformScanner } from './platform';

const MB = 1024 ** 2;
const GB = 1024 ** 3;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const item = (path: string, mb: number, modified: string) => ({ path, bytes: mb * MB, modified: Date.parse(modified) });
const user = 'C:\\Users\\Sam\\AppData\\Local';

const found = (): Category[] => [
  { id: 'user-temp', group: 'windows', bytes: 1840 * MB, files: 6214, recommended: true, needsAdmin: false, items: [item(`${user}\\Temp\\installer-7f2a`, 1210, '2026-11-02'), item(`${user}\\Temp\\video-export`, 480, '2026-12-01'), item(`${user}\\Temp\\setup.log`, 2, '2026-10-14')] },
  { id: 'windows-temp', group: 'windows', bytes: 212 * MB, files: 87, recommended: false, needsAdmin: true, items: [item('C:\\Windows\\Temp\\driver-package', 198, '2026-09-21')] },
  { id: 'windows-update', group: 'windows', bytes: 960 * MB, files: 341, recommended: false, needsAdmin: true, items: [item('C:\\Windows\\SoftwareDistribution\\Download\\3c91', 640, '2026-11-12')] },
  { id: 'crash-dumps', group: 'windows', bytes: 344 * MB, files: 6, recommended: true, needsAdmin: false, items: [item(`${user}\\CrashDumps\\editor.exe.4120.dmp`, 210, '2026-08-30')] },
  { id: 'thumbnails', group: 'windows', bytes: 78 * MB, files: 12, recommended: true, needsAdmin: false, items: [item(`${user}\\Microsoft\\Windows\\Explorer\\thumbcache_256.db`, 52, '2026-12-20')] },
  { id: 'recycle-bin', group: 'windows', bytes: 2.4 * GB, files: 58, recommended: false, needsAdmin: false, items: [item('C:\\Users\\Sam\\Desktop\\old-recording.mp4', 1900, '2026-12-08')] },
  { id: 'chrome', group: 'browsers', bytes: 890 * MB, files: 9120, recommended: true, needsAdmin: false, items: [item(`${user}\\Google\\Chrome\\User Data\\Default\\Cache`, 610, '2026-12-24')] },
  { id: 'edge', group: 'browsers', bytes: 0, files: 0, recommended: true, needsAdmin: false, items: [] },
  { id: 'brave', group: 'browsers', bytes: 603 * MB, files: 5816, recommended: true, needsAdmin: false, blockedBy: 'Brave', items: [item(`${user}\\BraveSoftware\\Brave-Browser\\User Data\\Default\\Code Cache`, 372, '2026-12-25')] },
  { id: 'npm', group: 'developer', bytes: 550 * MB, files: 4302, recommended: false, needsAdmin: false, items: [item(`${user}\\npm-cache\\_cacache`, 542, '2026-12-19')] },
  { id: 'vscode', group: 'developer', bytes: 310 * MB, files: 1204, recommended: false, needsAdmin: false, items: [item('C:\\Users\\Sam\\AppData\\Roaming\\Code\\CachedData', 240, '2026-12-22')] },
];

/** Stands in for the engine. Touches nothing on the PC. */
export function createSampleScanner(delay = 700): PlatformScanner {
  let categories = found();
  let freeBytes = 21 * GB;
  let scanId = '';
  let n = 0;
  return {
    isSample: true,
    drive: async () => ({ letter: 'C:', totalBytes: 237 * GB, freeBytes }),
    async scan() {
      await wait(delay);
      scanId = `sample-${++n}`;
      return { scanId, categories: structuredClone(categories) };
    },
    async includeAdmin(id) {
      await wait(delay);
      if (id !== scanId) throw new Error('This scan is out of date.');
      const fresh = categories.filter((c) => c.needsAdmin).map((c) => ({ ...c, needsAdmin: false }));
      categories = replaceCategories(categories, fresh);
      return structuredClone(fresh);
    },
    async clean(id, ids) {
      await wait(delay);
      if (id !== scanId) throw new Error('This scan is out of date.');
      const chosen = categories.filter((c) => ids.includes(c.id) && canClean(c));
      const freedBytes = chosen.reduce((s, c) => s + c.bytes, 0);
      const removedFiles = chosen.reduce((s, c) => s + c.files, 0);
      categories = categories.map((c) => (chosen.includes(c) ? { ...c, bytes: 0, files: 0, items: [] } : c));
      freeBytes += freedBytes;
      scanId = '';
      return { freedBytes, removedFiles, skippedFiles: 0 };
    },
  };
}
