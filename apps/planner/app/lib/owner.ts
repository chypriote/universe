import { login, verifyToken, type OwnerEnv } from '@universe/owner/auth';
import { clearOwnerCookies, ownerTokenFrom, setOwnerCookies } from '@universe/owner/web';

export const isOwner = async (request: Request, env: OwnerEnv) => {
	const token = ownerTokenFrom(request);
	return !!token && (await verifyToken(env, token));
};

/** A redirect that logs the Owner in, or null for a wrong password. */
export async function loginResponse(
	request: Request,
	env: OwnerEnv & { OWNER_COOKIE_DOMAIN?: string },
	password: string,
	to: string
): Promise<Response | null> {
	const result = await login(env, password);
	if (!result.ok) return null;
	const secure = new URL(request.url).protocol === 'https:';
	return redirectWith(to, setOwnerCookies(result.token, secure, env.OWNER_COOKIE_DOMAIN));
}

export const logoutResponse = (env: { OWNER_COOKIE_DOMAIN?: string }, to: string) =>
	redirectWith(to, clearOwnerCookies(env.OWNER_COOKIE_DOMAIN));

function redirectWith(to: string, cookies: string[]): Response {
	const headers = new Headers({ Location: to });
	for (const cookie of cookies) headers.append('Set-Cookie', cookie);
	return new Response(null, { status: 303, headers });
}
