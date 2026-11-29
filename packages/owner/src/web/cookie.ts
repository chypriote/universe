import { OWNER_COOKIE, ownerCookieOptions } from '../session';

export { OWNER_COOKIE };

/** The Owner token from a request's Cookie header, or '' for a Viewer. For apps on Web `Request`s. */
export function ownerTokenFrom(request: Request): string {
	for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
		const [name, ...value] = part.trim().split('=');
		if (name === OWNER_COOKIE) return decodeURIComponent(value.join('='));
	}
	return '';
}

function serialize(value: string, attributes: string[]): string {
	return [`${OWNER_COOKIE}=${encodeURIComponent(value)}`, ...attributes].join('; ');
}

const expire = (domain?: string) =>
	serialize('', ['Path=/', ...(domain ? [`Domain=${domain}`] : []), 'Max-Age=0']);

/**
 * `Set-Cookie` values that log the Owner in. See `ownerCookieOptions` for `domain`. A host-only
 * cookie from before `domain` was set is sent first and hides the new one, so it is expired.
 */
export function setOwnerCookies(token: string, secure: boolean, domain = ''): string[] {
	const options = ownerCookieOptions(secure, domain);
	const cookie = serialize(token, [
		`Path=${options.path}`,
		...(options.domain ? [`Domain=${options.domain}`] : []),
		'HttpOnly',
		...(options.secure ? ['Secure'] : []),
		'SameSite=Lax',
		`Max-Age=${options.maxAge}`
	]);
	return domain ? [expire(), cookie] : [cookie];
}

/** `Set-Cookie` values that log out: drop the cookie on the host and, when set, on the shared domain. */
export function clearOwnerCookies(domain = ''): string[] {
	return domain ? [expire(), expire(domain)] : [expire()];
}
