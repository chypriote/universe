import { json } from '@sveltejs/kit';
import { batchView } from '#lib/server/batch';
import { existingBatchFolder } from '#lib/server/batch-request';
import { rememberBatch } from '#lib/server/settings';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const dir = await existingBatchFolder(url.searchParams.get('dir'));
	const view = await batchView(dir);
	await rememberBatch(dir);
	return json(view);
};
