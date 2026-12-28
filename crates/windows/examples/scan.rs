//! Prints what a scan finds on this PC. Never deletes anything.
use clearstead_core::Engine;
use clearstead_windows::WindowsScanner;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut engine = Engine::new(WindowsScanner::new()?);
    let mb = |b: u64| b as f64 / 1_048_576.0;
    let d = engine.drive()?;
    println!(
        "{} {:.1} GB free of {:.1} GB",
        d.letter,
        mb(d.free_bytes) / 1024.0,
        mb(d.total_bytes) / 1024.0
    );
    for c in engine.scan().categories {
        let note = match (&c.blocked_by, c.needs_admin) {
            (Some(app), _) => format!("close {app}"),
            (_, true) => "needs admin".into(),
            _ => String::new(),
        };
        println!(
            "{:<14} {:>9.1} MB {:>7} files  {note}",
            format!("{:?}", c.id),
            mb(c.bytes),
            c.files
        );
        for i in c.items.iter().take(3) {
            println!("    {:>9.1} MB  {}", mb(i.bytes), i.path);
        }
    }
    Ok(())
}
