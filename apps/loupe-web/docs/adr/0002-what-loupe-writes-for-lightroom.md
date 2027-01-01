# 2. Loupe writes XMP for Lightroom Classic: sidecars for camera RAW, inside the file for copies

Date: 2026-12-11. Decided by Nico.

The Owner opens keepers in Lightroom Classic. Lightroom Classic reads an XMP sidecar for a RAW file (NEF or DNG), named `photo.xmp` (one file for a RAW + JPEG pair). For JPEG and HEIC it reads the XMP inside the file and ignores a sidecar ([Adobe help](https://helpx.adobe.com/be_en/lightroom-classic/help/metadata-basics-actions.html), [forum report](https://community.adobe.com/t5/lightroom-classic-discussions/importing-a-jpg-with-metadata-in-xmp-sidecar-from-fastrawviewer-lr-seems-to-ignore-the-metadata/td-p/14566827)). Loupe never edits an Original.

So:

- **Batch folder**: only a Photo with a RAW file (NEF or DNG) gets a sidecar, `photo.xmp`, written at once at each Decision or Critique. Rejected writes `xmp:Rating = -1`; a Critique writes Stars (`xmp:Rating` 1 to 5, global Score / 2 rounded up) and its title (`dc:title`). A Kept Photo or an Undecided Photo with no Critique gets no sidecar. When a sidecar is already there, Loupe changes only these fields and keeps the rest.
- **Selection folder**: Copy keepers copies all files of each Kept Photo. It copies the RAW sidecar, and writes the Stars and title inside each copied JPEG, HEIC or DNG, because a copy is not an Original.
- Criterion Scores and texts stay only in `loupe.json`.
- Lightroom reads metadata at import. For a Photo already imported, the Owner runs "Read Metadata from Files".

## Considered options

- **darktable-style sidecars for every file (`photo.NEF.xmp`, `photo.JPG.xmp`)**: no name clash, but Lightroom Classic reads none of them.
- **Sidecars only**: phone Photos (JPEG, HEIC, DNG) would reach Lightroom with no Stars.
- **Write XMP into the Originals**: breaks the rule that Loupe never edits an Original.
