import { join } from 'node:path';
import { readdir, readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import {
	appDay,
	dayStatus,
	saveSmallCopy,
	sendDone,
	setsDone,
	shortListDone
} from '../src/lib/server/app-day';
import { copyKeepers } from '../src/lib/server/copy-keepers';
import { newPairingToken } from '../src/lib/server/send';
import { writeSettings } from '../src/lib/server/settings';
import { readState } from '../src/lib/server/state';
import { patternJpeg, removeFolder, tempFolder } from './helpers';
import { installFakeClaude } from './fake-claude';

const DAY = '2026-12-01';
let root: string;
let data: string;
let token: string;
let dir: string;

beforeAll(async () => {
	root = await tempFolder();
	await installFakeClaude(root);
});

afterAll(async () => {
	delete process.env.LOUPE_CLAUDE;
	delete process.env.LOUPE_DATA_DIR;
	await exiftool.end();
	await removeFolder(root);
});

beforeEach(async () => {
	const run = await tempFolder();
	data = join(run, 'data');
	process.env.LOUPE_DATA_DIR = data;
	process.env.FAKE_LOG = join(run, 'calls.log');
	process.env.FAKE_MODE = 'ok';
	process.env.FAKE_FOOD = '';
	process.env.FAKE_PICKS = JSON.stringify([{ photo: 1, reason: 'Best light' }]);
	process.env.FAKE_FOLDERS = JSON.stringify([
		{ photo: 1, folder: 'Meals' },
		{ photo: 2, folder: 'Meals' },
		{ photo: 3, folder: 'No such folder' }
	]);
	await writeSettings({
		version: 1,
		smallRoot: join(run, 'small'),
		selectionFolder: run,
		recentBatches: []
	});
	token = await newPairingToken();
	dir = await appDay(token, DAY);
});

/** Two near-identical shots and one on its own. */
async function send() {
	const source = join(root, 'shot.jpg');
	for (const [id, seed, second] of [
		[11, 1, '01'],
		[12, 1, '02'],
		[13, 7, '03']
	] as const) {
		await patternJpeg(source, seed, 0, `2026:12:01 10:00:${second}`);
		await saveSmallCopy(dir, `${id}.jpg`, await readFile(source));
	}
}

async function until(ready: (status: Awaited<ReturnType<typeof dayStatus>>) => boolean) {
	for (let attempt = 0; attempt < 600; attempt++) {
		const status = await dayStatus(dir);
		if (ready(status)) return status;
		await new Promise((done) => setTimeout(done, 20));
	}
	throw new Error('The step did not end.');
}

describe('the Loupe app API', () => {
	it('refuses another token, a path for a Day, and a file that is not a Small copy', async () => {
		await expect(appDay('no', DAY)).rejects.toThrow('not paired');
		await expect(appDay(token, '..')).rejects.toThrow('not a date');
		await expect(saveSmallCopy(dir, '../1.jpg', Buffer.from([0xff, 0xd8]))).rejects.toThrow();
		await expect(saveSmallCopy(dir, '1.jpg', Buffer.from('text'))).rejects.toThrow('not a JPEG');
		await expect(dayStatus(dir)).rejects.toThrow('not sent');
	});

	it('goes from Send done to the Similar sets, the Short list and the Folder guesses', async () => {
		await send();
		expect((await readdir(dir)).sort()).toEqual(['11.jpg', '12.jpg', '13.jpg']);

		await sendDone(dir, [{ name: 'Meals', description: 'Food on a table' }]);
		const sets = await until((status) => status.sorter.done && !status.sorter.running);
		expect(sets.sets).toEqual([
			{ photos: ['11', '12'], suggestions: [{ id: '11', reason: 'Best light' }] }
		]);
		expect(sets.shortList.picks).toBeNull();

		await setsDone(dir, ['12']);
		expect((await readState(dir)).decisions).toEqual({ '11': 'rejected', '12': 'kept' });

		await until((status) => !status.shortList.running);

		// The first shot is Rejected: the pick of it does not count, its Folder guess does.
		process.env.FAKE_PICKS = JSON.stringify([
			{ photo: 1, reason: 'Rejected before' },
			{ photo: 3, reason: 'Strong shape' }
		]);
		await setsDone(dir, ['12']);
		const done = await until((status) => !status.shortList.running);
		expect(done.shortList).toEqual({
			running: false,
			error: '',
			picks: [{ id: '13', reason: 'Strong shape' }]
		});
		expect(done.guesses).toEqual({ '11': 'Meals', '12': 'Meals' });

		await shortListDone(dir, { '13': 'kept' });
		expect((await readState(dir)).decisions['13']).toBe('kept');
		await expect(copyKeepers(dir)).rejects.toThrow('Small copies');
	});

	it('does not show a Similar set of food', async () => {
		await send();
		process.env.FAKE_FOOD = '1';
		await sendDone(dir, []);
		const status = await until((s) => s.sorter.done && !s.sorter.running);
		expect(status.sets).toEqual([]);
	});

	it('reports a failed short list step', async () => {
		await send();
		process.env.FAKE_MODE = 'limit';
		await setsDone(dir, []);
		const status = await until((s) => !s.shortList.running);
		expect(status.shortList.error).toContain('Usage limit reached.');
		expect(status.shortList.picks).toBeNull();
	});
});
