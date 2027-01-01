import { join } from 'node:path';
import { readdir, readFile, stat } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	dayFolderName,
	isPaired,
	newPairingToken,
	saveSend,
	SendError
} from '../src/lib/server/send';
import { writeSettings } from '../src/lib/server/settings';
import { makeJpeg, removeFolder, tempFolder } from './helpers';

let root: string;
let dayRoot: string;
const NOON = new Date(2026, 11, 12, 12, 0, 0);

beforeEach(async () => {
	root = await tempFolder();
	dayRoot = join(root, 'Phone');
	await writeSettings({ version: 1, dayRoot, recentBatches: [] }, root);
});

afterEach(() => removeFolder(root));

describe('pairing', () => {
	it('accepts the paired token only, and a new token unpairs the old phone', async () => {
		const first = await newPairingToken(root);
		expect(await isPaired(first, root)).toBe(true);
		expect(await isPaired('not-the-token', root)).toBe(false);
		expect(await isPaired(null, root)).toBe(false);

		const second = await newPairingToken(root);
		expect(second).not.toBe(first);
		expect(await isPaired(first, root)).toBe(false);
		expect(await isPaired(second, root)).toBe(true);
	});
});

describe('Send', () => {
	it('names a Day folder by the local date', () => {
		expect(dayFolderName(NOON)).toBe('2026-12-12');
	});

	it('saves a photo with no EXIF time unchanged in the Day folder of its file date', async () => {
		const bytes = Buffer.from([1, 2, 3, 4, 5]);
		const outcome = await saveSend(dayRoot, 'IMG_1234.HEIC', bytes, NOON);
		expect(outcome).toEqual({ status: 'saved', name: 'IMG_1234.HEIC', day: '2026-12-12' });
		expect(await readFile(join(dayRoot, '2026-12-12', 'IMG_1234.HEIC'))).toEqual(bytes);
	});

	it('puts a photo in the Day folder of its capture date, just after midnight too', async () => {
		const source = join(root, 'shot.jpg');
		await makeJpeg(source, '2026:12:10 00:30:00');
		const outcome = await saveSend(dayRoot, 'shot.jpg', await readFile(source), NOON);
		expect(outcome).toEqual({ status: 'saved', name: 'shot.jpg', day: '2026-12-10' });
		expect(await readdir(dayRoot)).toEqual(['2026-12-10']);
	});

	it('uses the date the Owner sets, and refuses one that is not a date', async () => {
		const outcome = await saveSend(dayRoot, 'a.jpg', Buffer.from('1'), NOON, '2026-11-03');
		expect(outcome).toEqual({ status: 'saved', name: 'a.jpg', day: '2026-11-03' });
		await expect(saveSend(dayRoot, 'a.jpg', Buffer.from('1'), NOON, '../x')).rejects.toThrow(
			'not a date'
		);
	});

	it('skips a file with the same name and size, and suffixes another size', async () => {
		await saveSend(dayRoot, 'a.jpg', Buffer.from('12345'), NOON);
		expect((await saveSend(dayRoot, 'a.jpg', Buffer.from('12345'), NOON)).status).toBe('skipped');

		const other = await saveSend(dayRoot, 'a.jpg', Buffer.from('1234567'), NOON);
		expect(other).toEqual({ status: 'saved', name: 'a-2.jpg', day: '2026-12-12' });
		const again = await saveSend(dayRoot, 'a.jpg', Buffer.from('1234567'), NOON);
		expect(again.status).toBe('skipped');
		expect((await stat(join(dayRoot, '2026-12-12', 'a-2.jpg'))).size).toBe(7);
	});

	it('refuses videos and files that are not photos', async () => {
		await expect(saveSend(dayRoot, 'MOV_0001.MOV', Buffer.from('x'), NOON)).rejects.toBeInstanceOf(
			SendError
		);
		await expect(saveSend(dayRoot, 'MOV_0001.MOV', Buffer.from('x'), NOON)).rejects.toThrow(
			'videos'
		);
		await expect(saveSend(dayRoot, 'notes.txt', Buffer.from('x'), NOON)).rejects.toThrow(
			'not a photo'
		);
	});
});
