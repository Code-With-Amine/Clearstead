# Handoff

- Website: https://clearstead-nine.vercel.app (Vercel project `clearstead`)
- Code: https://github.com/Code-With-Amine/Clearstead
- Current state of the app: [docs/STATUS.md](docs/STATUS.md)

## What works and what doesn't
Cleanup works. Leftovers, Unused Apps, Duplicates, Space Lens, startup cleaning, quarantine and disk health have designs but no engine. The desktop app says "not available yet" for them. The demo and website label them as planned and use sample data.

## Make a release
1. Set the same version in `app/src-tauri/tauri.conf.json` or `app/src-tauri/Cargo.toml` if it changed, then push.
2. Tag it. GitHub builds the installer, portable zip and checksums into a **draft** release:
   ```
   git tag v0.1.0 && git push origin v0.1.0
   ```
3. Download the draft files, install and test them on a normal Windows account, including **Include Windows folders** in Cleanup. Then publish the draft on GitHub.
4. Copy the version and the two values from `SHA256SUMS.txt` into `website/src/release.ts`. This switches on the download buttons.
5. Publish the website:
   ```
   cd website && npx vercel --prod
   ```

Every push to `main` that changes the app also builds these files. Find them under Actions, in the run's `clearstead` artifact.

## Website and demo video
- Site: `website/`. Videos, poster and pictures: `website/public/media/`.
- To record again: `npm run dev` in `app`, then in `demo` run `node stills.mjs`, `npm run record` and `bash encode.sh`.

## Optional
- Code signing, so SmartScreen warns less. SignPath offers signing to open-source projects.
- A custom domain, under the Vercel project's Domains settings. Link previews pick it up at the next publish.
- A name and trademark check for "Clearstead" before a wide launch.
