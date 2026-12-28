#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use clearstead_core::{Category, CategoryId, CleanResult, DriveInfo, Engine, ScanReport};
use clearstead_windows::{run_helper, AdminHelper, WindowsScanner, HELPER_FLAG};
use std::{
    process::exit,
    sync::{Arc, Mutex, PoisonError},
};
use tauri::State;

/// The helper's scan that belongs to the scan on screen.
struct AdminScan {
    shown_with: String,
    scan_id: String,
    ids: Vec<CategoryId>,
}

struct Cleaner {
    engine: Engine<WindowsScanner>,
    latest: String,
    helper: Option<AdminHelper>,
    admin: Option<AdminScan>,
}

impl Cleaner {
    fn scan(&mut self) -> ScanReport {
        let mut report = self.engine.scan();
        self.latest = report.scan_id.clone();
        self.admin = None;
        // No new permission prompt: this only uses a helper that is already open.
        for new in self.admin_scan().unwrap_or_default() {
            if let Some(old) = report.categories.iter_mut().find(|c| c.id == new.id) {
                *old = new;
            }
        }
        report
    }

    fn admin_scan(&mut self) -> Result<Vec<Category>, String> {
        let Some(helper) = &mut self.helper else {
            return Ok(vec![]);
        };
        match helper.scan() {
            Ok(r) => {
                self.admin = Some(AdminScan {
                    shown_with: self.latest.clone(),
                    scan_id: r.scan_id,
                    ids: r.categories.iter().map(|c| c.id).collect(),
                });
                Ok(r.categories)
            }
            Err(e) => {
                self.helper = None;
                Err(e.to_string())
            }
        }
    }

    /// Adds the Windows folders to the scan on screen. `None` means the person said no.
    fn include_admin(&mut self, scan_id: &str) -> Result<Option<Vec<Category>>, String> {
        if scan_id != self.latest {
            return Err("This scan is out of date.".into());
        }
        if self.helper.is_none() {
            self.helper = AdminHelper::start().map_err(|e| e.to_string())?;
        }
        if self.helper.is_none() {
            return Ok(None);
        }
        self.admin_scan().map(Some)
    }

    fn clean(&mut self, scan_id: &str, ids: &[CategoryId]) -> Result<CleanResult, String> {
        let admin = self.admin.take().filter(|a| a.shown_with == scan_id);
        let (for_helper, own): (Vec<_>, Vec<_>) = ids
            .iter()
            .partition(|id| admin.as_ref().is_some_and(|a| a.ids.contains(id)));
        let mut total = self.engine.clean(scan_id, &own).map_err(|e| e.to_string())?;
        if let (Some(scan), Some(helper), false) = (admin, &mut self.helper, for_helper.is_empty()) {
            match helper.clean(&scan.scan_id, &for_helper) {
                Ok(r) => {
                    total.freed_bytes += r.freed_bytes;
                    total.removed_files += r.removed_files;
                    total.skipped_files += r.skipped_files;
                }
                Err(e) => {
                    self.helper = None;
                    return Err(e.to_string());
                }
            }
        }
        Ok(total)
    }
}

type Shared = Arc<Mutex<Cleaner>>;

/// Runs file work off the interface thread, one job at a time.
async fn work<T: Send + 'static>(
    cleaner: &Shared,
    job: impl FnOnce(&mut Cleaner) -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    let cleaner = cleaner.clone();
    tauri::async_runtime::spawn_blocking(move || job(&mut cleaner.lock().unwrap_or_else(PoisonError::into_inner)))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn drive(cleaner: State<'_, Shared>) -> Result<DriveInfo, String> {
    work(&cleaner, |c| c.engine.drive().map_err(|e| e.to_string())).await
}

#[tauri::command]
async fn scan(cleaner: State<'_, Shared>) -> Result<ScanReport, String> {
    work(&cleaner, |c| Ok(c.scan())).await
}

#[tauri::command]
async fn include_admin(cleaner: State<'_, Shared>, scan_id: String) -> Result<Option<Vec<Category>>, String> {
    work(&cleaner, move |c| c.include_admin(&scan_id)).await
}

#[tauri::command]
async fn clean(cleaner: State<'_, Shared>, scan_id: String, ids: Vec<CategoryId>) -> Result<CleanResult, String> {
    work(&cleaner, move |c| c.clean(&scan_id, &ids)).await
}

fn main() {
    let mut arguments = std::env::args().skip(1);
    if arguments.next().as_deref() == Some(HELPER_FLAG) {
        let done = run_helper(&arguments.next().unwrap_or_default());
        exit(i32::from(done.is_err()));
    }

    let scanner = WindowsScanner::new().expect("Windows did not return its standard folders");
    let cleaner: Shared = Arc::new(Mutex::new(Cleaner {
        engine: Engine::new(scanner),
        latest: String::new(),
        helper: None,
        admin: None,
    }));
    tauri::Builder::default()
        .manage(cleaner)
        .invoke_handler(tauri::generate_handler![drive, scan, include_admin, clean])
        .run(tauri::generate_context!())
        .expect("Clearstead could not start");
}
