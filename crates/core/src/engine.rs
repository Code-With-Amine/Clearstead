use crate::{
    model::*,
    scan::{find, Found, FoundFile},
};
use std::{
    cmp::Reverse,
    collections::{HashMap, HashSet},
    fmt, fs, io,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

const SHOWN_ITEMS: usize = 20;

#[derive(Debug)]
pub enum EngineError {
    /// The request names a scan that is not the latest one.
    OutOfDate,
    Io(io::Error),
}

impl fmt::Display for EngineError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::OutOfDate => f.write_str("This scan is out of date."),
            Self::Io(e) => e.fmt(f),
        }
    }
}
impl std::error::Error for EngineError {}
impl From<io::Error> for EngineError {
    fn from(e: io::Error) -> Self {
        Self::Io(e)
    }
}

enum Snapshot {
    Files {
        files: HashSet<FoundFile>,
        dirs: HashSet<PathBuf>,
    },
    Bin(BinInfo),
}

struct Scan {
    id: String,
    snapshots: HashMap<CategoryId, Snapshot>,
}

pub struct Engine<P> {
    platform: P,
    clock: fn() -> SystemTime,
    count: u64,
    last: Option<Scan>,
}

fn collect(locations: &[crate::Location], now: SystemTime) -> Found {
    let mut all = Found::default();
    for l in locations {
        let f = find(l, now);
        all.files.extend(f.files);
        all.dirs.extend(f.dirs);
        all.items.extend(f.items);
    }
    all
}

fn millis(t: SystemTime) -> u64 {
    t.duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

impl<P: PlatformScanner> Engine<P> {
    pub fn new(platform: P) -> Self {
        Self::with_clock(platform, SystemTime::now)
    }

    pub fn with_clock(platform: P, clock: fn() -> SystemTime) -> Self {
        Self {
            platform,
            clock,
            count: 0,
            last: None,
        }
    }

    pub fn drive(&self) -> Result<DriveInfo, EngineError> {
        Ok(self.platform.drive()?)
    }

    /// Open app that prevents cleaning. If open apps can't be listed, assume it is open.
    fn blocker(source: &Source, running: Option<&HashSet<String>>) -> Option<String> {
        let owner = source.owner.as_ref()?;
        running
            .is_none_or(|r| r.contains(owner.process))
            .then(|| owner.name.to_owned())
    }

    pub fn scan(&mut self) -> ScanReport {
        let now = (self.clock)();
        let running = self.platform.running().ok();
        let elevated = self.platform.is_elevated();
        let mut snapshots = HashMap::new();
        let mut categories = vec![];

        for source in self.platform.sources() {
            let needs_admin = source.needs_admin && !elevated;
            let (bytes, files, items, snapshot) = match &source.contents {
                _ if needs_admin => (0, 0, vec![], None),
                Contents::RecycleBin => {
                    let bin = self.platform.recycle_bin().unwrap_or_default();
                    (bin.bytes, bin.files, vec![], Some(Snapshot::Bin(bin)))
                }
                Contents::Folders(locations) => {
                    let mut found = collect(locations, now);
                    found.items.sort_by_key(|i| Reverse(i.bytes));
                    found.items.truncate(SHOWN_ITEMS);
                    let items = found
                        .items
                        .iter()
                        .map(|i| FoundItem {
                            path: i.path.display().to_string(),
                            bytes: i.bytes,
                            modified: millis(i.modified),
                        })
                        .collect();
                    let files: HashSet<_> = found.files.into_iter().collect();
                    let bytes = files.iter().map(|f| f.bytes).sum();
                    let count = files.len() as u64;
                    (
                        bytes,
                        count,
                        items,
                        Some(Snapshot::Files {
                            files,
                            dirs: found.dirs.into_iter().collect(),
                        }),
                    )
                }
            };
            if let Some(s) = snapshot {
                snapshots.insert(source.id, s);
            }
            categories.push(Category {
                id: source.id,
                group: source.group,
                bytes,
                files,
                recommended: source.recommended,
                needs_admin,
                blocked_by: Self::blocker(&source, running.as_ref()),
                items,
            });
        }

        self.count += 1;
        let id = format!("{}-{}", millis(now), self.count);
        self.last = Some(Scan {
            id: id.clone(),
            snapshots,
        });
        ScanReport {
            scan_id: id,
            categories,
        }
    }

    /// Deletes only what the latest scan recorded and a fresh check still allows.
    pub fn clean(&mut self, scan_id: &str, ids: &[CategoryId]) -> Result<CleanResult, EngineError> {
        if self.last.as_ref().is_none_or(|s| s.id != scan_id) {
            return Err(EngineError::OutOfDate);
        }
        let Some(mut scan) = self.last.take() else {
            return Err(EngineError::OutOfDate);
        };
        let elevated = self.platform.is_elevated();
        let mut result = CleanResult::default();

        for source in self.platform.sources() {
            if !ids.contains(&source.id) {
                continue;
            }
            let Some(snapshot) = scan.snapshots.remove(&source.id) else {
                continue;
            };
            let running = self.platform.running().ok();
            let blocked = Self::blocker(&source, running.as_ref()).is_some() || (source.needs_admin && !elevated);
            match (snapshot, &source.contents) {
                (Snapshot::Files { files, dirs }, Contents::Folders(locations)) => {
                    if blocked {
                        result.skipped_files += files.len() as u64;
                        continue;
                    }
                    let fresh = collect(locations, (self.clock)());
                    remove_matching(&self.platform, locations, files, dirs, fresh, &mut result);
                }
                (Snapshot::Bin(seen), Contents::RecycleBin) => {
                    // Something was added or restored since the review: leave it all.
                    if self.platform.recycle_bin()? != seen {
                        result.skipped_files += seen.files;
                    } else if seen.files > 0 {
                        self.platform.empty_recycle_bin()?;
                        let left = self.platform.recycle_bin()?;
                        result.freed_bytes += seen.bytes.saturating_sub(left.bytes);
                        result.removed_files += seen.files.saturating_sub(left.files);
                        result.skipped_files += left.files;
                    }
                }
                _ => {}
            }
        }
        Ok(result)
    }
}

fn remove_matching(
    platform: &impl PlatformScanner,
    locations: &[crate::Location],
    mut reviewed: HashSet<FoundFile>,
    reviewed_dirs: HashSet<PathBuf>,
    fresh: Found,
    result: &mut CleanResult,
) {
    let root_of = |p: &Path| locations.iter().map(|l| l.root.as_path()).find(|r| p.starts_with(r));
    for f in fresh.files {
        // Path, size and time must all match what was reviewed.
        if !reviewed.remove(&f) {
            continue;
        }
        let Some(root) = root_of(&f.path) else { continue };
        match platform.remove_file(root, &f.path, f.bytes, f.modified) {
            Ok(()) => {
                result.freed_bytes += f.bytes;
                result.removed_files += 1;
            }
            Err(e) if e.kind() == io::ErrorKind::NotFound => {}
            Err(_) => result.skipped_files += 1,
        }
    }
    // Reviewed files that changed or no longer qualify.
    result.skipped_files += reviewed
        .iter()
        .filter(|f| fs::symlink_metadata(&f.path).is_ok())
        .count() as u64;

    let mut dirs: Vec<_> = fresh.dirs.into_iter().filter(|d| reviewed_dirs.contains(d)).collect();
    dirs.sort_by_key(|d| Reverse(d.components().count()));
    for d in dirs {
        // Not recursive: fails harmlessly unless the folder is empty.
        if let Some(root) = root_of(&d) {
            let _ = platform.remove_dir(root, &d);
        }
    }
}
