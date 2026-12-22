import { error } from '@sveltejs/kit';
import { ownerToken } from '@universe/owner/cookie';
import { catalogFromPlatform, UnauthorizedError } from '#lib/server/catalog';
import type { RequestHandler } from './$types';

/** The Cover, or with `?size=thumb&v=<version>` its small copy. A Cover version never changes, so both can be cached long. */
export const GET: RequestHandler = async ({ params, platform, url }) => {
	const catalog = catalogFromPlatform(platform);
	const albumId = Number(params.albumId);
	const cover =
		url.searchParams.get('size') === 'thumb'
			? await catalog.getCoverThumb(albumId, Number(url.searchParams.get('v')))
			: await catalog.getCover(albumId);
	if (!cover) error(404, 'No cover');
	return new Response(cover.body, {
		headers: {
			'content-type': cover.contentType,
			'cache-control': 'public, max-age=604800'
		}
	});
};

/** Owner: stores the small copy of a Cover version (`?size=thumb&v=<version>`). */
export const PUT: RequestHandler = async ({ params, platform, url, request, cookies }) => {
	try {
		await catalogFromPlatform(platform).putCoverThumb(
			ownerToken(cookies),
			Number(params.albumId),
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
