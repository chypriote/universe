import { join } from 'node:path';
import { readFile, rm } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import { batchView } from '../src/lib/server/batch';
import { sorterProgress, startSorter } from '../src/lib/server/sorter';
import { patternJpeg, removeFolder, tempFolder } from './helpers';
import { installFakeClaude } from './fake-claude';

let root: string;
let folder: string;
let log: string;

/** Four pairs of near-identical shots: four Groups of two Photos each. */
async function fourGroups(dir: string) {
	const seeds = [1, 7, 13, 21];
	let n = 1;
	for (const seed of seeds) {
		for (const brightness of [0, 2]) {
			const name = `IMG_${String(n).padStart(4, '0')}`;
			await patternJpeg(
				join(dir, `${name}.jpg`),
				seed,
				brightness,
				`2026:12:01 10:00:${String(n).padStart(2, '0')}`
			);
			n++;
		}
	}
}

async function untilStopped(dir: string): Promise<void> {
	for (let attempt = 0; attempt < 600; attempt++) {
		if (!sorterProgress(dir).running) return;
		await new Promise((done) => setTimeout(done, 50));
	}
	throw new Error('The Sorter did not stop.');
}

const calls = async () =>
	(await readFile(log, 'utf8'))
		.trim()
		.split('\n')
		.map((line) => JSON.parse(line) as { event: string; at: number; args: string[] })
		.filter((entry) => entry.event === 'start');

beforeAll(async () => {
	root = await tempFolder();
	process.env.LOUPE_DATA_DIR = join(root, 'data');
	await installFakeClaude(root);
});

afterAll(async () => {
	delete process.env.LOUPE_CLAUDE;
	delete process.env.LOUPE_DATA_DIR;
	await exiftool.end();
	await removeFolder(root);
});

beforeEach(async () => {
	folder = await tempFolder();
	log = join(folder, 'calls.log');
	process.env.FAKE_LOG = log;
	process.env.FAKE_MODE = 'ok';
	process.env.FAKE_DELAY = '150';
	process.env.FAKE_PICKS = JSON.stringify([
		{ photo: 2, reason: 'Sharper eyes' },
		{ photo: 1, reason: 'Better light' },
		{ photo: 2, reason: 'Third pick, dropped' }
	]);
	await fourGroups(folder);
});

afterEach(() => removeFolder(folder));

describe('the Sorter', () => {
	it('makes one Haiku call per Group, three at a time, and keeps up to two Suggestions per Group', async () => {
		startSorter(folder);
		await untilStopped(folder);

		const made = await calls();
		expect(made).toHaveLength(4);
		expect(made.every((c) => c.args[c.args.indexOf('--model') + 1] === 'haiku')).toBe(true);

		// At most three calls overlap in time, and some do.
		const events = (await readFile(log, 'utf8'))
			.trim()
			.split('\n')
			.map((line) => JSON.parse(line) as { event: string; at: number });
		let open = 0;
		let most = 0;
		for (const event of events.sort((a, b) => a.at - b.at)) {
			open += event.event === 'start' ? 1 : -1;
			most = Math.max(most, open);
		}
		expect(most).toBe(3);

		const view = await batchView(folder);
		expect(view.photos.map((p) => p.suggestion?.reason ?? null)).toEqual([
			'Better light',
			'Sharper eyes',
			'Better light',
			'Sharper eyes',
			'Better light',
			'Sharper eyes',
			'Better light',
			'Sharper eyes'
		]);
		expect(view.photos.every((p) => p.decision === null)).toBe(true);
	});

	it('leaves the Groups without a result after a failure, and a second run continues there', async () => {
		process.env.FAKE_MODE = 'limit';
		startSorter(folder);
		await untilStopped(folder);
		expect(sorterProgress(folder).error).toContain('Usage limit reached.');
		expect((await batchView(folder)).photos.every((p) => p.suggestion === null)).toBe(true);

		process.env.FAKE_MODE = 'ok';
		startSorter(folder);
		await untilStopped(folder);
		expect(sorterProgress(folder).error).toBe('');
		expect((await batchView(folder)).photos.filter((p) => p.suggestion).length).toBe(8);
	});

	it('gives a Suggestion to the right Photo when a file of the Group goes during the run', async () => {
		startSorter(folder);
		// The fourth Group waits for a free call; its first Photo goes before its turn.
		while (!(await calls().catch(() => [])).length)
			await new Promise((done) => setTimeout(done, 5));
		await rm(join(folder, 'IMG_0007.jpg'));
		await untilStopped(folder);

		const stored = JSON.parse(await readFile(join(folder, 'loupe.json'), 'utf8'));
		expect(stored.suggestions['IMG_0007|IMG_0008']).toEqual([
			{ id: 'IMG_0008', reason: 'Better light' }
		]);
	});

	it('skips Groups that already have Suggestions', async () => {
		startSorter(folder);
		await untilStopped(folder);
		const before = (await calls()).length;
		startSorter(folder);
		await untilStopped(folder);
		expect((await calls()).length).toBe(before);
		const stored = JSON.parse(await readFile(join(folder, 'loupe.json'), 'utf8'));
		expect(Object.keys(stored.suggestions)).toHaveLength(4);
	});
});
