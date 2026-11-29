import type { Mode, Transfer } from './schema';
import { transferHalfDays } from './time';

export type Leg = { from: string; to: string; mode: Mode; hours: number; halfDays: number };

/**
 * The quickest way from a place to another: the fewest Half days, then the fewest hours. The way back
 * uses the same rows unless rows of its own exist.
 */
export function bestTransfer(transfers: Transfer[], from: string, to: string): Leg | undefined {
	const direct = transfers.filter((t) => t.from === from && t.to === to);
	const rows = direct.length > 0 ? direct : transfers.filter((t) => t.from === to && t.to === from);
	let best: Leg | undefined;
	for (const row of rows) {
		const leg = {
			from,
			to,
			mode: row.mode,
			hours: row.hours,
			halfDays: transferHalfDays(row.mode, row.hours)
		};
		if (
			!best ||
			leg.halfDays < best.halfDays ||
			(leg.halfDays === best.halfDays && leg.hours < best.hours)
		)
			best = leg;
	}
	return best;
}
