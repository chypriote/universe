import { error, json } from '@sveltejs/kit';
import { basename, isAbsolute } from 'node:path';
import { stat } from 'node:fs/promises';
import { scanBatch } from '$lib/server/photos';
import type { BatchView } from '$lib/types';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const dir = url.searchParams.get('dir') ?? '';
	if (!isAbsolute(dir)) error(400, 'Give the full path of a folder.');
	try {
		if (!(await stat(dir)).isDirectory()) error(400, 'That path is not a folder.');
	} catch {
		error(400, 'That folder does not exist.');
	}
	const view: BatchView = { dir, name: basename(dir), photos: await scanBatch(dir) };
	return json(view);
};
