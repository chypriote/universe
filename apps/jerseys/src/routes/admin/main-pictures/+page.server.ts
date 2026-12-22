import { catalogFromPlatform } from '#lib/server/catalog';
import { ownerToken } from '@universe/owner/cookie';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const token = ownerToken(cookies);
	return { kitsWithoutMainPicture: await catalogFromPlatform().listKitsWithoutMainPicture(token) };
};
