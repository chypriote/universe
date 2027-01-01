import { json } from '@sveltejs/kit';
import { batchFolder } from '#lib/server/batch-request';
import { startSorter, sorterProgress } from '#lib/server/sorter';
import type { RequestHandler } from './$types';

/** GET `?dir=`: progress of the Sorter for this Batch. */
export const GET: RequestHandler = async ({ url }) =>
	json(sorterProgress(batchFolder(url.searchParams.get('dir'))));

/** POST `{ dir }`: starts the Sorter in the background, unless it is running. */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string };
	return json(startSorter(batchFolder(body.dir)));
};
