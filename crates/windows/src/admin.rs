//! A short-lived elevated copy of the app that handles only the fixed Windows folders.
//!
//! The app and helper talk over a private pipe. A request can say "scan" or name category ids
//! from that scan. It can never carry a path, and the helper repeats every safety check itself.
use crate::{sys, WindowsScanner};
use clearstead_core::*;
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::{
    collections::{hash_map::RandomState, HashSet},
    fs::File,
    hash::{BuildHasher, Hasher},
    io::{self, BufRead, BufReader, Read, Write},
    path::Path,
    process::exit,
    sync::{Arc, Mutex, PoisonError},
    thread,
    time::{Duration, Instant, SystemTime},
};

pub const HELPER_FLAG: &str = "--admin-helper";
const PIPE_PREFIX: &str = "clearstead-";
const MAX_REQUEST: u64 = 16 * 1024;
const MAX_IDLE: Duration = Duration::from_secs(10 * 60);
/// Security software may ask about the helper too, so allow time to answer.
const START_TIME: Duration = Duration::from_secs(90);

#[derive(Serialize, Deserialize)]
enum Request {
    Scan,
    Clean { scan_id: String, ids: Vec<CategoryId> },
}

/// Hides everything except the locations that need admin rights.
pub struct AdminOnly<P>(pub P);

impl<P: PlatformScanner> PlatformScanner for AdminOnly<P> {
    fn drive(&self) -> io::Result<DriveInfo> {
        self.0.drive()
    }
    fn sources(&self) -> Vec<Source> {
        let fixed = |s: &Source| s.needs_admin && matches!(s.contents, Contents::Folders(_));
        self.0.sources().into_iter().filter(fixed).collect()
    }
    fn running(&self) -> io::Result<HashSet<String>> {
        self.0.running()
    }
    fn is_elevated(&self) -> bool {
        self.0.is_elevated()
    }
    fn recycle_bin(&self) -> io::Result<BinInfo> {
        Err(io::ErrorKind::Unsupported.into())
    }
    fn empty_recycle_bin(&self) -> io::Result<()> {
        Err(io::ErrorKind::Unsupported.into())
    }
    fn remove_file(&self, root: &Path, path: &Path, bytes: u64, modified: SystemTime) -> io::Result<()> {
        self.0.remove_file(root, path, bytes, modified)
    }
    fn remove_dir(&self, root: &Path, path: &Path) -> io::Result<()> {
        self.0.remove_dir(root, path)
    }
}

/// Answers requests until the app disconnects or sends something unexpected.
pub fn serve<P: PlatformScanner>(
    input: impl Read,
    mut output: impl Write,
    engine: &mut Engine<AdminOnly<P>>,
    busy: impl Fn(bool),
) -> io::Result<()> {
    let mut input = BufReader::new(input);
    loop {
        let mut line = String::new();
        if input.by_ref().take(MAX_REQUEST).read_line(&mut line)? == 0 {
            return Ok(());
        }
        let request = serde_json::from_str(&line)?;
        busy(true);
        let mut reply = match request {
            Request::Scan => serde_json::to_vec(&Ok::<_, String>(engine.scan())),
            Request::Clean { scan_id, ids } => {
                serde_json::to_vec(&engine.clean(&scan_id, &ids).map_err(|e| e.to_string()))
            }
        }?;
        busy(false);
        reply.push(b'\n');
        output.write_all(&reply)?;
        output.flush()?;
    }
}

/// Entry point of the elevated copy. Exits when the app does, or after ten idle minutes.
pub fn run_helper(pipe_name: &str) -> io::Result<()> {
    // Only our own local pipes, never another path or computer.
    let plain = |c: char| c.is_ascii_alphanumeric() || c == '-';
    if !pipe_name.starts_with(PIPE_PREFIX) || !pipe_name.chars().all(plain) {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let scanner = WindowsScanner::new()?;
    if !scanner.is_elevated() {
        return Err(io::ErrorKind::PermissionDenied.into());
    }
    let pipe = sys::connect_pipe(pipe_name)?;

    // `None` while a request is running.
    let idle_since = Arc::new(Mutex::new(Some(Instant::now())));
    let watched = idle_since.clone();
    thread::spawn(move || loop {
        thread::sleep(Duration::from_secs(5));
        let since = *watched.lock().unwrap_or_else(PoisonError::into_inner);
        if since.is_some_and(|t| t.elapsed() > MAX_IDLE) {
            exit(0);
        }
    });
    let busy = |now: bool| {
        *idle_since.lock().unwrap_or_else(PoisonError::into_inner) = (!now).then(Instant::now);
    };
    serve(&pipe, &pipe, &mut Engine::new(AdminOnly(scanner)), busy)
}

/// The app's connection to its elevated helper. Dropping it ends the helper.
pub struct AdminHelper {
    pipe: BufReader<File>,
}

impl AdminHelper {
    /// Asks Windows to start the helper. `None` means the person said no.
    pub fn start() -> io::Result<Option<Self>> {
        let random = || RandomState::new().build_hasher().finish();
        let name = format!("{PIPE_PREFIX}{:016x}{:016x}", random(), random());
        let server = sys::PipeServer::new(&name)?;
        let Some(process) = sys::run_as_admin(&std::env::current_exe()?, &format!("{HELPER_FLAG} {name}"))? else {
            return Ok(None);
        };
        let pipe = server.accept(&process, START_TIME)?;
        Ok(Some(Self {
            pipe: BufReader::new(pipe),
        }))
    }

    fn call<T: DeserializeOwned>(&mut self, request: &Request) -> io::Result<T> {
        let mut line = serde_json::to_vec(request)?;
        line.push(b'\n');
        self.pipe.get_mut().write_all(&line)?;
        let mut reply = String::new();
        if self.pipe.read_line(&mut reply)? == 0 {
            return Err(io::ErrorKind::UnexpectedEof.into());
        }
        serde_json::from_str::<Result<T, String>>(&reply)?.map_err(io::Error::other)
    }

    pub fn scan(&mut self) -> io::Result<ScanReport> {
        self.call(&Request::Scan)
    }

    pub fn clean(&mut self, scan_id: &str, ids: &[CategoryId]) -> io::Result<CleanResult> {
        self.call(&Request::Clean {
            scan_id: scan_id.into(),
            ids: ids.into(),
        })
    }
}
