import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import { scanBatch } from '../src/lib/server/photos';
import { imageFor } from '../src/lib/server/images';
import { makeJpeg, makeRaw, removeFolder, tempFolder } from './helpers';
import sharp from 'sharp';

afterAll(() => exiftool.end());

describe('RAW and phone Photos in one Batch', () => {
	it('shows a RAW and its JPEG as one Photo with two files, in capture order with other Photos', async () => {
		const dir = await tempFolder();
		try {
			await makeRaw(join(dir, 'DSC_0002.NEF'), '2026:12:01 10:00:02');
			await makeJpeg(join(dir, 'DSC_0002.JPG'), '2026:12:01 10:00:02');
			await makeRaw(join(dir, 'DSC_0001.NEF'), '2026:12:01 10:00:01');
			await makeJpeg(join(dir, 'IMG_0003.jpg'), '2026:12:01 10:00:03');

			const photos = await scanBatch(dir);
			expect(photos.map((p) => p.id)).toEqual(['DSC_0001', 'DSC_0002', 'IMG_0003']);
			expect(photos[1].names).toEqual(['DSC_0002.JPG', 'DSC_0002.NEF']);
			expect(photos.map((p) => p.captureFromExif)).toEqual([true, true, true]);
		} finally {
			await removeFolder(dir);
		}
	});

	it('makes a preview and a thumbnail for a RAW alone from its embedded JPEG', async () => {
		const dir = await tempFolder();
		try {
			const raw = join(dir, 'DSC_0009.DNG');
			await makeRaw(raw, '2026:12:01 10:00:09');
			const preview = await imageFor({ path: raw, kind: 'raw' }, 'preview', join(dir, 'cache'));
			const thumb = await imageFor({ path: raw, kind: 'raw' }, 'thumb', join(dir, 'cache'));
			expect((await sharp(preview).metadata()).format).toBe('jpeg');
			expect((await sharp(thumb).metadata()).width).toBeLessThanOrEqual(240);
		} finally {
			await removeFolder(dir);
		}
	});
});
