import type { Itinerary, Region } from '@universe/planner-engine';
import { pick, type Lang } from './texts';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const KIND = { best: 'Best time', degraded: 'Degraded', closed: 'Closed' } as const;

/** The Places by Area. A Place on the route comes first, in route order, then the others in file order. */
export function placesByArea(region: Region, itinerary: Itinerary) {
	const order = new Map(itinerary.places.map((id, index) => [id, index]));
	const rank = (id: string) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
	const sorted = region.places
		.map((place, index) => ({ place, index }))
		.sort((a, b) => rank(a.place.id) - rank(b.place.id) || a.index - b.index)
		.map(({ place }) => place);
	const groups = new Map<string, typeof sorted>();
	for (const place of sorted) {
		const key = place.area ?? '';
		groups.set(key, [...(groups.get(key) ?? []), place]);
	}
	return [...groups].map(([area, places]) => ({ area, places }));
}

/** Best time, Degraded and Closed dates of a Place as plain lines. */
export function timingText(region: Region, placeId: string, lang: Lang): string[] {
	return (region.timing[placeId] ?? []).map((rule) => {
		const when = rule.weekdays
			? `on ${rule.weekdays.map((day) => WEEKDAYS[day]).join(', ')}`
			: `from ${rule.range!.from} to ${rule.range!.to}`;
		const note = rule.text ? ` ${pick(rule.text, lang)}` : '';
		return `${KIND[rule.kind]} ${when}.${note}`;
	});
}

/** The first photo of the first of these Places that has one. */
export function coverOf(region: Region, placeIds: string[]) {
	for (const id of placeIds) {
		const photo = region.places.find((place) => place.id === id)?.photos[0];
		if (photo) return photo;
	}
	return undefined;
}
