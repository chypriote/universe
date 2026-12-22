import { json } from '@sveltejs/kit';
import { ownerEndpoint } from '#lib/server/owner-actions';
import type { RequestHandler } from './$types';

/** Saves the request body as the cleaned Main Picture made from version `?v=`. */
export const POST: RequestHandler = ({ params, url, request, cookies }) =>
	ownerEndpoint(cookies, async (catalog, token) => {
		const version = await catalog.cleanMainPicture(token, {
			kitId: Number(params.kitId),
			version: Number(url.searchParams.get('v')),
			body: await request.arrayBuffer(),
			contentType: request.headers.get('content-type') ?? ''
		});
		return json({ version });
	});
