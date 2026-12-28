import { useEffect, useRef } from 'react';
import type { CleanupState, ToolState, View } from '../App';
import { count, size, t } from '../text';
import { Page, type Action } from '../ui';

export interface ViewProps { cleanup: CleanupState; state: ToolState; go: (v: View) => void }

/** Shown in the desktop app for tools whose engine is not built. */
export const NotYet = ({ view, go }: { view: View; go: (v: View) => void }) => (
  <Page title={t(view)}>
    <div className="card max-w-xl p-7">
      <p className="text-lg font-medium">{t('soonTitle', { name: t(view) })}</p>
      <p className="mt-1 text-soft">{t('soonBody')}</p>
      <button className="mt-5 rounded-full border border-line bg-solid px-5 py-2" onClick={() => go('cleanup')}>{t('goCleanup')}</button>
    </div>
  </Page>
);

export function Outcome({ cleanup: { busy, result, problem } }: { cleanup: CleanupState }) {
  const box = useRef<HTMLDivElement>(null);
  const shown = !busy && (result ?? problem);
  // The list may be scrolled down when the work finishes.
  useEffect(() => { if (shown) box.current?.scrollIntoView({ block: 'center' }); }, [shown]);
  return (
    <div ref={box} role="status" className="empty:hidden">
      {!busy && result && (
        <div className="card mb-6 px-6 py-5">
          <p className="text-2xl font-medium text-teal">{t('done', { size: size(result.freedBytes) })}</p>
          <p className="text-soft">{t('doneDetail', { count: count(result.removedFiles), skipped: count(result.skippedFiles) })}</p>
        </div>
      )}
      {!busy && problem && <p className="card mb-6 px-6 py-5 font-medium">{t(problem)}</p>}
    </div>
  );
}

/** Scan first; once there are results, the same button cleans them. */
export function cleanAction({ report, total, busy, scan, askClean }: CleanupState, startScan = scan): Action {
  if (!report || busy) return { label: t('actScan'), onClick: startScan, working: !!busy, note: busy && t(busy === 'scan' ? 'scanning' : 'cleaning') };
  if (total === 0) return { label: t('actAgain'), onClick: startScan, note: t('nothingSelected') };
  return { label: t('actClean'), onClick: askClean, note: t('selected', { size: size(total) }), other: { label: t('actAgain'), onClick: startScan } };
}
