import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import chapters from './chapters.json';
import { fileUrl, files, latestUrl, release, repoUrl } from './release';

const features: { name: string; image: string; alt: string; status: string; text: string[] }[] = [
  { name: 'Smart Care', image: 'smart', alt: 'Smart Care results grouped by what can be cleared', status: 'Cleanup is built; the other groups are planned',
    text: ['One scan groups what it finds by name and size. Open any group to see its largest files.', 'Untick what you want to keep. Clean removes only what is still ticked, and skips files that are in use.'] },
  { name: 'Leftover Hunter and 30-day quarantine', image: 'leftovers', alt: 'Folders left behind by removed apps, each with a reason', status: 'Planned, shown with sample data',
    text: ['Uninstalled apps often leave folders behind. Clearstead lists each one with the reason it looks abandoned.', 'Leftovers are set aside for 30 days first, so you can put one back if you need it.'] },
  { name: 'Unused App Advisor', image: 'unused', alt: 'Large apps with the date each was last opened', status: 'Planned, shown with sample data',
    text: ['See large apps you have stopped opening, with the date of the last launch. When Windows has no record, it says so.', 'Removing an app always runs that app\u2019s own uninstaller.'] },
  { name: 'Duplicate folder and app-copy detector', image: 'duplicates', alt: 'Two identical folders compared side by side', status: 'Planned, shown with sample data',
    text: ['Finds folders whose contents match exactly, file by file, and explains which copy is worth keeping.', 'One copy always stays. Shortcuts and linked folders are recognized, so they are never counted twice.'] },
  { name: 'Space Lens', image: 'lens', alt: 'A map of a drive where bigger blocks are bigger folders', status: 'Planned, shown with sample data',
    text: ['Your drive as a map: the bigger the block, the more space it takes. Select a block to look inside.'] },
  { name: 'Startup Auto-Clean', image: 'startup', alt: 'The switch that turns on cleaning at startup', status: 'Planned, shown with sample data',
    text: ['Clears the caches you chose a few minutes after you sign in, then closes.', 'Nothing stays in the background, so it uses 0 MB of memory once it is done.'] },
];

const roadmap = [
  ['Disk health and imaging', 'Reads what a drive reports about its health, and copies a failing disk to an image file before anything else is tried.'],
  ['Guided recovery', 'Explains each repair option and its risks. Recovered files are never written back to the damaged disk.'],
  ['App and folder relocator', 'Moves large folders to another drive and leaves a link behind, so apps still find them.'],
];

const never = [
  ['Saved passwords', 'and sign-in details in any browser'],
  ['Cookies and open sessions', 'so you stay signed in'],
  ['Bookmarks and history', 'in Chrome, Edge, Brave and Firefox'],
  ['Your documents and photos', 'the Recycle Bin is emptied only if you tick it'],
  ['Files that are in use', 'they are skipped, and no app is forced to close'],
  ['Anything you didn\u2019t approve', 'you see each group and its size, then confirm'],
];

export default function App() {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = () => dialog.current?.showModal();
  return (
    <>
      <a href="#main" className="absolute start-4 -top-20 z-50 rounded-lg bg-white px-4 py-2 focus:top-4">Skip to content</a>
      <div className="sky">
        <header className="fixed inset-x-0 top-0 z-20 px-4 pt-4 sm:px-6">
          <div className="mx-auto flex max-w-6xl items-center justify-between rounded-full bg-white/80 py-2 ps-5 pe-2 shadow-[0_6px_24px_rgb(20_42_51/0.08)] backdrop-blur-xl">
            <a href="#top" className="flex items-center gap-2.5 text-lg font-medium"><img src="/favicon.svg" alt="" width="30" height="30" />Clearstead</a>
            <nav aria-label="Page" className="hidden gap-8 text-base md:flex">
              <a className="hover:text-teal" href="#features">Features</a><a className="hover:text-teal" href="#demo">Demo</a><a className="hover:text-teal" href="#safety">Safety</a>
            </nav>
            <button className="accent rounded-full px-5 py-2 text-base font-medium" onClick={open}>Download</button>
          </div>
        </header>

        <section id="top" className="mx-auto max-w-6xl px-5 pt-32 pb-24 text-center sm:px-8 lg:pt-36">
          <h1 className="mx-auto max-w-4xl text-[clamp(2.5rem,6vw,4.6rem)] leading-[1.06] font-medium tracking-[-0.02em]">The Windows cleaner that shows you first</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-soft sm:text-xl">100% free. Open source. Zero ads. Zero scareware.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button className="accent rounded-full px-7 py-3.5 text-lg font-medium shadow-[0_14px_34px_rgb(40_70_150/0.32)]" onClick={open}>Download for Windows</button>
            <button className="rounded-full bg-white/80 px-6 py-3.5 text-lg hover:bg-white" onClick={open}>Portable version</button>
          </div>
          <p className="mt-4 text-base text-soft">{release ? `Version ${release.version}. Windows 10 and 11.` : 'No release yet: version 0.1.0 is in testing. Windows 10 and 11.'}</p>
          <Preview />
        </section>
      </div>

      <main id="main">
        <section id="features" className="mx-auto max-w-6xl space-y-24 px-5 py-20 sm:px-8 lg:space-y-32">
          {features.map((f, i) => (
            <article key={f.name} className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14">
              <div className={`lg:col-span-5 ${i % 2 ? 'lg:order-2' : ''}`}>
                <h2 className="text-3xl leading-tight font-medium sm:text-4xl">{f.name}</h2>
                <p className="mt-3 inline-block rounded-full bg-indigo/10 px-3 py-1 text-sm font-medium text-indigo">{f.status}</p>
                {f.text.map((p) => <p key={p} className="mt-4 max-w-prose text-soft">{p}</p>)}
              </div>
              <img src={`/media/${f.image}.webp`} alt={f.alt} width="1200" height="800" loading="lazy" className="frame h-auto w-full rounded-[20px] lg:col-span-7" />
            </article>
          ))}
        </section>

        <Demo />

        <section id="roadmap" className="mx-auto max-w-6xl px-5 pb-28 sm:px-8">
          <h2 className="text-4xl leading-tight font-medium sm:text-5xl">Planned for version 1.1</h2>
          <dl className="mt-10 grid gap-10 md:grid-cols-3">
            {roadmap.map(([name, about]) => <div key={name}><dt className="text-xl font-medium">{name}</dt><dd className="mt-2 text-soft">{about}</dd></div>)}
          </dl>
        </section>

        <section id="safety" className="bg-deep text-[#e9f2f4]">
          <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
            <h2 className="max-w-3xl text-4xl leading-tight font-medium sm:text-5xl">What Clearstead never deletes</h2>
            <ul className="mt-12 grid gap-x-14 sm:grid-cols-2">
              {never.map(([what, why]) => (
                <li key={what} className="border-t border-white/15 py-5"><span className="block text-xl font-medium">{what}</span><span className="text-[#a9bcc4]">{why}</span></li>
              ))}
            </ul>
            <div className="mt-14 grid gap-10 text-[#c3d2d8] md:grid-cols-2 md:gap-14">
              <div>
                <h3 className="text-xl font-medium text-white">Free software under GPL-3.0</h3>
                <p className="mt-2">Anyone can read, change and share the code. There are no accounts, no tracking and no paid version. <A href={repoUrl}>Read the source</A>{' '} <A href="https://www.gnu.org/licenses/gpl-3.0.html">Read the license</A></p>
              </div>
              <div>
                <h3 className="text-xl font-medium text-white">About the Windows warning</h3>
                <p className="mt-2">Windows SmartScreen may say it doesn’t recognize the app, because the first releases won’t have a paid signing certificate. Before you run it, compare the file’s SHA-256 checksum with the one shown on this page.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="sky">
        <div className="mx-auto max-w-6xl px-5 py-20 text-center sm:px-8">
          <h2 className="text-4xl font-medium">Get Clearstead</h2>
          <button className="accent mt-7 rounded-full px-7 py-3.5 text-lg font-medium" onClick={open}>Download for Windows</button>
          <p className="mt-4 text-soft">Windows 10 and 11. macOS is coming later.</p>
          <div className="mt-16 flex flex-wrap justify-center gap-x-8 gap-y-2 border-t border-line pt-8 text-base text-soft">
            <A href={latestUrl}>Release notes</A><A href={repoUrl}>GitHub</A>
            <A href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0 license</A>
          </div>
        </div>
      </footer>
      <DownloadDialog dialog={dialog} />
    </>
  );
}

const A = ({ href, children }: { href: string; children: ReactNode }) => <a className="underline underline-offset-4" href={href}>{children}</a>;

const Sources = () => (
  <>
    <source src="/media/clearstead-demo.webm" type="video/webm" />
    <source src="/media/clearstead-demo.mp4" type="video/mp4" />
  </>
);

/** Silent loop under the headline. It can be paused, and waits for a click when motion is reduced. */
function Preview() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {});
  }, []);
  const toggle = () => { const v = video.current; if (v) void (v.paused ? v.play().catch(() => {}) : v.pause()); };
  return (
    <div className="relative mt-12">
      <video ref={video} className="frame aspect-video w-full rounded-[20px] bg-mist sm:rounded-[28px]" poster="/media/clearstead-poster.png" muted loop playsInline preload="metadata"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} aria-label="Silent preview of Clearstead scanning and cleaning sample data">
        <Sources />
      </video>
      <button onClick={toggle} className="absolute end-3 bottom-3 rounded-full bg-white/90 px-4 py-1.5 text-sm font-medium sm:end-5 sm:bottom-5">{playing ? 'Pause' : 'Play'}</button>
    </div>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Demo() {
  const video = useRef<HTMLVideoElement>(null);
  const seek = (at: number) => { const v = video.current; if (v) { v.currentTime = at; v.play().catch(() => {}); } };
  return (
    <section id="demo" className="mx-auto max-w-6xl px-5 pb-28 sm:px-8">
      <h2 className="text-4xl leading-tight font-medium sm:text-5xl">Watch it work</h2>
      <p className="mt-4 max-w-prose text-soft">Recorded from the app’s own interface with sample data. No sound. Cleanup is built; the tools marked as planned are not yet.</p>
      <video ref={video} className="frame mt-9 aspect-video w-full rounded-[20px] bg-mist" poster="/media/clearstead-poster.png" controls muted playsInline preload="none" aria-label="Clearstead demo"><Sources /></video>
      <ul className="mt-5 flex flex-wrap gap-2" aria-label="Chapters">
        {chapters.map((c) => (
          <li key={c.title}><button onClick={() => seek(c.at)} className="rounded-full bg-white px-4 py-2 text-base hover:text-teal"><span className="me-2 text-soft tabular-nums">{clock(c.at)}</span>{c.title}</button></li>
        ))}
      </ul>
    </section>
  );
}

function DownloadDialog({ dialog }: { dialog: RefObject<HTMLDialogElement> }) {
  return (
    <dialog ref={dialog} aria-labelledby="download-title" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()} className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-[24px] bg-white p-0 text-ink">
      <div className="p-7 sm:p-9">
        <h2 id="download-title" className="text-2xl font-medium">{release ? `Download Clearstead ${release.version}` : 'Clearstead isn\u2019t ready to download yet'}</h2>
        {!release && <p className="mt-3 text-soft">The first version is still being tested. These downloads switch on when it is published.</p>}
        <ul className="mt-5 space-y-4">
          {files.map((f) => (
            <li key={f.name} className="rounded-2xl border border-line p-4">
              {release
                ? <a className="accent inline-block rounded-full px-6 py-2.5 font-medium" href={fileUrl(release.version, f.name)}>{f.label}</a>
                : <p className="font-medium">{f.label}</p>}
              <p className="mt-1.5 text-sm text-soft">SHA-256: {release ? <code className="break-all">{release.sha256[f.key]}</code> : 'placeholder, no file published yet'}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5"><A href={latestUrl}>See releases on GitHub</A></p>
        <p className="mt-5 text-soft">Works on Windows 10 and 11. macOS is coming later.</p>
        <button className="mt-6 rounded-full border border-line px-6 py-2.5" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
