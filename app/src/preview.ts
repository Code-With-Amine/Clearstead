/**
 * Sample data for tools whose engine is not built yet.
 * Used only outside the desktop app, where nothing on the PC is read or changed.
 */
const MB = 1024 ** 2;
const GB = 1024 ** 3;
const day = (d: string) => Date.parse(d);

export interface UnusedApp { id: string; name: string; bytes: number; lastUsed: number | null; evidence: string }
export interface Leftover { id: string; app: string; path: string; bytes: number; evidence: string }
export interface Copy { path: string; reason: string }
export interface DuplicateSet { id: string; name: string; bytes: number; files: number; keep: Copy; extra: Copy }
export interface FolderLink { path: string; target: string }
export interface Folder { name: string; bytes: number; children?: Folder[] }
export interface Quarantined { id: string; name: string; from: string; bytes: number; daysLeft: number }

export interface PreviewTools {
  unused: UnusedApp[];
  leftovers: Leftover[];
  duplicates: DuplicateSet[];
  links: FolderLink[];
  drive: Folder;
  disk: { name: string; format: string; health: string; note: string }[];
}

const local = 'C:\\Users\\Sam\\AppData';

export const previewTools: PreviewTools = {
  unused: [
    { id: 'u1', name: 'Northlight Studio', bytes: 18.4 * GB, lastUsed: day('2025-11-04'), evidence: 'Last opened from the Start menu' },
    { id: 'u2', name: 'Kestrel CAD Trial', bytes: 6.1 * GB, lastUsed: day('2026-02-17'), evidence: 'Last opened from the desktop' },
    { id: 'u3', name: 'Pocket Synth', bytes: 1.3 * GB, lastUsed: null, evidence: 'Installed 9 months ago; no launch record found' },
  ],
  leftovers: [
    { id: 'l1', app: 'Harbor Chat', path: `${local}\\Local\\HarborChat`, bytes: 1.2 * GB, evidence: 'No installed app, shortcut or service uses it' },
    { id: 'l2', app: 'Riverbed Player', path: `${local}\\Roaming\\Riverbed`, bytes: 486 * MB, evidence: 'Uninstalled in June; folder was left behind' },
    { id: 'l3', app: 'Tidy Notes', path: 'C:\\ProgramData\\TidyNotes', bytes: 92 * MB, evidence: 'Its program file no longer exists' },
  ],
  duplicates: [
    { id: 'd1', name: 'Field Recordings 2025', bytes: 7.8 * GB, files: 412, keep: { path: 'D:\\Archive\\Field Recordings 2025', reason: 'On your archive drive' }, extra: { path: 'C:\\Users\\Sam\\Desktop\\Field Recordings 2025', reason: 'Not opened since March' } },
    { id: 'd2', name: 'Lumen Editor (portable)', bytes: 2.1 * GB, files: 1864, keep: { path: 'C:\\Tools\\Lumen', reason: 'A Start menu shortcut opens this one' }, extra: { path: 'C:\\Users\\Sam\\Downloads\\Lumen', reason: 'Nothing points here' } },
  ],
  links: [{ path: 'C:\\Models', target: 'G:\\Models' }],
  drive: {
    name: 'C:', bytes: 216 * GB, children: [
      { name: 'Users', bytes: 98 * GB, children: [
        { name: 'Videos', bytes: 41 * GB, children: [{ name: 'Holiday 2026', bytes: 22 * GB }, { name: 'Screen recordings', bytes: 12 * GB }, { name: 'Exports', bytes: 7 * GB }] },
        { name: 'AppData', bytes: 27 * GB, children: [{ name: 'Local', bytes: 19 * GB }, { name: 'Roaming', bytes: 8 * GB }] },
        { name: 'Desktop', bytes: 12 * GB }, { name: 'Downloads', bytes: 11 * GB }, { name: 'Documents', bytes: 7 * GB },
      ] },
      { name: 'Program Files', bytes: 58 * GB, children: [{ name: 'Northlight Studio', bytes: 18.4 * GB }, { name: 'Games', bytes: 26 * GB }, { name: 'Kestrel CAD Trial', bytes: 6.1 * GB }, { name: 'Other apps', bytes: 7.5 * GB }] },
      { name: 'Windows', bytes: 31 * GB }, { name: 'ProgramData', bytes: 14 * GB }, { name: 'Tools', bytes: 9 * GB }, { name: 'Other', bytes: 6 * GB },
    ],
  },
  disk: [
    { name: 'Disk 0 (C:)', format: 'NTFS', health: 'Healthy', note: 'No warnings reported by the drive' },
    { name: 'Disk 1 (D:)', format: 'exFAT', health: 'Unavailable', note: 'This USB adapter does not share health data' },
  ],
};
