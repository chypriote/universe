import { error, json } from '@sveltejs/kit';
import { isAbsolute } from 'node:path';
import { batchView, setLink } from '#lib/server/batch';
import type { RequestHandler } from './$types';

/** Body: `{ dir, id, action }`; `action` is `join` (with the next shot) or `split` (out of the Group). */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string; id?: string; action?: string };
	if (!body.dir || !isAbsolute(body.dir) || !body.id) error(400, 'Bad request.');
	if (body.action !== 'join' && body.action !== 'split') error(400, 'Bad action.');
	try {
		await setLink(body.dir, body.id, body.action);
	} catch (reason) {
		error(400, (reason as Error).message);
	}
	return json(await batchView(body.dir));
};
