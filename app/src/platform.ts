/** The contract every operating-system adapter fulfils. */
export type CategoryId =
  | 'user-temp' | 'windows-temp' | 'windows-update' | 'crash-dumps' | 'thumbnails' | 'recycle-bin'
  | 'chrome' | 'edge' | 'firefox' | 'brave'
  | 'npm' | 'pip' | 'nuget' | 'cargo' | 'vscode' | 'electron';

export type Group = 'windows' | 'browsers' | 'developer';

export interface FoundItem {
  path: string;
  bytes: number;
  /** Milliseconds since 1970. */
  modified: number;
}

export interface Category {
  id: CategoryId;
  group: Group;
  bytes: number;
  files: number;
  /** Ticked when results first appear. */
  recommended: boolean;
  /** Admin rights are required and the app does not have them. */
  needsAdmin: boolean;
  /** Name of the open app that prevents cleaning. */
  blockedBy?: string;
  /** Largest items first; may be a subset of everything found. */
  items: FoundItem[];
}

export interface DriveInfo { letter: string; totalBytes: number; freeBytes: number }
export interface ScanReport { scanId: string; categories: Category[] }
export interface CleanResult { freedBytes: number; removedFiles: number; skippedFiles: number }

export interface PlatformScanner {
  /** True when results are samples and nothing on the PC is read or deleted. */
  readonly isSample: boolean;
  drive(): Promise<DriveInfo>;
  scan(): Promise<ScanReport>;
  /** Asks for permission, then scans the folders that need it. Null means the person said no. */
  includeAdmin(scanId: string): Promise<Category[] | null>;
  /** Takes ids from an earlier scan, never file paths. */
  clean(scanId: string, ids: CategoryId[]): Promise<CleanResult>;
}

export const replaceCategories = (old: Category[], fresh: Category[]) =>
  old.map((c) => fresh.find((f) => f.id === c.id) ?? c);

export const canClean = (c: Category) => !c.blockedBy && !c.needsAdmin && c.bytes > 0;

export const initialSelection = (categories: Category[]) =>
  new Set(categories.filter((c) => c.recommended && canClean(c)).map((c) => c.id));

export const selectedBytes = (categories: Category[], selected: ReadonlySet<CategoryId>) =>
  categories.reduce((sum, c) => (selected.has(c.id) && canClean(c) ? sum + c.bytes : sum), 0);
