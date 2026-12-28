import { useState } from 'react';
import { canClean, type Category, type Group } from '../platform';
import { date, files, size, t, text } from '../text';
import { Dock, Page } from '../ui';
import { cleanAction, Outcome, type ViewProps } from './shared';

const GROUPS: Group[] = ['windows', 'browsers', 'developer'];

export function Cleanup({ cleanup }: ViewProps) {
  const { report, selected, busy, drive, total, toggle, includeAdmin } = cleanup;
  return (
    <Page title={t('cleanupTitle')} intro={t('cleanupIntro')} dock={<Dock action={cleanAction(cleanup)} drive={drive} clearing={total} />}>
      <Outcome cleanup={cleanup} />
      {report && GROUPS.map((group) => {
        const rows = report.categories.filter((c) => c.group === group);
        return rows.length > 0 && (
          <section key={group} className="mb-7" aria-labelledby={`group-${group}`}>
            <div className="mb-2 flex items-baseline justify-between px-1">
              <h2 id={`group-${group}`} className="text-lg font-medium">{text.groups[group]}</h2>
              <p className="text-soft">{size(rows.filter(canClean).reduce((s, c) => s + c.bytes, 0))}</p>
            </div>
            <ul className="card divide-y divide-line">
              {rows.map((c) => <Row key={c.id} category={c} checked={selected.has(c.id)} disabled={!!busy} onToggle={() => toggle(c.id)} />)}
            </ul>
            {rows.some((c) => c.needsAdmin) && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-1">
                <button className="rounded-full border border-line bg-solid px-5 py-2" onClick={includeAdmin} disabled={!!busy}>{t('includeAdmin')}</button>
                <p className="text-sm text-soft">{t('adminAbout')}</p>
              </div>
            )}
          </section>
        );
      })}
      <p className="max-w-[70ch] px-1 text-sm text-soft">{t('never')}</p>
    </Page>
  );
}

function Row({ category: c, checked, disabled, onToggle }: { category: Category; checked: boolean; disabled: boolean; onToggle: () => void }) {
  const [open, setOpen] = useState(false);
  const { name, about } = text.categories[c.id];
  const ok = canClean(c);
  const note = c.blockedBy ? t('blocked', { app: c.blockedBy }) : c.needsAdmin ? t('admin') : c.bytes === 0 ? t('nothing') : '';
  return (
    <li className="px-5 py-3.5">
      <div className="flex items-start gap-3.5">
        <input type="checkbox" className="mt-1 shrink-0" aria-label={t('select', { name })} checked={checked && ok} disabled={disabled || !ok} onChange={onToggle} />
        <div className="min-w-0 flex-1">
          <p>{name}</p>
          <p className="text-sm text-soft">{about}</p>
          {note && <p className="text-sm font-medium">{note}</p>}
        </div>
        {c.bytes > 0 && (
          <div className="shrink-0 text-end">
            <p className="font-medium">{size(c.bytes)}</p>
            {c.items.length === 0 ? <p className="text-sm text-soft">{files(c.files)}</p> : (
              <button className="text-sm text-teal underline underline-offset-4" aria-expanded={open} aria-label={t('show', { name })} onClick={() => setOpen(!open)}>{files(c.files)}</button>
            )}
          </div>
        )}
      </div>
      {open && c.items.length > 0 && (
        <div className="ms-8 mt-3 border-s-2 border-line ps-4 text-sm">
          <p className="text-soft">{t('largest')}</p>
          <ul>
            {c.items.map((i) => (
              <li key={i.path} className="flex flex-wrap justify-between gap-x-4 py-1">
                <bdi dir="ltr" className="break-all">{i.path}</bdi>
                <span className="text-soft">{size(i.bytes)}, {t('modified', { date: date(i.modified) })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
