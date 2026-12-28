import { useState } from 'react';
import type { Copy } from '../preview';
import { count, size, t } from '../text';
import { Dock, Page, type Action } from '../ui';
import { NotYet, type ViewProps } from './shared';

export function Clutter({ cleanup, state, go, retention }: ViewProps & { retention: number }) {
  // Nothing is ticked at first: removing a copy is always a choice.
  const [on, setOn] = useState<ReadonlySet<string>>(new Set());
  const { tools, scanned, working, scanTool, aside, setAside } = state;
  if (!tools) return <NotYet view="clutter" go={go} />;

  const ready = scanned.has('clutter') && working !== 'clutter';
  const sets = tools.duplicates.filter((d) => !aside.some((q) => q.id === d.id));
  const chosen = sets.filter((d) => on.has(d.id));
  const scan = () => scanTool('clutter');
  const total = chosen.reduce((s, d) => s + d.bytes, 0);
  const action: Action = !ready
    ? { label: t('actScan'), onClick: scan, working: working === 'clutter' }
    : total > 0
      ? { label: t('actQuarantine'), note: t('selected', { size: size(total) }), other: { label: t('actAgain'), onClick: scan },
          onClick: () => setAside(chosen.map((d) => ({ id: d.id, name: d.name, from: d.extra.path, bytes: d.bytes, daysLeft: retention }))) }
      : { label: t('actAgain'), onClick: scan, note: t('nothingSelected') };

  return (
    <Page title={t('clutterTitle')} intro={t('clutterIntro')} dock={<Dock action={action} drive={cleanup.drive} />}>
      {ready && (
        <div className="space-y-4">
          {sets.map((d) => (
            <section key={d.id} className="card p-5" aria-label={d.name}>
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <div><h2 className="text-lg font-medium">{d.name}</h2><p className="text-sm text-soft">{t('matched', { n: count(d.files) })}</p></div>
                <p className="text-lg font-medium">{size(d.bytes)}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Side copy={d.keep} label={t('keepCopy')} keep />
                <Side copy={d.extra} label={t('extraCopy')} check={{
                  on: on.has(d.id), name: d.extra.path,
                  toggle: () => setOn((old) => { const n = new Set(old); if (!n.delete(d.id)) n.add(d.id); return n; }),
                }} />
              </div>
            </section>
          ))}
          {tools.links.map((l) => (
            <p key={l.path} className="px-1 text-sm text-soft"><bdi dir="ltr" className="text-ink">{l.path}</bdi> {t('linkNote', { target: l.target })}</p>
          ))}
        </div>
      )}
    </Page>
  );
}

function Side({ copy, label, keep, check }: { copy: Copy; label: string; keep?: boolean; check?: { on: boolean; name: string; toggle: () => void } }) {
  return (
    <label className={`flex gap-3 rounded-[14px] border bg-solid p-4 ${keep ? 'border-teal' : 'cursor-pointer border-line'}`}>
      {check && <input type="checkbox" className="mt-0.5 shrink-0" aria-label={t('select', { name: check.name })} checked={check.on} onChange={check.toggle} />}
      <span className="min-w-0">
        <span className={`block font-medium ${keep ? 'text-teal' : ''}`}>{label}</span>
        <bdi dir="ltr" className="block text-sm break-all">{copy.path}</bdi>
        <span className="block text-sm text-soft">{copy.reason}</span>
      </span>
    </label>
  );
}
