# Clearstead

A free, open-source Windows app that shows what is taking up space, lets you review it, and clears only what you choose. No ads, accounts or telemetry.

**Status:** in development. The cleaner is being tested; do not rely on it yet.

- [Website and demo](https://clearstead-nine.vercel.app)
- [Architecture](docs/ARCHITECTURE.md)
- [Milestones](docs/MILESTONES.md)

## Run it

Needs Node.js, Rust and the Microsoft C++ Build Tools.

```
cd app
npm install
npm run tauri dev
```

Test the engine with `cargo test --workspace`. Preview a real scan, deleting nothing, with `cargo run -p clearstead-windows --example scan`.

## Interface only, with sample data

```
cd app
npm install
npm run dev
```

License: GPL-3.0
