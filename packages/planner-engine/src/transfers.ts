import type { Mode, Place, Transfer } from './schema';

export type Leg = { from: string; to: string; mode: Mode; hours: number };

/**
 * The quickest way from a place to another, in hours. The way back uses the same rows unless rows of
 * its own exist.
 */
export function bestTransfer(transfers: Transfer[], from: string, to: string): Leg | undefined {
	return kept(known, transfers, from, to, () => {
		const direct = transfers.filter((t) => t.from === from && t.to === to);
		const rows =
			direct.length > 0 ? direct : transfers.filter((t) => t.from === to && t.to === from);
		let best: Leg | undefined;
		for (const row of rows) {
			if (!best || row.hours < best.hours) best = { from, to, mode: row.mode, hours: row.hours };
		}
		return best;
	});
}

/** The answers already found, for each list: a Region's lists do not change, and the lookups repeat. */
type Kept = WeakMap<object, Map<string, Leg | undefined>>;
const known: Kept = new WeakMap();
/** An estimate reads the Transfers (the speed) and the Places: one table for each pair of lists. */
const estimated = new WeakMap<Transfer[], Kept>();

function kept(
	table: Kept,
	list: object,
	from: string,
	to: string,
	find: () => Leg | undefined
): Leg | undefined {
	const legs = table.get(list) ?? new Map<string, Leg | undefined>();
	table.set(list, legs);
	const key = `${from}>${to}`;
	if (!legs.has(key)) legs.set(key, find());
	return legs.get(key);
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
	const row = bestTransfer(transfers, from, to);
	if (row) return row;
	const table = estimated.get(transfers) ?? new WeakMap();
	estimated.set(transfers, table);
	return kept(table, places, from, to, () => {
		const [a, b] = [places.find((p) => p.id === from), places.find((p) => p.id === to)];
		const perKm = carHoursPerKm(transfers, places);
		if (!a || !b || perKm === undefined) return undefined;
		return { from, to, mode: 'car', hours: distanceKm(a, b) * perKm };
	});
}
