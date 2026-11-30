import { guideNights } from './guides';
import type { Decision, Place, Region, Stay, Way } from './schema';

export type Index = {
	place(id: string): Place;
	stays: Map<string, Stay>;
	ways: Map<string, Way>;
	decision(kind: 'stay' | 'way', hub: string): Decision | undefined;
	/** The Places a Way visits. A Hub on the way is passed with no visit: a Stay visits it. */
	visits(way: Way): string[];
	/** The Ways that end at a Hub. */
	waysInto: Map<string, Way[]>;
	/** Where a Visitor on a Way can sleep: the Hubs, and each Place where a Route guide sleeps. */
	nightStops: Set<string>;
};

const cache = new WeakMap<Region, Index>();

export function indexOf(region: Region): Index {
	const known = cache.get(region);
	if (known) return known;
	const places = new Map(region.places.map((place) => [place.id, place]));
	const waysInto = new Map<string, Way[]>();
	for (const way of region.tree.ways) waysInto.set(way.to, [...(waysInto.get(way.to) ?? []), way]);
	const decisions = new Map(region.tree.decisions.map((d) => [`${d.kind} ${d.hub}`, d]));
	const hubs = new Set(region.tree.hubs);
	const index: Index = {
		place(id) {
			const place = places.get(id);
			if (!place) throw new Error(`Unknown place "${id}"`);
			return place;
		},
		stays: new Map(region.tree.stays.map((stay) => [stay.key, stay])),
		ways: new Map(region.tree.ways.map((way) => [way.key, way])),
		decision(kind, hub) {
			return decisions.get(`${kind} ${hub}`);
		},
		visits: (way) => way.places.filter((place) => !hubs.has(place)),
		waysInto,
		nightStops: new Set([
			...region.tree.hubs,
			...region.guides.flatMap((guide) => guideNights(region.places, guide))
		])
	};
	cache.set(region, index);
	return index;
}
