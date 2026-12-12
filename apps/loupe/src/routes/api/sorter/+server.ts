import { error, json } from '@sveltejs/kit';
import { isAbsolute } from 'node:path';
import { startSorter, sorterProgress } from '#lib/server/sorter';
import type { RequestHandler } from './$types';

/** GET `?dir=`: progress of the Sorter for this Batch. */
export const GET: RequestHandler = async ({ url }) => {
	const dir = url.searchParams.get('dir') ?? '';
	if (!isAbsolute(dir)) error(400, 'Bad request.');
	return json(sorterProgress(dir));
};

/** POST `{ dir }`: starts the Sorter in the background, unless it is running. */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string };
	if (!body.dir || !isAbsolute(body.dir)) error(400, 'Bad request.');
	return json(startSorter(body.dir));
};
