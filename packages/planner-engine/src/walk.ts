import { itineraryOf, type Itinerary } from './itinerary';
import { optionViews, type OptionView } from './options';
import { scoreOf } from './score';
import { bestPeriod, flagsOf, type BestPeriod, type Flag } from './timing';
import type { FixKind } from './fixes';
import { accepted, exitGates, laterPlaces, stageOf, stateOf } from './state';
import type { Region } from './schema';
import {
	TRIP_FORMAT,
	TripError,
	gatesKey,
	mustSees,
	mustSeesLeft,
	tripFileSchema,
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
	/** The answers so far, to go back to: `goBack(region, trip, step)`. */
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
		history: trip.answers.map((answer, at) => ({ step: at, answer }))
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

/**
 * Replay the waiting answers after going back, matched by Stay and Way: each Decision takes the first
 * waiting answer that fits it, and drops the ones before it. It stops at a Decision that no waiting
 * answer fits.
 */
export function replay(region: Region, trip: Trip): Replay {
	return replayFrom(region, trip, true);
}

function replayFrom(region: Region, trip: Trip, match: boolean): Replay {
	let current = trip;
	while (current.later.length > 0) {
		const fits = accepted(region, current);
		const at = match
			? current.later.findIndex((key) => fits.includes(key))
			: fits.includes(current.later[0])
				? 0
				: -1;
		if (at < 0)
			return {
				trip: current,
				stoppedAt: { step: current.answers.length, answer: current.later[0] }
			};
		current = {
			...current,
			answers: [...current.answers, current.later[at]],
			later: current.later.slice(at + 1)
		};
	}
	return { trip: current };
}

/**
 * Read a Saved trip file and replay its answers in order. It stops at the first answer that no
 * longer fits (an older Region, say); the rest stay in `later`.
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
	// A Famous sight the Region no longer has is dropped, so that the Configuration stays valid.
	const famous = Object.fromEntries(
		Object.entries(data.configuration.famous).filter(([id]) =>
			region.places.some((place) => place.id === id && place.famous)
		)
	);
	return replayFrom(
		region,
		{
			regionId: data.region,
			configuration: { ...data.configuration, famous },
			ratings: data.ratings,
			answers: [],
			later: [...gates, ...data.choices],
			removed: data.removed,
			skipped: data.skipped
		},
		false
	);
}
