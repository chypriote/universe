import { itineraryOf, daysOf, type Itinerary } from './itinerary';
import { completeTrip, push } from './options';
import { ratingOf } from './rating';
import type { Region } from './schema';
import { FINISH, accepted, offered, stageOf } from './state';
import { indexOf } from './tree';
import { TripError, mustSeesLeft, type Trip } from './trip';

export type FixKind = 'add' | 'avoid' | 'shorter' | 'longer' | 'remove';

export type Fix = {
	kind: FixKind;
	/** The Place a Fix adds or removes. */
	place?: string;
	/** `avoid`: the Removed Places on the route now, which the new route does not pass. */
	avoids?: string[];
	/** What the Saved trip holds after the Fix. */
	answers: string[];
	removed: string[];
	/** Answers the planner chose to finish the route. */
	picked: string[];
	/** Days the Fix adds (more than 0) or frees (less than 0). */
	days: number;
	gained: string[];
	lost: string[];
	/** Decisions that now have another answer. */
	changed: number;
	/** Rating points gained, or lost for `shorter` and `remove`. */
	points: number;
	/** Must-sees the Itinerary had and the Fix leaves out. */
	skipsMustSee: string[];
	/** `add` with a Trip length: it fits in the Days left. */
	fits?: boolean;
	before: Itinerary;
	after: Itinerary;
};

const MAX_AVOID = 4;
const MAX_LENGTH = 3;

type Candidate = { answers: string[]; picked: string[]; removed: string[] };

/** Apply `answers` as far as they fit, then let the planner finish the route. */
function rebuild(
	region: Region,
	base: Trip,
	prefix: string[],
	tail: string[],
	target?: string
): Candidate | undefined {
	let trip: Trip = { ...base, answers: [], later: [] };
	for (const key of prefix) {
		if (!accepted(region, trip).includes(key)) return undefined;
		trip = push(trip, key);
	}
	for (const key of tail) if (accepted(region, trip).includes(key)) trip = push(trip, key);
	const done = completeTrip(region, trip, target);
	if (!done) return undefined;
	return {
		answers: done.answers,
		picked: done.answers.slice(trip.answers.length),
		removed: base.removed
	};
}

function worth(region: Region, trip: Trip, places: string[]): number {
	return places.reduce((sum, id) => sum + (ratingOf(region, trip, id).value ?? 0), 0);
}

function describe(
	region: Region,
	trip: Trip,
	before: Itinerary,
	kind: FixKind,
	candidate: Candidate,
	place?: string
): Fix {
	const next: Trip = { ...trip, answers: candidate.answers, later: [], removed: candidate.removed };
	const after = itineraryOf(region, next);
	const gained = after.places.filter((id) => !before.places.includes(id));
	const lost = before.places.filter((id) => !after.places.includes(id));
	const points =
		kind === 'shorter' || kind === 'remove'
			? worth(region, trip, lost)
			: worth(region, trip, gained);
	const must = (id: string) => trip.configuration.famous[id] === 'must';
	return {
		kind,
		place,
		skipsMustSee: lost.filter(must),
		answers: candidate.answers,
		removed: candidate.removed,
		picked: candidate.picked,
		days: daysOf(after.halfDays - before.halfDays),
		gained,
		lost,
		changed: candidate.answers.filter((key) => !trip.answers.includes(key) && key !== FINISH)
			.length,
		points,
		before,
		after
	};
}

/**
 * Other answers to the Decision at `step`, with the later answers kept where they fit. With a
 * `target`, the planner finishes each route through the Place.
 */
function alternatives(region: Region, trip: Trip, step: number, target?: string): Candidate[] {
	const prefix = trip.answers.slice(0, step);
	const at: Trip = { ...trip, answers: prefix, later: [] };
	return offered(region, at)
		.filter((key) => key !== trip.answers[step])
		.flatMap(
			(key) => rebuild(region, trip, [...prefix, key], trip.answers.slice(step + 1), target) ?? []
		);
}

/** Those of `places` that the answers go to, seen there or only passed. */
function touched(region: Region, answers: string[], places: string[]): string[] {
	const index = indexOf(region);
	const used = new Set(
		answers.flatMap((key) => {
			const stay = index.stays.get(key);
			const way = index.ways.get(key);
			return stay ? [stay.hub, ...stay.places] : way ? [way.from, ...way.places, way.to] : [];
		})
	);
	return places.filter((id) => used.has(id));
}

const same = (a: Candidate, b: string[]) => a.answers.join() === b.join();

/**
 * Changes to a finished Itinerary: add a missed rated Place, another route without a Removed Place,
 * or a shorter or longer Stay (or one Removed Place) to fit the Trip length.
 */
export function fixes(region: Region, trip: Trip): Fix[] {
	if (stageOf(region, trip) !== 'done') return [];
	const before = itineraryOf(region, trip);
	const index = indexOf(region);
	const length = trip.configuration.tripLength;
	const out: Fix[] = [];
	const make = (kind: FixKind, candidate: Candidate, place?: string) =>
		describe(region, trip, before, kind, candidate, place);

	// Add a missed Must-see, then a rated Place: change the latest Decision that can bring it.
	const missing = (id: string) => !before.places.includes(id) && !trip.removed.includes(id);
	const musts = mustSeesLeft(trip, before.places);
	const rated = Object.entries(trip.ratings)
		.filter(([id, rating]) => rating >= 3 && missing(id) && !musts.includes(id))
		.sort((a, b) => b[1] - a[1])
		.map(([id]) => id);
	const wanted = [...musts, ...rated];
	for (const place of wanted) {
		for (let step = trip.answers.length - 1; step >= 1; step--) {
			const best = alternatives(region, trip, step, place)
				.filter((c) =>
					itineraryOf(region, { ...trip, answers: c.answers, later: [] }).places.includes(place)
				)
				.map((c) => make('add', c, place))
				.sort((a, b) => a.days - b.days)[0];
			if (!best) continue;
			if (length) best.fits = best.days <= length.max - daysOf(before.halfDays);
			out.push(best);
			break;
		}
	}

	// Another route without a Removed Place, the smallest change first.
	const avoids = touched(region, trip.answers, trip.removed);
	if (avoids.length > 0) {
		const seen = new Set<string>();
		const routes = Array.from({ length: Math.max(trip.answers.length - 1, 0) }, (_, n) => n + 1)
			.flatMap((step) => alternatives(region, trip, step))
			.filter(
				(c) => touched(region, c.answers, trip.removed).length === 0 && !same(c, trip.answers)
			)
			.filter((c) => !seen.has(c.answers.join()) && !!seen.add(c.answers.join()))
			.map((c) => ({ ...make('avoid', c), avoids }))
			.sort((a, b) => a.changed - b.changed || Math.abs(a.days) - Math.abs(b.days));
		out.push(...routes.slice(0, MAX_AVOID));
	}

	// Trip length: a shorter Stay or one Removed Place when over the most; a longer Stay when under the fewest.
	const days = daysOf(before.halfDays);
	const stays = trip.answers.flatMap((key, step) => (index.stays.has(key) ? [{ key, step }] : []));
	const swaps = (wantShorter: boolean) =>
		stays.flatMap(({ key, step }) =>
			alternatives(region, trip, step)
				.filter((c) => {
					const now = index.stays.get(key)!;
					const picked = index.stays.get(c.answers[step]);
					return (
						!!picked && (wantShorter ? picked.nights < now.nights : picked.nights > now.nights)
					);
				})
				.map((c) => make(wantShorter ? 'shorter' : 'longer', c))
		);
	if (length && days > length.max) {
		const sights = before.places.filter((id) => !index.place(id).city);
		const removals = sights.map((place) =>
			make(
				'remove',
				{ answers: trip.answers, picked: [], removed: [...trip.removed, place] },
				place
			)
		);
		const perHalfDay = (fix: Fix) => fix.points / Math.max(-fix.days * 2, 1e-9);
		out.push(
			...[...swaps(true), ...removals]
				.filter((fix) => fix.days < 0)
				.sort((a, b) => perHalfDay(a) - perHalfDay(b) || a.days - b.days)
				.slice(0, MAX_LENGTH)
		);
	} else if (length && days < length.min) {
		out.push(
			...swaps(false)
				.filter((fix) => fix.days > 0 && days + fix.days <= length.max)
				.sort((a, b) => b.points - a.points || a.days - b.days)
				.slice(0, MAX_LENGTH)
		);
	}
	return out;
}

/**
 * The Saved trip after a Fix. Ratings and Configuration stay; the answers must still fit. A Must-see
 * the Fix leaves out is recorded with the kind of the Fix.
 */
export function applyFix(region: Region, trip: Trip, fix: Fix): Trip {
	const skipped = { ...trip.skipped };
	for (const place of fix.skipsMustSee) skipped[place] = fix.kind;
	for (const place of fix.after.places) delete skipped[place];
	let next: Trip = { ...trip, answers: [], later: [], removed: fix.removed, skipped };
	for (const key of fix.answers) {
		if (!accepted(region, next).includes(key))
			throw new TripError('This Fix no longer fits the Saved trip');
		next = push(next, key);
	}
	return next;
}
