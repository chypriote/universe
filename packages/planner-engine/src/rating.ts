import type { Research } from './schema';

/**
 * The Rating a Place has before any Configuration raise: its own value if set, otherwise
 * 1 + 3 x (guides listing it / the most guides any Place has), rounded. A City has none unless set.
 */
export function baseRating(research: Research, placeId: string): number | undefined {
	const place = research.places.find((p) => p.id === placeId);
	if (!place) return undefined;
	if (place.rating !== undefined) return place.rating;
	if (place.city) return undefined;
	const counts = new Map<string, number>();
	for (const guide of research.guides) {
		const listed = new Set(guide.days.flatMap((day) => day.places));
		for (const id of listed) counts.set(id, (counts.get(id) ?? 0) + 1);
	}
	const most = Math.max(0, ...counts.values());
	if (most === 0) return 1;
	return Math.round(1 + (3 * (counts.get(placeId) ?? 0)) / most);
}
