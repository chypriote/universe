// The PC's Tailscale address: an IPv4 address in 100.64.0.0/10 (Tailscale's range). Null if none.
import { networkInterfaces } from 'node:os';

export function tailscaleAddress() {
	for (const addresses of Object.values(networkInterfaces())) {
		for (const info of addresses ?? []) {
			if (info.family !== 'IPv4' || info.internal) continue;
			const [a, b] = info.address.split('.').map(Number);
			if (a === 100 && b >= 64 && b <= 127) return info.address;
		}
	}
	return process.env.LOUPE_TAILSCALE_ADDRESS || null;
}
