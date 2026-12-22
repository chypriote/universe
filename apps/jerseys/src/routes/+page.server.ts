import { catalogFromPlatform } from '#lib/server/catalog';
import { ownerActions } from '#lib/server/owner-actions';
import { ownerToken } from '@universe/owner/cookie';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const catalog = catalogFromPlatform();
	const token = ownerToken(cookies);
	const isOwner = token !== '' && (await catalog.verifyToken(token));
	// The JerseyForm lists: Owner only.
	const [jerseys, coverage, form] = await Promise.all([
		catalog.listCollection(token),
		catalog.listCoverage(),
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
		jerseys,
		coverage,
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
	addJersey: ownerActions.addJersey,
	editJersey: ownerActions.editJersey,
	deleteJersey: ownerActions.deleteJersey
};
