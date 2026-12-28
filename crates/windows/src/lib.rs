//! Windows adapter: where reclaimable files live and what is running.
#![cfg(windows)]

mod admin;
mod remove;
mod sys;

pub use admin::{run_helper, serve, AdminHelper, AdminOnly, HELPER_FLAG};
use clearstead_core::*;
use std::{
    collections::HashSet,
    fs, io,
    path::{Path, PathBuf},
    time::{Duration, SystemTime},
};

const DAY: Duration = Duration::from_secs(86_400);
const TEMP_AGE: Duration = Duration::from_secs(2 * 86_400);
const UPDATE_AGE: Duration = Duration::from_secs(7 * 86_400);
/// The only Chromium folders that may be cleaned.
const CHROMIUM_CACHES: [&str; 3] = ["Cache", "Code Cache", "GPUCache"];

pub struct WindowsScanner {
    local: PathBuf,
    roaming: PathBuf,
    profile: PathBuf,
    windows: PathBuf,
}

impl WindowsScanner {
    pub fn new() -> io::Result<Self> {
        // Asked from Windows, not read from environment variables, which any program can change.
        Ok(Self {
            local: sys::known_folder(sys::Folder::Local)?,
            roaming: sys::known_folder(sys::Folder::Roaming)?,
            profile: sys::known_folder(sys::Folder::Profile)?,
            windows: sys::known_folder(sys::Folder::Windows)?,
        })
    }

    fn system_drive(&self) -> String {
        self.windows.to_string_lossy().chars().take(2).collect()
    }

    fn chromium(&self, user_data: &str) -> Vec<Location> {
        let root = self.local.join(user_data);
        let profiles = subfolders(&root).filter(|(name, _)| name == "Default" || name.starts_with("Profile "));
        profiles
            .map(|(_, path)| path)
            .flat_map(|p| CHROMIUM_CACHES.map(|c| p.join(c)))
            .filter_map(everything)
            .collect()
    }

    fn firefox(&self) -> Vec<Location> {
        subfolders(&self.local.join(r"Mozilla\Firefox\Profiles"))
            .filter_map(|(_, path)| everything(path.join("cache2")))
            .collect()
    }
}

fn everything(path: PathBuf) -> Option<Location> {
    Location::new(path, Rule::Everything)
}

/// Real folders only; `DirEntry::file_type` reports junctions as links.
fn subfolders(root: &Path) -> impl Iterator<Item = (String, PathBuf)> {
    fs::read_dir(root)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .map(|e| (e.file_name().to_string_lossy().into_owned(), e.path()))
}

impl PlatformScanner for WindowsScanner {
    fn drive(&self) -> io::Result<DriveInfo> {
        let letter = self.system_drive();
        let (total_bytes, free_bytes) = sys::disk_space(&letter)?;
        Ok(DriveInfo {
            letter,
            total_bytes,
            free_bytes,
        })
    }

    fn sources(&self) -> Vec<Source> {
        use CategoryId::*;
        let one = |path: PathBuf, rule| Location::new(path, rule).into_iter().collect::<Vec<_>>();
        let make = |id, group, recommended, folders| Source {
            id,
            group,
            recommended,
            needs_admin: false,
            owner: None,
            contents: Contents::Folders(folders),
        };
        let admin = |s: Source| Source { needs_admin: true, ..s };
        let owned = |s: Source, name, process| Source {
            owner: Some(Owner { name, process }),
            ..s
        };
        let browser = |id, name, process, folders| owned(make(id, Group::Browsers, true, folders), name, process);
        let dev = |id, folders| make(id, Group::Developer, false, folders);
        let (l, w) = (&self.local, &self.windows);
        let code = ["Cache", "CachedData", "Code Cache", "GPUCache", "CachedExtensionVSIXs"];

        vec![
            make(
                UserTemp,
                Group::Windows,
                true,
                one(l.join("Temp"), Rule::OldItems(TEMP_AGE)),
            ),
            admin(make(
                WindowsTemp,
                Group::Windows,
                false,
                one(w.join("Temp"), Rule::OldItems(TEMP_AGE)),
            )),
            admin(make(
                WindowsUpdate,
                Group::Windows,
                false,
                one(w.join(r"SoftwareDistribution\Download"), Rule::OldItems(UPDATE_AGE)),
            )),
            make(
                CrashDumps,
                Group::Windows,
                true,
                one(l.join("CrashDumps"), Rule::OldItems(DAY)),
            ),
            make(
                Thumbnails,
                Group::Windows,
                true,
                one(
                    l.join(r"Microsoft\Windows\Explorer"),
                    Rule::Named {
                        prefix: "thumbcache_",
                        suffix: ".db",
                    },
                ),
            ),
            Source {
                id: RecycleBin,
                group: Group::Windows,
                recommended: false,
                needs_admin: false,
                owner: None,
                contents: Contents::RecycleBin,
            },
            browser(
                Chrome,
                "Chrome",
                "chrome.exe",
                self.chromium(r"Google\Chrome\User Data"),
            ),
            browser(Edge, "Edge", "msedge.exe", self.chromium(r"Microsoft\Edge\User Data")),
            browser(Firefox, "Firefox", "firefox.exe", self.firefox()),
            browser(
                Brave,
                "Brave",
                "brave.exe",
                self.chromium(r"BraveSoftware\Brave-Browser\User Data"),
            ),
            dev(Npm, one(l.join(r"npm-cache\_cacache"), Rule::Everything)),
            dev(Pip, one(l.join(r"pip\Cache"), Rule::Everything)),
            dev(Nuget, one(l.join(r"NuGet\v3-cache"), Rule::Everything)),
            dev(
                Cargo,
                one(self.profile.join(r".cargo\registry\cache"), Rule::Everything),
            ),
            owned(
                dev(
                    Vscode,
                    code.iter()
                        .filter_map(|c| everything(self.roaming.join("Code").join(c)))
                        .collect(),
                ),
                "VS Code",
                "code.exe",
            ),
            dev(Electron, one(l.join(r"electron\Cache"), Rule::Everything)),
        ]
    }

    fn running(&self) -> io::Result<HashSet<String>> {
        sys::process_names()
    }
    fn is_elevated(&self) -> bool {
        sys::is_elevated()
    }
    fn recycle_bin(&self) -> io::Result<BinInfo> {
        sys::recycle_bin(&self.system_drive())
    }
    fn empty_recycle_bin(&self) -> io::Result<()> {
        sys::empty_recycle_bin(&self.system_drive())
    }
    fn remove_file(&self, root: &Path, path: &Path, bytes: u64, modified: SystemTime) -> io::Result<()> {
        remove::remove(root, path, Some((bytes, modified)))
    }
    fn remove_dir(&self, root: &Path, path: &Path) -> io::Result<()> {
        remove::remove(root, path, None)
    }
}
