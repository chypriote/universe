import { error, json } from '@sveltejs/kit';
import { isAbsolute } from 'node:path';
import { batchView, finishGroup } from '#lib/server/batch';
import type { RequestHandler } from './$types';

/** Body: `{ dir, anchor, picks }`. `anchor` is any Photo of the Group; `picks` are Photo ids. */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string; anchor?: string; picks?: string[] };
	if (!body.dir || !isAbsolute(body.dir) || !body.anchor || !Array.isArray(body.picks)) {
		error(400, 'Bad request.');
	}
	try {
		await finishGroup(body.dir, body.anchor, body.picks);
	} catch (reason) {
		error(400, (reason as Error).message);
	}
	return json(await batchView(body.dir));
};
