import { error, json } from '@sveltejs/kit';
import { isAbsolute } from 'node:path';
import { batchView } from '#lib/server/batch';
import { critiquePhoto } from '#lib/server/critique';
import type { RequestHandler } from './$types';

/** Body: `{ dir, id }`. Asks Claude for a Critique of one Photo. Takes a while. */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string; id?: string };
	if (!body.dir || !isAbsolute(body.dir) || !body.id) error(400, 'Bad request.');
	try {
		await critiquePhoto(body.dir, body.id);
	} catch (reason) {
		error(400, (reason as Error).message);
	}
	return json(await batchView(body.dir));
};
