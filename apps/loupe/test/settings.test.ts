import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	checkFolder,
	listDayFolders,
	readSettings,
	rememberBatch,
	writeSettings
} from '../src/lib/server/settings';
import { decodeFolder, encodeFolder } from '../src/lib/folder-id';
import { removeFolder, tempFolder } from './helpers';

let root: string;

beforeEach(async () => {
	root = await tempFolder();
});

afterEach(() => removeFolder(root));

describe('settings file', () => {
	it('starts empty and keeps the folders across reads', async () => {
		expect(await readSettings(root)).toEqual({ version: 1, recentBatches: [] });
		await writeSettings(
			{ version: 1, dayRoot: 'D:\\Phone', selectionFolder: 'D:\\Selects', recentBatches: [] },
			root
		);
		const again = await readSettings(root);
		expect(again.dayRoot).toBe('D:\\Phone');
		expect(again.selectionFolder).toBe('D:\\Selects');
	});

	it('lists recent Batches, most recent first, without repeats, and caps the list', async () => {
		await rememberBatch('/photos/a', root);
		await rememberBatch('/photos/b', root);
		await rememberBatch('/photos/a', root);
		expect((await readSettings(root)).recentBatches.map((b) => b.path)).toEqual([
			'/photos/a',
			'/photos/b'
		]);
		for (let i = 0; i < 25; i++) await rememberBatch(`/photos/n${i}`, root);
		expect((await readSettings(root)).recentBatches).toHaveLength(20);
	});
});

describe('folders', () => {
	it('gives a plain error for a path that does not exist', async () => {
		await expect(checkFolder(join(root, 'missing'), 'Day folder root')).rejects.toThrow(
			'Day folder root: "' + join(root, 'missing') + '" is not a folder that exists on this PC.'
		);
	});

	it('lists Day folders under the root, newest first, and ignores other folders', async () => {
		await mkdir(join(root, '2026-12-10'));
		await mkdir(join(root, '2026-12-11'));
		await mkdir(join(root, 'misc'));
		expect(await listDayFolders(root)).toEqual(['2026-12-11', '2026-12-10']);
	});

	it('round-trips a folder path through a URL segment', () => {
		const path = 'C:\\Photos\\Été 2026\\Day 1';
		const id = encodeFolder(path);
		expect(id).not.toMatch(/[+/=]/);
		expect(decodeFolder(id)).toBe(path);
	});
});
