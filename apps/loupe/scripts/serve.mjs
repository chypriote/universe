// Starts the built server on localhost and on the PC's Tailscale address, and nowhere else.
// The launcher (scripts/launch.mjs) starts it and opens the window. start-loupe-server.vbs
// starts it alone.
import { createServer } from 'node:http';
import { tailscaleAddress } from './tailscale.mjs';

// A photo from the phone can be large; the default request limit is too small for it.
process.env.BODY_SIZE_LIMIT ??= '100M';
// The server speaks plain HTTP. SvelteKit reads the protocol from this header (default https),
// and the form-POST origin check needs it to say http. The wrapper below sets it on every request.
process.env.PROTOCOL_HEADER = 'x-loupe-protocol';
const { handler } = await import('../build/handler.js');

const plain = (req, res) => {
	req.headers['x-loupe-protocol'] = 'http';
	return handler(req, res);
};

const port = Number(process.env.LOUPE_PORT ?? 4318);
function listen(address) {
	createServer(plain).listen(port, address, () => {
		console.log(`Loupe on http://${address === '127.0.0.1' ? 'localhost' : address}:${port}`);
	});
}

// At Windows sign-in, Tailscale can come up after Loupe: wait for its address.
function listenOnTailscale() {
	const address = tailscaleAddress();
	if (address) listen(address);
	else setTimeout(listenOnTailscale, 10_000);
}

listen('127.0.0.1');
if (!tailscaleAddress()) {
	console.log('Tailscale address not found yet: Loupe listens on localhost only for now.');
}
listenOnTailscale();
