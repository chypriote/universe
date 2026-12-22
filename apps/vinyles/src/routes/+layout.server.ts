import { catalogFromPlatform } from '#lib/server/catalog';
import { isOwnerRequest } from '#lib/server/viewer';
import { ownerToken } from '@universe/owner/cookie';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ platform, cookies }) => {
	const catalog = catalogFromPlatform(platform);
	const isOwner = await isOwnerRequest(catalog, cookies);
	// Only the Owner's forms need the Artists (suggestions) and the Stores.
	const [artists, stores] = isOwner
		? await Promise.all([catalog.listArtists(), catalog.listStores(ownerToken(cookies))])
		: [[], []];
	return { isOwner, artists, stores };
};
