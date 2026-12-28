//! Thin, safe wrappers around the Windows calls the adapter uses.
use clearstead_core::BinInfo;
use std::{
    collections::HashSet,
    ffi::OsString,
    fs::{File, OpenOptions},
    io,
    os::windows::{
        ffi::{OsStrExt, OsStringExt},
        fs::OpenOptionsExt,
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
    },
    path::{Path, PathBuf},
    ptr, thread,
    time::{Duration, Instant},
};
use windows_sys::Win32::{
    Foundation::{
        CloseHandle, ERROR_CANCELLED, ERROR_NO_MORE_FILES, ERROR_PIPE_CONNECTED, ERROR_PIPE_LISTENING,
        INVALID_HANDLE_VALUE, WAIT_TIMEOUT,
    },
    Storage::FileSystem::{
        GetDiskFreeSpaceExW, FILE_FLAG_FIRST_PIPE_INSTANCE, PIPE_ACCESS_DUPLEX, SECURITY_IDENTIFICATION,
    },
    System::{
        Com::{CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE},
        Diagnostics::ToolHelp::{
            CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
        },
        Pipes::{
            ConnectNamedPipe, CreateNamedPipeW, GetNamedPipeClientProcessId, SetNamedPipeHandleState, PIPE_NOWAIT,
            PIPE_REJECT_REMOTE_CLIENTS, PIPE_WAIT,
        },
        Threading::{GetProcessId, WaitForSingleObject},
    },
    UI::{
        Shell::{
            FOLDERID_LocalAppData, FOLDERID_Profile, FOLDERID_RoamingAppData, FOLDERID_Windows, IsUserAnAdmin,
            SHEmptyRecycleBinW, SHGetKnownFolderPath, SHQueryRecycleBinW, ShellExecuteExW, SEE_MASK_FLAG_NO_UI,
            SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW, SHERB_NOCONFIRMATION, SHERB_NOPROGRESSUI,
            SHERB_NOSOUND, SHQUERYRBINFO,
        },
        WindowsAndMessaging::SW_HIDE,
    },
};

pub enum Folder {
    Local,
    Roaming,
    Profile,
    Windows,
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain([0]).collect()
}

fn check(hr: i32) -> io::Result<()> {
    if hr >= 0 {
        Ok(())
    } else {
        Err(io::Error::other(format!("Windows error 0x{hr:08X}")))
    }
}

pub fn known_folder(folder: Folder) -> io::Result<PathBuf> {
    let id = match folder {
        Folder::Local => FOLDERID_LocalAppData,
        Folder::Roaming => FOLDERID_RoamingAppData,
        Folder::Profile => FOLDERID_Profile,
        Folder::Windows => FOLDERID_Windows,
    };
    let mut raw = ptr::null_mut();
    // SAFETY: `raw` receives a NUL-terminated string that we copy, then free as documented.
    unsafe {
        let hr = SHGetKnownFolderPath(&id, 0, ptr::null_mut(), &mut raw);
        let path = check(hr).map(|()| {
            let len = (0..).take_while(|&i| *raw.add(i) != 0).count();
            PathBuf::from(OsString::from_wide(std::slice::from_raw_parts(raw, len)))
        });
        CoTaskMemFree(raw.cast());
        path
    }
}

/// Total and free bytes for a drive such as `C:`.
pub fn disk_space(drive: &str) -> io::Result<(u64, u64)> {
    let root = wide(&format!("{drive}\\"));
    let (mut free, mut total) = (0, 0);
    // SAFETY: `root` is NUL-terminated and the out-pointers are valid.
    if unsafe { GetDiskFreeSpaceExW(root.as_ptr(), &mut free, &mut total, ptr::null_mut()) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok((total, free))
}

pub fn process_names() -> io::Result<HashSet<String>> {
    let mut names = HashSet::new();
    // SAFETY: the entry's size is set as required, and the handle is closed on every path.
    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snapshot == INVALID_HANDLE_VALUE {
            return Err(io::Error::last_os_error());
        }
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = size_of::<PROCESSENTRY32W>() as u32;
        let mut more = Process32FirstW(snapshot, &mut entry);
        while more != 0 {
            let len = entry
                .szExeFile
                .iter()
                .position(|&c| c == 0)
                .unwrap_or(entry.szExeFile.len());
            names.insert(String::from_utf16_lossy(&entry.szExeFile[..len]).to_lowercase());
            more = Process32NextW(snapshot, &mut entry);
        }
        let end = io::Error::last_os_error();
        CloseHandle(snapshot);
        // A list cut short could hide an open browser.
        if end.raw_os_error() != Some(ERROR_NO_MORE_FILES as i32) {
            return Err(end);
        }
    }
    Ok(names)
}

pub fn is_elevated() -> bool {
    // SAFETY: takes no arguments.
    unsafe { IsUserAnAdmin() != 0 }
}

pub fn recycle_bin(drive: &str) -> io::Result<BinInfo> {
    let root = wide(&format!("{drive}\\"));
    // SAFETY: the struct's size is set as required.
    unsafe {
        let mut info: SHQUERYRBINFO = std::mem::zeroed();
        info.cbSize = size_of::<SHQUERYRBINFO>() as u32;
        check(SHQueryRecycleBinW(root.as_ptr(), &mut info))?;
        Ok(BinInfo {
            bytes: info.i64Size.max(0) as u64,
            files: info.i64NumItems.max(0) as u64,
        })
    }
}

pub fn empty_recycle_bin(drive: &str) -> io::Result<()> {
    let root = wide(&format!("{drive}\\"));
    let flags = SHERB_NOCONFIRMATION | SHERB_NOPROGRESSUI | SHERB_NOSOUND;
    // SAFETY: `root` is NUL-terminated; a null window is allowed.
    check(unsafe { SHEmptyRecycleBinW(ptr::null_mut(), root.as_ptr(), flags) })
}

fn pipe_path(name: &str) -> String {
    format!(r"\\.\pipe\{name}")
}

/// The app's end of the private connection to its helper.
pub struct PipeServer(File);

impl PipeServer {
    pub fn new(name: &str) -> io::Result<Self> {
        let path = wide(&pipe_path(name));
        // SAFETY: `path` is NUL-terminated and the returned handle is owned here.
        unsafe {
            // The first-instance flag fails if another program already took the name.
            let h = CreateNamedPipeW(
                path.as_ptr(),
                PIPE_ACCESS_DUPLEX | FILE_FLAG_FIRST_PIPE_INSTANCE,
                PIPE_REJECT_REMOTE_CLIENTS | PIPE_NOWAIT,
                1,
                64 * 1024,
                64 * 1024,
                0,
                ptr::null(),
            );
            if h == INVALID_HANDLE_VALUE {
                return Err(io::Error::last_os_error());
            }
            Ok(Self(File::from_raw_handle(h)))
        }
    }

    /// Waits for `process`, and only that process, to connect.
    pub fn accept(self, process: &OwnedHandle, limit: Duration) -> io::Result<File> {
        let pipe = self.0.as_raw_handle();
        let started = Instant::now();
        loop {
            // SAFETY: the handle is open; this pipe is in non-waiting mode, so no OVERLAPPED is needed.
            let ok = unsafe { ConnectNamedPipe(pipe, ptr::null_mut()) };
            let e = io::Error::last_os_error();
            match e.raw_os_error().map(|c| c as u32) {
                _ if ok != 0 => {}
                Some(ERROR_PIPE_CONNECTED) => break,
                Some(ERROR_PIPE_LISTENING) => {}
                _ => return Err(e),
            }
            // SAFETY: `process` is an open process handle.
            if unsafe { WaitForSingleObject(process.as_raw_handle(), 0) } != WAIT_TIMEOUT {
                return Err(io::Error::other("the helper closed before connecting"));
            }
            if started.elapsed() > limit {
                return Err(io::ErrorKind::TimedOut.into());
            }
            thread::sleep(Duration::from_millis(50));
        }
        let mut client = 0;
        // SAFETY: both handles are open and the out-pointers are valid.
        unsafe {
            if GetNamedPipeClientProcessId(pipe, &mut client) == 0 {
                return Err(io::Error::last_os_error());
            }
            if client != GetProcessId(process.as_raw_handle()) {
                return Err(io::ErrorKind::PermissionDenied.into());
            }
            if SetNamedPipeHandleState(pipe, &PIPE_WAIT, ptr::null(), ptr::null()) == 0 {
                return Err(io::Error::last_os_error());
            }
        }
        Ok(self.0)
    }
}

pub fn connect_pipe(name: &str) -> io::Result<File> {
    OpenOptions::new()
        .read(true)
        .write(true)
        // The other end may identify this elevated process but never act with its rights.
        .security_qos_flags(SECURITY_IDENTIFICATION)
        .open(pipe_path(name))
}

/// Shows the Windows permission prompt. `None` means the person said no.
pub fn run_as_admin(exe: &Path, arguments: &str) -> io::Result<Option<OwnedHandle>> {
    let verb = wide("runas");
    let file: Vec<u16> = exe.as_os_str().encode_wide().chain([0]).collect();
    let arguments = wide(arguments);
    // SAFETY: all strings are NUL-terminated and outlive the call; COM is balanced on this thread.
    unsafe {
        let com = CoInitializeEx(ptr::null(), (COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) as u32);
        let mut info: SHELLEXECUTEINFOW = std::mem::zeroed();
        info.cbSize = size_of::<SHELLEXECUTEINFOW>() as u32;
        // NO_UI hides only Windows' error box; the app shows its own. The permission prompt still appears.
        info.fMask = SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC | SEE_MASK_FLAG_NO_UI;
        info.lpVerb = verb.as_ptr();
        info.lpFile = file.as_ptr();
        info.lpParameters = arguments.as_ptr();
        info.nShow = SW_HIDE;
        let ok = ShellExecuteExW(&mut info);
        let error = io::Error::last_os_error();
        if com >= 0 {
            CoUninitialize();
        }
        if ok == 0 {
            return match error.raw_os_error() {
                Some(c) if c as u32 == ERROR_CANCELLED => Ok(None),
                _ => Err(error),
            };
        }
        if info.hProcess.is_null() {
            return Err(io::Error::other("Windows did not return the helper"));
        }
        Ok(Some(OwnedHandle::from_raw_handle(info.hProcess)))
    }
}
