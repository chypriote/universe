import { stat, copyFile, unlink } from 'node:fs/promises';
import { basename, dirname, join, extname, resolve } from 'node:path';
import { exiftool } from 'exiftool-vendored';
import { readSettings } from './settings';
import { listPhotoFiles, scanBatch, type PhotoFiles } from './photos';
import { readState, updateState, type CopyRecord } from './state';
import { editorFields, sidecarPath, writeSidecar } from './xmp';

export interface CopyResult {
	copied: number;
	skipped: number;
	updated: number;
	removed: number;
	warnings: string[];
}

/** Files Loupe can write Stars and title into. A RAW copy gets its sidecar instead (ADR 0002). */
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

/** The names a Photo's copies take: its own names, then with the capture date `-MMDD`. */
function suffixes(captured: Date): string[] {
	const mm = String(captured.getMonth() + 1).padStart(2, '0');
	const dd = String(captured.getDate()).padStart(2, '0');
	return ['', `-${mm}${dd}`];
}

function stemOf(name: string): string {
	return name.slice(0, name.lastIndexOf('.'));
}

function withSuffix(name: string, suffix: string): string {
	const stem = stemOf(name);
	return `${stem}${suffix}${name.slice(stem.length)}`;
}

/** The files of one Photo that belong in the Selection folder: its own and, once there is one, its RAW sidecar. */
async function sourcesOf(photo: PhotoFiles, dir: string): Promise<Source[]> {
	const sources: Source[] = [];
	for (const name of photo.names) {
		sources.push({ source: name, name, size: (await stat(join(dir, name))).size, sidecar: false });
	}
	if (photo.raw) {
		const path = sidecarPath(dir, photo.raw);
		const size = await sizeOf(path);
		const name = basename(path);
		if (size !== null) sources.push({ source: name, name, size, sidecar: true });
	}
	return sources;
}

/** A file of another Photo with the same name and another size blocks the name. */
async function isFree(selection: string, item: Source): Promise<boolean> {
	const existing = await sizeOf(join(selection, item.name));
	return existing === null || existing === item.size;
}

/** Names for each file of a Photo that has no copy yet. */
async function chooseNames(
	id: string,
	sources: Source[],
	selection: string,
	captured: Date
): Promise<Source[]> {
	for (const suffix of suffixes(captured)) {
		const names = sources.map((item) => ({ ...item, name: withSuffix(item.name, suffix) }));
		const free = await Promise.all(names.map((item) => isFree(selection, item)));
		if (free.every(Boolean)) return names;
	}
	throw new Error(`No free name in the Selection folder for ${id}: the -MMDD name is taken.`);
}

/** The sources that came after the last copy, such as a first sidecar, named like its files. */
function lateSources(previous: CopyRecord, sources: Source[]): Source[] {
	const [first] = previous.files;
	const suffix = first ? stemOf(first.name).slice(stemOf(first.source).length) : '';
	return sources
		.filter((item) => !previous.files.some((file) => file.source === item.source))
		.map((item) => ({ ...item, name: withSuffix(item.name, suffix) }));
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
	if (settings.smallRoot && dirname(resolve(dir)) === resolve(settings.smallRoot)) {
		throw new Error('This Batch holds Small copies. Copy keepers is not available for it.');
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
		const sources = await sourcesOf(photo, dir);
		const { rating: stars = null, title = null } = editorFields(state, photo.id);
		const previous = state.copies[photo.id];
		let names: Source[];
		if (previous) {
			names = previous.files.map((file) => ({ ...file, sidecar: file.name.endsWith('.xmp') }));
			for (const item of lateSources(previous, sources)) {
				if (await isFree(selection, item)) names.push(item);
				else
					result.warnings.push(`${item.name}: another file in the Selection folder has this name.`);
			}
		} else {
			try {
				names = await chooseNames(
					photo.id,
					sources,
					selection,
					captured.get(photo.id) ?? new Date()
				);
			} catch (reason) {
				result.warnings.push((reason as Error).message);
				continue;
			}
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
		const isNew = (file: { source: string }) =>
			!previous?.files.some((item) => item.source === file.source);
		const outdated = metadataChanged ? recorded : recorded.filter(isNew);
		if (outdated.length > 0 && (stars !== null || title !== null)) {
			for (const file of outdated) {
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

	await updateState(dir, (current) => ({ ...current, copies }));
	return result;
}
