import { catalogFromPlatform } from '#lib/server/catalog';
import { ownerActions } from '#lib/server/owner-actions';
import { ownerToken } from '@universe/owner/cookie';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const token = ownerToken(cookies);
	const catalog = catalogFromPlatform();
	return {
		teams: await catalog.listTeams(token),
		countries: await catalog.listCountries(token),
		kits: await catalog.listKits(token),
		counts: (await catalog.jerseyCounts(token)).teams
	};
};

export const actions: Actions = {
	addTeam: ownerActions.addTeam,
	editTeam: ownerActions.editTeam,
	deleteTeam: ownerActions.deleteTeam
};
