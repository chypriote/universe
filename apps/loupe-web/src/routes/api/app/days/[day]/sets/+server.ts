import { setsDone } from '#lib/server/app-day';
import { forApp } from '#lib/server/app-request';
import type { RequestHandler } from './$types';

/** Body: `{ kept }`, the ids kept in the Similar sets. Starts the short list step. */
export const POST: RequestHandler = ({ request, params }) =>
	forApp(request, params.day, async (dir) => {
		const { kept } = (await request.json()) as { kept?: string[] };
		await setsDone(dir, kept ?? []);
	});
