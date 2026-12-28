use clearstead_core::*;
use std::{
    cell::Cell,
    collections::HashSet,
    fs::{self, File},
    io,
    path::{Path, PathBuf},
    rc::Rc,
    time::{Duration, SystemTime},
};

const DAY: Duration = Duration::from_secs(86_400);

/// Runs three days ahead, so files made by a test count as old.
fn later() -> SystemTime {
    SystemTime::now() + 3 * DAY
}

#[derive(Default)]
struct State {
    open: Cell<bool>,
    unlisted: Cell<bool>,
    elevated: Cell<bool>,
    bin: Cell<BinInfo>,
}

struct Fake {
    state: Rc<State>,
    root: PathBuf,
}
// Tests use one thread; the trait asks for Send because the app does not.
unsafe impl Send for Fake {}

impl Fake {
    fn source(&self, id: CategoryId, dir: &str, rule: Rule, needs_admin: bool, owner: Option<Owner>) -> Source {
        let contents = Contents::Folders(Location::new(self.root.join(dir), rule).into_iter().collect());
        Source {
            id,
            group: Group::Windows,
            recommended: true,
            needs_admin,
            owner,
            contents,
        }
    }
}

impl PlatformScanner for Fake {
    fn drive(&self) -> io::Result<DriveInfo> {
        Ok(DriveInfo {
            letter: "T:".into(),
            total_bytes: 2,
            free_bytes: 1,
        })
    }
    fn sources(&self) -> Vec<Source> {
        let owner = Some(Owner {
            name: "Brave",
            process: "brave.exe",
        });
        vec![
            self.source(CategoryId::UserTemp, "temp", Rule::OldItems(2 * DAY), false, None),
            self.source(CategoryId::WindowsTemp, "wintemp", Rule::OldItems(2 * DAY), true, None),
            self.source(CategoryId::Brave, "brave/Cache", Rule::Everything, false, owner),
            self.source(
                CategoryId::Thumbnails,
                "thumbs",
                Rule::Named {
                    prefix: "thumbcache_",
                    suffix: ".db",
                },
                false,
                None,
            ),
            Source {
                id: CategoryId::RecycleBin,
                group: Group::Windows,
                recommended: false,
                needs_admin: false,
                owner: None,
                contents: Contents::RecycleBin,
            },
        ]
    }
    fn running(&self) -> io::Result<HashSet<String>> {
        if self.state.unlisted.get() {
            return Err(io::Error::other("no list"));
        }
        Ok(self
            .state
            .open
            .get()
            .then(|| "brave.exe".to_string())
            .into_iter()
            .collect())
    }
    fn is_elevated(&self) -> bool {
        self.state.elevated.get()
    }
    fn recycle_bin(&self) -> io::Result<BinInfo> {
        Ok(self.state.bin.get())
    }
    fn empty_recycle_bin(&self) -> io::Result<()> {
        self.state.bin.set(BinInfo::default());
        Ok(())
    }
}

struct Lab {
    dir: tempfile::TempDir,
    state: Rc<State>,
    engine: Engine<Fake>,
}

impl Lab {
    fn new() -> Self {
        let dir = tempfile::tempdir().unwrap();
        let state = Rc::new(State::default());
        let engine = Engine::with_clock(
            Fake {
                state: state.clone(),
                root: dir.path().into(),
            },
            later,
        );
        Self { dir, state, engine }
    }
    fn path(&self, p: &str) -> PathBuf {
        self.dir.path().join(p)
    }
    fn write(&self, p: &str, text: &str) -> PathBuf {
        let path = self.path(p);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, text).unwrap();
        path
    }
    fn scan_and_clean(&mut self, ids: &[CategoryId]) -> CleanResult {
        let id = self.engine.scan().scan_id;
        self.engine.clean(&id, ids).unwrap()
    }
}

fn make_recent(p: &Path) {
    File::options()
        .write(true)
        .open(p)
        .unwrap()
        .set_modified(later())
        .unwrap();
}

fn link(target: &Path, at: &Path) {
    #[cfg(windows)]
    {
        // mklink reads "/" as an option, so rebuild both paths with "\".
        let native = |p: &Path| p.components().collect::<PathBuf>();
        let out = std::process::Command::new("cmd")
            .args(["/c", "mklink", "/J"])
            .arg(native(at))
            .arg(native(target))
            .output()
            .unwrap();
        assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
    }
    #[cfg(unix)]
    std::os::unix::fs::symlink(target, at).unwrap();
}

#[test]
fn deletes_old_items_and_their_empty_folders() {
    let mut lab = Lab::new();
    lab.write("temp/app/sub/a.txt", "1234");
    lab.write("temp/b.tmp", "56");
    let r = lab.scan_and_clean(&[CategoryId::UserTemp]);
    assert_eq!(
        r,
        CleanResult {
            freed_bytes: 6,
            removed_files: 2,
            skipped_files: 0
        }
    );
    assert!(!lab.path("temp/app").exists());
    assert!(lab.path("temp").exists(), "the location itself stays");
}

#[test]
fn one_recent_file_keeps_the_whole_folder() {
    let mut lab = Lab::new();
    let old = lab.write("temp/app/old.txt", "x");
    make_recent(&lab.write("temp/app/deep/new.txt", "x"));
    assert_eq!(lab.scan_and_clean(&[CategoryId::UserTemp]).removed_files, 0);
    assert!(old.exists());
}

#[test]
fn links_are_never_followed() {
    let mut lab = Lab::new();
    let precious = lab.write("outside/precious.txt", "keep");
    for dir in ["temp/holder", "brave/Cache"] {
        lab.write(&format!("{dir}/own.txt"), "x");
        link(&lab.path("outside"), &lab.path(&format!("{dir}/link")));
    }
    link(&lab.path("outside"), &lab.path("temp/direct"));
    link(&lab.path("outside"), &lab.path("wintemp"));
    lab.state.elevated.set(true);
    lab.scan_and_clean(&[CategoryId::UserTemp, CategoryId::WindowsTemp, CategoryId::Brave]);
    assert!(precious.exists());
    assert!(
        lab.path("temp/holder/own.txt").exists(),
        "a folder holding a link is left whole"
    );
    assert!(!lab.path("brave/Cache/own.txt").exists());
}

#[test]
fn changes_after_the_review_are_kept() {
    let mut lab = Lab::new();
    let changed = lab.write("temp/changed.txt", "x");
    let id = lab.engine.scan().scan_id;
    fs::write(&changed, "much longer now").unwrap();
    let added = lab.write("temp/added.txt", "x");
    let r = lab.engine.clean(&id, &[CategoryId::UserTemp]).unwrap();
    assert_eq!(
        r,
        CleanResult {
            freed_bytes: 0,
            removed_files: 0,
            skipped_files: 1
        }
    );
    assert!(changed.exists() && added.exists());
}

#[test]
fn only_chosen_categories_are_cleaned() {
    let mut lab = Lab::new();
    let temp = lab.write("temp/a.txt", "x");
    let cache = lab.write("brave/Cache/a", "x");
    lab.scan_and_clean(&[CategoryId::Brave]);
    assert!(temp.exists() && !cache.exists());
}

#[test]
fn browser_files_beside_the_cache_stay() {
    let mut lab = Lab::new();
    let cookies = lab.write("brave/Cookies", "x");
    lab.write("brave/Cache/data_0", "x");
    lab.scan_and_clean(&[CategoryId::Brave]);
    assert!(cookies.exists());
}

#[test]
fn an_app_opened_after_the_scan_blocks_cleaning() {
    let mut lab = Lab::new();
    let cache = lab.write("brave/Cache/a", "x");
    let id = lab.engine.scan().scan_id;
    lab.state.open.set(true);
    assert_eq!(lab.engine.clean(&id, &[CategoryId::Brave]).unwrap().skipped_files, 1);
    assert!(cache.exists());
}

#[test]
fn unknown_running_apps_count_as_open() {
    let mut lab = Lab::new();
    lab.state.unlisted.set(true);
    let report = lab.engine.scan();
    let brave = report.categories.iter().find(|c| c.id == CategoryId::Brave).unwrap();
    assert_eq!(brave.blocked_by.as_deref(), Some("Brave"));
}

#[test]
fn admin_locations_need_admin() {
    let mut lab = Lab::new();
    let f = lab.write("wintemp/a.txt", "x");
    lab.scan_and_clean(&[CategoryId::WindowsTemp]);
    assert!(f.exists());
    lab.state.elevated.set(true);
    lab.scan_and_clean(&[CategoryId::WindowsTemp]);
    assert!(!f.exists());
}

#[test]
fn a_scan_can_be_used_once_and_only_while_latest() {
    let mut lab = Lab::new();
    let f = lab.write("temp/a.txt", "x");
    let old = lab.engine.scan().scan_id;
    let new = lab.engine.scan().scan_id;
    assert!(matches!(
        lab.engine.clean(&old, &[CategoryId::UserTemp]),
        Err(EngineError::OutOfDate)
    ));
    assert!(f.exists());
    lab.engine.clean(&new, &[CategoryId::UserTemp]).unwrap();
    assert!(matches!(
        lab.engine.clean(&new, &[CategoryId::UserTemp]),
        Err(EngineError::OutOfDate)
    ));
}

#[test]
fn named_rule_takes_only_matching_files() {
    let mut lab = Lab::new();
    let other = lab.write("thumbs/iconcache_16.db", "x");
    let thumb = lab.write("thumbs/thumbcache_96.db", "x");
    lab.scan_and_clean(&[CategoryId::Thumbnails]);
    assert!(other.exists() && !thumb.exists());
}

#[test]
fn a_recycle_bin_that_changed_is_left_alone() {
    let mut lab = Lab::new();
    lab.state.bin.set(BinInfo { bytes: 10, files: 1 });
    let id = lab.engine.scan().scan_id;
    lab.state.bin.set(BinInfo { bytes: 30, files: 2 });
    assert_eq!(lab.engine.clean(&id, &[CategoryId::RecycleBin]).unwrap().freed_bytes, 0);
    assert_eq!(lab.state.bin.get().files, 2);
    assert_eq!(lab.scan_and_clean(&[CategoryId::RecycleBin]).freed_bytes, 30);
}

#[cfg(windows)]
#[test]
fn locked_files_are_skipped() {
    use std::os::windows::fs::OpenOptionsExt;
    let mut lab = Lab::new();
    let f = lab.write("temp/locked.txt", "x");
    let _hold = File::options().read(true).share_mode(0).open(&f).unwrap();
    let r = lab.scan_and_clean(&[CategoryId::UserTemp]);
    assert_eq!((r.removed_files, r.skipped_files), (0, 1));
    assert!(f.exists());
}

#[test]
fn broad_locations_are_refused() {
    let base = if cfg!(windows) { "C:\\" } else { "/" };
    for p in ["", "Users", "Users/../Windows/Temp"] {
        assert!(
            Location::new(Path::new(base).join(p), Rule::Everything).is_none(),
            "{p}"
        );
    }
    assert!(Location::new("relative/path/here".into(), Rule::Everything).is_none());
}
