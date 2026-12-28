import { useState } from 'react';
import type { Folder } from '../preview';
import { size, t } from '../text';
import { treemap } from '../treemap';
import { Dock, Page } from '../ui';
import { NotYet, type ViewProps } from './shared';

// Teal to indigo by rank, all dark enough for white text.
const COLORS = ['#0a7d76', '#14718a', '#2a6399', '#3b58ae', '#4a50bd', '#5a4aa8', '#54607a'];

export function Lens({ cleanup, state, go }: ViewProps) {
  const { tools, scanned, working, scanTool } = state;
  const [trail, setTrail] = useState<Folder[]>([]);
  if (!tools) return <NotYet view="lens" go={go} />;

  const ready = scanned.has('lens') && working !== 'lens';
  const here = trail.at(-1) ?? tools.drive;
  const parent = trail.length > 1 ? trail.at(-2)! : tools.drive;
  const items = [...(here.children ?? [])].sort((a, b) => b.bytes - a.bytes);
  const boxes = treemap(items.map((i) => i.bytes), { x: 0, y: 0, w: 100, h: 56 });
  return (
    <Page title={t('lensTitle')} intro={t('lensIntro')}
      dock={<Dock drive={cleanup.drive} action={{ label: t(ready ? 'actAgain' : 'actScan'), onClick: () => scanTool('lens'), working: working === 'lens' }} />}>
      {ready && (
        <>
          <div className="mb-3 flex min-h-8 flex-wrap items-baseline justify-between gap-x-4">
            <p className="text-lg font-medium">{[tools.drive, ...trail].map((f) => f.name).join(' \\ ')} <span className="font-normal text-soft">{size(here.bytes)}</span></p>
            {trail.length > 0 && <button className="text-teal underline underline-offset-4" onClick={() => setTrail(trail.slice(0, -1))}>{t('back', { name: parent.name })}</button>}
          </div>
          <div className="relative h-[max(17rem,calc(100dvh-25.5rem))] w-full" key={here.name}>
            {items.map((f, i) => {
              const b = boxes[i];
              if (!b) return null;
              const small = b.w < 12 || b.h < 12;
              return (
                <button key={f.name} disabled={!f.children} onClick={() => setTrail([...trail, f])} title={t('folderLabel', { name: f.name, size: size(f.bytes) })}
                  aria-label={t('folderLabel', { name: f.name, size: size(f.bytes) })}
                  className="block-tile absolute p-[3px] text-start text-white disabled:cursor-default"
                  style={{ left: `${b.x}%`, width: `${b.w}%`, top: `${(b.y / 56) * 100}%`, height: `${(b.h / 56) * 100}%` }}>
                  <span className="flex size-full flex-col overflow-hidden rounded-[14px] p-3" style={{ background: COLORS[Math.min(i, COLORS.length - 1)] }}>
                    <span className={`truncate font-medium ${small ? 'text-xs' : ''}`}>{f.name}</span>
                    <span className={small ? 'text-xs' : 'text-sm'}>{size(f.bytes)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </Page>
  );
}
