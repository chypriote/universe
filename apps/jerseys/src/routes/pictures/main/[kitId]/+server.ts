import { error } from '@sveltejs/kit';
import { ownerToken } from '@universe/owner/cookie';
import { catalogFromPlatform, UnauthorizedError } from '#lib/server/catalog';
import type { RequestHandler } from './$types';

/** The Main Picture, or with `?size=thumb&v=<version>` its small copy. A version never changes, so both can be cached long. */
export const GET: RequestHandler = async ({ params, url }) => {
	const catalog = catalogFromPlatform();
	const kitId = Number(params.kitId);
	const picture =
		url.searchParams.get('size') === 'thumb'
			? await catalog.getMainPictureThumb(kitId, Number(url.searchParams.get('v')))
			: await catalog.getMainPicture(kitId);
	if (!picture) error(404, 'No main picture');
	return new Response(picture.body, {
		headers: {
			'content-type': picture.contentType,
			'cache-control': 'public, max-age=604800'
		}
	});
};

/** Owner: stores the small copy of a Main Picture version (`?size=thumb&v=<version>`). */
export const PUT: RequestHandler = async ({ params, url, request, cookies }) => {
	try {
		await catalogFromPlatform().putMainPictureThumb(
			ownerToken(cookies),
			Number(params.kitId),
			Number(url.searchParams.get('v')),
			await request.arrayBuffer(),
			request.headers.get('content-type') ?? ''
		);
	} catch (caught) {
		if (caught instanceof UnauthorizedError) error(401, 'Please log in again');
		if (caught instanceof Error) error(400, caught.message);
		throw caught;
	}
	return new Response(null, { status: 204 });
};
