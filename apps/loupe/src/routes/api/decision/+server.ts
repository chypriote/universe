import { error } from '@sveltejs/kit';
import { actAndShow, batchFolder } from '#lib/server/batch-request';
import { setDecision } from '#lib/server/batch';
import type { Decision } from '#lib/server/state';
import type { RequestHandler } from './$types';

/** Body: `{ dir, id, decision }`; `decision` is `kept`, `rejected` or `null` (Undecided). */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string; id?: string; decision?: Decision | null };
	const dir = batchFolder(body.dir);
	const { id, decision } = body;
	if (!id) error(400, 'Bad request.');
	if (decision !== null && decision !== 'kept' && decision !== 'rejected') {
		error(400, 'Bad decision.');
	}
	return actAndShow(dir, () => setDecision(dir, id, decision));
};
