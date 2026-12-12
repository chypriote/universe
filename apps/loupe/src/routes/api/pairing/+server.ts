import { json } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { currentPairingToken, newPairingToken } from '#lib/server/send';
import { tailscaleAddress } from '#lib/server/network';
import type { RequestHandler } from './$types';

async function pairingView(token: string | null, port: number | string) {
	const address = tailscaleAddress();
	const host = address ?? 'localhost';
	const url = token ? `http://${host}:${port}/send#t=${token}` : null;
	return {
		paired: token !== null,
		url,
		qr: url ? await QRCode.toString(url, { type: 'svg', margin: 1, width: 220 }) : null,
		tailscale: address !== null
	};
}

/** The pairing QR code and link for the current token (the phone is paired when a token exists). */
export const GET: RequestHandler = async ({ url }) => {
	const port = url.port || '4318';
	return json(await pairingView(await currentPairingToken(), port));
};

/** Makes a new token. The phone that held the old one is unpaired. */
export const POST: RequestHandler = async ({ url }) => {
	const token = await newPairingToken();
	const port = url.port || '4318';
	return json(await pairingView(token, port));
};
