import type { Decision, Place, Region, Stay, Way } from './schema';

export type Index = {
	place(id: string): Place;
	stays: Map<string, Stay>;
	ways: Map<string, Way>;
	decision(kind: 'stay' | 'way', hub: string): Decision | undefined;
	/** The Ways that end at a Hub. */
	waysInto: Map<string, Way[]>;
};

const cache = new WeakMap<Region, Index>();

export function indexOf(region: Region): Index {
	const known = cache.get(region);
	if (known) return known;
	const places = new Map(region.places.map((place) => [place.id, place]));
	const waysInto = new Map<string, Way[]>();
	for (const way of region.tree.ways) waysInto.set(way.to, [...(waysInto.get(way.to) ?? []), way]);
	const index: Index = {
		place(id) {
			const place = places.get(id);
			if (!place) throw new Error(`Unknown place "${id}"`);
			return place;
		},
		stays: new Map(region.tree.stays.map((stay) => [stay.key, stay])),
		ways: new Map(region.tree.ways.map((way) => [way.key, way])),
		decision(kind, hub) {
			return region.tree.decisions.find((d) => d.kind === kind && d.hub === hub);
		},
		waysInto
	};
	cache.set(region, index);
	return index;
}
