import { itineraryOf } from './itinerary';
import type { Region, Way } from './schema';
import { indexOf } from './tree';
import { gatesKey, gatesOf, mustSeesLeft, type Trip } from './trip';

export const FINISH = 'finish';

export type Stage = 'gates' | 'stay' | 'way' | 'done';
export type State = {
	stage: Stage;
	hub: string;
	exit: string;
	usedWays: Set<string>;
	/** Hubs the Visitor stayed in. */
	stayedHubs: Set<string>;
};

export function stateOf(region: Region, trip: Trip): State {
	const index = indexOf(region);
	const state: State = {
		stage: 'gates',
		hub: '',
		exit: '',
		usedWays: new Set(),
		stayedHubs: new Set()
	};
	for (const answer of trip.answers) {
		if (state.stage === 'gates') {
			const gates = gatesOf(answer);
			state.hub = gates?.arrival ?? '';
			state.exit = gates?.exit ?? '';
			state.stage = 'stay';
		} else if (answer === FINISH) state.stage = 'done';
		else if (index.stays.has(answer)) {
			const stay = index.stays.get(answer)!;
			state.stayedHubs.add(stay.hub);
			state.stage = 'way';
		} else {
			const way = index.ways.get(answer)!;
			state.usedWays.add(answer);
			state.hub = way.to;
			state.stage = 'stay';
		}
	}
	return state;
}

/** The Stays of the Hub. Coming back to a Hub gives its Stays again. */
function openStays(region: Region, state: State): string[] {
	return indexOf(region).decision('stay', state.hub)?.options ?? [];
}

/**
 * The Places that are not new for a trip: the visited ones, Hubs too, and the Removed ones. Stays and
 * Ways use this one list to tell what an Option still adds.
 */
export function seenPlaces(region: Region, trip: Trip): Set<string> {
	return new Set([...itineraryOf(region, trip).places, ...trip.removed]);
}

/**
 * The Stays the Visitor is asked about, without a longer Stay that adds no Place beyond a shorter one
 * (its other Places are not new). Back at a Hub already stayed in: the Stays with a new Place, and
 * the shortest Stay with nothing new, to go on. With no new Place at all, the question is skipped.
 */
function stayKeys(region: Region, state: State, seen: Set<string>): string[] {
	const open = openStays(region, state);
	const stays = indexOf(region).stays;
	const fresh = (key: string) =>
		stays
			.get(key)!
			.places.filter((place) => !seen.has(place))
			.join();
	const distinct = open.filter(
		(key, at) => !open.slice(0, at).some((shorter) => fresh(shorter) === fresh(key))
	);
	if (!state.stayedHubs.has(state.hub)) return distinct;
	return distinct.some((key) => fresh(key) !== '') ? distinct : [];
}

/**
 * The one search over the Ways: for each Hub with a chain of Ways to `exit`, the cost of its cheapest
 * chain. A Way costs `weight` (1 with none: the fewest Ways). The `used` Ways are left out.
 */
export function toExit(
	region: Region,
	exit: string,
	used?: Set<string>,
	weight: (way: Way) => number = () => 1
): Map<string, number> {
	const { waysInto } = indexOf(region);
	const found = new Map([[exit, 0]]);
	// A Hub goes back in the list when a cheaper chain is found.
	const list = [exit];
	for (const hub of list) {
		const after = found.get(hub)!;
		for (const way of waysInto.get(hub) ?? []) {
			if (used?.has(way.key)) continue;
			const total = after + weight(way);
			if (total < (found.get(way.from) ?? Infinity)) {
				found.set(way.from, total);
				list.push(way.from);
			}
		}
	}
	return found;
}

/** The exit Gates a route can reach from an arrival Gate through the Ways. */
export function exitGates(region: Region, arrival: string): string[] {
	return region.tree.gates.filter((exit) => toExit(region, exit).has(arrival));
}

/** Where the route is: enough to tell which Ways a Hub offers. */
type Position = Pick<State, 'hub' | 'exit' | 'usedWays' | 'stayedHubs'>;

/**
 * Whether a Way adds something at once: a new Place on it, a Hub not seen yet, or a Stay at its end
 * Hub with a new Place. From the exit Gate, a Hub already stayed in counts only for a Stay with a
 * Must-see not seen yet (`wanted`): the Visitor does not leave again for a longer Stay.
 */
function addsNow(
	region: Region,
	way: Way,
	at: Position,
	seen: Set<string>,
	wanted: Set<string>
): boolean {
	const visits = indexOf(region).visits(way);
	if (visits.some((place) => !seen.has(place)) || !seen.has(way.to)) return true;
	const again = at.hub === at.exit && at.stayedHubs.has(way.to);
	return region.tree.stays.some(
		(stay) =>
			stay.hub === way.to &&
			stay.places.some((place) => (again ? wanted.has(place) : !seen.has(place)))
	);
}

/**
 * The Ways the "Which way?" Decision offers. A Way must still reach the exit Gate with the Ways left.
 * At the exit Gate it must add something at once: the Visitor does not leave again for Places on a
 * later Way. Away from the exit Gate, a direct Way is always worth it, and so is the Way on the
 * shortest chain to the exit Gate. `wanted`: the Must-sees not seen yet.
 */
function wayKeys(region: Region, at: Position, seen: Set<string>, wanted: Set<string>): string[] {
	const index = indexOf(region);
	const atExit = at.hub === at.exit;
	// The fewest Ways from the end of each Way to the exit Gate, with the Ways left. One search is
	// enough: the shortest chain from the end of a Way never comes back to take that Way again.
	const left = toExit(region, at.exit, at.usedWays);
	const lengths = new Map<string, number>();
	for (const key of index.decision('way', at.hub)?.options ?? []) {
		const length = at.usedWays.has(key) ? undefined : left.get(index.ways.get(key)!.to);
		if (length !== undefined) lengths.set(key, length);
	}
	const open = [...lengths.keys()];
	const worthIt = open.filter((key) => {
		const way = index.ways.get(key)!;
		return (!atExit && way.places.length === 0) || addsNow(region, way, at, seen, wanted);
	});
	if (atExit) return worthIt;
	if (worthIt.length === 0) return open;
	// The Way on the shortest chain to the exit Gate is always offered, even with nothing new on it.
	const shortest = Math.min(...lengths.values());
	if (worthIt.some((key) => lengths.get(key) === shortest)) return worthIt;
	return open.filter((key) => worthIt.includes(key) || lengths.get(key) === shortest);
}

/** The stage of the current Decision: a Stay question with no Stay to ask goes on to the Way. */
export function stageOf(region: Region, trip: Trip): Stage {
	const state = stateOf(region, trip);
	if (state.stage !== 'stay') return state.stage;
	return stayKeys(region, state, seenPlaces(region, trip)).length === 0 ? 'way' : 'stay';
}

/**
 * The answers a Saved trip or a Route guide may give: the offered ones, also those that skip a
 * Must-see, plus the Stays that are not asked at a Hub already stayed in, so that every Route guide
 * stays a full path.
 */
export function accepted(region: Region, trip: Trip): string[] {
	const state = stateOf(region, trip);
	const hidden = state.stage === 'stay' ? openStays(region, state) : [];
	return [...new Set([...choices(region, trip), ...hidden])];
}

/**
 * Whether an answer given before can still follow this trip: it starts at the Hub where the route is,
 * and the exit Gate can still be reached. Less strict than `accepted`: the answer may be one that the
 * Decision no longer offers, because nothing on it is new any more.
 */
export function follows(region: Region, trip: Trip, key: string): boolean {
	const index = indexOf(region);
	const state = stateOf(region, trip);
	if (state.stage === 'gates') return choices(region, trip).includes(key);
	if (state.stage === 'done') return false;
	if (key === FINISH) return state.hub === state.exit;
	const stay = index.stays.get(key);
	if (stay) return state.stage === 'stay' && stay.hub === state.hub;
	const way = index.ways.get(key);
	if (!way || way.from !== state.hub || state.usedWays.has(key)) return false;
	return toExit(region, state.exit, new Set([...state.usedWays, key])).has(way.to);
}

/** States the search for later Places looks at, at most: past it, the list may miss a Place. */
const LATER_CAP = 5000;
/** Results of the search kept for each Region, at most. */
const LATER_KEPT = 20000;
const laterTables = new WeakMap<Region, Map<string, ReadonlySet<string>>>();
/** The results of a search that stopped at `LATER_CAP`. */
const cutShort = new WeakSet<ReadonlySet<string>>();

/**
 * The Places a route can still visit after this trip on its way to the exit Gate. It follows the
 * chains of Ways that the "Which way?" Decisions will offer, back through Hubs stayed in too, and
 * uses each Way once. On a chain, each Way adds its Places and its end Hub to the Places seen.
 */
export function laterPlaces(region: Region, trip: Trip): ReadonlySet<string> {
	return later(region, trip);
}

/** Whether a route can still visit `place` after this trip. Also true when the search was cut short. */
export function canStillSee(region: Region, trip: Trip, place: string): boolean {
	const found = later(region, trip, [place]);
	return found.has(place) || cutShort.has(found);
}

/** `laterPlaces`, or with `only`: which of these Places the route can still visit. It stops sooner. */
function later(region: Region, trip: Trip, only?: string[]): ReadonlySet<string> {
	const index = indexOf(region);
	const state = stateOf(region, trip);
	const start = seenPlaces(region, trip);
	const wanted = new Set(mustSeesLeft(trip, start));
	// Two trips at the same point of the Tree, with the same Places seen, have the same later Places.
	const sorted = (list: Iterable<string>) => [...list].sort().join();
	const key = [
		state.hub,
		state.exit,
		state.stage,
		sorted(state.usedWays),
		sorted(state.stayedHubs),
		sorted(start),
		sorted(wanted),
		sorted(trip.removed),
		only ? sorted(only) : '*'
	].join('|');
	const table = laterTables.get(region) ?? new Map<string, ReadonlySet<string>>();
	laterTables.set(region, table);
	const known = table.get(key);
	if (known) return known;
	const found = new Set<string>();
	const staysAt = (hub: string) =>
		region.tree.stays.flatMap((stay) => (stay.hub === hub ? stay.places : []));
	// No route finds more than this: the Places of each unused Way that the route can reach by unused
	// Ways and whose end still reaches the exit Gate. The search stops when it has found them all.
	const ahead = new Set([state.hub]);
	for (const hub of ahead)
		for (const way of region.tree.ways)
			if (way.from === hub && !state.usedWays.has(way.key)) ahead.add(way.to);
	const back = toExit(region, state.exit, state.usedWays);
	const most = new Set(state.stage !== 'way' ? [state.hub, ...staysAt(state.hub)] : []);
	for (const way of region.tree.ways)
		if (!state.usedWays.has(way.key) && ahead.has(way.from) && back.has(way.to))
			for (const place of [...index.visits(way), way.to, ...staysAt(way.to)]) most.add(place);
	// A Hub reached before with fewer Ways used, and Stays when this visit has them, finds no more.
	// The used Ways are also kept as a bit mask, so that "fewer Ways used" is one operation. The
	// search goes level by level, so a route with fewer Ways used comes first.
	const bitOf = new Map(region.tree.ways.map((way, at) => [way.key, 1n << BigInt(at)]));
	const maskOf = (keys: Iterable<string>) =>
		[...keys].reduce((mask, key) => mask | bitOf.get(key)!, 0n);
	const seenAt = new Map<string, { withStays: boolean; mask: bigint }[]>();
	type Step = { at: Position; withStays: boolean; mask: bigint; seen: Set<string> };
	let level: Step[] = [
		{ at: state, withStays: state.stage !== 'way', mask: maskOf(state.usedWays), seen: start }
	];
	let budget = LATER_CAP;
	const goal = only ? only.filter((place) => most.has(place)) : [...most];
	const all = () => goal.every((place) => found.has(place));
	search: while (level.length > 0 && goal.length > 0) {
		const next: Step[] = [];
		for (const { at, withStays, mask, seen } of level) {
			const earlier = seenAt.get(at.hub) ?? [];
			seenAt.set(at.hub, earlier);
			if (earlier.some((e) => (e.withStays || !withStays) && (e.mask & ~mask) === 0n)) continue;
			if (budget-- <= 0) {
				cutShort.add(found);
				break search;
			}
			earlier.push({ withStays, mask });
			if (withStays) for (const place of [at.hub, ...staysAt(at.hub)]) found.add(place);
			for (const key of wayKeys(region, at, seen, wanted)) {
				const way = index.ways.get(key)!;
				const visits = index.visits(way);
				visits.forEach((p) => found.add(p));
				next.push({
					at: {
						hub: way.to,
						exit: at.exit,
						usedWays: new Set([...at.usedWays, key]),
						stayedHubs: new Set([...at.stayedHubs, way.to])
					},
					withStays: true,
					mask: mask | bitOf.get(key)!,
					seen: new Set([...seen, ...visits, way.to])
				});
			}
			if (all()) break search;
		}
		level = next;
	}
	for (const place of trip.removed) found.delete(place);
	if (table.size >= LATER_KEPT) table.clear();
	table.set(key, found);
	return found;
}

/**
 * While planning, an Option never gives up a Must-see that the route can still reach, and Finish
 * waits until none is left. Only a Fix at the end may skip one.
 */
function keepMustSees(region: Region, trip: Trip, keys: string[]): string[] {
	const must = mustSeesLeft(trip, itineraryOf(region, trip).places);
	if (must.length === 0) return keys;
	const index = indexOf(region);
	const now = later(region, trip, must);
	const reachable = must.filter((place) => now.has(place));
	if (reachable.length === 0) return keys;
	const kept = keys.filter((key) => {
		if (key === FINISH) return false;
		const next = { ...trip, answers: [...trip.answers, key], later: [] };
		const stay = index.stays.get(key);
		const way = index.ways.get(key);
		const gained = new Set([
			...later(region, next, reachable),
			...(stay ? [stay.hub, ...stay.places] : []),
			...(way ? [...index.visits(way), way.to] : [])
		]);
		return reachable.every((place) => gained.has(place));
	});
	return kept.length > 0 ? kept : keys;
}

/** The answers the current Decision offers. */
export function offered(region: Region, trip: Trip): string[] {
	return keepMustSees(region, trip, choices(region, trip));
}

/** The answers the current Decision offers, before the Must-see rule. */
function choices(region: Region, trip: Trip): string[] {
	const state = stateOf(region, trip);
	if (state.stage === 'gates') {
		const { gates } = region.tree;
		return gates.flatMap((arrival) =>
			exitGates(region, arrival).map((exit) => gatesKey(arrival, exit))
		);
	}
	if (state.stage === 'done') return [];
	const seen = seenPlaces(region, trip);
	const stays = state.stage === 'stay' ? stayKeys(region, state, seen) : [];
	const ways = () => wayKeys(region, state, seen, new Set(mustSeesLeft(trip, seen)));
	if (stays.length > 0) {
		// A round trip may leave its Gate at once and do the Gate's Stay on the way back at the end.
		const later =
			state.hub === state.exit && state.usedWays.size === 0 && !state.stayedHubs.has(state.hub);
		return later ? [...stays, ...ways()] : stays;
	}
	return [...ways(), ...(state.hub === state.exit ? [FINISH] : [])];
}
