import { useState } from 'react';
import { count, date, size, t } from '../text';
import { Dock, Page, type Action } from '../ui';
import { NotYet, type ViewProps } from './shared';

const TABS = ['tabLeftovers', 'tabUnused', 'tabQuarantine'] as const;

export function Applications({ cleanup, state, go, retention }: ViewProps & { retention: number }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('tabLeftovers');
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const { tools, scanned, working, scanTool, aside, setAside, restore } = state;
  if (!tools) return <NotYet view="applications" go={go} />;

  const ready = scanned.has('applications') && working !== 'applications';
  const leftovers = tools.leftovers.filter((l) => !aside.some((q) => q.id === l.id));
  const chosen = leftovers.filter((l) => !off.has(l.id));
  const total = chosen.reduce((s, l) => s + l.bytes, 0);
  const scan = () => scanTool('applications');
  const action: Action = !ready
    ? { label: t('actScan'), onClick: scan, working: working === 'applications' }
    : tab === 'tabLeftovers' && total > 0
      ? { label: t('actQuarantine'), note: t('selected', { size: size(total) }), other: { label: t('actAgain'), onClick: scan },
          onClick: () => setAside(chosen.map((l) => ({ id: l.id, name: l.app, from: l.path, bytes: l.bytes, daysLeft: retention }))) }
      : { label: t('actAgain'), onClick: scan };
  const intro = { tabUnused: t('unusedIntro'), tabLeftovers: t('leftoversIntro', { days: count(retention) }), tabQuarantine: t('quarantineIntro') }[tab];

  return (
    <Page title={t('appsTitle')} dock={<Dock action={action} drive={cleanup.drive} />}>
      <div role="tablist" className="card inline-flex gap-1 p-1">
        {TABS.map((id) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className="rounded-[14px] px-4 py-1.5 text-soft aria-selected:bg-solid aria-selected:font-medium aria-selected:text-ink">
            {t(id)}
          </button>
        ))}
      </div>
      <p className="my-5 max-w-[62ch] text-soft">{intro}</p>

      {tab === 'tabUnused' && ready && (
        <ul className="card divide-y divide-line">
          {tools.unused.map((a) => (
            <Line key={a.id} name={a.name} bytes={a.bytes} detail={a.evidence} side={a.lastUsed ? t('lastOpened', { date: date(a.lastUsed) }) : t('unknownUse')} />
          ))}
        </ul>
      )}
      {tab === 'tabLeftovers' && ready && leftovers.length > 0 && (
        <ul className="card divide-y divide-line">
          {leftovers.map((l) => (
            <Line key={l.id} name={l.app} path={l.path} bytes={l.bytes} detail={l.evidence}
              check={{ on: !off.has(l.id), toggle: () => setOff((old) => { const n = new Set(old); if (!n.delete(l.id)) n.add(l.id); return n; }) }} />
          ))}
        </ul>
      )}
      {tab === 'tabLeftovers' && ready && leftovers.length === 0 && <p className="card px-6 py-5">{t('nothing')}</p>}
      {tab === 'tabQuarantine' && (aside.length === 0 ? <p className="card px-6 py-5">{t('quarantineEmpty')}</p> : (
        <ul className="card divide-y divide-line">
          {aside.map((q) => (
            <Line key={q.id} name={q.name} path={q.from} bytes={q.bytes} detail={t('daysLeft', { n: count(q.daysLeft) })}
              button={{ label: t('restore'), onClick: () => restore(q.id) }} />
          ))}
        </ul>
      ))}
    </Page>
  );
}

function Line({ name, path, bytes, detail, side, check, button }: {
  name: string; path?: string; bytes: number; detail: string; side?: string;
  check?: { on: boolean; toggle: () => void }; button?: { label: string; onClick: () => void };
}) {
  return (
    <li className="flex items-start gap-3.5 px-5 py-4">
      {check && <input type="checkbox" className="mt-1 shrink-0" aria-label={t('select', { name })} checked={check.on} onChange={check.toggle} />}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{name}</p>
        {path && <p className="text-sm break-all"><bdi dir="ltr">{path}</bdi></p>}
        <p className="text-sm text-soft">{detail}</p>
      </div>
      <div className="shrink-0 text-end">
        <p className="font-medium">{size(bytes)}</p>
        {side && <p className="text-sm text-soft">{side}</p>}
        {button && <button className="text-sm text-teal underline underline-offset-4" onClick={button.onClick}>{button.label}</button>}
      </div>
    </li>
  );
}
