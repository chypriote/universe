import { error, json } from '@sveltejs/kit';
import { isAbsolute } from 'node:path';
import { batchView, undo } from '#lib/server/batch';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string };
	if (!body.dir || !isAbsolute(body.dir)) error(400, 'Bad request.');
	await undo(body.dir);
	return json(await batchView(body.dir));
};
