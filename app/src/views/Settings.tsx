import { useEffect, useState, type ReactNode } from 'react';
import { count, t } from '../text';
import { Page } from '../ui';

type Theme = 'system' | 'light' | 'dark';
const LANGUAGES = [['en', 'English'], ['fr', 'Français'], ['ar', 'العربية']] as const;

export function useSettings() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  });
  const [retention, setRetention] = useState(30);
  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return { theme, setTheme, retention, setRetention };
}

export function Settings({ settings: s, available }: { settings: ReturnType<typeof useSettings>; available: boolean }) {
  return (
    <Page title={t('settingsTitle')}>
      <div className="card divide-y divide-line">
        <Field id="theme" label={t('theme')}>
          <select id="theme" className={select} value={s.theme} onChange={(e) => s.setTheme(e.target.value as Theme)}>
            <option value="system">{t('themeSystem')}</option><option value="light">{t('themeLight')}</option><option value="dark">{t('themeDark')}</option>
          </select>
        </Field>
        <Field id="language" label={t('language')}>
          <select id="language" className={select} defaultValue="en">
            {LANGUAGES.map(([id, name]) => <option key={id} value={id} disabled={id !== 'en'}>{id === 'en' ? name : t('notTranslated', { name })}</option>)}
          </select>
        </Field>
        <Field id="retention" label={t('retention')} note={available ? undefined : t('retentionNote')}>
          <select id="retention" className={select} disabled={!available} value={s.retention} onChange={(e) => s.setRetention(Number(e.target.value))}>
            {[14, 30, 60].map((n) => <option key={n} value={n}>{t('days', { n: count(n) })}</option>)}
          </select>
        </Field>
      </div>
    </Page>
  );
}

const select = 'rounded-xl border border-line bg-solid px-3 py-2 text-ink disabled:opacity-60';
const Field = ({ id, label, note, children }: { id: string; label: string; note?: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
    <div><label htmlFor={id}>{label}</label>{note && <p className="text-sm text-soft">{note}</p>}</div>
    {children}
  </div>
);
