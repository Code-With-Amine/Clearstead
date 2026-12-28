use std::{
    fs::{self, Metadata},
    path::{Component, Path, PathBuf},
    time::{Duration, SystemTime},
};

#[derive(Clone, Copy, Debug)]
pub enum Rule {
    /// Whole top-level items in which nothing is newer than this age.
    OldItems(Duration),
    /// Everything inside. Only for folders that hold nothing but cache.
    Everything,
    /// Files directly inside whose names start and end with these.
    Named { prefix: &'static str, suffix: &'static str },
}

#[derive(Clone, Debug)]
pub struct Location {
    pub(crate) root: PathBuf,
    pub(crate) rule: Rule,
}

impl Location {
    /// Returns `None` for paths too broad to be a cache, such as `C:\` or `C:\Users`.
    pub fn new(root: PathBuf, rule: Rule) -> Option<Self> {
        let depth = root.components().filter(|c| matches!(c, Component::Normal(_))).count();
        let plain = !root.components().any(|c| matches!(c, Component::ParentDir));
        (root.is_absolute() && plain && depth >= 2).then_some(Self { root, rule })
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub(crate) struct FoundFile {
    pub path: PathBuf,
    pub bytes: u64,
    pub modified: SystemTime,
}

#[derive(Debug)]
pub(crate) struct Item {
    pub path: PathBuf,
    pub bytes: u64,
    pub modified: SystemTime,
}

#[derive(Debug, Default)]
pub(crate) struct Found {
    pub files: Vec<FoundFile>,
    pub dirs: Vec<PathBuf>,
    pub items: Vec<Item>,
}

/// Any redirecting entry: symlinks, junctions, cloud placeholders.
fn is_link(m: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const REPARSE_POINT: u32 = 0x400;
        m.file_attributes() & REPARSE_POINT != 0
    }
    #[cfg(not(windows))]
    {
        m.file_type().is_symlink()
    }
}

/// The later of creation and modification. Extracted files often carry old
/// modification dates, so creation shows when they arrived.
fn newest(m: &Metadata) -> Option<SystemTime> {
    let modified = m.modified().ok()?;
    Some(m.created().map_or(modified, |c| c.max(modified)))
}

struct Tree {
    files: Vec<FoundFile>,
    dirs: Vec<PathBuf>,
    newest: SystemTime,
    /// False if a link or unreadable entry was left out.
    complete: bool,
}

fn walk(root: &Path, root_time: SystemTime) -> Tree {
    let mut t = Tree {
        files: vec![],
        dirs: vec![],
        newest: root_time,
        complete: true,
    };
    let mut stack = vec![root.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else {
            t.complete = false;
            continue;
        };
        t.dirs.push(dir);
        for entry in entries {
            // DirEntry::metadata does not follow links.
            let Some((path, m)) = entry.ok().and_then(|e| Some((e.path(), e.metadata().ok()?))) else {
                t.complete = false;
                continue;
            };
            let Some(time) = newest(&m).filter(|_| !is_link(&m)) else {
                t.complete = false;
                continue;
            };
            t.newest = t.newest.max(time);
            if m.is_dir() {
                stack.push(path);
            } else if let Ok(modified) = m.modified() {
                t.files.push(FoundFile {
                    path,
                    bytes: m.len(),
                    modified,
                });
            }
        }
    }
    t
}

fn total(files: &[FoundFile]) -> u64 {
    files.iter().map(|f| f.bytes).sum()
}

pub(crate) fn find(location: &Location, now: SystemTime) -> Found {
    let mut found = Found::default();
    let root = &location.root;
    let Ok(root_meta) = fs::symlink_metadata(root) else {
        return found;
    };
    if !root_meta.is_dir() || is_link(&root_meta) {
        return found;
    }

    if let Rule::Everything = location.rule {
        let mut t = walk(root, SystemTime::UNIX_EPOCH);
        t.dirs.retain(|d| d != root);
        if !t.files.is_empty() {
            found.items.push(Item {
                path: root.clone(),
                bytes: total(&t.files),
                modified: t.newest,
            });
        }
        found.files = t.files;
        found.dirs = t.dirs;
        return found;
    }

    let Ok(entries) = fs::read_dir(root) else { return found };
    for entry in entries.flatten() {
        let Ok(m) = entry.metadata() else { continue };
        let Some(time) = newest(&m) else { continue };
        if is_link(&m) {
            continue;
        }
        let path = entry.path();
        let single = || {
            m.modified().ok().map(|modified| FoundFile {
                path: path.clone(),
                bytes: m.len(),
                modified,
            })
        };
        let (files, dirs, time) = match location.rule {
            Rule::OldItems(age) => {
                // An error means the time is in the future: treat it as new.
                let old = |t: SystemTime| now.duration_since(t).is_ok_and(|d| d >= age);
                if !old(time) {
                    continue;
                }
                if m.is_dir() {
                    let t = walk(&path, time);
                    if !t.complete || !old(t.newest) {
                        continue;
                    }
                    (t.files, t.dirs, t.newest)
                } else {
                    (single().into_iter().collect(), vec![], time)
                }
            }
            Rule::Named { prefix, suffix } => {
                let name = entry.file_name().to_string_lossy().to_lowercase();
                if m.is_dir() || !name.starts_with(prefix) || !name.ends_with(suffix) {
                    continue;
                }
                (single().into_iter().collect(), vec![], time)
            }
            Rule::Everything => unreachable!("handled above"),
        };
        found.items.push(Item {
            path,
            bytes: total(&files),
            modified: time,
        });
        found.files.extend(files);
        found.dirs.extend(dirs);
    }
    found
}
