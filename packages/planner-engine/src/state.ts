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
	emptyWay: boolean;
};

export function stateOf(region: Region, trip: Trip): State {
	const index = indexOf(region);
	const state: State = {
		stage: 'gates',
		hub: '',
		exit: '',
		usedStays: new Set(),
		usedWays: new Set(),
		emptyWay: false
	};
	for (const answer of trip.answers) {
		if (state.stage === 'gates') {
			[state.hub, state.exit] = answer.split(GATES_SEPARATOR);
			state.stage = 'stay';
		} else if (answer === FINISH) state.stage = 'done';
		else if (index.stays.has(answer)) {
			state.usedStays.add(answer);
			state.emptyWay = false;
			state.stage = 'way';
		} else {
			const way = index.ways.get(answer)!;
			state.usedWays.add(answer);
			// Coming back to a Hub gives its Stays again.
			for (const stay of region.tree.stays)
				if (stay.hub === way.to) state.usedStays.delete(stay.key);
			state.emptyWay = way.places.length === 0;
			state.hub = way.to;
			state.stage = 'stay';
		}
	}
	return state;
}

export function stayKeys(region: Region, state: State): string[] {
	const decision = indexOf(region).decision('stay', state.hub);
	return (decision?.options ?? []).filter((key) => !state.usedStays.has(key));
}

function wayKeys(region: Region, state: State, seen: Set<string>): string[] {
	const index = indexOf(region);
	const open = (index.decision('way', state.hub)?.options ?? []).filter(
		(key) => !state.usedWays.has(key) && index.reach(index.ways.get(key)!.to).has(state.exit)
	);
	const hubHasNew = (hub: string) =>
		!seen.has(hub) ||
		region.tree.stays.some(
			(stay) => stay.hub === hub && stay.places.some((place) => !seen.has(place))
		);
	const worthIt = open.filter((key) => {
		const way = index.ways.get(key)!;
		if (way.places.length === 0 && state.emptyWay) return false;
		return way.places.some((place) => !seen.has(place)) || hubHasNew(way.to);
	});
	return worthIt.length > 0 || state.hub === state.exit ? worthIt : open;
}

export function stageOf(region: Region, state: State): Stage {
	return state.stage === 'stay' && stayKeys(region, state).length === 0 ? 'way' : state.stage;
}

/** The answers the current Decision offers. */
export function offered(region: Region, trip: Trip): string[] {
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
	if (stage === 'stay') return stayKeys(region, state);
	if (stage === 'way') {
		const seen = new Set(itineraryOf(region, trip).places);
		return [...wayKeys(region, state, seen), ...(state.hub === state.exit ? [FINISH] : [])];
	}
	return [];
}
