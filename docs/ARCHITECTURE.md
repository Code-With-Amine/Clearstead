# Architecture

## Shape

```
React interface (app/src)
        |  typed commands: category ids only, never file paths
Tauri shell (app/src-tauri)
        |
clearstead-core      rules, age checks, reports, quarantine format
        |  PlatformScanner trait
clearstead-windows   known folders, Registry, processes, Recycle Bin
        |
clearstead-sweep     headless program for the scheduled cleanup
```

A macOS adapter later implements `PlatformScanner`. The core and interface stay the same.

Two later modules sit beside the cleaner, not inside it:

```
clearstead-duplicates   folder comparison       TreeReader trait (read-only)
clearstead-disk         disk triage and rescue  DiskInspector, DiskImager, RepairRunner traits
```

`PlatformScanner` gains no disk or duplicate methods. The cleaner and `clearstead-sweep` do not depend on either crate, so a scheduled cleanup has no code path to them.

## Folders

```
Clearstead/
  app/
    src/            interface
    src-tauri/      desktop shell                  (needs Rust)
  crates/
    core/           platform-neutral rules         (needs Rust)
    windows/        Windows adapter                (needs Rust)
    sweep/          scheduled cleanup, no window   (needs Rust)
    duplicates/     exact duplicate folders        (v1.1)
    disk/           disk health and recovery       (v1.1, opt-in)
  website/          Download site (Vite, Vercel)
  demo/             Records the demo video from the real interface
  docs/
```

## Safety rules

1. **Scan, review, then clean.** A clean request names a scan and its category ids. Before deleting, the engine scans again and removes only files whose path, size and time match the review. Each scan can be used once. The interface cannot send a path.
2. **Fixed locations.** Categories come from a built-in list. There is no free-form delete.
3. **Links are never followed.** Junctions and symlinks are skipped, so cleaning cannot leave the intended folder.
4. **Temp age is checked per top-level item.** If anything inside is newer than the limit (default 48 hours, by creation or modification time), the whole item stays.
5. **Browser data is an allow-list.** Only `Cache`, `Code Cache`, `GPUCache` and Firefox `cache2` are eligible, and only while that browser is closed. Cookies, logins, sessions, bookmarks and history are outside the list.
6. **Locked files are skipped and reported.** No process is ever ended.
7. **Results are measured.** The app adds up the files it actually removed, not the estimate.
8. **If open apps can't be listed, browsers count as open** and their caches are left alone.

9. **Location is checked at deletion.** Each file is opened without following links. Its true path, size and time must match the review, and it is deleted through that same open handle. Swapping a folder for a link after the scan has no effect.

## Deleting and undoing

| What | How | Undo |
|---|---|---|
| Caches, temp, dumps | Permanent, after review | No; apps rebuild them |
| Leftover folders | Moved to quarantine | Restore for 30 days |
| Duplicate folders (v1.1) | Moved to quarantine | Restore for 30 days, or free the space with "Empty now" |
| Leftover uninstall entries | Exported, then removed | Restore for 30 days |

Quarantine stays on the same drive, so moves are quick. The app states that space is freed only when quarantine is emptied.

## Admin rights

The app runs as the normal user. Windows folders are available only when the app was started as administrator. Otherwise "Include Windows folders" starts a hidden elevated copy of the app after the Windows permission prompt.

- It knows only the admin categories. Requests are "scan" or a scan id with category ids, never a path.
- It does its own scan and repeats every safety check.
- The pipe has a random name, rejects other computers, and accepts only the process the app started. That process lets the app identify it but not borrow its rights.
- It exits with the app, or after 10 idle minutes.

Known limit: until releases are signed, the permission prompt shows an unknown publisher, and a program that can replace the app's files could misuse that prompt.

The scheduled cleanup runs **without** admin rights. A per-user install folder can be changed by that user's other programs, so an elevated task pointing there would give them admin rights.

## Unused apps

Signals: UserAssist (programs opened from Explorer), Prefetch when readable, and install date. Last-access times are supporting evidence only. Each result shows its evidence and a confidence level. With no reliable signal, it says "unknown" rather than "unused".

## Duplicate folders and app copies (planned, v1.1)

**Finding.** Folders are grouped by total size and file count, then compared by a BLAKE3 tree hash built from relative paths, file contents and alternate data streams. Two folders are "exact" only when the whole tree matches. An unreadable file makes the result "could not verify". Only the topmost matching folder is listed.

**Not counted as wasted space**
- Junctions and symlinks: shown as links with their target, never entered.
- Hard links: files with the same file ID share one copy on disk.
- Cloud-only files (such as OneDrive placeholders): skipped, because reading them would download them.

**Which copy to keep.** Evidence, in order:
1. In use: installed-app entry, shortcut, PATH, service, scheduled task, running process or UserAssist.
2. Location: the installed or system location ranks above an external or archive drive.
3. Freshness and completeness. Exact copies tie here by definition, so this applies only to *similar* app copies. Those are listed separately, for information, with no remove action.

The reasons are shown beside each suggestion. If they conflict or are missing, the app makes no suggestion. A copy with an in-use signal, or in a Windows or Program Files folder, cannot be removed here.

**Removing**
- Nothing is preselected, and at least one verified copy always stays.
- The preview lists every file. Both trees are hashed again just before the move; any change cancels it.
- Quarantine is the default. The Recycle Bin is offered only when the folder fits its limit, because Windows may otherwise delete it permanently.
- Replacing a copy with a junction or hard links is a separate choice, with a warning that later edits affect both locations.

## Disk health, imaging and recovery (planned, v1.1, opt-in)

Under Advanced, hidden until enabled in Settings. It works in stages, and each stage needs its own confirmation.

| Stage | Trait | Access to the source disk |
|---|---|---|
| Triage | `DiskInspector` | Read-only |
| Image | `DiskImager` | Read-only; writes only an image file on another disk |
| Search and recover | works on the image, shadow copies, Recycle Bin or quarantine | Read-only |
| Repair | `RepairRunner` | Runs Windows `chkdsk`; the only stage that can change a disk |

**Triage** shows SMART status, file system, letter and mount state, offline disks and read errors. Many USB adapters hide SMART; that reads "unavailable", never "healthy". For a RAW disk, the app says to cancel Windows' offer to format it.

**Imaging** is recommended before repair for RAW, unmounted or erroring disks.
- It writes an image file only. Cloning over a whole disk is not offered.
- The destination must be a different *physical* disk, with no known health warning and enough free space. A second partition on the same disk is refused.
- FAT32 destinations are refused because of the 4 GB file limit.
- Easy areas are read first and bad areas last. A map file records gaps and allows resuming.
- The source is opened without write access. Windows itself may still write to a mounted volume, so for irreplaceable data the app recommends a hardware write blocker or a lab.
- An encrypted volume stays encrypted in its image. The app never asks for the recovery key.

**Repair** wraps `chkdsk`; there is no custom sector writer.
- Plain `chkdsk` only reports. It needs a recognised file system and does not work on RAW.
- `/f` changes the file system and may turn damaged files into fragments.
- `/r` includes `/f` and reads the whole disk, which can finish off a failing one. It is blocked when health is bad or unknown until an image exists.
- `/scan` is not described as read-only, because Windows may fix problems during it.
- The system drive needs three steps: see the exact command and its effects, confirm a backup, then type the drive letter. Formatting and partition changes are never offered.

**External tools.** The app guides use of TestDisk and PhotoRec but does not bundle or download them. TestDisk can write partition tables, so its guide uses a *copy* of the image.

**Recovery results** carry a confidence label:

| Label | Meaning |
|---|---|
| High | Complete file from quarantine, the Recycle Bin or a shadow copy |
| Medium | File record found and its data areas appear unused |
| Low | Carved by content; name, folder or parts may be missing |
| Unlikely | TRIM probably ran, data was overwritten, or the area is unreadable |

Clicking, disappearing or badly failing disks get one recommendation: stop using the disk and contact a recovery lab. Recovered files, images, maps and logs are never written to the source disk, and this is checked by physical disk, not drive letter.

**Admin rights.** Raw disk access and repair use a separate elevated helper from the cleaner's. It accepts a disk identifier and a named operation, never a command line, and checks the disk's identity again before acting.

## Privacy

Everything runs locally: no server, account or telemetry. The app makes no network requests in v1.0.

## Name

The product name lives in `app/src/brand.ts`. Tauri configuration will need the same value.
