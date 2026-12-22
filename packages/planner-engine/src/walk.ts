import { itineraryOf, type Itinerary } from './itinerary';
import { optionViews, type OptionView } from './options';
import { scoreOf } from './score';
import { bestPeriod, flagsOf, type BestPeriod, type Flag } from './timing';
import type { FixKind } from './fixes';
import { accepted, exitGates, follows, laterPlaces, stageOf, stateOf } from './state';
import type { Region } from './schema';
import {
	TRIP_FORMAT,
	TripError,
	gatesKey,
	mustSees,
	mustSeesLeft,
	newTrip,
	storedTripSchema,
	tripFileSchema,
	type Configuration,
	type Trip
} from './trip';

export type DecisionView =
	| {
			kind: 'gates';
			step: number;
			arrivals: string[];
			/** For each arrival Gate, the exit Gates a route can still reach. */
			exits: Record<string, string[]>;
			/**
			 * By Gates Key: the Must-sees that no route from that arrival Gate to that exit Gate reaches.
			 * A pair that reaches them all has no entry.
			 */
			losesMustSee: Record<string, string[]>;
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
	score: number;
	/** Degraded and Closed Places on their Day, with a start date. */
	flags: Flag[];
	/** Without a start date, at the end of the Tree: the start dates that suit the Itinerary best. */
	bestPeriod?: BestPeriod;
	/**
	 * Famous sights the Visitor excluded that the Itinerary keeps, and, at the end, Must-sees it
	 * leaves out, with the kind of Fix that skipped each one (none when the route could not reach it).
	 */
	warnings: (
		{ kind: 'excluded'; place: string } | { kind: 'must-see'; place: string; fix?: FixKind }
	)[];
	/**
	 * The answers so far, to go back to: `goBack(region, trip, step)`. The Gates are not in it when the
	 * Region has only one: nobody chose them.
	 */
	history: { step: number; answer: string }[];
};

/** The current Decision with its Options, and the Itinerary so far. */
export function view(region: Region, trip: Trip): View {
	const itinerary = itineraryOf(region, trip);
	const stage = stageOf(region, trip);
	const step = trip.answers.length;
	const previous = trip.later[0];
	const common = {
		itinerary,
		score: scoreOf(region, trip, itinerary),
		flags: flagsOf(region, itinerary, trip.configuration.startDate),
		warnings: itinerary.places
			.filter((place) => trip.configuration.famous[place] === 'excluded')
			.map((place) => ({ kind: 'excluded' as const, place })),
		history: trip.answers
			.map((answer, at) => ({ step: at, answer }))
			.filter(({ step }) => step > 0 || !onlyGate(region))
	};
	if (stage === 'done') {
		const period = trip.configuration.startDate ? undefined : bestPeriod(region, itinerary);
		const missed = mustSees(trip)
			.filter((place) => !itinerary.places.includes(place))
			.map((place) => ({ kind: 'must-see' as const, place, fix: trip.skipped[place] }));
		return {
			complete: true,
			decision: null,
			...common,
			warnings: [...common.warnings, ...missed],
			bestPeriod: period
		};
	}
	if (stage === 'gates') {
		const { gates } = region.tree;
		const exits = Object.fromEntries(gates.map((arrival) => [arrival, exitGates(region, arrival)]));
		const must = mustSeesLeft(trip, []);
		const losesMustSee: Record<string, string[]> = {};
		const pairs = gates.flatMap((arrival) => exits[arrival].map((exit) => gatesKey(arrival, exit)));
		for (const key of must.length > 0 ? pairs : []) {
			const later = laterPlaces(region, { ...trip, answers: [key], later: [] });
			const lost = must.filter((place) => !later.has(place));
			if (lost.length > 0) losesMustSee[key] = lost;
		}
		return {
			complete: false,
			decision: { kind: 'gates', step, arrivals: gates, exits, losesMustSee, previous },
			...common
		};
	}
	const { hub } = stateOf(region, trip);
	const options = optionViews(region, trip, itinerary);
	return {
		complete: false,
		decision: { kind: stage, step, key: `decide.${stage}.${hub}`, hub, options, previous },
		...common
	};
}

/** Answer the current Decision: a Stay or Way Key, `FINISH`, or `gatesKey(arrival, exit)`. */
export function answer(region: Region, trip: Trip, key: string): Trip {
	if (!accepted(region, trip).includes(key))
		throw new TripError(`"${key}" is not an Option of this Decision`);
	return { ...trip, answers: [...trip.answers, key], later: trip.later.slice(1) };
}

/** The Gate of a Region with one Gate. */
function onlyGate(region: Region): string | undefined {
	return region.tree.gates.length === 1 ? region.tree.gates[0] : undefined;
}

/** With one Gate there is nothing to choose: the route arrives and leaves there. */
function answerOnlyGate(region: Region, trip: Trip): Trip {
	const gate = onlyGate(region);
	return gate && trip.answers.length === 0 ? answer(region, trip, gatesKey(gate, gate)) : trip;
}

/** A new Saved trip at its first Decision. */
export function startTrip(region: Region, configuration: Partial<Configuration> = {}): Trip {
	const trip = newTrip(region.id);
	return answerOnlyGate(region, {
		...trip,
		configuration: { ...trip.configuration, ...configuration }
	});
}

/** Go back to a Decision (0 is the Gates). The later answers wait for `replay`; the first stays marked. */
export function goBack(region: Region, trip: Trip, step: number): Trip {
	if (step < 0 || step > trip.answers.length)
		throw new TripError(`No Decision ${step} to go back to`);
	return answerOnlyGate(region, {
		...trip,
		answers: trip.answers.slice(0, step),
		later: [...trip.answers.slice(step), ...trip.later]
	});
}

export type Replay = { trip: Trip; stoppedAt?: { step: number; answer: string } };

/**
 * Replay the waiting answers after going back, matched by Stay and Way: each Decision takes the first
 * waiting answer that fits it, and drops the ones before it. It stops at a Decision that no waiting
 * answer fits.
 */
export function replay(region: Region, trip: Trip): Replay {
	let current = trip;
	while (current.later.length > 0) {
		const fits = accepted(region, current);
		const at = current.later.findIndex((key) => fits.includes(key));
		if (at < 0) return stopped(current);
		current = take(current, at);
	}
	return { trip: current };
}

const stopped = (trip: Trip): Replay => ({
	trip,
	stoppedAt: { step: trip.answers.length, answer: trip.later[0] }
});

/** Give the waiting answer `at` and drop the ones before it. */
const take = (trip: Trip, at: number): Trip => ({
	...trip,
	answers: [...trip.answers, trip.later[at]],
	later: trip.later.slice(at + 1)
});

/**
 * Read a trip that was kept somewhere: what this Region no longer has is dropped, and the answers
 * stop at the first one that can no longer follow; the rest waits in `later`. The Visitor gave these
 * answers, so one that a later change (a Removed Place, say) took out of the offer still stands.
 */
function restore(region: Region, kept: Trip): Replay {
	const places = new Map(region.places.map((place) => [place.id, place]));
	const known = <T>(byPlace: Record<string, T>, keep = (id: string) => places.has(id)) =>
		Object.fromEntries(Object.entries(byPlace).filter(([id]) => keep(id)));
	let current: Trip = {
		...kept,
		configuration: {
			...kept.configuration,
			famous: known(kept.configuration.famous, (id) => !!places.get(id)?.famous)
		},
		ratings: known(kept.ratings),
		removed: kept.removed.filter((id) => places.has(id)),
		skipped: known(kept.skipped),
		answers: [],
		later: kept.answers
	};
	while (current.later.length > 0 && follows(region, current, current.later[0]))
		current = take(current, 0);
	const result = current.later.length > 0 ? stopped(current) : { trip: current };
	const trip = { ...current, later: [...current.later, ...kept.later] };
	return { ...result, trip: answerOnlyGate(region, trip) };
}

/**
 * The Saved trip an app stored for this Region. Undefined when it is not one, or is for another
 * Region.
 */
export function restoreTrip(region: Region, stored: unknown): Trip | undefined {
	const parsed = storedTripSchema.safeParse(stored);
	return parsed.success && parsed.data.regionId === region.id
		? restore(region, parsed.data).trip
		: undefined;
}

/** Read a Saved trip file. `stoppedAt` names the first answer that no longer fits, if any. */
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
	return restore(region, {
		regionId: data.region,
		configuration: data.configuration,
		ratings: data.ratings,
		answers: [...gates, ...data.choices],
		later: [],
		removed: data.removed,
		skipped: data.skipped
	});
}
