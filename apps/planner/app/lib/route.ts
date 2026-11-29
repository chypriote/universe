import {
	ratingOf,
	type Itinerary,
	type Mode,
	type OptionView,
	type Region,
	type Trip
} from '@universe/planner-engine';

export type LatLng = [number, number];

export type MapLeg = { from: string; to: string; mode: Mode; line: [LatLng, LatLng] };
export type NightStop = { place: string; point: LatLng; days: number[] };
export type MapPlace = {
	id: string;
	point: LatLng;
	color: string;
	/** On the route, or a Place the Visitor rated 3 or more that the route misses. */
	kind: 'seen' | 'missed';
};

export const NO_AREA_COLOR = '#666666';
/** A Place counts as rated for the map at this value or above, own or Suggested. */
export const MISSED_FROM = 3;

function pointOf(region: Region, id: string): LatLng {
	const place = region.places.find((p) => p.id === id);
	if (!place) throw new Error(`Unknown place "${id}"`);
	return [place.lat, place.lng];
}

/** What the map draws for an Itinerary: its Transfers in order, night stops, and Places by colour. */
export function routeOf(region: Region, itinerary: Itinerary, trip: Trip) {
	const legs: MapLeg[] = itinerary.days.flatMap((day) =>
		day.items.flatMap((item) =>
			item.kind === 'transfer'
				? [
						{
							from: item.from,
							to: item.to,
							mode: item.mode,
							line: [pointOf(region, item.from), pointOf(region, item.to)] as [LatLng, LatLng]
						}
					]
				: []
		)
	);
	const nights = new Map<string, NightStop>();
	for (const day of itinerary.days) {
		const stop = nights.get(day.sleeps) ?? {
			place: day.sleeps,
			point: pointOf(region, day.sleeps),
			days: []
		};
		stop.days.push(day.number);
		nights.set(day.sleeps, stop);
	}
	const seen = new Set(itinerary.places);
	const colorOf = (area?: string) =>
		region.areas.find((a) => a.id === area)?.color ?? NO_AREA_COLOR;
	const places: MapPlace[] = [];
	for (const place of region.places) {
		const color = colorOf(place.area);
		const point: LatLng = [place.lat, place.lng];
		if (seen.has(place.id)) places.push({ id: place.id, point, color, kind: 'seen' });
		else if (!place.city && (ratingOf(region, trip, place.id).value ?? 0) >= MISSED_FROM)
			places.push({ id: place.id, point, color, kind: 'missed' });
	}
	return { legs, nights: [...nights.values()], places };
}

/** What the map draws for an Option: the line of a Way, and the Places a Way or a Stay visits. */
export function optionShape(
	region: Region,
	option: OptionView
): { line: LatLng[]; places: string[] } {
	if (option.kind === 'stay') {
		const stay = region.tree.stays.find((s) => s.key === option.key);
		return { line: [], places: [option.hub, ...(stay?.places ?? [])] };
	}
	if (option.kind !== 'way') return { line: [], places: [] };
	const way = region.tree.ways.find((w) => w.key === option.key);
	const stops = [option.from, ...(way?.places ?? []), option.to].filter(
		(id, at, all) => id !== all[at - 1]
	);
	return { line: stops.map((id) => pointOf(region, id)), places: stops };
}

/** The direction of a leg in degrees clockwise from north, to turn its arrow. */
export function bearing([from, to]: [LatLng, LatLng]): number {
	const rad = Math.PI / 180;
	const dLng = (to[1] - from[1]) * rad;
	const y = Math.sin(dLng) * Math.cos(to[0] * rad);
	const x =
		Math.cos(from[0] * rad) * Math.sin(to[0] * rad) -
		Math.sin(from[0] * rad) * Math.cos(to[0] * rad) * Math.cos(dLng);
	return (Math.atan2(y, x) / rad + 360) % 360;
}

/** Day numbers at a night stop as text: "1-3, 5". */
export function daysText(days: number[]): string {
	const parts: string[] = [];
	for (let i = 0; i < days.length;) {
		let j = i;
		while (days[j + 1] === days[j] + 1) j++;
		parts.push(j > i + 0 ? `${days[i]}-${days[j]}` : String(days[i]));
		i = j + 1;
	}
	return parts.join(', ');
}

export const LEG_STYLE: Record<Mode, { dashArray?: string; weight: number }> = {
	car: { weight: 4 },
	train: { dashArray: '10 6', weight: 4 },
	plane: { dashArray: '2 8', weight: 2 }
};
