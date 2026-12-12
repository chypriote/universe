# Loupe

Sort and rate the Photos of one folder on the Owner's Windows PC. Read `DESIGN.md` (Proofing) and `GLOSSARY.md` first. The build spec is issue #532; the design choices are in `docs/adr/`.

## Run it

Loupe runs on the PC. It is not deployed.

1. From the repo root, install once: `npm install`.
2. Build the app: `npm run build -w apps/loupe`.
3. Start it: `npm run launch -w apps/loupe`, or double-click the desktop shortcut (below).

Loupe opens in its own window. Closing the window stops the server. A second start while Loupe runs only opens a window.

Loupe needs Microsoft Edge or Google Chrome. To use another browser, set `LOUPE_BROWSER` to its `.exe` path.

## Desktop shortcut (Windows)

1. Right-click `apps\loupe\start-loupe.cmd`, then choose Send to > Desktop (create shortcut).
2. Rename the shortcut to `Loupe`.

The console window that comes with the shortcut is the server. Close Loupe's window to stop it; closing the console also stops it.

## Settings and files

- Settings and the preview cache are in the app data folder: `%APPDATA%\Loupe` on Windows. Set `LOUPE_DATA_DIR` to change it.
- Each Batch folder gets a `loupe.json` with the Decisions. Loupe never moves, edits or deletes an Original.

## Tests and CI

- `npm run ci -w apps/loupe` runs format check, lint, type check, the tests and the build.
- The tests use temporary folders and a fake `claude`. No browser tests in v1.
