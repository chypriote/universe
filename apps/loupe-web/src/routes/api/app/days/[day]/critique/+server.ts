import { forApp } from '#lib/server/app-request';
import { critiquePhoto } from '#lib/server/critique';
import { readState } from '#lib/server/state';
import type { RequestHandler } from './$types';

/** Body: `{ id }`. Asks for a Critique of one Photo and returns it. Takes a while. */
export const POST: RequestHandler = ({ request, params }) =>
	forApp(request, params.day, async (dir) => {
		const { id } = (await request.json()) as { id?: string };
		await critiquePhoto(dir, id ?? '');
		return (await readState(dir)).critiques[id ?? ''];
	});
