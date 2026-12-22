import { catalogFromPlatform } from '#lib/server/catalog';
import { withCoverUrls } from '#lib/covers';
import { ownerToken } from '@universe/owner/cookie';
import { ownerActions } from '#lib/server/owner-actions';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform, cookies }) => {
	const catalog = catalogFromPlatform(platform);
	const { records, totals } = await catalog.listRecords(ownerToken(cookies));
	return { records: withCoverUrls(records), totals };
};

export const actions: Actions = {
	addRecord: ownerActions.addRecord,
	editRecord: ownerActions.editRecord,
	deleteRecord: ownerActions.deleteRecord
};
