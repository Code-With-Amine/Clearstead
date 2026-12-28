import type { CategoryId, Group } from './platform';

type Dictionary = {
  dir: 'ltr' | 'rtl';
  groups: Record<Group, string>;
  categories: Record<CategoryId, { name: string; about: string }>;
  text: typeof enText;
  /** Wording per plural form; Arabic needs up to six. */
  files: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
};

const enText = {
  sample: 'Preview with sample data. Nothing on this PC is read or deleted.',
  scan: 'Scan this PC', scanAgain: 'Scan again', scanning: 'Scanning', cleaning: 'Deleting',
  intro: 'Find files that can be cleared. You review everything before anything is deleted.',
  never: 'Never touched: passwords, cookies, open sessions, bookmarks, history and your own documents.',
  drive: 'Drive {letter}', free: '{size} free of {total}', willFree: '{size} selected',
  keep: 'Used', clear: 'Selected to clear', open: 'Free',
  nothing: 'Nothing to clear', admin: 'Needs administrator permission',
  includeAdmin: 'Include Windows folders', adminAbout: 'Windows will ask for permission. Only the folders marked here are included.',
  blocked: 'Close {app}, then scan again', show: 'Show files in {name}', modified: 'Changed {date}',
  largest: 'Largest items', select: 'Select {name}', delete: 'Delete {size}', chooseFirst: 'Select something to delete',
  confirmTitle: 'Permanently delete {size}?', confirmBody: 'This can\u2019t be undone. Files in use will be skipped.',
  cancel: 'Cancel', done: 'Freed {size}', doneDetail: 'Files deleted: {count}. Skipped because they were in use or had changed: {skipped}.',
  adminFailed: 'Clearstead couldn\u2019t check the Windows folders. Security software may have blocked it. Everything else still works.',
  // Navigation
  nav: 'Tools', smart: 'Smart Care', cleanup: 'Cleanup', applications: 'Applications', clutter: 'My Clutter',
  lens: 'Space Lens', maintenance: 'Maintenance & Recovery', settings: 'Settings',
  // The round button
  actScan: 'Scan', actClean: 'Clean', actStop: 'Working', actAgain: 'Scan again', actQuarantine: 'Set aside', actCheck: 'Check',
  selected: '{size} selected', nothingSelected: 'Nothing selected',
  // Smart Care
  smartTitle: 'See what your PC can let go of', smartIntro: 'One scan looks for caches, leftovers, unused apps and duplicate folders. You decide what goes.',
  smartIntroToday: 'One scan looks for caches and temporary files. You decide what goes.', smartReadyToday: 'Clean clears only the items you keep ticked.',
  smartReady: 'Here is what we found', smartReadyIntro: 'Clean clears only the Cleanup items you keep ticked. Everything else waits for you to review it.',
  review: 'Review', found: 'can be cleared', leftoversTile: 'Leftovers', unusedTile: 'Unused apps', duplicatesTile: 'Duplicate folders',
  leftoversAbout: 'from {n} removed apps', unusedAbout: 'in {n} apps you rarely open', duplicatesAbout: 'in {n} exact copies',
  leftoversIdle: 'Folders left behind by apps you removed', unusedIdle: 'Large apps you have stopped opening', duplicatesIdle: 'Folders that match another one exactly',
  cleanupAbout: '{size} of {total} ticked', later: 'Not available yet',
  // Cleanup
  cleanupTitle: 'Cleanup', cleanupIntro: 'Caches and temporary files that apps and Windows can make again. Untick anything you want to keep.',
  // Applications
  appsTitle: 'Applications', tabUnused: 'Unused apps', tabLeftovers: 'Leftovers', tabQuarantine: 'Quarantine',
  unusedIntro: 'Large apps with no recent launch. Removing one always goes through its own uninstaller.',
  leftoversIntro: 'Folders left behind by apps you removed. They are set aside for {days} days, so you can put them back.',
  quarantineIntro: 'Items stay on this drive until they expire. Space is freed when they leave quarantine.',
  lastOpened: 'Last opened {date}', unknownUse: 'Unknown', restore: 'Restore', daysLeft: '{n} days left', quarantineEmpty: 'Nothing is set aside.',
  // My Clutter
  clutterTitle: 'My Clutter', clutterIntro: 'Folders whose contents match exactly, file by file. One copy always stays.',
  keepCopy: 'Keep', extraCopy: 'Extra copy', linkNote: 'Link to {target}. It takes no extra space.', matched: '{n} files, all identical',
  // Space Lens
  lensTitle: 'Space Lens', lensIntro: 'Each block is a folder. Bigger block, more space. Select one to look inside.', back: 'Back to {name}', folderLabel: '{name}, {size}',
  // Maintenance
  maintenanceTitle: 'Maintenance & Recovery', diskVersion: 'Planned for version 1.1', startupTitle: 'Clean at startup', startupAbout: 'Clears your ticked caches a few minutes after sign-in, then closes. Nothing stays running.',
  diskTitle: 'Disk health', diskAbout: 'Reads the health each drive reports. It never writes to the disk.',
  diskWarning: 'If a disk clicks, disappears or shows as RAW, stop using it. Copy it to an image file on another disk before trying any repair.',
  // Settings
  settingsTitle: 'Settings', theme: 'Theme', themeSystem: 'Same as Windows', themeLight: 'Light', themeDark: 'Dark',
  language: 'Language', notTranslated: '{name} (not translated yet)', retention: 'Keep set-aside items for', days: '{n} days',
  retentionNote: 'Applies once quarantine is available.',
  // Tools without an engine yet
  soonTitle: '{name} isn\u2019t available yet', soonBody: 'This tool is planned for a later version. Cleanup works today.', goCleanup: 'Open Cleanup',
  failed: 'That didn\u2019t finish. Scan again to see what is left.',
};

const en: Dictionary = {
  dir: 'ltr',
  text: enText,
  files: { one: '{count} file', other: '{count} files' },
  groups: { windows: 'Windows', browsers: 'Browsers', developer: 'Developer tools' },
  categories: {
    'user-temp': { name: 'Temporary files', about: 'Left by apps and installers. Only items unchanged for 48 hours.' },
    'windows-temp': { name: 'Windows temporary files', about: 'Left by Windows and drivers. Only items unchanged for 48 hours.' },
    'windows-update': { name: 'Windows Update downloads', about: 'Update files Windows can download again. Only items unchanged for 7 days.' },
    'crash-dumps': { name: 'Crash reports', about: 'Records of app crashes. Only items unchanged for 24 hours.' },
    thumbnails: { name: 'Thumbnails', about: 'Picture previews. Windows makes them again as you open folders.' },
    'recycle-bin': { name: 'Recycle Bin', about: 'Files you deleted. Check them first; they can\u2019t be restored afterwards.' },
    chrome: { name: 'Chrome cache', about: 'Saved copies of web pages. Sites may load slower once.' },
    edge: { name: 'Edge cache', about: 'Saved copies of web pages. Sites may load slower once.' },
    firefox: { name: 'Firefox cache', about: 'Saved copies of web pages. Sites may load slower once.' },
    brave: { name: 'Brave cache', about: 'Saved copies of web pages. Sites may load slower once.' },
    npm: { name: 'npm cache', about: 'Downloaded packages. npm downloads them again when needed.' },
    pip: { name: 'pip cache', about: 'Downloaded packages. pip downloads them again when needed.' },
    nuget: { name: 'NuGet cache', about: 'Downloaded packages. The next restore may take longer.' },
    cargo: { name: 'Cargo cache', about: 'Downloaded crates. The next build may take longer.' },
    vscode: { name: 'VS Code cache', about: 'Temporary editor data. Settings and extensions stay.' },
    electron: { name: 'Electron cache', about: 'Downloaded Electron builds used when making apps.' },
  },
};

/** Add `fr` and `ar` here. The Dictionary type makes missing text a build error. */
const dictionaries = { en } satisfies Record<string, Dictionary>;
export type Locale = keyof typeof dictionaries;

export function createText(locale: Locale) {
  const d: Dictionary = dictionaries[locale];
  const number = new Intl.NumberFormat(locale);
  const plural = new Intl.PluralRules(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  return {
    dir: d.dir, groups: d.groups, categories: d.categories,
    t: (key: keyof typeof enText, values: Record<string, string> = {}) =>
      d.text[key].replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? ''),
    count: (n: number) => number.format(n),
    files: (n: number) => (d.files[plural.select(n)] ?? d.files.other).replace('{count}', number.format(n)),
    date: (ms: number) => date.format(ms),
    /** 1024-based, matching the sizes File Explorer shows. */
    size(bytes: number) {
      const units = ['B', 'KB', 'MB', 'GB', 'TB'];
      let i = 0;
      let v = bytes;
      while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
      const digits = i >= 3 && v < 100 ? 1 : 0;
      return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(v)} ${units[i]}`;
    },
  };
}
