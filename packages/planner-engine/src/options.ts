import { daysOf, itineraryOf, type Itinerary } from './itinerary';
import { ratingOf } from './rating';
import { scoreOf } from './score';
import { flagsOf } from './timing';
import { LONG_DAY_HOURS } from './time';
import { transferOrEstimate } from './transfers';
import type { Region, Way } from './schema';
import { FINISH, canStillSee, laterPlaces, offered, stageOf, stateOf, toExit } from './state';
import { indexOf } from './tree';
import { mustSeesLeft, type Trip } from './trip';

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
	/**
	 * Where this Option goes, from its Hub, in route order. A Stay: only the Places not seen yet. A
	 * Way: every Place and Hub it passes, seen or not.
	 */
	route: string[];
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
	| (Common & {
			kind: 'stay';
			textKey: string;
			hub: string;
			nights: number;
			/** The Hub was stayed in before: the Stay counts only its new Places. */
			back: boolean;
	  })
	| (Common & { kind: 'way'; textKey: string; from: string; to: string })
	| { key: typeof FINISH; kind: 'finish'; days: 0 };

const CAP = 20000;

export function push(trip: Trip, key: string): Trip {
	return { ...trip, answers: [...trip.answers, key], later: [] };
}

const exitCache = new WeakMap<Region, Map<string, Map<string, number>>>();

/**
 * For each Hub, the fewest Half days of Transfers on any chain of Ways to the exit Gate, counted
 * as if every Day were a long Day, so that it never overestimates.
 */
function halfDaysToExit(region: Region, exit: string): Map<string, number> {
	const byExit = exitCache.get(region) ?? new Map<string, Map<string, number>>();
	exitCache.set(region, byExit);
	const known = byExit.get(exit);
	if (known) return known;
	const weight = (way: Way) =>
		[way.from, ...way.places, way.to].reduce(
			(sum, place, at, chain) =>
				at === 0
					? sum
					: sum +
						(transferOrEstimate(region.transfers, region.places, chain[at - 1], place)?.hours ??
							0) /
							(LONG_DAY_HOURS / 2),
			0
		);
	const found = toExit(region, exit, undefined, weight);
	byExit.set(exit, found);
	return found;
}

/** What it costs to visit an Excluded Famous sight: the planner never picks one when it can avoid it. */
const EXCLUDED_COST = 1000;

/**
 * The shortest way to finish a trip: the Stays and Ways the planner would pick, the quickest first.
 * It avoids Excluded Famous sights when it can. With a `target`, only a trip that visits it. Undefined
 * when no route reaches the exit Gate.
 */
export function completeTrip(region: Region, from: Trip, target?: string): Trip | undefined {
	const excluded = new Set(
		Object.entries(from.configuration.famous)
			.filter(([, kind]) => kind === 'excluded')
			.map(([place]) => place)
	);
	const cost = (itinerary: Itinerary) =>
		itinerary.halfDays + EXCLUDED_COST * itinerary.places.filter((p) => excluded.has(p)).length;
	// A* search: Half days only grow along a route, and `toExit` never overestimates what is left,
	// so the first finished trip out of the queue is the shortest.
	const toExit = halfDaysToExit(region, stateOf(region, from).exit);
	const index = indexOf(region);
	const queue: { trip: Trip; cost: number }[] = [];
	const enqueue = (trip: Trip, spent: number) => {
		const rank = spent + (toExit.get(stateOf(region, trip).hub) ?? 0);
		let low = 0;
		let high = queue.length;
		while (low < high) {
			const mid = (low + high) >> 1;
			if (queue[mid].cost <= rank) low = mid + 1;
			else high = mid;
		}
		queue.splice(low, 0, { trip, cost: rank });
	};
	// Two trips at the same point of the Tree, with the same Places seen and the same Half day, have
	// the same ways to finish: only the cheaper one goes on.
	const done = new Set<string>();
	enqueue(from, cost(itineraryOf(region, from)));
	for (let nodes = 0; queue.length > 0 && nodes < CAP; nodes++) {
		const { trip } = queue.shift()!;
		const itinerary = itineraryOf(region, trip);
		const state = stateOf(region, trip);
		const stage = stageOf(region, trip);
		if (stage === 'done') {
			if (!target || itinerary.places.includes(target)) return trip;
			continue;
		}
		// A route that can no longer reach the target does not go on.
		if (target && !itinerary.places.includes(target) && !canStillSee(region, trip, target))
			continue;
		const at = [
			stage,
			state.hub,
			itinerary.lastDayHours.toFixed(2),
			[...state.usedWays].sort(),
			[...state.stayedHubs].sort(),
			[...itinerary.places].sort()
		].join('|');
		if (done.has(at)) continue;
		done.add(at);
		const next = offered(region, trip).map((key) => {
			const after = push(trip, key);
			return { key, trip: after, cost: cost(itineraryOf(region, after)) };
		});
		// At "How long?", only the shortest Stay, and the shortest that visits the target.
		next.sort((a, b) => a.cost - b.cost);
		const visits = (option: { trip: Trip }) =>
			!!target &&
			!itinerary.places.includes(target) &&
			itineraryOf(region, option.trip).places.includes(target);
		const stays = next.filter((option) => stage === 'stay' && index.stays.has(option.key));
		const picked = next.filter(
			(option) => !stays.includes(option) || option === stays[0] || option === stays.find(visits)
		);
		for (const option of picked) enqueue(option.trip, option.cost);
	}
	return undefined;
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
	const must = mustSeesLeft(trip, seen);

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
		const note = (place: string, canSee: ReadonlySet<string>): Note => {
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
		const stay = index.stays.get(key);
		const way = index.ways.get(key);
		const common = {
			key,
			days: daysOf(me.after.halfDays - before.halfDays),
			losesMustSee: must.filter((p) => !mine.has(p) && !me.later.has(p)),
			gains,
			misses,
			scoreChange: scoreOf(region, me.next, me.after) - scoreBefore,
			shortestTrip: shortest === undefined ? undefined : daysOf(shortest)
		};
		if (stay)
			return {
				...common,
				kind: 'stay',
				route: [stay.hub, ...me.gained.filter((place) => place !== stay.hub)],
				textKey: stay.textKey,
				hub: stay.hub,
				nights: stay.nights,
				back: stateOf(region, trip).stayedHubs.has(stay.hub)
			};
		const { from, places, to } = way!;
		const route = [from, ...places, to].filter((place, at, all) => place !== all[at - 1]);
		return { ...common, kind: 'way', textKey: key, from, to, route };
	});
	return views;
}
