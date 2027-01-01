import { saveSmallCopy } from '#lib/server/app-day';
import { forApp } from '#lib/server/app-request';
import type { RequestHandler } from './$types';

/** Body: the JPEG bytes of one Small copy. */
export const PUT: RequestHandler = ({ request, params }) =>
	forApp(request, params.day, async (dir) =>
		saveSmallCopy(dir, params.name, Buffer.from(await request.arrayBuffer()))
	);
