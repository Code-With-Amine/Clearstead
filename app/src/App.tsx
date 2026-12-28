import { useEffect, useMemo, useRef, useState } from 'react';
import { APP_NAME } from './brand';
import {
  initialSelection, replaceCategories, selectedBytes,
  type CategoryId, type CleanResult, type DriveInfo, type PlatformScanner, type ScanReport,
} from './platform';
import type { PreviewTools, Quarantined } from './preview';
import { size, t, text } from './text';
import { Icon, Mark, type IconName } from './ui';
import { Applications } from './views/Applications';
import { Cleanup } from './views/Cleanup';
import { Clutter } from './views/Clutter';
import { Lens } from './views/Lens';
import { Maintenance } from './views/Maintenance';
import { Settings, useSettings } from './views/Settings';
import { SmartCare } from './views/SmartCare';

export type View = IconName;
const NAV: View[][] = [['smart'], ['cleanup', 'applications', 'clutter', 'lens'], ['maintenance', 'settings']];
const PREVIEW_DELAY = 1100;

export type Problem = 'failed' | 'adminFailed';
export interface CleanupState {
  drive?: DriveInfo;
  report?: ScanReport;
  selected: ReadonlySet<CategoryId>;
  total: number;
  busy?: 'scan' | 'clean';
  result?: CleanResult;
  problem?: Problem;
  scan(): void;
  askClean(): void;
  includeAdmin(): void;
  toggle(id: CategoryId): void;
}
export interface ToolState {
  /** Null in the desktop app until these tools have an engine. */
  tools: PreviewTools | null;
  scanned: ReadonlySet<View>;
  working?: View;
  scanTool(view: View): void;
  aside: Quarantined[];
  setAside(items: Quarantined[]): void;
  restore(id: string): void;
}

export default function App({ scanner, tools }: { scanner: PlatformScanner; tools: PreviewTools | null }) {
  const [view, setView] = useState<View>('smart');
  const settings = useSettings();

  const [drive, setDrive] = useState<DriveInfo>();
  const [report, setReport] = useState<ScanReport>();
  const [selected, setSelected] = useState<ReadonlySet<CategoryId>>(new Set());
  const [busy, setBusy] = useState<'scan' | 'clean'>();
  const [result, setResult] = useState<CleanResult>();
  const [problem, setProblem] = useState<Problem>();
  const dialog = useRef<HTMLDialogElement>(null);

  const [scanned, setScanned] = useState<ReadonlySet<View>>(new Set());
  const [working, setWorking] = useState<View>();
  const [aside, setAside] = useState<Quarantined[]>([]);

  useEffect(() => {
    document.documentElement.dir = text.dir;
    scanner.drive().then(setDrive, () => setProblem('failed'));
  }, [scanner]);

  const total = useMemo(() => selectedBytes(report?.categories ?? [], selected), [report, selected]);

  async function refresh() {
    const next = await scanner.scan();
    setReport(next);
    setSelected(initialSelection(next.categories));
    setDrive(await scanner.drive());
  }

  async function run(kind: 'scan' | 'clean', work: () => Promise<void>, onProblem: Problem = 'failed') {
    setBusy(kind); setProblem(undefined); setResult(undefined);
    try { await work(); } catch { setProblem(onProblem); } finally { setBusy(undefined); }
  }

  const cleanup: CleanupState = {
    drive, report, selected, total, busy, result, problem,
    scan: () => run('scan', refresh),
    askClean: () => dialog.current?.showModal(),
    includeAdmin: () => run('scan', async () => {
      if (!report) return;
      const fresh = await scanner.includeAdmin(report.scanId);
      if (fresh) setReport({ ...report, categories: replaceCategories(report.categories, fresh) });
    }, 'adminFailed'),
    toggle: (id) => setSelected((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    }),
  };
  const clean = () => run('clean', async () => {
    dialog.current?.close();
    if (!report) return;
    const outcome = await scanner.clean(report.scanId, [...selected]);
    setResult(outcome);
    await refresh();
    setSelected(new Set());
  });

  const toolState: ToolState = {
    tools, scanned, working, aside,
    scanTool: (v) => {
      setWorking(v);
      setTimeout(() => { setScanned((old) => new Set([...old, v])); setWorking(undefined); }, PREVIEW_DELAY);
    },
    setAside: (items) => setAside((old) => [...old, ...items]),
    restore: (id) => setAside((old) => old.filter((q) => q.id !== id)),
  };
  const smartScan = () => {
    cleanup.scan();
    if (tools) setScanned(new Set<View>(['applications', 'clutter', 'lens']));
  };

  const shared = { cleanup, state: toolState, go: setView };
  return (
    <div className="atmosphere flex h-dvh flex-col md:grid md:grid-cols-[262px_1fr]">
      <aside className="flex shrink-0 flex-col border-line bg-rail max-md:border-b md:border-e md:py-6" style={{ backdropFilter: 'blur(24px) saturate(1.3)' }}>
        <p className="flex items-center gap-2.5 px-5 text-lg font-medium max-md:hidden"><Mark />{APP_NAME}</p>
        <nav aria-label={t('nav')} className="flex gap-1 overflow-x-auto px-3 py-2 md:mt-7 md:flex-col md:gap-5 md:py-0">
          {NAV.map((group) => (
            <ul key={group[0]} className="flex gap-1 md:flex-col">
              {group.map((v) => (
                <li key={v}>
                  <button onClick={() => setView(v)} aria-current={view === v ? 'page' : undefined}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start whitespace-nowrap text-soft hover:text-ink aria-[current=page]:bg-solid aria-[current=page]:font-medium aria-[current=page]:text-ink aria-[current=page]:shadow-[0_2px_10px_rgb(20_42_51/0.09)]">
                    <span className={view === v ? 'text-teal' : ''}><Icon name={v} /></span>{t(v)}
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </nav>
        {drive && (
          <div className="mt-auto px-6 text-sm text-soft max-md:hidden">
            <p>{t('drive', { letter: drive.letter })}</p>
            <p className="text-ink">{t('free', { size: size(drive.freeBytes), total: size(drive.totalBytes) })}</p>
          </div>
        )}
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col" aria-busy={!!busy || !!working}>
        {scanner.isSample && <p className="shrink-0 px-5 pt-4 text-end text-xs text-soft sm:px-10">{t('sample')}</p>}
        {view === 'smart' && <SmartCare {...shared} scan={smartScan} />}
        {view === 'cleanup' && <Cleanup {...shared} />}
        {view === 'applications' && <Applications {...shared} retention={settings.retention} />}
        {view === 'clutter' && <Clutter {...shared} retention={settings.retention} />}
        {view === 'lens' && <Lens {...shared} />}
        {view === 'maintenance' && <Maintenance {...shared} />}
        {view === 'settings' && <Settings settings={settings} available={!!tools} />}
      </main>

      <dialog ref={dialog} aria-labelledby="confirm-title" className="m-auto w-[min(27rem,calc(100vw-2rem))] rounded-[20px] bg-solid p-6 text-ink">
        <h2 id="confirm-title" className="text-xl font-medium">{t('confirmTitle', { size: size(total) })}</h2>
        <p className="mt-2 text-soft">{t('confirmBody')}</p>
        <ul className="mt-4 max-h-52 overflow-auto">
          {report?.categories.filter((c) => selected.has(c.id)).map((c) => (
            <li key={c.id} className="flex justify-between gap-4 py-1"><span>{text.categories[c.id].name}</span><span>{size(c.bytes)}</span></li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end gap-3">
          <button autoFocus className="rounded-full border border-line px-5 py-2.5" onClick={() => dialog.current?.close()}>{t('cancel')}</button>
          <button className="accent rounded-full px-5 py-2.5 font-medium" onClick={clean}>{t('delete', { size: size(total) })}</button>
        </div>
      </dialog>
    </div>
  );
}
