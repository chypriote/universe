import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import { frameLabel, pairFiles, scanBatch } from '../src/lib/server/photos';
import { makeJpeg, removeFolder, setFileTime, tempFolder, touch } from './helpers';

afterAll(() => exiftool.end());

describe('pairFiles', () => {
	it('pairs a RAW with a JPEG of the same base name into one Photo', () => {
		const [photo] = pairFiles(['DSC_0046.NEF', 'DSC_0046.JPG']);
		expect(photo.id).toBe('DSC_0046');
		expect(photo.names).toEqual(['DSC_0046.JPG', 'DSC_0046.NEF']);
		expect(photo.sourceKind).toBe('jpeg');
	});

	it('keeps a RAW alone and a JPEG alone as one Photo each', () => {
		const photos = pairFiles(['A.DNG', 'B.jpeg']);
		expect(photos.map((p) => [p.id, p.sourceKind])).toEqual([
			['A', 'raw'],
			['B', 'jpeg']
		]);
	});

	it('does not pair different base names', () => {
		expect(pairFiles(['DSC_1.NEF', 'DSC_2.JPG'])).toHaveLength(2);
	});

	it('makes a HEIC one Photo and ignores videos and other files', () => {
		const photos = pairFiles(['IMG_1.HEIC', 'MOV_2.MOV', 'notes.txt', 'loupe.json', 'clip.mp4']);
		expect(photos.map((p) => p.id)).toEqual(['IMG_1.HEIC']);
	});

	it('labels a Photo by the last four digits of its file name', () => {
		expect(frameLabel('DSC_0046')).toBe('F0046');
		expect(frameLabel('IMG_12345.HEIC')).toBe('F2345');
	});
});

describe('scanBatch', () => {
	it('orders by EXIF capture time, falls back to file time, and skips non-Photos', async () => {
		const dir = await tempFolder();
		try {
			await makeJpeg(join(dir, 'IMG_0003.jpg'), '2026:12:01 10:00:02');
			await makeJpeg(join(dir, 'IMG_0001.jpg'), '2026:12:01 09:30:00');
			await makeJpeg(join(dir, 'IMG_0002.jpg'));
			await setFileTime(join(dir, 'IMG_0002.jpg'), new Date(2026, 11, 1, 9, 45, 0));
			await touch(join(dir, 'movie.mp4'));
			await mkdir(join(dir, 'sub'));
			await makeJpeg(join(dir, 'sub', 'hidden.jpg'), '2026:12:01 08:00:00');

			const photos = await scanBatch(dir);
			expect(photos.map((p) => p.id)).toEqual(['IMG_0001', 'IMG_0002', 'IMG_0003']);
			expect(photos.map((p) => p.captureFromExif)).toEqual([true, false, true]);
			expect(photos.map((p) => p.frame)).toEqual(['F0001', 'F0002', 'F0003']);
		} finally {
			await removeFolder(dir);
		}
	});
});
