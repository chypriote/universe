import type { DayPlan, Itinerary } from './itinerary';
import { ratingOf } from './rating';
import type { Region } from './schema';
import { HALF_DAY_HOURS } from './time';
import type { Trip } from './trip';

/** What a long Day costs before its Places are taken off. */
export const LONG_DAY_COST = { road: 3, plane: 2 };

/** A Place's Rating in the Score: an Excluded Famous sight counts 0. */
function worth(region: Region, trip: Trip, id: string): number {
	if (trip.configuration.famous[id] === 'excluded') return 0;
	return ratingOf(region, trip, id).value ?? 0;
}

function longTravelCost(region: Region, trip: Trip, day: DayPlan): number {
	const transfers = day.items.flatMap((item) => (item.kind === 'transfer' ? [item] : []));
	if (transfers.reduce((sum, item) => sum + item.hours, 0) <= HALF_DAY_HOURS) return 0;
	const onIt = new Set([...day.places, ...transfers.map((item) => item.to)]);
	const ratings = [...onIt].map((id) => worth(region, trip, id));
	if (ratings.some((r) => r >= 4) || ratings.filter((r) => r >= 3).length >= 2) return 0;
	const base = transfers.some((item) => item.mode !== 'plane')
		? LONG_DAY_COST.road
		: LONG_DAY_COST.plane;
	return Math.max(0, base - onIt.size);
}

/** The Ratings of the Places seen, minus the Long travel cost. Timing never changes it. */
export function scoreOf(region: Region, trip: Trip, itinerary: Itinerary): number {
	const rated = itinerary.places.reduce((sum, id) => sum + worth(region, trip, id), 0);
	return rated - itinerary.days.reduce((sum, day) => sum + longTravelCost(region, trip, day), 0);
}
