import { bestTransfer, transferOrEstimate, type Leg } from './transfers';
import { DAY_HOURS, EVENING_HOURS, halfDaysOf, HUB_VISIT_MAX_HOURS, LONG_DAY_HOURS } from './time';
import { addDays } from './timing';
import type { Place, Region, Transfer, Way } from './schema';
import { gatesOf, type Trip } from './trip';
import { indexOf } from './tree';

export type Item = ({ kind: 'transfer' } & Leg) | { kind: 'visit'; place: string; hours: number };

export type Segment = {
	kind: 'stay' | 'way';
	key: string;
	textKey: string;
	hub: string;
	items: Item[];
};

/** A Transfer in the list of a Day. `continued`: it goes on from the Day before. */
export type DayTransfer = Leg & { continued?: true };

export type DayPlan = {
	number: number;
	/** The visits and Transfers that start on this Day, each one whole. */
	items: Item[];
	/** The Transfers of this Day: one that passes the end of a Day is cut there. */
	transfers: DayTransfer[];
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
	/** Daytime hours of the last Day so far. */
	lastDayHours: number;
	/** Length in Half days, the hours rounded up once; the Visitor sees `halfDays / 2` Days. */
	halfDays: number;
	days: DayPlan[];
	/** Where the Visitor sleeps each night, in order. The last Day has no night: the route ends. */
	nights: string[];
	/** Places seen, in route order. */
	places: string[];
	/** The Hub the route stands at, when there is one. */
	hub: string | undefined;
};

export const daysOf = (halfDays: number) => halfDays / 2;

const EPSILON = 1e-9;
/** A part of a Transfer under 3 minutes shows as 0 h: it is not cut off. */
const SHORTEST_PART_HOURS = 0.05;

type Spot = Pick<Place, 'id' | 'lat' | 'lng' | 'durationHours'> & { evening?: boolean };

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

type Line = {
	/** Where each item starts on the line of daytime hours, and how long it counts. */
	starts: number[];
	lengths: number[];
	/** The Day each item is in, from 0. */
	dayOf: number[];
	/** Where each Day but the last ends on the line. */
	ends: number[];
	hours: number;
	lastDayHours: number;
	halfDays: number;
};

/**
 * Cut a route into Days. A Day holds `DAY_HOURS`; an item can run on into the next Day. When the
 * route arrives where it may sleep within `LONG_DAY_HOURS`, the Day runs on to that arrival, ends
 * there, and counts as a full Day. One evening Place per Day counts no daytime hours.
 */
function dayLine(
	items: Item[],
	stop: (index: number) => boolean,
	evening: (index: number) => boolean
): Line {
	const starts: number[] = [];
	const lengths: number[] = [];
	const dayOf: number[] = [];
	const ends: number[] = [];
	const evenings = new Set<number>();
	const eveningFits = (i: number, day: number, used: Set<number>) =>
		evening(i) && items[i].hours <= EVENING_HOURS + EPSILON && !used.has(day);
	let start = 0;
	let end = DAY_HOURS;
	let long = false;
	let hours = 0;
	const nextDay = () => {
		ends.push(end);
		start = end;
		end = start + DAY_HOURS;
		long = false;
	};
	items.forEach((item, i) => {
		while (hours > end + EPSILON) nextDay();
		// An evening Place takes the evening of the Day on which the daytime before it ends.
		const length = eveningFits(i, ends.length, evenings) ? 0 : item.hours;
		if (length > 0 && hours >= end - EPSILON) nextDay();
		if (length > 0 && !long && hours + length >= end - EPSILON) {
			const used = new Set(evenings);
			let at = hours;
			for (let j = i; j < items.length; j++) {
				const fits = j > i && eveningFits(j, ends.length, used);
				if (fits) used.add(ends.length);
				at += fits ? 0 : items[j].hours;
				if (at > start + LONG_DAY_HOURS + EPSILON) break;
				if (stop(j) && at >= end - EPSILON) {
					end = at;
					long = true;
					break;
				}
			}
		}
		if (length === 0) evenings.add(ends.length);
		starts.push(hours);
		lengths.push(length);
		dayOf.push(ends.length);
		hours += length;
	});
	const lastDayHours = hours - start;
	const last = long ? 2 : halfDaysOf(lastDayHours);
	return { starts, lengths, dayOf, ends, hours, lastDayHours, halfDays: 2 * ends.length + last };
}

const arrives = (item: Item, hubs: (place: string) => boolean) =>
	item.kind === 'transfer' && hubs(item.to);

/** Nights of a Stay: its Days, at least one. */
export function stayNights(
	spots: Spot[],
	transfers: Transfer[],
	hub: string,
	ids: string[]
): number {
	const items = stayRoute(spots, transfers, hub, ids, true);
	const evenings = new Set(spots.filter((spot) => spot.evening).map((spot) => spot.id));
	const line = dayLine(
		items,
		(i) => arrives(items[i], (place) => place === hub),
		(i) => {
			const item = items[i];
			return item.kind === 'visit' && evenings.has(item.place);
		}
	);
	return Math.max(1, Math.ceil(line.halfDays / 2));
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

function wayItems(region: Region, way: Way, seen: Set<string>, removed: Set<string>): Item[] {
	const index = indexOf(region);
	const chain = [way.from, ...way.places, way.to];
	const visits = new Set(index.visits(way));
	const items: Item[] = [];
	chain.forEach((place, at) => {
		if (at === 0) return;
		items.push({ kind: 'transfer', ...leg(region, chain[at - 1], place) });
		if (visits.has(place) && !seen.has(place) && !removed.has(place)) {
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
	const arrival = gatesOf(trip.answers[0])?.arrival;
	let hub = arrival;
	for (const answer of trip.answers) {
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
				items: wayItems(region, way, seen, removed)
			});
			hub = way.to;
		}
	}
	const items = segments.flatMap((segment) => segment.items);
	const owners = segments.flatMap((segment) => segment.items.map(() => segment));
	// A Way's long Day ends at a Hub, or at a Night stop.
	const stops = index.nightStops;
	const line = dayLine(
		items,
		(i) =>
			arrives(items[i], (place) =>
				owners[i].kind === 'stay' ? place === owners[i].hub : stops.has(place)
			),
		(i) => {
			const item = items[i];
			return item.kind === 'visit' && index.place(item.place).evening;
		}
	);
	const { starts, lengths, halfDays } = line;

	const start = arrival ?? '';
	const days: DayPlan[] = Array.from({ length: Math.ceil(halfDays / 2) }, (_, n) => ({
		number: n + 1,
		items: [],
		transfers: [],
		places: [],
		sleeps: start,
		date: trip.configuration.startDate ? addDays(trip.configuration.startDate, n) : undefined
	}));
	// Where Day `n` ends on the line. The line ends no Day after the start of its last item: the Days
	// from there are plain ones, and the last Day holds what is left.
	const endOf = (n: number) =>
		n >= days.length - 1
			? Infinity
			: (line.ends[n] ?? (line.ends.at(-1) ?? 0) + (n - line.ends.length + 1) * DAY_HOURS);
	const ends: { slot: number; at: string }[] = [];
	let at = start;
	items.forEach((item, i) => {
		if (days.length === 0) return;
		let n = Math.min(line.dayOf[i], days.length - 1);
		days[n].items.push(item);
		if (item.kind === 'visit') days[n].places.push(item.place);
		else {
			// Each Day lists its own hours of a Transfer. A part too short to show stays with the rest.
			const { from, to, mode } = item;
			let slot = starts[i];
			let left = item.hours;
			let continued = false;
			const list = (hours: number) =>
				days[n].transfers.push({ from, to, mode, hours, ...(continued && { continued }) });
			while (left - (endOf(n) - slot) >= SHORTEST_PART_HOURS) {
				const room = endOf(n) - slot;
				if (room >= SHORTEST_PART_HOURS) {
					list(room);
					left -= room;
					continued = true;
				}
				slot = endOf(n);
				n++;
			}
			list(left);
			// A Day trip comes back to its Hub for the night; a Way may stop for it at a Place.
			at = owners[i].kind === 'stay' ? owners[i].hub : to;
		}
		ends.push({ slot: starts[i] + lengths[i], at });
	});
	for (const day of days) {
		const until = line.ends[day.number - 1] ?? Infinity;
		const done = ends.filter((e) => e.slot <= until + EPSILON).at(-1);
		day.sleeps = done?.at ?? start;
	}
	return {
		segments,
		hours: line.hours,
		lastDayHours: line.lastDayHours,
		halfDays,
		days,
		nights: days.slice(0, -1).map((day) => day.sleeps),
		places: [...seen],
		hub
	};
}
