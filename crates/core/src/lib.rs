//! Platform-neutral rules for finding and deleting reclaimable files.

mod engine;
mod model;
mod scan;

pub use engine::{Engine, EngineError};
pub use model::*;
pub use scan::{Location, Rule};
