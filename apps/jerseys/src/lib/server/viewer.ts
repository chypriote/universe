import type { CollectionJersey } from './catalog/types';

/** Only the Owner gets a Purchase's Store and price. Visitors get the rest. */
export function forViewer(jerseys: CollectionJersey[], isOwner: boolean): CollectionJersey[] {
	if (isOwner) return jerseys;
	return jerseys.map((j) =>
		j.acquisition.kind === 'purchase'
			? { ...j, acquisition: { ...j.acquisition, store: null, priceCents: null } }
			: j
	);
}
