import { catalogFromPlatform } from '#lib/server/catalog';
import { ownerActions } from '#lib/server/owner-actions';
import { ownerToken } from '@universe/owner/cookie';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const token = ownerToken(cookies);
	const catalog = catalogFromPlatform();
	return {
		countries: await catalog.listCountries(token),
		counts: (await catalog.jerseyCounts(token)).countries
	};
};

export const actions: Actions = {
	addCountry: ownerActions.addCountry,
	editCountry: ownerActions.editCountry,
	deleteCountry: ownerActions.deleteCountry
};
