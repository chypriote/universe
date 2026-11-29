import type { Decision, Place, Region, Stay, Way } from './schema';

export type Index = {
	place(id: string): Place;
	stays: Map<string, Stay>;
	ways: Map<string, Way>;
	decision(kind: 'stay' | 'way', hub: string): Decision | undefined;
	/** The Hubs a route can reach from a Hub through the Ways, itself included. */
	reach(hub: string): Set<string>;
};

const cache = new WeakMap<Region, Index>();

export function indexOf(region: Region): Index {
	const known = cache.get(region);
	if (known) return known;
	const places = new Map(region.places.map((place) => [place.id, place]));
	const reaches = new Map<string, Set<string>>();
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
		reach(hub) {
			const known = reaches.get(hub);
			if (known) return known;
			const found = new Set([hub]);
			for (const next of found) {
				for (const way of region.tree.ways) if (way.from === next) found.add(way.to);
			}
			reaches.set(hub, found);
			return found;
		}
	};
	cache.set(region, index);
	return index;
}
