# Photo folder formats: research facts

Date: 2026-12-11

Scope: facts only. No design decisions.

Network note: several primary hosts did not resolve in this session (developer.mozilla.org, caniuse.com, exiftool.org, web.dev, docs.darktable.org). Where a claim came from a web search snippet and not from a fetched page, the text says "via search". Claims with no primary source are in the Unconfirmed list.

## Short answer

- Chrome and Edge on desktop (version 86 and later) support `showDirectoryPicker`. Firefox and Safari (including iOS Safari) do not.
- Chrome for Android: sources conflict (caniuse lists it as supported; the web-features explorer says Chrome Android 132). Treat as unconfirmed.
- A local Node server can read and write any folder with `fs`, in every browser. The browser only needs plain HTTP.
- A NEF holds one or more embedded JPEGs. Size varies by body. Examples seen: 570 x 375 (preview), 3872 x 2592 (full), 4288 x 2848 (one preview).
- exiftool-vendored extracts previews (`extractPreview`, `extractJpgFromRaw`). Its README claims 20+ files/s/thread. No measured figure for 150 NEF files was found.
- Only Safari (17 and later) decodes HEIC natively. Chrome, Firefox and Edge do not. heic2any decodes in the browser. libheif has a JS build. sharp docs list no HEIF input.
- iPhone saves HEIC by default ("High Efficiency"). The Android default is unconfirmed.
- Capture time: EXIF DateTimeOriginal plus SubSecTimeOriginal. Burst markers: Nikon ShootingMode bit 0 "Continuous"; Apple maker note BurstUUID.
- `xmp:Rating` is -1 (rejected) or 0 to 5. 0 means unrated.
- darktable names sidecars `photo.NEF.xmp`. Lightroom (per forum reports) names RAW sidecars `photo.xmp`.

## 1. Browser folder access and the Node alternative

- `showDirectoryPicker` works in Chrome 86 and Edge 86 on desktop. Safari and Firefox do not support it. Source (via search): https://caniuse.com/mdn-api_window_showdirectorypicker and https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker
- The same caniuse table lists Safari on iOS as not supported and Firefox for Android as not supported. Source (via search): https://caniuse.com/mdn-api_window_showdirectorypicker
- Chrome for Android: caniuse lists it as supported. The web-features explorer says Chrome Android 132 (released 2025-01-14). The sources differ on the version. Sources (via search): https://caniuse.com/mdn-api_window_showdirectorypicker and https://web-platform-dx.github.io/web-features-explorer/features/file-system-access
- Samsung Internet: supported from version 29 (via search). Source: https://caniuse.com/mdn-api_window_showdirectorypicker
- The API needs a secure context (HTTPS). MDN marks it experimental, not Baseline (via search). Source: https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker
- Write access to a picked folder: Chrome shipped "writable directory prompts" for the File System Access API. Source (via search): https://groups.google.com/a/chromium.org/g/blink-dev/c/gvll5HyR5ps
- Windows: Chrome and Edge are the supported desktop browsers (see first bullet). Firefox on Windows has no support.
- Feature detection: `"showDirectoryPicker" in window`. Source (via search): https://web.dev/articles/files/open-a-directory
- A local Node server: Node `fs` reads and writes folders without a browser permission prompt. This is general Node behavior. Official Node docs were not fetched (unconfirmed by fetch). Reference: https://nodejs.org/api/fs.html
- Node libraries named below (exifr, exiftool-vendored) run in Node on macOS, Linux and Windows. Source: https://github.com/photostructure/exiftool-vendored.js and https://github.com/MikeKovarik/exifr

## 2. NEF (Nikon RAW): embedded JPEG, libraries, timing

Preview size
- NEF files embed JPEGs. The size depends on the camera. ExifTool names the tags PreviewImage and JpgFromRaw. Source (via search): https://exiftool.org/forum/index.php?msg=23192
- One documented D200 NEF: small preview 570 x 375 and full-frame JpgFromRaw 3872 x 2592. Source (via search): https://exiftool.org/forum/index.php?msg=23192
- One documented D300-era file: a preview of 4288 x 2848 pixels, 3269405 bytes. Source (via search): https://exiftool.org/forum/index.php?msg=37571
- On some bodies PreviewImage is the smallest embedded JPEG, so JpgFromRaw is the larger one. Source (via search): https://exiftool.org/forum/index.php?msg=67082
- Check a file with `exiftool -preview:all file.NEF`. Source (via search): https://exiftool.org/forum/index.php?msg=67082
- No source gave the size for recent Nikon bodies. See Unconfirmed.

Libraries
- exifr (browser and Node, no dependencies): extracts the thumbnail with `exifr.thumbnail(file)`. The README marks thumbnails as JPEG-only in its segment table. The README does not list NEF. Source: https://github.com/MikeKovarik/exifr
- exifr reads MakerNote only if you turn it on (`makerNote: false` by default). Source: https://github.com/MikeKovarik/exifr
- exiftool-vendored (Node): `extractThumbnail`, `extractPreview` (larger than the thumbnail) and `extractJpgFromRaw`. The README example uses a .cr2 file. Source: https://github.com/photostructure/exiftool-vendored.js
- exiftool-vendored needs Node Active or Maintenance LTS. It runs on macOS, Linux and Windows. Source: https://github.com/photostructure/exiftool-vendored.js
- sharp: the README lists JPEG, PNG, WebP, GIF, AVIF, TIFF and SVG input. It does not mention RAW or NEF. Source: https://github.com/lovell/sharp and https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/index.md
- LibRaw: not checked. Unconfirmed.

Timing for 150 files
- exifr benchmark: 2036 photos (22 GB), average 2.5 ms per file, 5 s in total. This is EXIF parsing of mixed photos, not NEF preview extraction. Source: https://github.com/MikeKovarik/exifr
- exifr on phones: 4 to 30 ms per photo. Source: https://github.com/MikeKovarik/exifr
- exiftool-vendored README: "20+ files/second/thread, 500+ files/second using all CPU cores". The README does not say which operation or file type. Source: https://github.com/photostructure/exiftool-vendored.js
- Arithmetic only (not a measurement): 150 files at 20 files/s is about 7.5 s for one thread.
- No measured or documented figure for 150 NEF preview extractions was found.

## 3. HEIC from phones

Browsers
- Safari 17 and later shows HEIC (macOS 14+, iOS 17+). Source (via search): https://caniuse.com/heic and https://developer.apple.com/wwdc23/10122
- Chrome, Firefox, Edge, Opera: not supported per caniuse-derived pages (via search). Source: https://caniuse.com/heic
- Firefox tracks the request in an open bug. Source (via search): https://bugzilla.mozilla.org/show_bug.cgi?id=1402293

Libraries
- heic2any: browser-only. It converts HEIC/HEIF to JPEG, PNG or GIF in web workers. It drops metadata. It does not work in Node. Source: https://github.com/alexcorvi/heic2any
- libheif: HEVC decoders are libde265 (default) and ffmpeg. It can be compiled to JavaScript or WASM with emscripten. Source: https://raw.githubusercontent.com/strukturag/libheif/master/README.md
- sharp: README lists no HEIF/HEIC input. Whether sharp prebuilt binaries read HEIC is unconfirmed. Source: https://github.com/lovell/sharp
- exifr reads EXIF from HEIC in its lite and full bundles. Source: https://github.com/MikeKovarik/exifr

Phone defaults
- iPhone: HEIF/HEIC is the default ("High Efficiency"). Settings > Camera > Formats > "Most Compatible" gives JPEG. Source: https://support.apple.com/116944
- Apple may convert HEIF to JPEG when you share or import to a PC. Source: https://support.apple.com/116944
- Android default format: no primary source found. Unconfirmed.

## 4. EXIF capture time and burst markers

Capture time
- DateTimeOriginal and SubSecTimeOriginal are the standard EXIF fields. I did not fetch the EXIF spec (CIPA DC-008). Unconfirmed from a fetched primary source. Reference: https://www.cipa.jp/std/documents/e/DC-008-Translation-2023-E.pdf
- exifr dictionaries are based on exiftool tag names. Source: https://github.com/MikeKovarik/exifr

Nikon
- ExifTool tag `ShootingMode` (Nikon maker note 0x0089). Bit 0 = "Continuous". Other bits: 1 Delay, 2 PC Control, 3 Self-timer, 4 Exposure Bracketing, 5 Auto ISO, 11 Pre-capture. No bits set means "Single-Frame". Source: https://github.com/exiftool/exiftool/blob/master/lib/Image/ExifTool/Nikon.pm
- Newer bodies: ReleaseMode tags show "Continuous Low", "Continuous High" and others. Source: same Nikon.pm file.
- A tag named `ContinuousShooting` was not found in the part of Nikon.pm that was read. Unconfirmed.
- MakerNote parsing is off by default in exifr. Source: https://github.com/MikeKovarik/exifr

Apple
- `BurstUUID` (maker note tag 0x000b): "unique ID for all images in a burst". Source: https://github.com/exiftool/exiftool/blob/master/lib/Image/ExifTool/Apple.pm
- `ContentIdentifier` (0x0011): links a Live Photo to its video. Source: same Apple.pm file.
- Apple Photos framework: `burstIdentifier` is the ID shared by assets in one burst. Source (via search): https://developer.apple.com/documentation/photos/phasset/burstidentifier

Android
- No primary source for an Android burst ID in EXIF or MediaStore was found. Unconfirmed.

## 5. XMP sidecars

Rating and reject
- `xmp:Rating`: value is -1 or 0 to 5. -1 means "rejected". 0 means "unrated". Absent means 0. Source: https://developer.adobe.com/xmp/docs/XMPNamespaces/xmp/
- Detail: XMP Specification Part 1, section 8.4. Source (via search): https://terms.tdwg.org/wiki/xmp:Rating
- Support for -1 is uneven. DxO PhotoLab does not handle -1 per a user report. Source (via search): https://forum.dxo.com/t/rating-1-rejected-not-supported/9008
- Lightroom and darktable storage of rejects: not confirmed from a primary page. Unconfirmed.

File naming
- darktable: the original image's sidecar is `<basename>.<extension>.xmp` (for example `photo.NEF.xmp`). Duplicates use `<basename>_<number>.<extension>.xmp`. Source: https://raw.githubusercontent.com/darktable-org/dtdocs/master/content/overview/sidecar-files/sidecar.md
- Lightroom Classic: a forum post says a RAW sidecar is `f.xmp` and a non-RAW sidecar is `f.ext.xmp`. This is a user description, not an Adobe page. Source (via search): https://community.adobe.com/t5/lightroom-classic-discussions/sidecar-files-jpeg-to-tiff-files-are-no-longer-recognized-as-such/m-p/14253676
- Lightroom Classic pairs a RAW and a JPEG in one folder by same base name (user experiment). Source (via search): https://community.adobe.com/questions-675/raw-jpeg-how-does-lr-recognise-images-that-belong-together-975529
- With "Treat JPEG files next to raw files as separate photos" off, Lightroom imports the JPEG as a hidden sidecar of the RAW and reads metadata from the .xmp or the RAW, not the JPEG. Source (via search): https://community.adobe.com/t5/lightroom-classic/lr-classic-does-not-merge-raw-and-jpeg-while-importing/m-p/9915853
- Lightroom Desktop (not Classic): both files would map to `IMG_0001.xmp`. An Adobe reply says a suffix is added to avoid this. Source (via search): https://community.adobe.com/questions-680/p-lr-desktop-9-2-photo-renaming-adds-suffix-for-mixed-extensions-dng-jpg-1553606
- darktable handling of a RAW+JPEG pair: the naming rule above gives `photo.NEF.xmp` and `photo.JPG.xmp`, so the two do not collide. This follows from the rule. The darktable page did not describe pairs explicitly.

## Unconfirmed

- Chrome for Android exact support and version (sources conflict).
- Write permission behavior details on each browser (only the Chromium intent-to-ship thread was cited, via search).
- Embedded JPEG size for recent Nikon bodies.
- Time to extract previews from 150 NEF files (no measured figure).
- LibRaw capabilities and sharp HEIC/NEF support.
- Whether the sharp prebuilt binaries decode HEIC.
- Android default photo format (JPEG or HEIC) by vendor.
- Android burst identifier in EXIF or MediaStore.
- EXIF spec text for DateTimeOriginal and SubSecTimeOriginal (not fetched).
- Nikon `ContinuousShooting` tag name (not found).
- How Lightroom and darktable store a reject in their own XMP.
- Adobe's official statement on Lightroom sidecar naming (only forum posts found).
- Node `fs` official page (general knowledge, not fetched).
