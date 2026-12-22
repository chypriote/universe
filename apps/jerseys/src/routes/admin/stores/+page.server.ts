import { catalogFromPlatform } from '#lib/server/catalog';
import { ownerActions } from '#lib/server/owner-actions';
import { ownerToken } from '@universe/owner/cookie';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const token = ownerToken(cookies);
	const catalog = catalogFromPlatform();
	return {
		stores: await catalog.listStores(token),
		counts: (await catalog.jerseyCounts(token)).stores
	};
};

export const actions: Actions = {
	addStore: ownerActions.addStore,
	renameStore: ownerActions.renameStore,
	deleteStore: ownerActions.deleteStore
};
