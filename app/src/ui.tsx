import type { ReactNode } from 'react';
import type { DriveInfo } from './platform';
import { t } from './text';

const paths = {
  smart: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l7-7',
  cleanup: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  applications: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.5 13v7M13 16.5h7',
  clutter: 'M8 8h12v12H8zM4 16V4h12',
  lens: 'M4 4h10v16H4zM14 4h6v7h-6zM14 11h6v9h-6z',
  maintenance: 'M3 12h4l2-6 4 12 2-6h6',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
} as const;
export type IconName = keyof typeof paths;

export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
);

/** The mark: a drive with room in it. */
export const Mark = () => (
  <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
    <defs><linearGradient id="mark" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#0a7d76" /><stop offset="1" stopColor="#4450c4" /></linearGradient></defs>
    <rect width="32" height="32" rx="9" fill="url(#mark)" />
    <rect x="5.5" y="11.5" width="21" height="9" rx="3" fill="#fff" />
    <rect x="7.5" y="13.5" width="8.5" height="5" rx="1.5" fill="#0a7d76" />
  </svg>
);

const R = 54;
const C = 2 * Math.PI * R;

/** The ring is the system drive: used space, then what the current selection would free. */
function Ring({ drive, clearing, working }: { drive?: DriveInfo; clearing: number; working: boolean }) {
  const used = drive ? (drive.totalBytes - drive.freeBytes - clearing) / drive.totalBytes : 0;
  // A sliver stays visible even when the share is tiny.
  const clear = drive && clearing > 0 ? Math.max(clearing / drive.totalBytes, 0.012) : 0;
  return (
    <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true" fill="none" strokeWidth="6">
      <circle cx="60" cy="60" r={R} className="stroke-line" />
      {working
        ? <circle cx="60" cy="60" r={R} className="sweeping stroke-teal" strokeLinecap="round" strokeDasharray={`${C * 0.28} ${C}`} />
        : <>
            <circle cx="60" cy="60" r={R} className="arc stroke-used" strokeDasharray={`${C * used} ${C}`} />
            <circle cx="60" cy="60" r={R} className="arc stroke-teal" strokeDasharray={`${C * clear} ${C}`} strokeDashoffset={-C * used} />
          </>}
    </svg>
  );
}

export interface Action {
  label: string;
  note?: string;
  onClick: () => void;
  disabled?: boolean;
  working?: boolean;
  /** Secondary choice shown beside the button. */
  other?: { label: string; onClick: () => void };
}

export const Dock = ({ action, drive, clearing = 0 }: { action: Action; drive?: DriveInfo; clearing?: number }) => (
  <footer className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 pt-2 pb-5 sm:px-10">
    <p className="text-end text-sm text-soft" role="status">{action.note}</p>
    <div className="relative size-[116px]">
      <Ring drive={drive} clearing={clearing} working={!!action.working} />
      <button className="accent absolute inset-[13px] rounded-full px-2 text-[15px] leading-tight font-medium shadow-[0_10px_28px_rgb(40_70_150/0.35)] disabled:opacity-60 disabled:shadow-none" onClick={action.onClick} disabled={action.disabled || action.working}>
        {action.working ? t('actStop') : action.label}
      </button>
    </div>
    <div>{action.other && !action.working && <button className="rounded-full px-3 py-1.5 text-sm text-soft underline underline-offset-4 hover:text-ink" onClick={action.other.onClick}>{action.other.label}</button>}</div>
  </footer>
);

export const Page = ({ title, intro, children, dock }: { title: string; intro?: string; children: ReactNode; dock?: ReactNode }) => (
  <>
    <div className="scroll-fade min-h-0 flex-1 overflow-y-auto px-5 pt-8 pb-10 sm:px-10">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-[28px] leading-tight font-medium">{title}</h1>
        {intro && <p className="mt-2 max-w-[62ch] text-soft">{intro}</p>}
        <div className="mt-7">{children}</div>
      </div>
    </div>
    {dock}
  </>
);
