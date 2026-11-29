import { daysOf, itineraryOf, type Itinerary } from './itinerary';
import type { Region } from './schema';
import { indexOf } from './tree';
import {
	GATES_SEPARATOR,
	TRIP_FORMAT,
	TripError,
	gatesKey,
	tripFileSchema,
	type Trip
} from './trip';

export const FINISH = 'finish';

export type OptionView =
	| {
			key: string;
			kind: 'stay';
			textKey: string;
			hub: string;
			nights: number;
			places: string[];
			days: number;
	  }
	| {
			key: string;
			kind: 'way';
			textKey: string;
			from: string;
			to: string;
			places: string[];
			days: number;
	  }
	| { key: typeof FINISH; kind: 'finish'; days: 0 };

export type DecisionView =
	| {
			kind: 'gates';
			step: number;
			arrivals: string[];
			/** For each arrival Gate, the exit Gates a route can still reach. */
			exits: Record<string, string[]>;
			previous?: string;
	  }
	| {
			kind: 'stay' | 'way';
			step: number;
			key: string;
			hub: string;
			options: OptionView[];
			previous?: string;
	  };

export type View = {
	complete: boolean;
	decision: DecisionView | null;
	itinerary: Itinerary;
	/** The answers so far, to go back to: `goBack(region, trip, step)`. */
	history: { step: number; answer: string }[];
};

type Stage = 'gates' | 'stay' | 'way' | 'done';
type State = {
	stage: Stage;
	hub: string;
	exit: string;
	usedStays: Set<string>;
	usedWays: Set<string>;
	emptyWay: boolean;
};

function stateOf(region: Region, trip: Trip): State {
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
			state.stage = 'way';
		} else {
			const way = index.ways.get(answer)!;
			state.usedWays.add(answer);
			state.emptyWay = way.places.length === 0;
			state.hub = way.to;
			state.stage = 'stay';
		}
	}
	return state;
}

function stayKeys(region: Region, state: State): string[] {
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

function stageOf(region: Region, state: State): Stage {
	return state.stage === 'stay' && stayKeys(region, state).length === 0 ? 'way' : state.stage;
}

/** The answers the current Decision offers. */
function offered(region: Region, trip: Trip): string[] {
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

function optionView(region: Region, trip: Trip, before: Itinerary, key: string): OptionView {
	if (key === FINISH) return { key: FINISH, kind: 'finish', days: 0 };
	const index = indexOf(region);
	const after = itineraryOf(region, { ...trip, answers: [...trip.answers, key] });
	const segment = after.segments[after.segments.length - 1];
	const places = segment.items.flatMap((item) => (item.kind === 'visit' ? [item.place] : []));
	const days = daysOf(after.halfDays - before.halfDays);
	const stay = index.stays.get(key);
	if (stay)
		return {
			key,
			kind: 'stay',
			textKey: stay.textKey,
			hub: stay.hub,
			nights: stay.nights,
			places,
			days
		};
	const way = index.ways.get(key)!;
	return { key, kind: 'way', textKey: way.key, from: way.from, to: way.to, places, days };
}

/** The current Decision with its Options, and the Itinerary so far. */
export function view(region: Region, trip: Trip): View {
	const itinerary = itineraryOf(region, trip);
	const state = stateOf(region, trip);
	const stage = stageOf(region, state);
	const step = trip.answers.length;
	const previous = trip.later[0];
	const history = trip.answers.map((answer, at) => ({ step: at, answer }));
	if (stage === 'done') return { complete: true, decision: null, itinerary, history };
	if (stage === 'gates') {
		const { gates } = region.tree;
		const exits = Object.fromEntries(
			gates.map((arrival) => [
				arrival,
				gates.filter((exit) => indexOf(region).reach(arrival).has(exit))
			])
		);
		return {
			complete: false,
			decision: { kind: 'gates', step, arrivals: gates, exits, previous },
			itinerary,
			history
		};
	}
	const options = offered(region, trip).map((key) => optionView(region, trip, itinerary, key));
	const decision = {
		kind: stage,
		step,
		key: `decide.${stage}.${state.hub}`,
		hub: state.hub,
		options,
		previous
	};
	return { complete: false, decision, itinerary, history };
}

/** Answer the current Decision: a Stay or Way Key, `FINISH`, or `gatesKey(arrival, exit)`. */
export function answer(region: Region, trip: Trip, key: string): Trip {
	if (!offered(region, trip).includes(key))
		throw new TripError(`"${key}" is not an Option of this Decision`);
	return { ...trip, answers: [...trip.answers, key], later: trip.later.slice(1) };
}

/** Go back to a Decision (0 is the Gates). The later answers wait for `replay`; the first stays marked. */
export function goBack(_region: Region, trip: Trip, step: number): Trip {
	if (step < 0 || step > trip.answers.length)
		throw new TripError(`No Decision ${step} to go back to`);
	return {
		...trip,
		answers: trip.answers.slice(0, step),
		later: [...trip.answers.slice(step), ...trip.later]
	};
}

export type Replay = { trip: Trip; stoppedAt?: { step: number; answer: string } };

/** Replay the waiting answers to the end, or until one no longer fits. */
export function replay(region: Region, trip: Trip): Replay {
	let current = trip;
	while (current.later.length > 0) {
		const next = current.later[0];
		if (!offered(region, current).includes(next))
			return { trip: current, stoppedAt: { step: current.answers.length, answer: next } };
		current = answer(region, current, next);
	}
	return { trip: current };
}

/**
 * Read a Saved trip file and replay its answers. It stops at the first answer that no longer fits
 * (an older Region, say); the rest stay in `later`.
 */
export function parseTrip(region: Region, file: string | unknown): Replay {
	let json: unknown;
	try {
		json = typeof file === 'string' ? JSON.parse(file) : file;
	} catch {
		throw new TripError('This is not a Saved trip file');
	}
	const parsed = tripFileSchema.safeParse(json);
	if (!parsed.success) throw new TripError('This is not a Saved trip file');
	const data = parsed.data;
	if (data.format > TRIP_FORMAT)
		throw new TripError(`The Saved trip format ${data.format} is newer than this planner`);
	if (data.region !== region.id)
		throw new TripError(`This Saved trip is for Region "${data.region}"`);
	const gates = data.arrival && data.exit ? [gatesKey(data.arrival, data.exit)] : [];
	return replay(region, {
		regionId: data.region,
		configuration: data.configuration,
		ratings: data.ratings,
		answers: [],
		later: [...gates, ...data.choices],
		removed: data.removed
	});
}
