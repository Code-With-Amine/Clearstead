import { useState } from 'react';
import { t } from '../text';
import { Dock, Page } from '../ui';
import { NotYet, type ViewProps } from './shared';

export function Maintenance({ cleanup, state, go }: ViewProps) {
  const { tools, scanned, working, scanTool } = state;
  const [startup, setStartup] = useState(false);
  if (!tools) return <NotYet view="maintenance" go={go} />;
  const ready = scanned.has('maintenance') && working !== 'maintenance';
  return (
    <Page title={t('maintenanceTitle')}
      dock={<Dock drive={cleanup.drive} action={{ label: t(ready ? 'actAgain' : 'actCheck'), onClick: () => scanTool('maintenance'), working: working === 'maintenance' }} />}>
      <label className="card flex cursor-pointer items-center justify-between gap-6 p-6">
        <span><span className="block text-lg font-medium">{t('startupTitle')}</span><span className="text-soft">{t('startupAbout')}</span></span>
        <input type="checkbox" role="switch" checked={startup} onChange={() => setStartup(!startup)} className="peer sr-only" />
        <span aria-hidden="true" className="relative h-7 w-12 shrink-0 rounded-full bg-used transition-colors peer-checked:bg-teal peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-teal after:absolute after:start-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
      </label>
      <section className="card mt-5 p-6">
        <h2 className="text-lg font-medium">{t('diskTitle')}</h2>
        <p className="text-sm font-medium text-indigo">{t('diskVersion')}</p>
        <p className="text-soft">{t('diskAbout')}</p>
        <p className="mt-4 rounded-[14px] bg-amber-bg px-4 py-3 text-amber-ink">{t('diskWarning')}</p>
        {ready && (
          <ul className="mt-3 divide-y divide-line">
            {tools.disk.map((d) => (
              <li key={d.name} className="flex justify-between gap-4 py-3">
                <span><span className="block">{d.name}, {d.format}</span><span className="text-sm text-soft">{d.note}</span></span>
                <span className="font-medium">{d.health}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}
