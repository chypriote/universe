import { json } from '@sveltejs/kit';
import type { TeamKind } from '#lib/server/catalog';
import { ownerEndpoint } from '#lib/server/owner-actions';
import type { RequestHandler } from './$types';

/** Whether TheSportsDB has the Team of this `name`, `kind` and `countryId`. */
export const GET: RequestHandler = ({ url, cookies }) =>
	ownerEndpoint(cookies, async (catalog, token) => {
		const known = await catalog.isKnownTeam(token, {
			name: url.searchParams.get('name') ?? '',
			kind: url.searchParams.get('kind') as TeamKind,
			countryId: Number(url.searchParams.get('countryId'))
		});
		return json({ known });
	});
