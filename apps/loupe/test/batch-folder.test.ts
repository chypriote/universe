import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import { existingBatchFolder } from '../src/lib/server/batch-request';
import { batchView, setDecision, undo } from '../src/lib/server/batch';
import { clearHistory } from '../src/lib/server/history';
import { updateState } from '../src/lib/server/state';
import { makeJpeg, makeRaw, removeFolder, tempFolder } from './helpers';

afterAll(() => exiftool.end());

let dir: string;

beforeEach(async () => {
	dir = await tempFolder();
	clearHistory();
	await makeJpeg(join(dir, 'IMG_0001.jpg'), '2026:12:01 10:00:01');
	await makeJpeg(join(dir, 'IMG_0002.jpg'), '2026:12:01 10:00:02');
});

afterEach(() => removeFolder(dir));

describe('the Batch folder', () => {
	it('is one folder for the queue and undo, however its path is spelled', async () => {
		await Promise.all([
			setDecision(dir, 'IMG_0001', 'kept'),
			setDecision(`${dir}/`, 'IMG_0002', 'rejected')
		]);
		expect((await batchView(dir)).photos.map((p) => p.decision)).toEqual(['kept', 'rejected']);
		expect(await undo(`${dir}/`)).toBe(true);
		expect(await undo(dir)).toBe(true);
		expect((await batchView(dir)).photos.map((p) => p.decision)).toEqual([null, null]);
	});

	it('refuses a Decision on a Photo that is not in the Batch', async () => {
		await expect(setDecision(dir, 'IMG_9999', 'kept')).rejects.toThrow(
			'No such Photo in this Batch.'
		);
	});

	it('writes the sidecar at every change of the state', async () => {
		await makeRaw(join(dir, 'DSC_0003.NEF'), '2026:12:01 10:00:03');
		await updateState(dir, (state) => ({ ...state, decisions: { DSC_0003: 'rejected' } }));
		expect(await readFile(join(dir, 'DSC_0003.xmp'), 'utf8')).toContain('xmp:Rating="-1"');
	});

	it('says what is wrong with a path that is not a Batch folder', async () => {
		const refused = (path: string) =>
			existingBatchFolder(path).then(
				() => '',
				(reason: { body: { message: string } }) => reason.body.message
			);
		expect(await refused('photos')).toBe('Give the full path of a folder.');
		expect(await refused(join(dir, 'missing'))).toBe('That folder does not exist.');
		expect(await refused(join(dir, 'IMG_0001.jpg'))).toBe('That path is not a folder.');
		expect(await existingBatchFolder(`${dir}/`)).toBe(dir);
	});
});
