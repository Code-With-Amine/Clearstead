//! Uses only dummy files in a temporary folder. Never needs admin rights.
#![cfg(windows)]
use clearstead_core::*;
use clearstead_windows::{run_helper, serve, AdminOnly, WindowsScanner};
use std::{
    collections::HashSet,
    fs, io,
    path::{Path, PathBuf},
    process::Command,
    time::{Duration, SystemTime},
};

fn write(root: &Path, name: &str, text: &str) -> (PathBuf, u64, SystemTime) {
    let path = name.split('/').fold(root.to_path_buf(), |p, part| p.join(part));
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(&path, text).unwrap();
    let m = fs::metadata(&path).unwrap();
    (path, m.len(), m.modified().unwrap())
}

fn junction(at: &Path, target: &Path) {
    let out = Command::new("cmd")
        .args(["/c", "mklink", "/J"])
        .arg(at)
        .arg(target)
        .output()
        .unwrap();
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
}

#[test]
fn deletes_an_unchanged_file_and_an_empty_folder() {
    let dir = tempfile::tempdir().unwrap();
    let w = WindowsScanner::new().unwrap();
    let (file, bytes, time) = write(dir.path(), "sub/a.txt", "1234");
    let sub = dir.path().join("sub");
    assert!(w.remove_dir(dir.path(), &sub).is_err(), "not empty yet");
    w.remove_file(dir.path(), &file, bytes, time).unwrap();
    assert!(!file.exists());
    w.remove_dir(dir.path(), &sub).unwrap();
    assert!(!sub.exists());
}

#[test]
fn a_folder_swapped_for_a_link_is_refused() {
    let dir = tempfile::tempdir().unwrap();
    let w = WindowsScanner::new().unwrap();
    let root = dir.path().join("temp");
    let (file, bytes, time) = write(&root, "sub/a.txt", "1234");
    let (precious, ..) = write(dir.path(), "outside/a.txt", "1234");
    fs::File::options()
        .write(true)
        .open(&precious)
        .unwrap()
        .set_modified(time)
        .unwrap();
    // The attack: same name, size and time, but "sub" now leads outside.
    fs::rename(root.join("sub"), root.join("moved")).unwrap();
    junction(&root.join("sub"), &dir.path().join("outside"));
    assert_eq!(fs::read(&file).unwrap(), b"1234", "the link works");

    assert!(w.remove_file(&root, &file, bytes, time).is_err());
    assert!(precious.exists());
    assert!(w.remove_dir(&root, &root.join("sub")).is_err(), "the link itself stays");
    assert!(
        w.remove_file(&root, &precious, bytes, time).is_err(),
        "outside the root"
    );
    assert!(precious.exists());
}

#[test]
fn a_changed_file_is_refused() {
    let dir = tempfile::tempdir().unwrap();
    let w = WindowsScanner::new().unwrap();
    let (file, bytes, time) = write(dir.path(), "a.txt", "1234");
    assert!(w.remove_file(dir.path(), &file, bytes + 1, time).is_err());
    assert!(w
        .remove_file(dir.path(), &file, bytes, time - Duration::from_secs(1))
        .is_err());
    assert!(file.exists());
}

/// Dummy folders under the names the real scanner uses.
struct Fake(PathBuf);
impl PlatformScanner for Fake {
    fn drive(&self) -> io::Result<DriveInfo> {
        Err(io::ErrorKind::Unsupported.into())
    }
    fn sources(&self) -> Vec<Source> {
        let make = |id, dir: &str, needs_admin| Source {
            id,
            group: Group::Windows,
            recommended: false,
            needs_admin,
            owner: None,
            contents: Contents::Folders(Location::new(self.0.join(dir), Rule::Everything).into_iter().collect()),
        };
        vec![
            make(CategoryId::WindowsTemp, "wintemp", true),
            make(CategoryId::UserTemp, "usertemp", false),
        ]
    }
    fn running(&self) -> io::Result<HashSet<String>> {
        Ok(HashSet::new())
    }
    fn is_elevated(&self) -> bool {
        true
    }
    fn recycle_bin(&self) -> io::Result<BinInfo> {
        Ok(BinInfo::default())
    }
    fn empty_recycle_bin(&self) -> io::Result<()> {
        panic!("the helper must never empty the Recycle Bin")
    }
}

fn ask(engine: &mut Engine<AdminOnly<Fake>>, request: &str) -> io::Result<String> {
    let mut reply = vec![];
    serve(request.as_bytes(), &mut reply, engine, |_| {})?;
    Ok(String::from_utf8(reply).unwrap())
}

#[test]
fn the_helper_cleans_only_admin_folders_from_its_own_scan() {
    let dir = tempfile::tempdir().unwrap();
    let (admin_file, ..) = write(dir.path(), "wintemp/old.tmp", "1234");
    let (user_file, ..) = write(dir.path(), "usertemp/old.tmp", "1234");
    let mut engine = Engine::new(AdminOnly(Fake(dir.path().into())));

    let reply = ask(&mut engine, "\"Scan\"\n").unwrap();
    let report = serde_json::from_str::<Result<ScanReport, String>>(&reply)
        .unwrap()
        .unwrap();
    let ids: Vec<_> = report.categories.iter().map(|c| c.id).collect();
    assert_eq!(ids, [CategoryId::WindowsTemp]);

    let clean = |id: &str| format!("{{\"Clean\":{{\"scan_id\":\"{id}\",\"ids\":[\"user-temp\",\"windows-temp\"]}}}}\n");
    let refused = ask(&mut engine, &clean("another-scan")).unwrap();
    assert!(refused.contains("Err") && admin_file.exists());

    let reply = ask(&mut engine, &clean(&report.scan_id)).unwrap();
    let result = serde_json::from_str::<Result<CleanResult, String>>(&reply)
        .unwrap()
        .unwrap();
    assert_eq!((result.removed_files, result.freed_bytes), (1, 4));
    assert!(!admin_file.exists());
    assert!(user_file.exists());
}

#[test]
fn the_helper_stops_at_anything_unexpected() {
    let dir = tempfile::tempdir().unwrap();
    let (file, ..) = write(dir.path(), "wintemp/old.tmp", "1234");
    let mut engine = Engine::new(AdminOnly(Fake(dir.path().into())));
    for bad in [
        "{\"Delete\":\"C:\\\\Windows\"}\n",
        "{\"Clean\":{\"scan_id\":\"1\",\"ids\":[\"C:\\\\Windows\"]}}\n",
        "\n",
    ] {
        assert!(ask(&mut engine, bad).is_err(), "{bad}");
    }
    assert!(file.exists());
}

#[test]
fn the_helper_accepts_only_our_own_pipe_names() {
    for bad in [
        "",
        "other",
        r"clearstead-1\..\x",
        r"\\server\pipe\clearstead-1",
        "clearstead-1/x",
    ] {
        assert_eq!(
            run_helper(bad).unwrap_err().kind(),
            io::ErrorKind::InvalidInput,
            "{bad}"
        );
    }
}
