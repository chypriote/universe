import { join } from 'node:path';
import { readdir, stat } from 'node:fs/promises';
import { afterAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { exiftool } from 'exiftool-vendored';
import { imageFor } from '../src/lib/server/images';
import { makeJpeg, removeFolder, tempFolder } from './helpers';

afterAll(() => exiftool.end());

describe('imageFor', () => {
	it('makes a preview and a thumbnail in the cache, and reuses them on the next call', async () => {
		const dir = await tempFolder();
		const cache = join(dir, 'cache');
		try {
			const source = join(dir, 'shot.jpg');
			await makeJpeg(source);

			const preview = await imageFor({ path: source, kind: 'jpeg' }, 'preview', cache);
			const thumb = await imageFor({ path: source, kind: 'jpeg' }, 'thumb', cache);
			expect(preview.startsWith(cache)).toBe(true);
			expect(thumb.startsWith(cache)).toBe(true);
			expect((await sharp(thumb).metadata()).width).toBeLessThanOrEqual(240);

			const before = (await stat(preview)).mtimeMs;
			const again = await imageFor({ path: source, kind: 'jpeg' }, 'preview', cache);
			expect(again).toBe(preview);
			expect((await stat(preview)).mtimeMs).toBe(before);
			expect((await readdir(dir)).sort()).toEqual(['cache', 'shot.jpg']);
		} finally {
			await removeFolder(dir);
		}
	});
});
