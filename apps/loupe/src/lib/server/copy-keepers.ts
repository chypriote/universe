import { stat, copyFile, unlink } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { exiftool } from 'exiftool-vendored';
import { readSettings } from './settings';
import { listPhotoFiles, scanBatch, type PhotoFiles } from './photos';
import { readState, type BatchState, type CopyRecord } from './state';
import { saveState } from './sidecars';
import { starsFor } from './stars';
import { sidecarPath, writeSidecar } from './xmp';

export interface CopyResult {
	copied: number;
	skipped: number;
	updated: number;
	removed: number;
	warnings: string[];
}

/** Files Loupe can write Stars and title into. NEF stays untouched: its sidecar carries them. */
const WRITABLE = new Set(['.jpg', '.jpeg', '.heic', '.dng']);

interface Source {
	/** file name in the Batch folder */
	source: string;
	/** file name in the Selection folder */
	name: string;
	size: number;
	sidecar: boolean;
}

async function sizeOf(path: string): Promise<number | null> {
	try {
		return (await stat(path)).size;
	} catch {
		return null;
	}
}

/** The names a Photo's copies take: its own names, then with `-MMDD`, then `-MMDD-2`, `-MMDD-3`… */
function suffixes(captured: Date): string[] {
	const mm = String(captured.getMonth() + 1).padStart(2, '0');
	const dd = String(captured.getDate()).padStart(2, '0');
	const base = `-${mm}${dd}`;
	return ['', base, ...Array.from({ length: 20 }, (_, index) => `${base}-${index + 2}`)];
}

function withSuffix(name: string, suffix: string): string {
	const dot = name.lastIndexOf('.');
	return `${name.slice(0, dot)}${suffix}${name.slice(dot)}`;
}

/** Names for each file of one Photo. A file of another Photo with the same name and another size blocks the name. */
async function chooseNames(
	photo: PhotoFiles,
	dir: string,
	selection: string,
	captured: Date,
	sidecarSource: string | null
): Promise<Source[]> {
	const sources: Source[] = [];
	for (const name of photo.names) {
		sources.push({ source: name, name, size: (await stat(join(dir, name))).size, sidecar: false });
	}
	if (photo.raw && sidecarSource) {
		const size = (await stat(sidecarSource)).size;
		const rawStem = photo.raw.slice(0, photo.raw.lastIndexOf('.'));
		sources.push({ source: `${rawStem}.xmp`, name: `${rawStem}.xmp`, size, sidecar: true });
	}
	for (const suffix of suffixes(captured)) {
		const names = sources.map((item) => ({ ...item, name: withSuffix(item.name, suffix) }));
		let free = true;
		for (const item of names) {
			const existing = await sizeOf(join(selection, item.name));
			if (existing !== null && existing !== item.size) {
				free = false;
				break;
			}
		}
		if (free) return names;
	}
	throw new Error(`No free name in the Selection folder for ${photo.id}.`);
}

async function writeMetadata(
	path: string,
	stars: number | null,
	title: string | null
): Promise<void> {
	if (path.endsWith('.xmp')) {
		await writeSidecar(path, {
			rating: stars ?? undefined,
			title: title ?? undefined
		});
		return;
	}
	const args = ['-overwrite_original'];
	if (stars !== null) args.push(`-XMP-xmp:Rating=${stars}`);
	if (title) args.push(`-XMP-dc:Title=${title}`);
	if (args.length === 1) return;
	await exiftool.write(path, {}, args);
}

/**
 * Makes the Selection folder match the Kept Photos of this Batch: copies the new ones, updates
 * the Stars and title of the copies, and deletes the copies of Photos that are no longer Kept.
 * Only copies are written. Originals are never changed.
 */
export async function copyKeepers(dir: string): Promise<CopyResult> {
	const settings = await readSettings();
	if (!settings.selectionFolder) {
		throw new Error('Set the Selection folder on the Settings page first.');
	}
	const selection = settings.selectionFolder;
	const state = await readState(dir);
	const scanned = await scanBatch(dir);
	const files = await listPhotoFiles(dir);
	const captured = new Map(scanned.map((photo) => [photo.id, new Date(photo.captureTime)]));
	const kept = new Set(Object.keys(state.decisions).filter((id) => state.decisions[id] === 'kept'));
	const result: CopyResult = { copied: 0, skipped: 0, updated: 0, removed: 0, warnings: [] };
	const copies: Record<string, CopyRecord> = {};

	// Copies of Photos that are no longer Kept go.
	for (const [id, record] of Object.entries(state.copies)) {
		if (kept.has(id)) continue;
		for (const file of record.files) {
			await unlink(join(selection, file.name)).catch(() => undefined);
		}
		result.removed++;
	}

	for (const photo of files) {
		if (!kept.has(photo.id)) continue;
		const sidecarSource = photo.raw ? sidecarPath(dir, photo.raw) : null;
		const critique = state.critiques[photo.id];
		const stars = critique ? starsFor(critique.score) : null;
		const title = critique?.title ?? null;
		const previous = state.copies[photo.id];
		let names: Source[];
		if (previous) {
			names = previous.files.map((file) => ({
				source: file.source,
				name: file.name,
				size: file.size,
				sidecar: file.name.endsWith('.xmp')
			}));
		} else {
			names = await chooseNames(
				photo,
				dir,
				selection,
				captured.get(photo.id) ?? new Date(),
				sidecarSource && (await sizeOf(sidecarSource)) !== null ? sidecarSource : null
			);
		}

		const recorded: CopyRecord['files'] = [];
		let changed = previous === undefined;
		for (const item of names) {
			const target = join(selection, item.name);
			const existing = await sizeOf(target);
			const sourcePath = item.sidecar ? sidecarPath(dir, photo.raw!) : join(dir, item.source);
			if (existing !== null && existing === item.size) {
				result.skipped++;
			} else {
				await copyFile(sourcePath, target);
				changed = true;
				result.copied++;
			}
			recorded.push({ name: item.name, source: item.source, size: (await sizeOf(target)) ?? 0 });
		}

		const metadataChanged = !previous || previous.stars !== stars || previous.title !== title;
		if (metadataChanged && (stars !== null || title !== null)) {
			for (const file of recorded) {
				const extension = extname(file.name).toLowerCase();
				if (!file.name.endsWith('.xmp') && !WRITABLE.has(extension)) continue;
				const target = join(selection, file.name);
				try {
					await writeMetadata(target, stars, title);
				} catch (reason) {
					result.warnings.push(`${file.name}: ${(reason as Error).message.split('\n')[0]}`);
				}
				file.size = (await sizeOf(target)) ?? file.size;
			}
			if (previous) result.updated++;
			changed = true;
		}
		if (!changed && previous) {
			for (const file of recorded)
				file.size = (await sizeOf(join(selection, file.name))) ?? file.size;
		}
		copies[photo.id] = { stars, title, files: recorded };
	}

	const next: BatchState = { ...state, copies };
	await saveState(dir, state, next);
	return result;
}
