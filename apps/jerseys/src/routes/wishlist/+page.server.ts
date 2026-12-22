import { catalogFromPlatform } from '#lib/server/catalog';
import { ownerActions } from '#lib/server/owner-actions';
import { ownerToken } from '@universe/owner/cookie';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const catalog = catalogFromPlatform();
	const token = ownerToken(cookies);
	const isOwner = token !== '' && (await catalog.verifyToken(token));
	// The WishlistItemForm and GotItForm lists: Owner only.
	const [items, form] = await Promise.all([
		catalog.listWishlist(),
		isOwner
			? Promise.all([
					catalog.listTeams(token),
					catalog.listCountries(token),
					catalog.listStores(token),
					catalog.listPicturedKits(token),
					catalog.listKits(token)
				])
			: null
	]);
	return {
		items,
		form: form && {
			teams: form[0],
			countries: form[1],
			stores: form[2],
			pictured: form[3],
			kits: form[4]
		}
	};
};

export const actions: Actions = {
	addWishlistItem: ownerActions.addWishlistItem,
	gotIt: ownerActions.gotIt,
	drop: ownerActions.drop
};
