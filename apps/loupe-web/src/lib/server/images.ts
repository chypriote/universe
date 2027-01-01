import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import convertHeic from 'heic-convert';
import sharp from 'sharp';
import { exiftool } from 'exiftool-vendored';
import { cacheDir } from './paths';
import type { Kind } from './photos';

export type ImageSize = 'preview' | 'thumb';

const LONG_SIDE: Record<ImageSize, number> = { preview: 1600, thumb: 240 };
const inflight = new Map<string, Promise<string>>();

/**
 * Path of the JPEG for a Photo at one size, in the preview cache. Makes it on first use;
 * a later call (or a later open of the same Batch) reuses it. The key includes the file size
 * and time, so a changed Original gets a new preview.
 */
export async function imageFor(
	source: { path: string; kind: Kind },
	size: ImageSize,
	cache: string
): Promise<string> {
	const info = await stat(source.path);
	const key = createHash('sha1')
		.update(`${source.path}|${info.size}|${info.mtimeMs}`)
		.digest('hex');
	const target = join(cache, `${key}-${size}.jpg`);
	const running = inflight.get(target);
	if (running) return running;

	const work = (async () => {
		try {
			await stat(target);
			return target;
		} catch {
			// not cached yet
		}
		await mkdir(cache, { recursive: true });
		const input = await decode(source);
		const tmp = `${target}.${process.pid}.tmp`;
		await sharp(input)
			.rotate()
			.resize({
				width: LONG_SIDE[size],
				height: LONG_SIDE[size],
				fit: 'inside',
				withoutEnlargement: true
			})
			.jpeg({ quality: size === 'preview' ? 88 : 80 })
			.toFile(tmp);
		await rename(tmp, target);
		return target;
	})();
	inflight.set(target, work);
	try {
		return await work;
	} finally {
		inflight.delete(target);
	}
}

/** Path of the JPEG of a Photo in a Batch folder, in Loupe's own cache. */
export function photoImage(
	dir: string,
	photo: { source: string; sourceKind: Kind },
	size: ImageSize = 'preview'
): Promise<string> {
	return imageFor({ path: join(dir, photo.source), kind: photo.sourceKind }, size, cacheDir());
}

/** The bytes sharp can read: a JPEG as is, a HEIC decoded, a RAW's embedded JPEG. */
async function decode(source: { path: string; kind: Kind }): Promise<Buffer> {
	if (source.kind === 'jpeg') return readFile(source.path);
	if (source.kind === 'heic') {
		const out = await convertHeic({
			buffer: await readFile(source.path),
			format: 'JPEG',
			quality: 0.92
		});
		return Buffer.from(out);
	}
	for (const tag of ['JpgFromRaw', 'PreviewImage'] as const) {
		try {
			return await exiftool.extractBinaryTagToBuffer(tag, source.path);
		} catch {
			// try the next embedded JPEG
		}
	}
	throw new Error(`No embedded JPEG in ${source.path}`);
}

const turns = new Map<string, Promise<unknown>>();

/** Runs the reads and writes of one file one after the other, so Loupe never reads while it renames. */
export function inTurn<T>(path: string, work: () => Promise<T>): Promise<T> {
	const next = (turns.get(path) ?? Promise.resolve()).catch(() => undefined).then(work);
	turns.set(path, next);
	return next;
}

export async function writeFileAtomic(path: string, data: string): Promise<void> {
	const tmp = `${path}.${process.pid}.tmp`;
	await writeFile(tmp, data);
	// Windows refuses the rename while a reader has the target open.
	await inTurn(path, async () => {
		for (let attempt = 1; ; attempt++) {
			try {
				return await rename(tmp, path);
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== 'EPERM' || attempt === 20) throw error;
				await new Promise((done) => setTimeout(done, 50));
			}
		}
	});
}
