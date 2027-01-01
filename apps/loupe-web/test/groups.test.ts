import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { exiftool } from 'exiftool-vendored';
import {
	formGroups,
	linkChange,
	GROUP_THRESHOLD,
	type GroupedPhoto
} from '../src/lib/server/groups';
import { hammingDistance } from '../src/lib/server/phash';
import { batchView, setLink, undo } from '../src/lib/server/batch';
import { clearHistory } from '../src/lib/server/history';
import { removeFolder, tempFolder } from './helpers';

afterAll(() => exiftool.end());

const A = '0000000000000000';
const FAR = 'ffffffffffffffff';

/** Fixed hashes: a, b and c are close, d is far away, e is close to d. */
const photos: GroupedPhoto[] = [
	{ id: 'a', hash: A },
	{ id: 'b', hash: '0000000000000001' },
	{ id: 'c', hash: '0000000000000003' },
	{ id: 'd', hash: FAR },
	{ id: 'e', hash: 'fffffffffffffffe' }
];

describe('Groups from pHash', () => {
	it('counts bits between two pHashes', () => {
		expect(hammingDistance(A, FAR)).toBe(64);
		expect(hammingDistance(A, '0000000000000007')).toBe(3);
	});

	it('joins neighbours within the threshold and leaves other Photos out', () => {
		expect(GROUP_THRESHOLD).toBe(10);
		const groups = formGroups(photos, {});
		expect(groups.get('a')).toEqual({ group: 1, place: 1, size: 3 });
		expect(groups.get('b')).toEqual({ group: 1, place: 2, size: 3 });
		expect(groups.get('c')).toEqual({ group: 1, place: 3, size: 3 });
		expect(groups.get('d')).toEqual({ group: 2, place: 1, size: 2 });
		expect(groups.get('e')).toEqual({ group: 2, place: 2, size: 2 });
	});

	it('puts a Photo in at most one Group, numbered in Batch order', () => {
		const groups = formGroups(
			[
				{ id: 'p', hash: A },
				{ id: 'q', hash: A },
				{ id: 'r', hash: FAR },
				{ id: 's', hash: FAR }
			],
			{}
		);
		expect([...groups.values()].map((g) => g.group)).toEqual([1, 1, 2, 2]);
	});
});

describe('hand joins and splits', () => {
	it('joins a Photo with the next shot, even across a far pHash', () => {
		const changes = linkChange(photos, 'c', 'join');
		const groups = formGroups(photos, changes);
		expect(changes).toEqual({ c: 'join' });
		expect(groups.get('c')?.group).toBe(1);
		expect(groups.get('d')?.group).toBe(1);
		expect(groups.get('e')?.group).toBe(1);
		expect(groups.get('e')?.size).toBe(5);
	});

	it('splits a Photo out of its Group, cutting the links on both sides', () => {
		const changes = linkChange(photos, 'b', 'split');
		expect(changes).toEqual({ b: 'split', a: 'split' });
		const groups = formGroups(photos, changes);
		expect(groups.get('b')?.group).toBeNull();
		expect(groups.get('a')?.group).toBeNull();
		expect(groups.get('c')?.group).toBeNull();
	});

	it('refuses to join the last shot', () => {
		expect(() => linkChange(photos, 'e', 'join')).toThrow('last shot');
	});
});

describe('Groups in a real Batch', () => {
	let dir: string;

	/** A pattern with a seed: same seed gives close pHashes, another seed a far one. */
	async function shot(name: string, seed: number, brightness = 0): Promise<void> {
		const size = 32;
		const data = Buffer.alloc(size * size * 3);
		let value = seed * 2654435761;
		for (let i = 0; i < data.length; i++) {
			value = (value * 1103515245 + 12345) & 0x7fffffff;
			data[i] = Math.min(255, ((value >> 8) % 256) + brightness);
		}
		await sharp(data, { raw: { width: size, height: size, channels: 3 } })
			.resize(320, 320, { kernel: 'nearest' })
			.jpeg()
			.toFile(join(dir, name));
	}

	beforeEach(async () => {
		dir = await tempFolder();
		clearHistory();
		await shot('IMG_0001.jpg', 1);
		await shot('IMG_0002.jpg', 1, 2);
		await shot('IMG_0003.jpg', 7);
		await shot('IMG_0004.jpg', 7, 2);
	});

	afterEach(() => removeFolder(dir));

	it('forms a Group from each pair of near-identical shots and leaves no other Photo out', async () => {
		const view = await batchView(dir);
		expect(view.photos.map((p) => p.group?.group ?? null)).toEqual([1, 1, 2, 2]);
		expect(view.photos.map((p) => p.group?.size)).toEqual([2, 2, 2, 2]);
		expect(view.groups.map((g) => g.photos)).toEqual([
			['IMG_0001', 'IMG_0002'],
			['IMG_0003', 'IMG_0004']
		]);
	});

	it('keeps hand joins after a restart and for a Photo added later, and undoes a split', async () => {
		await setLink(dir, 'IMG_0002', 'split');
		let view = await batchView(dir);
		expect(view.photos[1].group).toBeNull();
		expect(JSON.parse(await readFile(join(dir, 'loupe.json'), 'utf8')).links).toEqual({
			IMG_0001: 'split',
			IMG_0002: 'split'
		});

		await shot('IMG_0005.jpg', 9);
		view = await batchView(dir);
		expect(view.photos.at(-1)?.group).toBeNull();
		expect(view.photos[1].group).toBeNull();

		expect(await undo(dir)).toBe(true);
		view = await batchView(dir);
		expect(view.photos[1].group?.group).toBe(view.photos[0].group?.group);
	});
});

describe('finishing a Group', () => {
	let dir: string;

	beforeEach(async () => {
		dir = await tempFolder();
		clearHistory();
		const { makeJpeg } = await import('./helpers');
		await makeJpeg(join(dir, 'IMG_0001.jpg'), '2026:12:01 10:00:01');
		await makeJpeg(join(dir, 'IMG_0002.jpg'), '2026:12:01 10:00:02');
	});

	afterEach(() => removeFolder(dir));

	it('keeps the Picks, rejects the rest of the Group, and undoes in one step', async () => {
		const { finishGroup } = await import('../src/lib/server/batch');
		const before = await batchView(dir);
		expect(before.photos.map((p) => p.group?.group ?? null)).toEqual([1, 1]);

		await finishGroup(dir, 'IMG_0002', ['IMG_0001']);
		const after = await batchView(dir);
		expect(after.photos.map((p) => p.decision)).toEqual(['kept', 'rejected']);

		expect(await undo(dir)).toBe(true);
		expect((await batchView(dir)).photos.map((p) => p.decision)).toEqual([null, null]);
	});

	it('refuses a finish with no Pick, and a Pick outside the Group', async () => {
		const { finishGroup } = await import('../src/lib/server/batch');
		await expect(finishGroup(dir, 'IMG_0001', [])).rejects.toThrow('Mark at least one Pick.');
		await expect(finishGroup(dir, 'IMG_0001', ['IMG_9999'])).rejects.toThrow('not in this Group');
	});
});
