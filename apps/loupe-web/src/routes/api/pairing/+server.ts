import { error, json } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { currentPairingToken, newPairingToken } from '#lib/server/send';
import { tailscaleAddress } from '#lib/server/network';
import type { RequestHandler } from './$types';

/** Only this PC may read or make the pairing token. A Tailscale peer gets the paired state only. */
function isThisPc(address: string): boolean {
	return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

async function pairingView(token: string | null, port: number | string, local: boolean) {
	const address = tailscaleAddress();
	const host = address ?? 'localhost';
	const url = local && token ? `http://${host}:${port}/send#t=${token}` : null;
	return {
		paired: token !== null,
		token: url ? token : null,
		url,
		qr: url ? await QRCode.toString(url, { type: 'svg', margin: 1, width: 220 }) : null,
		tailscale: address !== null
	};
}

/** The pairing QR code and token for the current token (the phone is paired when a token exists). */
export const GET: RequestHandler = async ({ url, getClientAddress }) => {
	const port = url.port || '4318';
	return json(await pairingView(await currentPairingToken(), port, isThisPc(getClientAddress())));
};

/** Makes a new token. The phone that held the old one is unpaired. Only from this PC. */
export const POST: RequestHandler = async ({ url, getClientAddress }) => {
	if (!isThisPc(getClientAddress())) error(403, 'Pairing is only possible from the PC.');
	const token = await newPairingToken();
	const port = url.port || '4318';
	return json(await pairingView(token, port, true));
};
