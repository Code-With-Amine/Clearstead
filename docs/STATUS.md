# Status (2026-12-28)

Milestone 1 is nearly done.

## Working
- All 20 Rust safety tests pass: 14 for the engine, 6 for the admin helper and checked deletion.
- GitHub Actions builds the installer and portable zip, and runs all tests, on a clean Windows machine. The built installer has not been installed and tried yet.
- The desktop app opens, shows the real drive and scans the real PC.
- The desktop app is rebuilt with the new interface and scans the real PC. The full `cargo clippy` check passes.
- First real clean, 2026-12-28: 47 MB, 309 files deleted, 3 locked files skipped. Chrome's passwords, cookies, history, bookmarks and sessions, and the unticked npm cache, were identical before and after.
- New interface: Smart Care, Cleanup, Applications, My Clutter, Space Lens, Maintenance and Settings. Only Cleanup has an engine. In the desktop app the other tools say "not available yet"; sample data for them appears only in the browser preview.

## Left in Milestone 1
- Elevated helper: starts, connects, scans and closes correctly when started from a full-rights program (`cargo run -p clearstead-windows --example helper`, scan only). Still to test: the "Include Windows folders" button from a normal Windows account, where Windows shows its permission prompt.

Programs started with `runas /trustlevel:0x20000` can't get admin rights back, so that is not a valid way to test it. Security software may ask before each newly built program starts.

## Demo video and website
1. Start the interface: `npm run dev` in `app`.
2. In `demo`: `npm run record`, then `bash encode.sh`. This writes the video, poster and chapter times into `website`. `node stills.mjs` renews the pictures.
3. In `website`: `npm run build`, then `npx vercel --prod`.

Live at https://clearstead-nine.vercel.app (Vercel project `clearstead`).

See [HANDOFF.md](../HANDOFF.md) for making a release.
