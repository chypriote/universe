import { daysOf, itineraryOf, type Itinerary } from './itinerary';
import { ratingOf } from './rating';
import { scoreOf } from './score';
import { flagsOf } from './timing';
import type { Region } from './schema';
import { FINISH, offered, stageOf, stateOf } from './state';
import { indexOf } from './tree';
import type { Trip } from './trip';

/** One word on a Place in a gains or misses list. */
export type Note = 'later' | 'similar-later' | 'seen' | 'last-chance';
export type Gain = {
	place: string;
	rating: number | undefined;
	note: Note;
	/** With a start date: the Place is Degraded or Closed on the Day this Option visits it. */
	flag?: 'degraded' | 'closed';
};
export type Miss = { place: string; rating: number | undefined; note: Note; mustSee: boolean };

type Common = {
	key: string;
	days: number;
	/** Must-sees this Option makes impossible to see later. Shown first. */
	losesMustSee: string[];
	/** Places not seen yet that this Option visits, best Rating first. */
	gains: Gain[];
	/** Places the other Options gain and this one does not. */
	misses: Miss[];
	scoreChange: number;
	/** Days of the shortest full trip after this Option; undefined when none can finish. */
	shortestTrip: number | undefined;
};

export type OptionView =
	| (Common & { kind: 'stay'; textKey: string; hub: string; nights: number })
	| (Common & { kind: 'way'; textKey: string; from: string; to: string })
	| { key: typeof FINISH; kind: 'finish'; days: 0 };

const CAP = 20000;

export function push(trip: Trip, key: string): Trip {
	return { ...trip, answers: [...trip.answers, key], later: [] };
}

/** The Places a route can still visit after this trip on its way to the exit Gate, without coming back to a Hub it stayed at. */
function laterPlaces(region: Region, trip: Trip): Set<string> {
	const index = indexOf(region);
	const state = stateOf(region, trip);
	const found = new Set<string>();
	const done = new Set<string>();
	const stayed = new Set([...state.usedStays].map((key) => index.stays.get(key)!.hub));
	const queue: [string, boolean][] = [[state.hub, state.stage !== 'way']];
	for (const [hub, withStays] of queue) {
		if (done.has(`${hub}:${withStays}`)) continue;
		done.add(`${hub}:${withStays}`);
		if (withStays) {
			found.add(hub);
			for (const stay of region.tree.stays)
				if (stay.hub === hub) stay.places.forEach((p) => found.add(p));
		}
		for (const key of index.decision('way', hub)?.options ?? []) {
			const way = index.ways.get(key)!;
			if (state.usedWays.has(key) || stayed.has(way.to) || !index.reach(way.to).has(state.exit))
				continue;
			way.places.forEach((p) => found.add(p));
			queue.push([way.to, true]);
		}
	}
	for (const place of trip.removed) found.delete(place);
	return found;
}

/** What it costs to visit an Excluded Famous sight: the planner never picks one when it can avoid it. */
const EXCLUDED_COST = 1000;

/**
 * The shortest way to finish a trip: the Stays and Ways the planner would pick, the quickest first.
 * It avoids Excluded Famous sights when it can. Undefined when no route reaches the exit Gate.
 */
export function completeTrip(region: Region, from: Trip): Trip | undefined {
	const excluded = new Set(
		Object.entries(from.configuration.famous)
			.filter(([, kind]) => kind === 'excluded')
			.map(([place]) => place)
	);
	const cost = (itinerary: Itinerary) =>
		itinerary.halfDays + EXCLUDED_COST * itinerary.places.filter((p) => excluded.has(p)).length;
	let best: { trip: Trip; cost: number } | undefined;
	let nodes = 0;
	const go = (trip: Trip) => {
		if (++nodes > CAP) return;
		const itinerary = itineraryOf(region, trip);
		const spent = cost(itinerary);
		if (best && spent >= best.cost) return;
		const stage = stageOf(region, stateOf(region, trip));
		if (stage === 'done') {
			best = { trip, cost: spent };
			return;
		}
		const next = offered(region, trip)
			.map((key) => ({ trip: push(trip, key), key }))
			.map((n) => ({ ...n, cost: cost(itineraryOf(region, n.trip)) }))
			.sort((a, b) => Number(b.key === FINISH) - Number(a.key === FINISH) || a.cost - b.cost);
		for (const option of stage === 'stay' ? next.slice(0, 1) : next) go(option.trip);
	};
	go(from);
	return best?.trip;
}

/** Half days of the shortest way to finish from this trip, or undefined. */
function shortestHalfDays(region: Region, from: Trip): number | undefined {
	const done = completeTrip(region, from);
	return done && itineraryOf(region, done).halfDays;
}

const similar = (region: Region, a: string, b: string) => {
	const themes = region.places.find((p) => p.id === a)!.themes;
	return region.places.find((p) => p.id === b)!.themes.some((theme) => themes.includes(theme));
};

/** Every Option of the current Decision with what it gains, misses, costs and changes. */
export function optionViews(region: Region, trip: Trip, before: Itinerary): OptionView[] {
	const index = indexOf(region);
	const keys = offered(region, trip);
	const seen = new Set(before.places);
	const scoreBefore = scoreOf(region, trip, before);
	const rated = (place: string) => ratingOf(region, trip, place).value;
	const must = Object.entries(trip.configuration.famous)
		.filter(([, kind]) => kind === 'must')
		.map(([place]) => place)
		.filter((place) => !seen.has(place));

	const options = keys
		.filter((key) => key !== FINISH)
		.map((key) => {
			const next = push(trip, key);
			const after = itineraryOf(region, next);
			const segment = after.segments[after.segments.length - 1];
			const gained = segment.items.flatMap((item) => (item.kind === 'visit' ? [item.place] : []));
			return { key, next, after, gained, later: laterPlaces(region, next) };
		});

	const views: OptionView[] = keys.map((key) => {
		if (key === FINISH) return { key: FINISH, kind: 'finish', days: 0 } as const;
		const me = options.find((o) => o.key === key)!;
		const others = options.filter((o) => o !== me);
		const mine = new Set(me.gained);
		const note = (place: string, canSee: Set<string>): Note => {
			if (canSee.has(place)) return 'later';
			if ([...canSee].some((p) => similar(region, place, p))) return 'similar-later';
			if ([...seen, ...mine].some((p) => similar(region, place, p))) return 'seen';
			return 'last-chance';
		};
		const byRating = <T extends { place: string }>(list: T[]) =>
			list.sort((a, b) => (rated(b.place) ?? 0) - (rated(a.place) ?? 0));
		const elsewhere = new Set(others.flatMap((o) => [...o.gained, ...o.later]));
		const flags = flagsOf(region, me.after, trip.configuration.startDate);
		const gains = byRating(
			me.gained.map((place) => ({
				place,
				rating: rated(place),
				note: (elsewhere.has(place) ? 'later' : 'last-chance') as Note,
				flag: flags.find((flag) => flag.place === place)?.level
			}))
		);
		const missed = [...new Set(others.flatMap((o) => o.gained))].filter((p) => !mine.has(p));
		// A Place this Option still reaches later is not missed.
		const misses = missed
			.filter((place) => !me.later.has(place))
			.map((place) => ({
				place,
				rating: rated(place),
				note: note(place, me.later),
				mustSee: must.includes(place)
			}))
			.sort((a, b) => Number(b.mustSee) - Number(a.mustSee) || (b.rating ?? 0) - (a.rating ?? 0));
		const shortest = shortestHalfDays(region, me.next);
		const common: Common = {
			key,
			days: daysOf(me.after.halfDays - before.halfDays),
			losesMustSee: must.filter((p) => !mine.has(p) && !me.later.has(p)),
			gains,
			misses,
			scoreChange: scoreOf(region, me.next, me.after) - scoreBefore,
			shortestTrip: shortest === undefined ? undefined : daysOf(shortest)
		};
		const stay = index.stays.get(key);
		if (stay)
			return { ...common, kind: 'stay', textKey: stay.textKey, hub: stay.hub, nights: stay.nights };
		const way = index.ways.get(key)!;
		return { ...common, kind: 'way', textKey: way.key, from: way.from, to: way.to };
	});
	return views;
}
