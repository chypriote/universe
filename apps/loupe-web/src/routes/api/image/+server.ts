import { error } from '@sveltejs/kit';
import { readFile } from 'node:fs/promises';
import { batchFolder } from '#lib/server/batch-request';
import { listPhotoFiles } from '#lib/server/photos';
import { photoImage } from '#lib/server/images';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const dir = batchFolder(url.searchParams.get('dir'));
	const id = url.searchParams.get('id') ?? '';
	const size = url.searchParams.get('size') ?? 'preview';
	if (size !== 'preview' && size !== 'thumb') error(400, 'Bad request.');

	const photo = (await listPhotoFiles(dir)).find((p) => p.id === id);
	if (!photo) error(404, 'No such Photo in this Batch.');

	return new Response(await readFile(await photoImage(dir, photo, size)), {
		headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' }
	});
};
