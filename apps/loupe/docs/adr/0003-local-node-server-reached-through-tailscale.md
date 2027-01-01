# 3. Loupe is a local Node server on the PC, reached through Tailscale

Date: 2026-12-11. Decided by Nico.

Loupe is a SvelteKit app with the Node adapter. It runs only on the Owner's Windows PC, where the photos are. The Owner starts it by hand with a desktop shortcut (a window opens; closing it stops Loupe). On an always-on PC with no screen, it starts with no window when Windows signs in (2027-01-01). It has no Cloudflare Worker and no deploy: it is the one exception to the rule that each app deploys as its own Worker.

- **Network**: Loupe listens on `localhost` and on the PC's Tailscale address only, never on the home Wi-Fi or the internet. The Owner reaches it from the Mac and the phone, from anywhere, through Tailscale (free personal plan). The Send page also uses the Paired phone token, as a second lock. Plain HTTP, no login.
- **PC awake**: Loupe is reachable from outside only while it runs and the PC does not sleep.
- **AI**: Loupe starts `claude -p` as the Owner's own user (ADR 0001). The Sorter runs one call per Group, three at a time, on 1600 px previews.
- **Previews**: Claude and the browsers cannot read NEF, and only Safari shows HEIC. Loupe makes one JPEG preview per Photo, about 1600 px on the long side: the embedded JPEG of a NEF (`exiftool-vendored`), a decoded HEIC (`heic-convert`; the prebuilt `sharp` reads AVIF but not HEIC, tested 2026-12-11). The screen, the pHash and the AI use these previews. They live in a cache folder in the Owner's app data folder, not in the Batch folder.
- **Settings**: the Day folder root, the Selection folder, the Paired phone token and the recent Batches live in a file in the same app data folder, never in the repo.
- **Tests**: Vitest on the server parts with temporary folders and a fake `claude`. No browser tests in v1.

## Considered options

- **A page on a Worker with Chrome folder access**: a page cannot start `claude`, and folder access works only in Chrome and Edge on the PC that holds the folder.
- **A desktop app (Electron, Tauri)**: heavier, and it still runs only on the PC.
- **A Windows service**: it runs under a system account with no Claude login. Start at sign-in runs as the Owner.
- **A real .exe**: it must bundle Node with two native parts (exiftool, the image library), which is fragile to build; a shortcut does the same.
- **An open router port**: puts a server that runs `claude` and writes to the Owner's folders on the internet, and needs HTTPS, a domain or dynamic DNS, and a login.
- **One Sorter call for the whole Batch**: 150 previews at 1600 px do not fit in Haiku's context; at 800 px, focus differences between near-identical shots no longer show.
