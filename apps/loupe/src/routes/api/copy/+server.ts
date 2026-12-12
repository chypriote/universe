import { error, json } from '@sveltejs/kit';
import { isAbsolute } from 'node:path';
import { batchView } from '#lib/server/batch';
import { copyKeepers } from '#lib/server/copy-keepers';
import type { RequestHandler } from './$types';

/** Body: `{ dir }`. Makes the Selection folder match the Kept Photos of this Batch. */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string };
	if (!body.dir || !isAbsolute(body.dir)) error(400, 'Bad request.');
	let result;
	try {
		result = await copyKeepers(body.dir);
	} catch (reason) {
		error(400, (reason as Error).message);
	}
	return json({ result, view: await batchView(body.dir) });
};
