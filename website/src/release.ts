export const repoUrl = 'https://github.com/Code-With-Amine/Clearstead';
export const latestUrl = `${repoUrl}/releases/latest`;

/** The release build always uses these names. */
export const files = [
  { label: 'Installer (.exe)', name: 'Clearstead-setup.exe', key: 'setup' },
  { label: 'Portable (.zip)', name: 'Clearstead-portable.zip', key: 'portable' },
] as const;

/**
 * Null until a GitHub Release is published. Then set it, with the values from that
 * release's SHA256SUMS.txt, to switch on every download button:
 * { version: '0.1.0', sha256: { setup: '...', portable: '...' } }
 */
export const release = null as { version: string; sha256: { setup: string; portable: string } } | null;

export const fileUrl = (version: string, name: string) => `${repoUrl}/releases/download/v${version}/${name}`;
