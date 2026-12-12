import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { readCaptureTime } from './exif';

export type Kind = 'jpeg' | 'raw' | 'heic';

/** One Photo of a Batch: one or two Originals, named by file name, never by path. */
export interface PhotoFiles {
	id: string;
	jpeg?: string;
	raw?: string;
	heic?: string;
	/** file the preview and the capture time come from: JPEG, then HEIC, then RAW */
	source: string;
	sourceKind: Kind;
	names: string[];
}

export interface PhotoView {
	id: string;
	/** file name of the JPEG, RAW or HEIC the preview is made from */
	source: string;
	/** `F0046`: the last four digits of the file name */
	frame: string;
	names: string[];
	sourceKind: Kind;
	captureTime: string;
	captureFromExif: boolean;
}

export function classify(name: string): Kind | null {
	const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
	if (name.lastIndexOf('.') <= 0) return null;
	if (ext === 'jpg' || ext === 'jpeg') return 'jpeg';
	if (ext === 'nef' || ext === 'dng') return 'raw';
	if (ext === 'heic') return 'heic';
	return null;
}

function stemOf(name: string): string {
	return name.slice(0, name.lastIndexOf('.'));
}

/**
 * Pairs the file names of one folder into Photos. A RAW (NEF or DNG) with a JPEG of the
 * same base name is one Photo. HEIC and any other single file is one Photo.
 */
export function pairFiles(names: string[]): PhotoFiles[] {
	const photos: PhotoFiles[] = [];
	const slots = new Map<string, { jpeg?: string; raw?: string; stem: string }>();
	const sorted = [...names].sort((a, b) => a.localeCompare(b));

	for (const name of sorted) {
		const kind = classify(name);
		if (!kind) continue;
		if (kind === 'heic') {
			photos.push({ id: name, heic: name, source: name, sourceKind: 'heic', names: [name] });
			continue;
		}
		const key = stemOf(name).toLowerCase();
		let slot = slots.get(key);
		if (!slot) {
			slot = { stem: stemOf(name) };
			slots.set(key, slot);
		}
		const field = kind === 'jpeg' ? 'jpeg' : 'raw';
		if (slot[field]) {
			// A second file of the same kind with the same base name stays a Photo on its own.
			photos.push(singleFile(name, kind));
			continue;
		}
		slot[field] = name;
	}

	for (const slot of slots.values()) {
		const names = [slot.jpeg, slot.raw].filter((n): n is string => Boolean(n));
		if (names.length === 0) continue;
		const source = slot.jpeg ?? slot.raw!;
		photos.push({
			id: slot.stem,
			jpeg: slot.jpeg,
			raw: slot.raw,
			source,
			sourceKind: slot.jpeg ? 'jpeg' : 'raw',
			names
		});
	}
	return photos.sort((a, b) => a.id.localeCompare(b.id));
}

function singleFile(name: string, kind: Kind): PhotoFiles {
	return {
		id: name,
		jpeg: kind === 'jpeg' ? name : undefined,
		raw: kind === 'raw' ? name : undefined,
		source: name,
		sourceKind: kind,
		names: [name]
	};
}

/** `F0046` from `DSC_0046.JPG` (a Photo id is a base name, or a whole HEIC file name). */
export function frameLabel(id: string): string {
	const base = classify(id) ? stemOf(id) : id;
	const digits = /(\d+)$/.exec(base)?.[1];
	return digits ? `F${digits.slice(-4).padStart(4, '0')}` : `F${base.slice(-4)}`;
}

/** Reads the folder (not subfolders) and pairs its files. No EXIF read. */
export async function listPhotoFiles(dir: string): Promise<PhotoFiles[]> {
	const entries = await readdir(dir, { withFileTypes: true });
	const names: string[] = [];
	for (const entry of entries) {
		if (entry.isFile() && classify(entry.name)) names.push(entry.name);
	}
	return pairFiles(names);
}

const captureCache = new Map<
	string,
	{ size: number; mtimeMs: number; time: Date; fromExif: boolean }
>();

/** Photos of a Batch in capture time order. */
export async function scanBatch(dir: string): Promise<PhotoView[]> {
	const photos = await listPhotoFiles(dir);
	const withTime = await Promise.all(
		photos.map(async (photo) => {
			const path = join(dir, photo.source);
			const info = await stat(path);
			const cached = captureCache.get(path);
			let time: Date;
			let fromExif: boolean;
			if (cached && cached.size === info.size && cached.mtimeMs === info.mtimeMs) {
				time = cached.time;
				fromExif = cached.fromExif;
			} else {
				({ date: time, fromExif } = await readCaptureTime(path));
				captureCache.set(path, { size: info.size, mtimeMs: info.mtimeMs, time, fromExif });
			}
			return { photo, time, fromExif };
		})
	);
	withTime.sort(
		(a, b) => a.time.getTime() - b.time.getTime() || a.photo.id.localeCompare(b.photo.id)
	);
	return withTime.map(({ photo, time, fromExif }) => ({
		id: photo.id,
		source: photo.source,
		frame: frameLabel(photo.id),
		names: photo.names,
		sourceKind: photo.sourceKind,
		captureTime: time.toISOString(),
		captureFromExif: fromExif
	}));
}
