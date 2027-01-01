/**
 * A folder path in a URL segment: base64url of its UTF-8 bytes. Works in the browser and on
 * the server, so a Batch has one address (`/batch/<id>`).
 */
export function encodeFolder(path: string): string {
	let binary = '';
	for (const byte of new TextEncoder().encode(path)) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeFolder(id: string): string {
	const base64 = id.replace(/-/g, '+').replace(/_/g, '/');
	const binary = atob(base64);
	return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}
