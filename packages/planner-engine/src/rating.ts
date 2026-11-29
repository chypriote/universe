import type { Region, Research } from './schema';
import type { Trip } from './trip';

const cache = new WeakMap<Research, Map<string, number | undefined>>();

function baseRatings(research: Research): Map<string, number | undefined> {
	const known = cache.get(research);
	if (known) return known;
	const counts = new Map<string, number>();
	for (const guide of research.guides) {
		for (const id of new Set(guide.days.flatMap((day) => day.places)))
			counts.set(id, (counts.get(id) ?? 0) + 1);
	}
	const cities = new Set(research.places.filter((place) => place.city).map((place) => place.id));
	const most = Math.max(0, ...[...counts].filter(([id]) => !cities.has(id)).map(([, n]) => n));
	const ratings = new Map<string, number | undefined>();
	for (const place of research.places) {
		if (place.rating !== undefined) ratings.set(place.id, place.rating);
		else if (place.city) ratings.set(place.id, undefined);
		else
			ratings.set(
				place.id,
				most === 0 ? 1 : Math.round(1 + (3 * (counts.get(place.id) ?? 0)) / most)
			);
	}
	cache.set(research, ratings);
	return ratings;
}

/**
 * The Rating a Place has before any Configuration raise: its own value if set, otherwise
 * 1 + 3 x (guides listing it / the most guides a Place that is not a City has), rounded. A City has
 * none unless set.
 */
export function baseRating(research: Research, placeId: string): number | undefined {
	return baseRatings(research).get(placeId);
}

export type Rated = { value: number | undefined; suggested: boolean };

/**
 * A Place's Rating for this Visitor. Their own Rating wins. Otherwise the Suggested rating: the
 * base value, plus 1 for a Famous sight on a first time and 1 for a picked Interest, 4 at most.
 */
export function ratingOf(region: Region, trip: Trip, placeId: string): Rated {
	const own = trip.ratings[placeId];
	if (own !== undefined) return { value: own, suggested: false };
	const base = baseRating(region, placeId);
	if (base === undefined) return { value: undefined, suggested: true };
	const place = region.places.find((p) => p.id === placeId)!;
	const { firstTime, interests } = trip.configuration;
	let value = base;
	if (firstTime && place.famous) value += 1;
	if (place.interests.some((interest) => interests.includes(interest))) value += 1;
	return { value: Math.min(4, value), suggested: true };
}
