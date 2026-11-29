import type { Region } from './schema';
import { TripError, type Configuration, type Trip } from './trip';

/** Change the Configuration. Ratings, answers and Removed Places stay. */
export function configure(region: Region, trip: Trip, change: Partial<Configuration>): Trip {
	const next: Configuration = { ...trip.configuration, ...change };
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
