import { join } from 'node:path';
import { readdir, readFile, rm, stat } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import { copyKeepers } from '../src/lib/server/copy-keepers';
import { setDecision } from '../src/lib/server/batch';
import { critiquePhoto } from '../src/lib/server/critique';
import { writeSettings } from '../src/lib/server/settings';
import { clearHistory } from '../src/lib/server/history';
import { installFakeClaude } from './fake-claude';
import { makeJpeg, makeRaw, removeFolder, tempFolder } from './helpers';
import { writeFile } from 'node:fs/promises';

let root: string;
let batch: string;
let selection: string;

beforeAll(async () => {
	root = await tempFolder();
	process.env.LOUPE_DATA_DIR = join(root, 'data');
	process.env.FAKE_LOG = join(root, 'calls.log');
	process.env.FAKE_MODE = 'ok';
	await installFakeClaude(root);
});

afterAll(async () => {
	delete process.env.LOUPE_CLAUDE;
	delete process.env.LOUPE_DATA_DIR;
	await exiftool.end();
	await removeFolder(root);
});

beforeEach(async () => {
	batch = await tempFolder();
	selection = await tempFolder();
	clearHistory();
	await writeSettings(
		{ version: 1, selectionFolder: selection, recentBatches: [] },
		join(root, 'data')
	);
	await makeJpeg(join(batch, 'IMG_0001.jpg'), '2026:12:01 10:00:01');
	await makeJpeg(join(batch, 'IMG_0002.jpg'), '2026:12:01 10:00:02');
	await makeRaw(join(batch, 'DSC_0003.NEF'), '2026:12:01 10:00:03');
	await makeJpeg(join(batch, 'DSC_0003.JPG'), '2026:12:01 10:00:03');
});

afterEach(async () => {
	await removeFolder(batch);
	await removeFolder(selection);
});

const names = async () => (await readdir(selection)).sort();

describe('Copy keepers', () => {
	it('copies every Kept Photo, and a second run copies nothing', async () => {
		await setDecision(batch, 'IMG_0001', 'kept');
		await setDecision(batch, 'DSC_0003', 'kept');
		await setDecision(batch, 'IMG_0002', 'rejected');

		const first = await copyKeepers(batch);
		expect(first.copied).toBe(3);
		expect(await names()).toEqual(['DSC_0003.JPG', 'DSC_0003.NEF', 'IMG_0001.jpg']);

		const second = await copyKeepers(batch);
		expect(second.copied).toBe(0);
		expect(second.skipped).toBe(3);
	});

	it('removes the copies of a Photo that is no longer Kept, and no other', async () => {
		await setDecision(batch, 'IMG_0001', 'kept');
		await setDecision(batch, 'IMG_0002', 'kept');
		await copyKeepers(batch);
		await setDecision(batch, 'IMG_0001', null);
		const again = await copyKeepers(batch);
		expect(again.removed).toBe(1);
		expect(await names()).toEqual(['IMG_0002.jpg']);
	});

	it('writes the Stars and the title into the copied JPEG and the sidecar, and never changes an Original', async () => {
		await setDecision(batch, 'IMG_0001', 'kept');
		await critiquePhoto(batch, 'IMG_0001');
		const original = await stat(join(batch, 'IMG_0001.jpg'));

		await copyKeepers(batch);
		const copied = await exiftool.read(join(selection, 'IMG_0001.jpg'), [
			'-XMP-xmp:Rating',
			'-XMP-dc:Title'
		]);
		expect(copied.Rating).toBe(4);
		expect(copied.Title).toBe('Still water');
		const after = await stat(join(batch, 'IMG_0001.jpg'));
		expect(after.size).toBe(original.size);
		expect(after.mtimeMs).toBe(original.mtimeMs);
	});

	it('adds the sidecar of a RAW Photo whose Critique came after the first copy', async () => {
		await setDecision(batch, 'DSC_0003', 'kept');
		await copyKeepers(batch);
		expect(await names()).toEqual(['DSC_0003.JPG', 'DSC_0003.NEF']);

		await critiquePhoto(batch, 'DSC_0003');
		await copyKeepers(batch);
		expect(await names()).toEqual(['DSC_0003.JPG', 'DSC_0003.NEF', 'DSC_0003.xmp']);
		expect(await readFile(join(selection, 'DSC_0003.xmp'), 'utf8')).toContain('xmp:Rating="4"');

		const again = await copyKeepers(batch);
		expect(again).toMatchObject({ copied: 0, updated: 0, skipped: 3, warnings: [] });
	});

	it('names a late sidecar like the RAW copy, and leaves a file of another Photo alone', async () => {
		await writeFile(join(selection, 'DSC_0003.NEF'), 'another batch, another photo');
		await setDecision(batch, 'DSC_0003', 'kept');
		await copyKeepers(batch);
		await writeFile(join(selection, 'DSC_0003-1201.xmp'), 'of another photo');

		await critiquePhoto(batch, 'DSC_0003');
		const refused = await copyKeepers(batch);
		expect(refused.warnings.join(' ')).toContain('DSC_0003-1201.xmp');
		expect(await readFile(join(selection, 'DSC_0003-1201.xmp'), 'utf8')).toBe('of another photo');

		await rm(join(selection, 'DSC_0003-1201.xmp'));
		await copyKeepers(batch);
		expect(await readFile(join(selection, 'DSC_0003-1201.xmp'), 'utf8')).toContain(
			'xmp:Rating="4"'
		);
	});

	it('gives a clashing name the capture date, and skips a Photo when that is taken too', async () => {
		await writeFile(join(selection, 'IMG_0002.jpg'), 'another batch, another photo');
		await setDecision(batch, 'IMG_0002', 'kept');
		await copyKeepers(batch);
		expect(await names()).toContain('IMG_0002-1201.jpg');

		await writeFile(join(selection, 'IMG_0001.jpg'), 'taken');
		await writeFile(join(selection, 'IMG_0001-1201.jpg'), 'taken too');
		await setDecision(batch, 'IMG_0001', 'kept');
		const result = await copyKeepers(batch);
		expect(result.copied).toBe(0);
		expect(result.warnings.join(' ')).toContain('IMG_0001');
	});
});
