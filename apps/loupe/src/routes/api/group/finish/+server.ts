import { error } from '@sveltejs/kit';
import { actAndShow, batchFolder } from '#lib/server/batch-request';
import { finishGroup } from '#lib/server/batch';
import type { RequestHandler } from './$types';

/** Body: `{ dir, anchor, picks }`. `anchor` is any Photo of the Group; `picks` are Photo ids. */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string; anchor?: string; picks?: string[] };
	const dir = batchFolder(body.dir);
	const { anchor, picks } = body;
	if (!anchor || !Array.isArray(picks)) error(400, 'Bad request.');
	return actAndShow(dir, () => finishGroup(dir, anchor, picks));
};
