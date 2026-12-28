import { invoke } from '@tauri-apps/api/core';
import type { PlatformScanner } from './platform';

/** Talks to the Rust engine. Sends category ids, never file paths. */
export const tauriScanner: PlatformScanner = {
  isSample: false,
  drive: () => invoke('drive'),
  scan: () => invoke('scan'),
  includeAdmin: (scanId) => invoke('include_admin', { scanId }),
  clean: (scanId, ids) => invoke('clean', { scanId, ids }),
};
