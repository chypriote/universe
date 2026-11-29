import type { Mode, Place, Transfer } from './schema';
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

type Spot = Pick<Place, 'id' | 'lat' | 'lng'>;

const EARTH_KM = 6371;

function distanceKm(a: Spot, b: Spot): number {
	const rad = (deg: number) => (deg * Math.PI) / 180;
	const h =
		Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
		Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
	return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

const speeds = new WeakMap<Transfer[], number | undefined>();

/** Hours a car takes per km of straight line: the median of the Region's own car Transfers. */
function carHoursPerKm(transfers: Transfer[], places: Spot[]): number | undefined {
	if (speeds.has(transfers)) return speeds.get(transfers);
	const byId = new Map(places.map((place) => [place.id, place]));
	const rates = transfers.flatMap((row) => {
		const [a, b] = [byId.get(row.from), byId.get(row.to)];
		const km = a && b ? distanceKm(a, b) : 0;
		return row.mode === 'car' && km > 5 ? [row.hours / km] : [];
	});
	rates.sort((x, y) => x - y);
	const median = rates.length > 0 ? rates[Math.floor(rates.length / 2)] : undefined;
	speeds.set(transfers, median);
	return median;
}

/**
 * Like `bestTransfer`, and when no row links the two Places, a car Transfer estimated from the
 * straight-line distance at the Region's usual speed.
 */
export function transferOrEstimate(
	transfers: Transfer[],
	places: Spot[],
	from: string,
	to: string
): Leg | undefined {
	const known = bestTransfer(transfers, from, to);
	if (known) return known;
	const [a, b] = [places.find((p) => p.id === from), places.find((p) => p.id === to)];
	const perKm = carHoursPerKm(transfers, places);
	if (!a || !b || perKm === undefined) return undefined;
	const hours = distanceKm(a, b) * perKm;
	return { from, to, mode: 'car', hours, halfDays: transferHalfDays('car', hours) };
}
