import { error } from '@sveltejs/kit';
import { join, isAbsolute } from 'node:path';
import { readFile } from 'node:fs/promises';
import { listPhotoFiles } from '$lib/server/photos';
import { cacheDir } from '$lib/server/paths';
import { imageFor, type ImageSize } from '$lib/server/images';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const dir = url.searchParams.get('dir') ?? '';
	const id = url.searchParams.get('id') ?? '';
	const size = (url.searchParams.get('size') ?? 'preview') as ImageSize;
	if (!isAbsolute(dir) || (size !== 'preview' && size !== 'thumb')) error(400, 'Bad request.');

	const photo = (await listPhotoFiles(dir)).find((p) => p.id === id);
	if (!photo) error(404, 'No such Photo in this Batch.');

	const path = await imageFor(
		{ path: join(dir, photo.source), kind: photo.sourceKind },
		size,
		cacheDir()
	);
	return new Response(await readFile(path), {
		headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' }
	});
};
