import { error, json } from '@sveltejs/kit';
import { isAbsolute } from 'node:path';
import { batchView, setDecision } from '$lib/server/batch';
import type { Decision } from '$lib/server/state';
import type { RequestHandler } from './$types';

/** Body: `{ dir, id, decision }`; `decision` is `kept`, `rejected` or `null` (Undecided). */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string; id?: string; decision?: Decision | null };
	if (!body.dir || !isAbsolute(body.dir) || !body.id) error(400, 'Bad request.');
	if (body.decision !== null && body.decision !== 'kept' && body.decision !== 'rejected') {
		error(400, 'Bad decision.');
	}
	const view = await batchView(body.dir);
	if (!view.photos.some((photo) => photo.id === body.id))
		error(404, 'No such Photo in this Batch.');
	await setDecision(body.dir, body.id, body.decision ?? null);
	return json(await batchView(body.dir));
};
