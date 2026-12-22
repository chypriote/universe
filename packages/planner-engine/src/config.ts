import type { Region } from './schema';
import { TripError, isDate, mustSees, type Configuration, type Trip } from './trip';

/** Change the Configuration. Ratings, answers and Removed Places stay. */
export function configure(region: Region, trip: Trip, change: Partial<Configuration>): Trip {
	const next: Configuration = { ...trip.configuration, ...change };
	if (next.startDate !== undefined && !isDate(next.startDate))
		throw new TripError('A start date is a real date, YYYY-MM-DD');
	if (next.tripLength && next.tripLength.min < 0)
		throw new TripError('The fewest Days cannot be less than 0');
	if (next.tripLength && next.tripLength.min > next.tripLength.max)
		throw new TripError('The fewest Days cannot be more than the most Days');
	for (const id of Object.keys(next.famous)) {
		if (!region.places.some((place) => place.id === id && place.famous))
			throw new TripError(`"${id}" is not a Famous sight of this Region`);
	}
	return { ...trip, configuration: next };
}

/** Rate a Place from 1 to 4, or pass `undefined` to go back to the Suggested rating. */
export function rate(
	region: Region,
	trip: Trip,
	placeId: string,
	rating: number | undefined
): Trip {
	if (!region.places.some((place) => place.id === placeId))
		throw new TripError(`Unknown place "${placeId}"`);
	const ratings = { ...trip.ratings };
	if (rating === undefined) delete ratings[placeId];
	else if (Number.isInteger(rating) && rating >= 1 && rating <= 4) ratings[placeId] = rating;
	else throw new TripError('A Rating is 1, 2, 3 or 4');
	return { ...trip, ratings };
}

/**
 * Take a Place out of the Itinerary. Its visit leaves the count of Days; a Stay also frees its Day
 * trip. A Must-see is recorded as skipped by `remove`.
 */
export function remove(region: Region, trip: Trip, placeId: string): Trip {
	if (!region.places.some((place) => place.id === placeId))
		throw new TripError(`Unknown place "${placeId}"`);
	if (trip.removed.includes(placeId)) return trip;
	const skipped = mustSees(trip).includes(placeId)
		? { ...trip.skipped, [placeId]: 'remove' as const }
		: trip.skipped;
	return { ...trip, removed: [...trip.removed, placeId], skipped };
}

/** Put a Removed Place back. A Must-see is no longer recorded as skipped. */
export function putBack(_region: Region, trip: Trip, placeId: string): Trip {
	if (!trip.removed.includes(placeId)) return trip;
	const skipped = Object.fromEntries(
		Object.entries(trip.skipped).filter(([place]) => place !== placeId)
	);
	return { ...trip, removed: trip.removed.filter((id) => id !== placeId), skipped };
}
