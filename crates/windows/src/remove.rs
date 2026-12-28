//! Deletes through an open handle, so what was checked is exactly what is deleted.
use std::{
    ffi::OsString,
    fs::{File, OpenOptions},
    io,
    os::windows::{
        ffi::OsStringExt,
        fs::{MetadataExt, OpenOptionsExt},
        io::AsRawHandle,
    },
    path::{Path, PathBuf},
    time::SystemTime,
};
use windows_sys::Win32::Storage::FileSystem::{
    FileDispositionInfo, GetFinalPathNameByHandleW, SetFileInformationByHandle, DELETE, FILE_ATTRIBUTE_REPARSE_POINT,
    FILE_DISPOSITION_INFO, FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OPEN_REPARSE_POINT, FILE_READ_ATTRIBUTES,
    FILE_SHARE_DELETE, FILE_SHARE_READ, FILE_SHARE_WRITE, VOLUME_NAME_NT,
};

fn open(path: &Path, access: u32) -> io::Result<File> {
    OpenOptions::new()
        .access_mode(access)
        .share_mode(FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE)
        // Opens a link itself, never its target. Backup semantics allow folders.
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS)
        .open(path)
}

/// Where Windows says an open file really is, with every link resolved.
fn real_path(file: &File) -> io::Result<PathBuf> {
    let mut buffer = vec![0u16; 512];
    loop {
        // SAFETY: the handle is open and the length matches the buffer.
        let len = unsafe {
            GetFinalPathNameByHandleW(
                file.as_raw_handle(),
                buffer.as_mut_ptr(),
                buffer.len() as u32,
                VOLUME_NAME_NT,
            )
        } as usize;
        match len {
            0 => return Err(io::Error::last_os_error()),
            n if n < buffer.len() => return Ok(OsString::from_wide(&buffer[..n]).into()),
            n => buffer.resize(n + 1, 0),
        }
    }
}

/// `reviewed` is a file's size and time, or `None` for a folder, which must be empty.
pub fn remove(root: &Path, path: &Path, reviewed: Option<(u64, SystemTime)>) -> io::Result<()> {
    let refuse = |why| Err(io::Error::new(io::ErrorKind::InvalidData, why));
    let Ok(inside) = path.strip_prefix(root) else {
        return refuse("outside the reviewed folder");
    };
    let item = open(path, DELETE | FILE_READ_ATTRIBUTES)?;
    let meta = item.metadata()?;
    if meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 || meta.is_dir() != reviewed.is_none() {
        return refuse("not what was reviewed");
    }
    if let Some((bytes, modified)) = reviewed {
        if meta.len() != bytes || meta.modified()? != modified {
            return refuse("changed since the review");
        }
    }
    if real_path(&item)? != real_path(&open(root, FILE_READ_ATTRIBUTES)?)?.join(inside) {
        return refuse("a link leads somewhere else");
    }
    let info = FILE_DISPOSITION_INFO { DeleteFile: true };
    // SAFETY: the handle has DELETE access, and the struct and size match the class.
    let ok = unsafe {
        SetFileInformationByHandle(
            item.as_raw_handle(),
            FileDispositionInfo,
            (&raw const info).cast(),
            size_of::<FILE_DISPOSITION_INFO>() as u32,
        )
    };
    if ok == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}
