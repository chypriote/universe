import { json } from '@sveltejs/kit';
import { batchView } from '#lib/server/batch';
import { act, batchFolder } from '#lib/server/batch-request';
import { copyKeepers } from '#lib/server/copy-keepers';
import type { RequestHandler } from './$types';

/** Body: `{ dir }`. Makes the Selection folder match the Kept Photos of this Batch. */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string };
	const dir = batchFolder(body.dir);
	const result = await act(() => copyKeepers(dir));
	return json({ result, view: await batchView(dir) });
};
