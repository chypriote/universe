/**
 * Small copies of pictures for tiles. The owner's browser makes a copy the first time a tile
 * shows a picture without one, and stores it next to the picture. The server keys a copy by the
 * picture's version, so a new picture never shows an old copy. Visitors only read copies.
 */

/** Longest side of a stored copy: a tile is about 220 px wide, so this stays sharp on a 2x screen. */
export const THUMB_SIDE = 400;
/** Largest stored copy, in bytes. A copy of THUMB_SIDE is far smaller. */
export const MAX_THUMB_BYTES = 500 * 1024;
const THUMB_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const THUMB_QUALITY = 0.8;

/**
 * `cover` keeps the centred square (the tile crops the picture the same way). `contain` keeps the
 * whole picture (the tile shows the whole picture inside its box).
 */
export type ThumbFit = 'cover' | 'contain';

/** Where to read from the source and where to draw on the copy, in pixels. */
export interface ThumbRects {
	sx: number;
	sy: number;
	sw: number;
	sh: number;
	dw: number;
	dh: number;
}

/** The source and output rectangles of a copy. Never upscales. */
export function thumbRects(width: number, height: number, fit: ThumbFit): ThumbRects {
	if (fit === 'cover') {
		const side = Math.min(width, height);
		const out = Math.min(side, THUMB_SIDE);
		return {
			sx: Math.floor((width - side) / 2),
			sy: Math.floor((height - side) / 2),
			sw: side,
			sh: side,
			dw: out,
			dh: out
		};
	}
	const scale = Math.min(1, THUMB_SIDE / Math.max(width, height));
	return {
		sx: 0,
		sy: 0,
		sw: width,
		sh: height,
		dw: Math.max(1, Math.round(width * scale)),
		dh: Math.max(1, Math.round(height * scale))
	};
}

/** The URL of the copy of a picture version. `url` is the picture's own URL, with its `?v=` version. */
export const thumbUrl = (url: string) => `${url}&size=thumb`;

/** The storage key of a copy: one per picture version. */
export const thumbKey = (prefix: string, id: number, version: number) =>
	`thumbs/${prefix}/${id}/${version}`;

/** The refusal for a copy the server cannot store, or null when it may be stored. */
export function thumbProblem(bytes: number, contentType: string): string | null {
	if (!THUMB_TYPES.includes(contentType)) return 'Use a JPEG, PNG or WebP thumbnail';
	if (bytes === 0 || bytes > MAX_THUMB_BYTES) return 'The thumbnail must be under 500 KB';
	return null;
}

/** Draws a copy of a loaded picture and encodes it. Browser only. */
export async function makeThumb(img: HTMLImageElement, fit: ThumbFit): Promise<Blob | null> {
	const r = thumbRects(img.naturalWidth, img.naturalHeight, fit);
	const canvas = document.createElement('canvas');
	canvas.width = r.dw;
	canvas.height = r.dh;
	const context = canvas.getContext('2d');
	if (!context) return null;
	context.imageSmoothingQuality = 'high';
	context.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, r.dw, r.dh);
	return new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', THUMB_QUALITY));
}

/**
 * Makes the copy of a loaded picture and stores it at `url` (a `thumbUrl`). Browser only. Fire and
 * forget: a failure just means the next view tries again.
 */
export async function storeThumb(url: string, img: HTMLImageElement, fit: ThumbFit): Promise<void> {
	try {
		const blob = await makeThumb(img, fit);
		if (!blob) return;
		await fetch(url, { method: 'PUT', headers: { 'content-type': blob.type }, body: blob });
	} catch {
		// Not stored: the next view tries again.
	}
}
