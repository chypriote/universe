import { tailscaleAddress as findTailscale } from '../../../scripts/tailscale.mjs';

/** The PC's Tailscale IPv4 address, or null when Tailscale is not running. */
export function tailscaleAddress(): string | null {
	return findTailscale();
}
