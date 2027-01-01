import { shortListDone } from '#lib/server/app-day';
import { forApp } from '#lib/server/app-request';
import type { Decision } from '#lib/server/state';
import type { RequestHandler } from './$types';

/** Body: `{ choices }`, `kept` or `rejected` per id of the Short list. */
export const POST: RequestHandler = ({ request, params }) =>
	forApp(request, params.day, async (dir) => {
		const { choices } = (await request.json()) as { choices?: Record<string, Decision> };
		await shortListDone(dir, choices ?? {});
	});
