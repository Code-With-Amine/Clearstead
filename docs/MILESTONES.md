# Milestones

| # | Milestone | Done when |
|---|---|---|
| 1 | **Cleaner** | Real scan, review and clean work; rules pass tests on dummy folders; nothing outside the allow-list is touched |
| 2 | **Leftover hunter** | Registry, Start Menu and Store apps are cross-checked; quarantine and restore pass a round trip |
| 3 | **Unused app advisor** | Ranked by size x time unused; evidence shown; weak evidence reads "unknown" |
| 4 | **Startup auto-clean** | Opt-in task runs `clearstead-sweep` at logon and exits; removal leaves nothing behind |
| 5 | **Packaging** | Installer and portable build tested on a clean Windows; SHA-256 published; signing applied for |
| 6 | **Website** | Built early in `website/` and hosted on Vercel. Left: real release details in `src/release.ts`; French and Arabic |

## After v1.0

Neither new module is part of v1.0 or of automatic cleaning.

| # | Milestone | Done when |
|---|---|---|
| 7 | **Duplicate folders and app copies** | Exact matches proven by hash; links, hard links and cloud files handled; a changed folder cancels removal; quarantine round trip passes |
| 8 | **App relocator** | Move, verify and undo pass a round trip |
| 9 | **Disk triage** (opt-in) | Health, file system and mount state shown for healthy, RAW and offline test disks; tests confirm nothing was written |
| 10 | **Disk imaging** (opt-in) | Image matches the source by hash; simulated bad sectors are mapped and resumed; same-disk destinations are refused |
| 11 | **Recovery and guided repair** (opt-in) | Files recovered from test images with honest labels; `chkdsk` tested only on disposable virtual disks; system-drive steps cannot be skipped |

Milestones 7 and 8 share move, verify and quarantine code. Milestones 9 to 11 go in order: no repair before imaging works. All disk tests use virtual disks, never a real one.

## Decisions (confirmed 2026-12-25)

| Milestone | Decision |
|---|---|
| 7 | Duplicate folders stay in quarantine for 30 days, with an "Empty now" button |
| 7, 9 | Duplicates go in the main menu; disk tools go under Advanced, hidden until enabled in Settings |
| 10 | Imaging writes an image file only; it never overwrites a whole disk |

## Milestone 1

- [x] Blueprint and safety rules
- [x] Interface: scan, review, confirm, results (sample data)
- [x] Install Rust and Microsoft C++ Build Tools
- [x] `core`: rules, age checks, link handling, tests
- [x] `windows`: locations, open-browser check, measured deletion
- [x] Tauri shell connected to the interface
- [x] Dry run on a real PC (scan only)
- [ ] Elevated helper for Windows folders (works live; the button still needs a test from a normal account)
- [x] Reviewed real clean
