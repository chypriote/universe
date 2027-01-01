import { actAndShow, batchFolder } from '#lib/server/batch-request';
import { undo } from '#lib/server/batch';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dir?: string };
	const dir = batchFolder(body.dir);
	return actAndShow(dir, () => undo(dir));
};
