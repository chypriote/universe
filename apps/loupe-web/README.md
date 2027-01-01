# Loupe

Sort and rate the Photos of one folder on the Owner's Windows PC. Read `DESIGN.md` (Proofing) and `GLOSSARY.md` first. The build spec is issue #532; the design choices are in `docs/adr/`.

## Run it

Loupe runs on the PC. It is not deployed.

1. From the repo root, install once: `npm install`.
2. Build the app: `npm run build -w apps/loupe-web`.
3. Start it: `npm run launch -w apps/loupe-web`, or double-click the desktop shortcut (below).

Loupe opens in its own window. Closing the window stops the server. A second start while Loupe runs only opens a window.

Loupe needs Microsoft Edge or Google Chrome. To use another browser, set `LOUPE_BROWSER` to its `.exe` path.

## Desktop shortcut (Windows)

1. Right-click `apps\loupe-web\start-loupe.vbs`, then choose Send to > Desktop (create shortcut).
2. Rename the shortcut to `Loupe`.

The shortcut starts Loupe with no console window. Close Loupe's window to stop it. If Loupe does not start, run `apps\loupe-web\start-loupe.cmd`: it keeps a console open and shows the error.

## PC with no screen

Loupe can start with no window when Windows signs in. Use it from another device through Tailscale.

1. Build the app (step 2 of "Run it").
2. Press Win+R, enter `shell:startup`, and put a shortcut to `apps\loupe-web\start-loupe-server.vbs` in that folder.
3. Make Windows sign in by itself after a restart. Loupe starts only after sign-in, because Claude Code uses your login.

To stop it, end the `node` process in Task Manager. After `npm run build`, stop it and start it again.

## Phone (Send)

Loupe listens on the PC's Tailscale address as well as on localhost. Install Tailscale on the PC and on the phone, signed in to the same account.

1. On the PC, open Settings (G). Set the Day folder root.
2. Under Phone, click Pair a phone, then scan the QR code with the phone camera. Pair once.
3. On the phone, open the Send page, choose photos, and send. Each photo lands unchanged in the Day folder of its capture date (`YYYY-MM-DD`) under the Day folder root. To use another date, set Date on the Send page before you send.

A new token (Settings, New token) unpairs the old phone. Videos are refused.

## Loupe app (Android)

The Loupe app (`apps/loupe-app`) sends Small copies to Loupe and asks for the Similar sets, the Short list, the Folder guesses and Critiques (`/api/app`, with the Paired phone token).

1. In Settings, set the Small copy root: a folder apart from the Day folder root.
2. Under Phone, pair a phone. Put the PC's Tailscale address and the token in the app settings. The Send page of a paired phone shows the token ("Token for the Loupe app").

## Settings and files

- Settings and the preview cache are in the app data folder: `%APPDATA%\Loupe` on Windows. Set `LOUPE_DATA_DIR` to change it.
- Optional settings are listed in `.env.dist`.
- Each Batch folder gets a `loupe.json` with the Decisions. Loupe never moves, edits or deletes an Original.

## Tests and CI

- `npm run ci -w apps/loupe-web` runs format check, lint, type check, the tests and the build.
- The tests use temporary folders and a fake `claude`. No browser tests in v1.
