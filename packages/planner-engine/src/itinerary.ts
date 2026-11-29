import { bestTransfer, transferOrEstimate, type Leg } from './transfers';
import { DAY_HOURS, EVENING_HOURS, halfDaysOf, HUB_VISIT_MAX_HOURS } from './time';
import { addDays } from './timing';
import type { Place, Region, Transfer } from './schema';
import { GATES_SEPARATOR, type Trip } from './trip';
import { indexOf } from './tree';

export type Item = ({ kind: 'transfer' } & Leg) | { kind: 'visit'; place: string; hours: number };

export type Segment = {
	kind: 'stay' | 'way';
	key: string;
	textKey: string;
	hub: string;
	items: Item[];
};

export type DayPlan = {
	number: number;
	items: Item[];
	places: string[];
	/** Where the Visitor sleeps that night: the Hub during a Stay, the last Place reached on a Way. */
	sleeps: string;
	/** YYYY-MM-DD, when the Visitor gave a start date. */
	date?: string;
};

export type Itinerary = {
	segments: Segment[];
	/** Daytime hours of visits and Transfers; an evening visit is not in them. */
	hours: number;
	/** Length in Half days, the hours rounded up once; the Visitor sees `halfDays / 2` Days. */
	halfDays: number;
	days: DayPlan[];
	/** Places seen, in route order. */
	places: string[];
	/** The Hub the route stands at, when there is one. */
	hub: string | undefined;
};

export const daysOf = (halfDays: number) => halfDays / 2;

const EPSILON = 1e-9;

type Spot = Pick<Place, 'id' | 'lat' | 'lng' | 'durationHours'>;

/**
 * The Hub visit, then Day trips one after another: the car goes back to the Hub only when that is
 * quicker. A Place chains from the one before when a Transfer row links them, or when both are car
 * trips. `withHub` is false when the Hub was seen already.
 */
export function stayRoute(
	spots: Spot[],
	transfers: Transfer[],
	hub: string,
	ids: string[],
	withHub: boolean
): Item[] {
	const spot = (id: string) => spots.find((p) => p.id === id)!;
	const go = (from: string, to: string): Leg => {
		const found = transferOrEstimate(transfers, spots, from, to);
		if (!found) throw new Error(`No Transfer between "${from}" and "${to}"`);
		return found;
	};
	const items: Item[] = [];
	if (withHub)
		items.push({
			kind: 'visit',
			place: hub,
			hours: Math.min(spot(hub).durationHours, HUB_VISIT_MAX_HOURS)
		});
	let at = hub;
	for (const place of ids) {
		const out = go(hub, place);
		const back = at === hub ? undefined : go(at, hub);
		const direct = back && go(at, place);
		const known = back && bestTransfer(transfers, at, place);
		const cars = [out, back].every((l) => l?.mode === 'car');
		const chained = back && direct && (known || cars) && direct.hours <= back.hours + out.hours;
		if (!back || chained) items.push({ kind: 'transfer', ...(chained ? direct : out) });
		else items.push({ kind: 'transfer', ...back }, { kind: 'transfer', ...out });
		items.push({ kind: 'visit', place, hours: spot(place).durationHours });
		at = place;
	}
	if (at !== hub) items.push({ kind: 'transfer', ...go(at, hub) });
	return items;
}

/** Nights of a Stay: its Days, at least one. */
export function stayNights(
	spots: Spot[],
	transfers: Transfer[],
	hub: string,
	ids: string[]
): number {
	const hours = stayRoute(spots, transfers, hub, ids, true).reduce(
		(sum, item) => sum + item.hours,
		0
	);
	return Math.max(1, Math.ceil(halfDaysOf(hours) / 2));
}

function stayItems(
	region: Region,
	hub: string,
	places: string[],
	seen: Set<string>,
	removed: Set<string>
): Item[] {
	const ids = places.filter((place) => !seen.has(place) && !removed.has(place));
	const withHub = !seen.has(hub) && !removed.has(hub);
	for (const place of withHub ? [hub, ...ids] : ids) seen.add(place);
	return stayRoute(region.places, region.transfers, hub, ids, withHub);
}

function wayItems(
	region: Region,
	chain: string[],
	seen: Set<string>,
	removed: Set<string>
): Item[] {
	const index = indexOf(region);
	const items: Item[] = [];
	chain.forEach((place, at) => {
		if (at === 0) return;
		items.push({ kind: 'transfer', ...leg(region, chain[at - 1], place) });
		if (at < chain.length - 1 && !seen.has(place) && !removed.has(place)) {
			seen.add(place);
			items.push({ kind: 'visit', place, hours: index.place(place).durationHours });
		}
	});
	return items;
}

function leg(region: Region, from: string, to: string): Leg {
	const found = transferOrEstimate(region.transfers, region.places, from, to);
	if (!found) throw new Error(`No Transfer between "${from}" and "${to}"`);
	return found;
}

/** Lay the answered Stays and Ways out as Days: their hours fill each Day in route order. */
export function itineraryOf(region: Region, trip: Trip): Itinerary {
	const index = indexOf(region);
	const seen = new Set<string>();
	const removed = new Set(trip.removed);
	const segments: Segment[] = [];
	let hub: string | undefined;
	for (const answer of trip.answers) {
		if (answer.includes(GATES_SEPARATOR)) hub = answer.split(GATES_SEPARATOR)[0];
		const stay = index.stays.get(answer);
		const way = index.ways.get(answer);
		if (stay) {
			segments.push({
				kind: 'stay',
				key: stay.key,
				textKey: stay.textKey,
				hub: stay.hub,
				items: stayItems(region, stay.hub, stay.places, seen, removed)
			});
		} else if (way) {
			segments.push({
				kind: 'way',
				key: way.key,
				textKey: way.key,
				hub: way.from,
				items: wayItems(region, [way.from, ...way.places, way.to], seen, removed)
			});
			hub = way.to;
		}
	}
	const items = segments.flatMap((segment) => segment.items);
	const owners = segments.flatMap((segment) => segment.items.map(() => segment));
	const starts: number[] = [];
	const lengths: number[] = [];
	const evenings = new Set<number>();
	let hours = 0;
	for (const item of items) {
		const night = Math.max(0, Math.floor((hours - EPSILON) / DAY_HOURS));
		const evening =
			item.kind === 'visit' &&
			index.place(item.place).evening &&
			item.hours <= EVENING_HOURS + EPSILON &&
			!evenings.has(night);
		if (evening) evenings.add(night);
		starts.push(hours);
		lengths.push(evening ? 0 : item.hours);
		hours += lengths.at(-1)!;
	}
	const halfDays = halfDaysOf(hours);

	const start = trip.answers[0]?.split(GATES_SEPARATOR)[0] ?? '';
	const days: DayPlan[] = Array.from({ length: Math.ceil(halfDays / 2) }, (_, n) => ({
		number: n + 1,
		items: [],
		places: [],
		sleeps: start,
		date: trip.configuration.startDate ? addDays(trip.configuration.startDate, n) : undefined
	}));
	const ends: { slot: number; at: string }[] = [];
	let at = start;
	items.forEach((item, i) => {
		if (days.length === 0) return;
		// An item with no length belongs to the Day it follows.
		const slot = lengths[i] === 0 ? starts[i] - EPSILON : starts[i] + EPSILON;
		const day = days[Math.max(0, Math.min(Math.floor(slot / DAY_HOURS), days.length - 1))];
		day.items.push(item);
		if (item.kind === 'visit') day.places.push(item.place);
		// A Day trip comes back to its Hub for the night; a Way may stop for it at a Place.
		else at = owners[i].kind === 'stay' ? owners[i].hub : item.to;
		ends.push({ slot: starts[i] + lengths[i], at });
	});
	for (const day of days) {
		const done = ends.filter((e) => e.slot <= day.number * DAY_HOURS + EPSILON).at(-1);
		day.sleeps = done?.at ?? start;
	}
	return { segments, hours, halfDays, days, places: [...seen], hub };
}
