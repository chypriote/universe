import { join } from 'node:path';
import { readFile, rm, stat, writeFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import { batchView, setDecision, undo } from '../src/lib/server/batch';
import { clearHistory } from '../src/lib/server/history';
import { makeJpeg, removeFolder, tempFolder } from './helpers';

afterAll(() => exiftool.end());

let dir: string;

beforeEach(async () => {
	dir = await tempFolder();
	await makeJpeg(join(dir, 'IMG_0001.jpg'), '2026:12:01 10:00:01');
	await makeJpeg(join(dir, 'IMG_0002.jpg'), '2026:12:01 10:00:02');
	await makeJpeg(join(dir, 'IMG_0003.jpg'), '2026:12:01 10:00:03');
	clearHistory();
});

afterEach(() => removeFolder(dir));

const stateOf = async () => JSON.parse(await readFile(join(dir, 'loupe.json'), 'utf8'));

describe('Decisions in loupe.json', () => {
	it('keeps and rejects a Photo, and counts them', async () => {
		await setDecision(dir, 'IMG_0001', 'kept');
		await setDecision(dir, 'IMG_0002', 'rejected');
		const view = await batchView(dir);
		expect(view.photos.map((p) => p.decision)).toEqual(['kept', 'rejected', null]);
		expect(view.counts).toEqual({ kept: 1, rejected: 1, undecided: 1, total: 3 });
		expect((await stateOf()).decisions).toEqual({ IMG_0001: 'kept', IMG_0002: 'rejected' });
	});

	it('sets a Photo back to Undecided', async () => {
		await setDecision(dir, 'IMG_0001', 'kept');
		await setDecision(dir, 'IMG_0001', null);
		expect((await batchView(dir)).photos[0].decision).toBeNull();
		expect((await stateOf()).decisions).toEqual({});
	});

	it('undoes several changes, one at a time', async () => {
		await setDecision(dir, 'IMG_0001', 'kept');
		await setDecision(dir, 'IMG_0001', 'rejected');
		expect(await undo(dir)).toBe(true);
		expect((await batchView(dir)).photos[0].decision).toBe('kept');
		expect(await undo(dir)).toBe(true);
		expect((await batchView(dir)).photos[0].decision).toBeNull();
		expect(await undo(dir)).toBe(false);
	});

	it('shows a Photo added later as Undecided, and drops a Photo whose file is gone', async () => {
		await setDecision(dir, 'IMG_0002', 'kept');
		await makeJpeg(join(dir, 'IMG_0004.jpg'), '2026:12:01 10:00:04');
		await rm(join(dir, 'IMG_0002.jpg'));
		const view = await batchView(dir);
		expect(view.photos.map((p) => [p.id, p.decision])).toEqual([
			['IMG_0001', null],
			['IMG_0003', null],
			['IMG_0004', null]
		]);
	});

	it('never changes an Original', async () => {
		const original = join(dir, 'IMG_0001.jpg');
		const before = await stat(original);
		await setDecision(dir, 'IMG_0001', 'kept');
		await undo(dir);
		const after = await stat(original);
		expect(after.size).toBe(before.size);
		expect(after.mtimeMs).toBe(before.mtimeMs);
	});

	it('reads a loupe.json written by an earlier server run', async () => {
		await writeFile(
			join(dir, 'loupe.json'),
			JSON.stringify({ version: 1, decisions: { IMG_0003: 'kept' } })
		);
		expect((await batchView(dir)).photos[2].decision).toBe('kept');
	});
});
