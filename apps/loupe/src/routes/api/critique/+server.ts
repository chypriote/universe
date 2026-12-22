import { error } from '@sveltejs/kit';
import { actAndShow, batchFolder } from '#lib/server/batch-request';
import { critiquePhoto } from '#lib/server/critique';
import type { RequestHandler } from './$types';

/** Body: `{ dir, id }`. Asks Claude for a Critique of one Photo. Takes a while. */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string; id?: string };
	const dir = batchFolder(body.dir);
	const { id } = body;
	if (!id) error(400, 'Bad request.');
	return actAndShow(dir, () => critiquePhoto(dir, id));
};
