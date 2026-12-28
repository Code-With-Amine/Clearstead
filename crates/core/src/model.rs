use crate::scan::Location;
use serde::{Deserialize, Serialize};
use std::{collections::HashSet, fs, io, path::Path, time::SystemTime};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum CategoryId {
    UserTemp,
    WindowsTemp,
    WindowsUpdate,
    CrashDumps,
    Thumbnails,
    RecycleBin,
    Chrome,
    Edge,
    Firefox,
    Brave,
    Npm,
    Pip,
    Nuget,
    Cargo,
    Vscode,
    Electron,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Group {
    Windows,
    Browsers,
    Developer,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FoundItem {
    pub path: String,
    pub bytes: u64,
    /// Milliseconds since 1970.
    pub modified: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: CategoryId,
    pub group: Group,
    pub bytes: u64,
    pub files: u64,
    pub recommended: bool,
    /// True when admin rights are required and the app does not have them.
    pub needs_admin: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub blocked_by: Option<String>,
    pub items: Vec<FoundItem>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanReport {
    pub scan_id: String,
    pub categories: Vec<Category>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanResult {
    pub freed_bytes: u64,
    pub removed_files: u64,
    pub skipped_files: u64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveInfo {
    pub letter: String,
    pub total_bytes: u64,
    pub free_bytes: u64,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct BinInfo {
    pub bytes: u64,
    pub files: u64,
}

/// An app that must be closed before its files can be cleaned.
#[derive(Clone, Debug)]
pub struct Owner {
    pub name: &'static str,
    /// Lowercase executable name.
    pub process: &'static str,
}

#[derive(Clone, Debug)]
pub enum Contents {
    Folders(Vec<Location>),
    RecycleBin,
}

#[derive(Clone, Debug)]
pub struct Source {
    pub id: CategoryId,
    pub group: Group,
    pub recommended: bool,
    pub needs_admin: bool,
    pub owner: Option<Owner>,
    pub contents: Contents,
}

/// Everything the engine needs from an operating system.
pub trait PlatformScanner: Send {
    fn drive(&self) -> io::Result<DriveInfo>;
    /// The fixed list of places that may be cleaned.
    fn sources(&self) -> Vec<Source>;
    /// Lowercase executable names. An error blocks every category with an owner.
    fn running(&self) -> io::Result<HashSet<String>>;
    fn is_elevated(&self) -> bool;
    fn recycle_bin(&self) -> io::Result<BinInfo>;
    fn empty_recycle_bin(&self) -> io::Result<()>;

    /// Deletes one reviewed file inside `root`. Adapters should confirm at this moment that
    /// the path still leads there: another program can swap a folder for a link after the scan.
    fn remove_file(&self, _root: &Path, path: &Path, _bytes: u64, _modified: SystemTime) -> io::Result<()> {
        fs::remove_file(path)
    }
    /// Deletes one empty folder inside `root`. Must fail if it is not empty.
    fn remove_dir(&self, _root: &Path, path: &Path) -> io::Result<()> {
        fs::remove_dir(path)
    }
}
