import { canClean } from '../platform';
import type { View } from '../App';
import { count, size, t } from '../text';
import { Dock, Icon, Page } from '../ui';
import { cleanAction, Outcome, type ViewProps } from './shared';

export function SmartCare({ cleanup, state, go, scan }: ViewProps & { scan: () => void }) {
  const { report, busy, drive, total } = cleanup;
  const { tools, aside } = state;
  const ready = !!report && busy !== 'scan';
  const gone = new Set(aside.map((q) => q.id));
  const sum = (items: { bytes: number }[]) => items.reduce((s, i) => s + i.bytes, 0);
  const clearable = sum(report?.categories.filter(canClean) ?? []);
  const leftovers = tools?.leftovers.filter((l) => !gone.has(l.id)) ?? [];
  const duplicates = tools?.duplicates.filter((d) => !gone.has(d.id)) ?? [];

  return (
    <Page title={t(ready ? 'smartReady' : 'smartTitle')} intro={t(tools ? (ready ? 'smartReadyIntro' : 'smartIntro') : ready ? 'smartReadyToday' : 'smartIntroToday')}
      dock={<Dock action={cleanAction(cleanup, scan)} drive={drive} clearing={total} />}>
      <Outcome cleanup={cleanup} />
      <div className="grid gap-4 sm:grid-cols-3">
        <button onClick={() => go('cleanup')} disabled={!ready} className="card group relative overflow-hidden p-6 text-start sm:col-span-3 disabled:cursor-default">
          <span className="flex items-center gap-2 text-teal"><Icon name="cleanup" /><span className="font-medium text-ink">{t('cleanup')}</span></span>
          {ready ? (
            <>
              <span className="mt-5 block text-[44px] leading-none font-medium">{size(clearable)}</span>
              <span className="mt-2 block text-soft">{t('cleanupAbout', { size: size(total), total: size(clearable) })}</span>
              <span className="absolute end-6 bottom-6 text-teal underline underline-offset-4">{t('review')}</span>
            </>
          ) : <span className="mt-3 block max-w-[58ch] text-soft">{t('cleanupIntro')}</span>}
        </button>
        <Tile view="applications" label={t('leftoversTile')} ready={ready} go={go} idle={t('leftoversIdle')} bytes={tools && sum(leftovers)} about={t('leftoversAbout', { n: count(leftovers.length) })} />
        <Tile view="applications" label={t('unusedTile')} ready={ready} go={go} idle={t('unusedIdle')} bytes={tools && sum(tools.unused)} about={t('unusedAbout', { n: count(tools?.unused.length ?? 0) })} />
        <Tile view="clutter" label={t('duplicatesTile')} ready={ready} go={go} idle={t('duplicatesIdle')} bytes={tools && sum(duplicates)} about={t('duplicatesAbout', { n: count(duplicates.length) })} />
      </div>
    </Page>
  );
}

function Tile({ view, label, ready, bytes, about, idle, go }: { view: View; label: string; idle: string; ready: boolean; bytes: number | null; about: string; go: (v: View) => void }) {
  const open = ready && bytes !== null;
  return (
    <button onClick={() => go(view)} disabled={!open} className="card flex min-h-36 flex-col p-5 text-start disabled:cursor-default">
      <span className="flex items-center gap-2 text-indigo"><Icon name={view} /><span className="font-medium text-ink">{label}</span></span>
      {!open && <span className="mt-3 text-sm text-soft">{idle}</span>}
      {bytes === null && <span className="mt-auto pt-3 text-sm font-medium">{t('later')}</span>}
      {open && <><span className="mt-auto pt-4 text-2xl font-medium">{size(bytes)}</span><span className="text-sm text-soft">{about}</span></>}
    </button>
  );
}
