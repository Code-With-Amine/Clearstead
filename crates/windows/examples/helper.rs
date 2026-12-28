//! Starts the real admin helper, scans twice and closes it. Deletes nothing.
use clearstead_windows::{run_helper, AdminHelper, HELPER_FLAG};
use std::{error::Error, process::exit, time::Instant};

fn main() -> Result<(), Box<dyn Error>> {
    let mut arguments = std::env::args().skip(1);
    if arguments.next().as_deref() == Some(HELPER_FLAG) {
        exit(i32::from(run_helper(&arguments.next().unwrap_or_default()).is_err()));
    }
    let started = Instant::now();
    let mut helper = AdminHelper::start()?.ok_or("permission was refused")?;
    println!("connected after {} ms", started.elapsed().as_millis());
    let first = helper.scan()?;
    for c in &first.categories {
        println!("{:?}: {} files, {} bytes", c.id, c.files, c.bytes);
    }
    let second = helper.scan()?;
    println!("second scan has a new id: {}", first.scan_id != second.scan_id);
    let unknown = helper.clean("not-a-scan", &[]);
    println!("unknown scan refused: {}", unknown.is_err());
    Ok(())
}
