import { json } from '@sveltejs/kit';
import { existingBatchFolder } from '#lib/server/batch-request';
import type { RequestHandler } from './$types';

/** Checks that a path names a Batch folder, before the page leaves the form. */
export const GET: RequestHandler = async ({ url }) => {
	await existingBatchFolder(url.searchParams.get('path'));
	return json({ ok: true });
};
