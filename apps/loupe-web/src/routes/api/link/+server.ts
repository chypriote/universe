import { error } from '@sveltejs/kit';
import { actAndShow, batchFolder } from '#lib/server/batch-request';
import { setLink } from '#lib/server/batch';
import type { RequestHandler } from './$types';

/** Body: `{ dir, id, action }`; `action` is `join` (with the next shot) or `split` (out of the Group). */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string; id?: string; action?: string };
	const dir = batchFolder(body.dir);
	const { id, action } = body;
	if (!id) error(400, 'Bad request.');
	if (action !== 'join' && action !== 'split') error(400, 'Bad action.');
	return actAndShow(dir, () => setLink(dir, id, action));
};
