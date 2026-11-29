import { itineraryOf } from './itinerary';
import type { Region } from './schema';
import { indexOf } from './tree';
import { GATES_SEPARATOR, gatesKey, type Trip } from './trip';

export const FINISH = 'finish';

export type Stage = 'gates' | 'stay' | 'way' | 'done';
export type State = {
	stage: Stage;
	hub: string;
	exit: string;
	usedStays: Set<string>;
	usedWays: Set<string>;
	/** Hubs the Visitor stayed in. */
	stayedHubs: Set<string>;
	/** Places of every Stay and Way answered so far. */
	seen: Set<string>;
	removed: Set<string>;
};

export function stateOf(region: Region, trip: Trip): State {
	const index = indexOf(region);
	const state: State = {
		stage: 'gates',
		hub: '',
		exit: '',
		usedStays: new Set(),
		usedWays: new Set(),
		stayedHubs: new Set(),
		seen: new Set(),
		removed: new Set(trip.removed)
	};
	for (const answer of trip.answers) {
		if (state.stage === 'gates') {
			[state.hub, state.exit] = answer.split(GATES_SEPARATOR);
			state.stage = 'stay';
		} else if (answer === FINISH) state.stage = 'done';
		else if (index.stays.has(answer)) {
			const stay = index.stays.get(answer)!;
			state.usedStays.add(answer);
			state.stayedHubs.add(stay.hub);
			stay.places.forEach((place) => state.seen.add(place));
			state.stage = 'way';
		} else {
			const way = index.ways.get(answer)!;
			state.usedWays.add(answer);
			way.places.forEach((place) => state.seen.add(place));
			// Coming back to a Hub gives its Stays again.
			for (const stay of region.tree.stays)
				if (stay.hub === way.to) state.usedStays.delete(stay.key);
			state.hub = way.to;
			state.stage = 'stay';
		}
	}
	return state;
}

function openStays(region: Region, state: State): string[] {
	const decision = indexOf(region).decision('stay', state.hub);
	return (decision?.options ?? []).filter((key) => !state.usedStays.has(key));
}

/**
 * The Stays the Visitor is asked about, without a longer Stay that adds no Place beyond a shorter one
 * (its other Places seen or Removed). Back at a Hub already stayed in: the Stays with a new Place, and
 * the shortest Stay with nothing new, to go on. With no new Place at all, the question is skipped.
 */
export function stayKeys(region: Region, state: State): string[] {
	const open = openStays(region, state);
	const stays = indexOf(region).stays;
	const fresh = (key: string) =>
		stays
			.get(key)!
			.places.filter((place) => !state.seen.has(place) && !state.removed.has(place))
			.join();
	const distinct = open.filter(
		(key, at) => !open.slice(0, at).some((shorter) => fresh(shorter) === fresh(key))
	);
	if (!state.stayedHubs.has(state.hub)) return distinct;
	return distinct.some((key) => fresh(key) !== '') ? distinct : [];
}

/** Whether the route can still go from `hub` to `exit` with the Ways not used yet. */
export function canReach(region: Region, hub: string, exit: string, used: Set<string>): boolean {
	const found = new Set([hub]);
	for (const next of found) {
		if (next === exit) return true;
		for (const way of region.tree.ways)
			if (way.from === next && !used.has(way.key)) found.add(way.to);
	}
	return false;
}

/** The fewest unused Ways on a route from `hub` to `exit`, or Infinity with none. */
function waysToExit(region: Region, hub: string, exit: string, used: Set<string>): number {
	let level = new Set([hub]);
	const found = new Set(level);
	for (let length = 0; level.size > 0; length++) {
		if (level.has(exit)) return length;
		const next = new Set<string>();
		for (const way of region.tree.ways)
			if (level.has(way.from) && !used.has(way.key) && !found.has(way.to)) {
				found.add(way.to);
				next.add(way.to);
			}
		level = next;
	}
	return Infinity;
}

/**
 * `wanted`: Must-sees not seen yet. At the exit Gate, a Way to a Hub already stayed in is worth it
 * only for a Stay with one of them: going there and back again for a longer Stay is not.
 */
function wayKeys(region: Region, state: State, seen: Set<string>, wanted: Set<string>): string[] {
	const index = indexOf(region);
	const open = (index.decision('way', state.hub)?.options ?? []).filter(
		(key) =>
			!state.usedWays.has(key) &&
			canReach(region, index.ways.get(key)!.to, state.exit, new Set([...state.usedWays, key]))
	);
	const hubHasNew = (hub: string) =>
		!seen.has(hub) ||
		region.tree.stays.some(
			(stay) =>
				stay.hub === hub &&
				stay.places.some((place) =>
					state.hub === state.exit && state.stayedHubs.has(hub)
						? wanted.has(place)
						: !seen.has(place)
				)
		);
	const worthIt = open.filter((key) => {
		const way = index.ways.get(key)!;
		return (
			way.places.length === 0 || way.places.some((place) => !seen.has(place)) || hubHasNew(way.to)
		);
	});
	if (state.hub === state.exit) return worthIt;
	if (worthIt.length === 0) return open;
	// The Way on the shortest chain to the exit Gate is always offered, even with nothing new on it.
	const lengths = new Map(
		open.map((key) => [
			key,
			waysToExit(region, index.ways.get(key)!.to, state.exit, new Set([...state.usedWays, key]))
		])
	);
	const shortest = Math.min(...lengths.values());
	if (worthIt.some((key) => lengths.get(key) === shortest)) return worthIt;
	return open.filter((key) => worthIt.includes(key) || lengths.get(key) === shortest);
}

export function stageOf(region: Region, state: State): Stage {
	return state.stage === 'stay' && stayKeys(region, state).length === 0 ? 'way' : state.stage;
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

/** States the search for later Places looks at, at most: past it, the list may miss a Place. */
const LATER_CAP = 5000;

/**
 * The Places a route can still visit after this trip on its way to the exit Gate. It follows chains
 * of unused Ways, back through Hubs stayed in too, and uses each Way once.
 */
export function laterPlaces(region: Region, trip: Trip): Set<string> {
	const index = indexOf(region);
	const state = stateOf(region, trip);
	const found = new Set<string>();
	// A Hub reached before with fewer Ways used, and Stays when this visit has them, finds no more.
	// The used Ways are also kept as a bit mask, so that "fewer Ways used" is one operation.
	const bitOf = new Map(region.tree.ways.map((way, at) => [way.key, 1n << BigInt(at)]));
	const maskOf = (keys: Iterable<string>) =>
		[...keys].reduce((mask, key) => mask | bitOf.get(key)!, 0n);
	const seenAt = new Map<string, { withStays: boolean; mask: bigint }[]>();
	let budget = LATER_CAP;
	const walk = (hub: string, withStays: boolean, used: Set<string>, mask: bigint) => {
		const earlier = seenAt.get(hub) ?? [];
		const covered = earlier.some((e) => (e.withStays || !withStays) && (e.mask & ~mask) === 0n);
		if (covered || budget-- <= 0) return;
		seenAt.set(hub, [...earlier, { withStays, mask }]);
		if (withStays) {
			found.add(hub);
			for (const stay of region.tree.stays)
				if (stay.hub === hub) stay.places.forEach((p) => found.add(p));
		}
		for (const key of index.decision('way', hub)?.options ?? []) {
			if (used.has(key)) continue;
			const way = index.ways.get(key)!;
			const after = new Set([...used, key]);
			if (!canReach(region, way.to, state.exit, after)) continue;
			way.places.forEach((p) => found.add(p));
			walk(way.to, true, after, mask | bitOf.get(key)!);
		}
	};
	walk(state.hub, state.stage !== 'way', state.usedWays, maskOf(state.usedWays));
	for (const place of trip.removed) found.delete(place);
	return found;
}

/** Must-sees the Visitor did not remove and the route has not seen yet. */
function mustSeesLeft(trip: Trip, seen: string[]): string[] {
	return Object.entries(trip.configuration.famous)
		.filter(
			([place, kind]) => kind === 'must' && !seen.includes(place) && !trip.removed.includes(place)
		)
		.map(([place]) => place);
}

/**
 * While planning, an Option never gives up a Must-see that the route can still reach, and Finish
 * waits until none is left. Only a Fix at the end may skip one.
 */
function keepMustSees(region: Region, trip: Trip, keys: string[]): string[] {
	const must = mustSeesLeft(trip, itineraryOf(region, trip).places);
	if (must.length === 0) return keys;
	const index = indexOf(region);
	const now = laterPlaces(region, trip);
	const reachable = must.filter((place) => now.has(place));
	if (reachable.length === 0) return keys;
	const kept = keys.filter((key) => {
		if (key === FINISH) return false;
		const next = { ...trip, answers: [...trip.answers, key], later: [] };
		const stay = index.stays.get(key);
		const way = index.ways.get(key);
		const gained = new Set([
			...laterPlaces(region, next),
			...(stay ? [stay.hub, ...stay.places] : []),
			...(way ? [...way.places, way.to] : [])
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
	const stage = stageOf(region, state);
	if (stage === 'gates') {
		const { gates } = region.tree;
		return gates.flatMap((arrival) =>
			gates
				.filter((exit) => indexOf(region).reach(arrival).has(exit))
				.map((exit) => gatesKey(arrival, exit))
		);
	}
	if (stage === 'stay') {
		// A round trip may leave its Gate at once and do the Gate's Stay on the way back at the end.
		const later =
			state.hub === state.exit && state.usedWays.size === 0 && !state.stayedHubs.has(state.hub);
		return later
			? [...stayKeys(region, state), ...wayKeys(region, state, new Set(), new Set())]
			: stayKeys(region, state);
	}
	if (stage === 'way') {
		const seen = new Set(itineraryOf(region, trip).places);
		const wanted = new Set(mustSeesLeft(trip, [...seen]));
		return [...wayKeys(region, state, seen, wanted), ...(state.hub === state.exit ? [FINISH] : [])];
	}
	return [];
}
