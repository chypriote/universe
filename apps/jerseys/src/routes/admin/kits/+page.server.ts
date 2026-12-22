import { catalogFromPlatform } from '#lib/server/catalog';
import { ownerActions } from '#lib/server/owner-actions';
import { ownerToken } from '@universe/owner/cookie';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const token = ownerToken(cookies);
	const catalog = catalogFromPlatform();
	return {
		kits: await catalog.listKits(token),
		teams: await catalog.listTeams(token),
		countries: await catalog.listCountries(token),
		pictured: await catalog.listPicturedKits(token)
	};
};

export const actions: Actions = {
	addKit: ownerActions.addKit,
	editKit: ownerActions.editKit,
	deleteKit: ownerActions.deleteKit
};
