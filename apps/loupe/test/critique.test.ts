import { join } from 'node:path';
import { chmod, readFile, writeFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import { critiquePhoto, starsFor } from '../src/lib/server/critique';
import { batchView } from '../src/lib/server/batch';
import { makeJpeg, removeFolder, tempFolder } from './helpers';

/** A stand-in for `claude`: logs its arguments and stdin, then answers as FAKE_MODE says. */
const FAKE_CLAUDE = `#!/usr/bin/env node
import { appendFileSync, readFileSync } from 'node:fs';
const log = process.env.FAKE_LOG;
let prompt = '';
process.stdin.on('data', (chunk) => (prompt += chunk));
process.stdin.on('end', () => {
	appendFileSync(log, JSON.stringify({ args: process.argv.slice(2), prompt }) + '\\n');
	if (process.env.FAKE_MODE === 'limit') {
		console.log(JSON.stringify({ type: 'result', is_error: true, result: 'Usage limit reached.' }));
		process.exit(1);
	}
	console.log(JSON.stringify({
		type: 'result',
		is_error: false,
		result: '',
		structured_output: {
			title: 'Still water',
			score: Number(process.env.FAKE_SCORE ?? 8),
			impact: { score: 8, text: 'The eye stops at the water. It stays.' },
			composition: { score: 7, text: 'The horizon sits low. The frame is balanced.' },
			originality: { score: 6, text: 'The subject is common. The light is not.' }
		}
	}));
});
`;

let root: string;
let folder: string;
let log: string;

beforeAll(async () => {
	root = await tempFolder();
	process.env.LOUPE_DATA_DIR = join(root, 'data');
	const fake = join(root, 'fake-claude');
	await writeFile(fake, FAKE_CLAUDE);
	await chmod(fake, 0o755);
	process.env.LOUPE_CLAUDE = fake;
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
	delete process.env.FAKE_SCORE;
	await makeJpeg(join(folder, 'IMG_0001.jpg'), '2026:12:01 10:00:01');
});

afterEach(() => removeFolder(folder));

describe('Critique of one Photo', () => {
	it('calls claude with the Sonnet model, Read only and the schema, and keeps the result in loupe.json', async () => {
		await critiquePhoto(folder, 'IMG_0001');
		const [call] = (await readFile(log, 'utf8'))
			.trim()
			.split('\n')
			.map((line) => JSON.parse(line));
		const args: string[] = call.args;
		expect(args.slice(0, 1)).toEqual(['-p']);
		expect(args[args.indexOf('--model') + 1]).toBe('sonnet');
		expect(args[args.indexOf('--output-format') + 1]).toBe('json');
		expect(args).toContain('--json-schema');
		expect(args[args.indexOf('--allowedTools') + 1]).toBe('Read');
		expect(call.prompt).toContain('photo editor');
		expect(call.prompt).toMatch(/cache.[0-9a-f]+-preview\.jpg/);

		const stored = JSON.parse(await readFile(join(folder, 'loupe.json'), 'utf8'));
		expect(stored.critiques.IMG_0001).toMatchObject({ title: 'Still water', score: 8 });
		expect(stored.critiques.IMG_0001.impact.text).toContain('stops');
	});

	it('shows the Critique in the Batch view with its Stars', async () => {
		await critiquePhoto(folder, 'IMG_0001');
		const view = await batchView(folder);
		expect(view.photos[0].critique?.title).toBe('Still water');
	});

	it('gives Stars as the global Score divided by 2, rounded up', () => {
		expect([1, 2, 7, 8, 9, 10].map(starsFor)).toEqual([1, 1, 4, 4, 5, 5]);
	});

	it('keeps the old Critique when a call fails, and a new one replaces it', async () => {
		await critiquePhoto(folder, 'IMG_0001');
		process.env.FAKE_MODE = 'limit';
		await expect(critiquePhoto(folder, 'IMG_0001')).rejects.toThrow('Usage limit reached.');
		let stored = JSON.parse(await readFile(join(folder, 'loupe.json'), 'utf8'));
		expect(stored.critiques.IMG_0001.score).toBe(8);

		process.env.FAKE_MODE = 'ok';
		process.env.FAKE_SCORE = '3';
		await critiquePhoto(folder, 'IMG_0001');
		stored = JSON.parse(await readFile(join(folder, 'loupe.json'), 'utf8'));
		expect(stored.critiques.IMG_0001.score).toBe(3);
	});

	it('refuses a Photo that is not in the Batch', async () => {
		await expect(critiquePhoto(folder, 'IMG_9999')).rejects.toThrow('No such Photo in this Batch.');
	});
});
