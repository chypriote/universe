import { sendDone } from '#lib/server/app-day';
import { forApp } from '#lib/server/app-request';
import type { FolderRule } from '#lib/server/short-list';
import type { RequestHandler } from './$types';

/** Body: `{ rules }`, the names and descriptions of the Folder rules. Starts the Sorter. */
export const POST: RequestHandler = ({ request, params }) =>
	forApp(request, params.day, async (dir) => {
		const { rules } = (await request.json()) as { rules?: FolderRule[] };
		await sendDone(dir, rules ?? []);
	});
