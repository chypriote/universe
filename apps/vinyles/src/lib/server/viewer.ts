import { ownerToken } from '@universe/owner/cookie';
import type { Cookies } from '@sveltejs/kit';
import type { Catalog } from './catalog/types';

export async function isOwnerRequest(catalog: Catalog, cookies: Cookies): Promise<boolean> {
	const token = ownerToken(cookies);
	return token !== '' && (await catalog.verifyToken(token));
}
