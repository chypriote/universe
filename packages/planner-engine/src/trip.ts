import { z } from 'zod';
import type { FixKind } from './fixes';
import { INTERESTS } from './schema';

export const TRIP_FORMAT = 1;

export type Famous = 'must' | 'open' | 'excluded';

export type Configuration = {
	firstTime?: boolean;
	interests: (typeof INTERESTS)[number][];
	tripLength?: { min: number; max: number };
	startDate?: string;
	famous: Record<string, Famous>;
};

/**
 * Everything a Visitor keeps, and the engine's only state. `answers` are the Decisions answered so
 * far (the first is the Gates, see `gatesKey`); `later` holds answers waiting to be replayed after
 * going back.
 */
export type Trip = {
	regionId: string;
	configuration: Configuration;
	ratings: Record<string, number>;
	answers: string[];
	later: string[];
	removed: string[];
	/** Must-sees a Fix left out, with the kind of that Fix; `remove` also when the Visitor removed it by hand. */
	skipped: Record<string, FixKind>;
};

/** The Famous sights the Visitor answered "yes" to. */
export function mustSees(trip: Trip): string[] {
	return Object.entries(trip.configuration.famous)
		.filter(([, kind]) => kind === 'must')
		.map(([place]) => place);
}

/** The Must-sees the planner still looks for: not in `seen`, and not Removed by the Visitor. */
export function mustSeesLeft(trip: Trip, seen: Iterable<string>): string[] {
	const done = new Set([...seen, ...trip.removed]);
	return mustSees(trip).filter((place) => !done.has(place));
}

const GATES_SEPARATOR = '>';

/** The answer that picks the arrival and the exit Gate. */
export function gatesKey(arrival: string, exit: string): string {
	return `${arrival}${GATES_SEPARATOR}${exit}`;
}

/** The Gates in an answer of `gatesKey`; undefined for any other answer. */
export function gatesOf(answer: string | undefined): { arrival: string; exit: string } | undefined {
	const [arrival, exit] = answer?.split(GATES_SEPARATOR) ?? [];
	return arrival && exit ? { arrival, exit } : undefined;
}

export function newTrip(regionId: string): Trip {
	return {
		regionId,
		configuration: { interests: [], famous: {} },
		ratings: {},
		answers: [],
		later: [],
		removed: [],
		skipped: {}
	};
}

export class TripError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'TripError';
	}
}

const id = z.string().min(1);

/** Whether a YYYY-MM-DD text is a date of the calendar. */
export function isDate(text: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
	const time = Date.parse(`${text}T00:00:00Z`);
	return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text;
}

const kept = {
	configuration: z
		.object({
			firstTime: z.boolean().optional(),
			interests: z.array(z.enum(INTERESTS)).default([]),
			tripLength: z
				.object({ min: z.number().min(0), max: z.number().min(0) })
				.refine((length) => length.min <= length.max)
				.optional(),
			startDate: z.string().refine(isDate).optional(),
			famous: z.record(id, z.enum(['must', 'open', 'excluded'])).default({})
		})
		.default({ interests: [], famous: {} }),
	ratings: z.record(id, z.number().int().min(1).max(4)).default({}),
	removed: z.array(id).default([]),
	skipped: z.record(id, z.enum(['add', 'avoid', 'shorter', 'longer', 'remove'])).default({})
};

export const tripFileSchema = z.object({
	format: z.number().int(),
	region: id,
	...kept,
	arrival: id.optional(),
	exit: id.optional(),
	choices: z.array(id).default([])
});

/** A `Trip` as an app stored it. */
export const storedTripSchema = z.object({
	regionId: id,
	...kept,
	answers: z.array(id),
	later: z.array(id).default([])
});

/** The Saved trip as a versioned file, as it is now: answers waiting to be replayed are left out. */
export function serialize(trip: Trip): string {
	const [gates, ...choices] = trip.answers;
	return JSON.stringify({
		format: TRIP_FORMAT,
		region: trip.regionId,
		configuration: trip.configuration,
		ratings: trip.ratings,
		...gatesOf(gates),
		choices,
		removed: trip.removed,
		skipped: trip.skipped
	});
}
