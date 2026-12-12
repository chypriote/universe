import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { exiftool } from 'exiftool-vendored';

export async function tempFolder(): Promise<string> {
	return mkdtemp(join(tmpdir(), 'loupe-test-'));
}

export async function removeFolder(dir: string): Promise<void> {
	await rm(dir, { recursive: true, force: true });
}

/** A small real JPEG, with an optional EXIF capture time (local time, `YYYY:MM:DD HH:MM:SS`). */
export async function makeJpeg(path: string, exifTime?: string, shade = 128): Promise<void> {
	await sharp({
		create: { width: 640, height: 427, channels: 3, background: { r: shade, g: shade, b: 90 } }
	})
		.jpeg()
		.toFile(path);
	if (exifTime) {
		await exiftool.write(path, { DateTimeOriginal: exifTime }, ['-overwrite_original']);
	}
}

export async function setFileTime(path: string, date: Date): Promise<void> {
	await utimes(path, date, date);
}

export async function touch(path: string, content = 'x'): Promise<void> {
	await writeFile(path, content);
}

/**
 * A RAW-like TIFF file (NEF or DNG name) with an embedded JPEG preview and a capture time.
 * It stands in for a camera file. Only a DNG-named copy keeps its embedded JPEG readable in
 * this fixture (a NEF-named copy does not), so preview tests use a DNG name.
 */
export async function makeRaw(path: string, exifTime?: string): Promise<void> {
	const preview = `${path}.preview.jpg`;
	await makeJpeg(preview, undefined, 90);
	await sharp({
		create: { width: 640, height: 427, channels: 3, background: { r: 40, g: 90, b: 140 } }
	})
		.tiff()
		.toFile(path);
	const tags: Record<string, string> = {};
	const args = ['-overwrite_original', `-PreviewImage<=${preview}`];
	if (exifTime) {
		tags.DateTimeOriginal = exifTime;
	}
	await exiftool.write(path, tags, args);
	await removeFile(preview);
}

async function removeFile(path: string): Promise<void> {
	await rm(path, { force: true });
}
