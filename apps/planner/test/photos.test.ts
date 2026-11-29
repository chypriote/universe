import { RouterContextProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { issueToken } from '@universe/owner/auth';
import { parseRegion } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { cloudflareContext } from '../app/context';
import { loadRegion } from '../app/lib/regions';
import { applyPhotoChange } from '../app/lib/photos';
import { action } from '../app/routes/admin.region';
import { loader as photoLoader } from '../app/routes/photo';

const region = parseRegion(toy);
const place = region.places.find((p) => !p.city)!;
const secrets = { OWNER_PASSWORD: 'pw', JWT_SECRET: 'secret', OWNER_COOKIE_DOMAIN: '' };

function bucket() {
	const files = new Map<string, { body: ArrayBuffer | string; contentType?: string }>();
	return {
		files,
		get: async (key: string) => {
			const file = files.get(key);
			if (!file) return null;
			return {
				body: file.body,
				httpMetadata: { contentType: file.contentType },
				json: async () => JSON.parse(String(file.body))
			} as never;
		},
		put: async (
			key: string,
			body: ArrayBuffer | string,
			options?: { httpMetadata?: { contentType?: string } }
		) => void files.set(key, { body, contentType: options?.httpMetadata?.contentType }),
		delete: async (key: string) => void files.delete(key)
	};
}

const context = (files: ReturnType<typeof bucket>) => {
	const c = new RouterContextProvider();
	c.set(cloudflareContext, { env: { ...secrets, FILES: files } as never, ctx: {} as never });
	return c;
};

async function send(files: ReturnType<typeof bucket>, fields: Record<string, string | File>) {
	const form = new FormData();
	form.set('id', place.id);
	for (const [name, value] of Object.entries(fields)) form.set(name, value);
	const cookie = `owner=${await issueToken(secrets.JWT_SECRET)}`;
	return action({
		request: new Request('http://x/admin/toy', {
			method: 'POST',
			body: form,
			headers: { Cookie: cookie }
		}),
		params: { id: 'toy' },
		context: context(files)
	} as never);
}

const png = (name: string) => new File([new Uint8Array([1, 2, 3])], name, { type: 'image/png' });
const photosOf = async (files: ReturnType<typeof bucket>) =>
	(await loadRegion('toy', files))!.places.find((p) => p.id === place.id)!.photos;

describe('photo changes', () => {
	it('adds, reorders, re-credits, replaces and removes photos', () => {
		const a = { url: '/a', credit: 'A' };
		const b = { url: '/b', credit: 'B' };
		let { photos } = applyPhotoChange([a], { kind: 'add', photo: b });
		expect(photos).toEqual([a, b]);
		({ photos } = applyPhotoChange(photos, { kind: 'move', index: 1, to: 0 }));
		expect(photos[0]).toEqual(b);
		({ photos } = applyPhotoChange(photos, { kind: 'credit', index: 0, credit: 'New' }));
		expect(photos[0].credit).toBe('New');
		const c = { url: '/c', credit: 'C' };
		const replaced = applyPhotoChange(photos, { kind: 'replace', index: 0, photo: c });
		expect(replaced.photos[0]).toEqual(c);
		expect(replaced.dropped?.url).toBe('/b');
		expect(applyPhotoChange(photos, { kind: 'remove', index: 1 }).photos).toEqual([photos[0]]);
		expect(() => applyPhotoChange(photos, { kind: 'remove', index: 9 })).toThrow();
	});

	it('uploads a photo with its credit and shows it at once, then serves the file', async () => {
		const files = bucket();
		await send(files, { intent: 'photo-add', file: png('a.png'), credit: 'Ann' });
		const [photo] = await photosOf(files);
		expect(photo.credit).toBe('Ann');
		expect(photo.url).toMatch(new RegExp(`^/photos/toy/${place.id}/.+\\.png$`));
		const [, , regionId, placeId, file] = photo.url.split('/');
		const served = (await photoLoader({
			params: { region: regionId, place: placeId, file },
			context: context(files)
		} as never)) as Response;
		expect(served.headers.get('Content-Type')).toBe('image/png');
	});

	it('keeps the first photo as the cover when reordering, and deletes the file of a removed photo', async () => {
		const files = bucket();
		await send(files, { intent: 'photo-add', file: png('a.png'), credit: 'First' });
		await send(files, { intent: 'photo-add', file: png('b.png'), credit: 'Second' });
		await send(files, { intent: 'photo-move', index: '1', to: '0' });
		const photos = await photosOf(files);
		expect(photos.map((p) => p.credit)).toEqual(['Second', 'First']);
		const before = [...files.files.keys()].filter((k) => k.startsWith('photos/')).length;
		await send(files, { intent: 'photo-remove', index: '0' });
		expect((await photosOf(files)).map((p) => p.credit)).toEqual(['First']);
		expect([...files.files.keys()].filter((k) => k.startsWith('photos/')).length).toBe(before - 1);
	});

	it('replaces a photo and keeps its credit', async () => {
		const files = bucket();
		await send(files, { intent: 'photo-add', file: png('a.png'), credit: 'Ann' });
		const [old] = await photosOf(files);
		await send(files, { intent: 'photo-replace', index: '0', file: png('b.png') });
		const [fresh] = await photosOf(files);
		expect(fresh.credit).toBe('Ann');
		expect(fresh.url).not.toBe(old.url);
		expect(files.files.has(old.url.slice(1))).toBe(false);
	});

	it('refuses a photo with no credit, a wrong type or a big file, and stores nothing', async () => {
		const files = bucket();
		await expect(
			send(files, { intent: 'photo-add', file: png('a.png'), credit: ' ' })
		).rejects.toThrow('credit');
		await expect(
			send(files, {
				intent: 'photo-add',
				file: new File(['x'], 'a.gif', { type: 'image/gif' }),
				credit: 'A'
			})
		).rejects.toThrow('JPEG');
		const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
		await expect(send(files, { intent: 'photo-add', file: big, credit: 'A' })).rejects.toThrow(
			'5 MB'
		);
		expect(files.files.size).toBe(0);
	});
});
