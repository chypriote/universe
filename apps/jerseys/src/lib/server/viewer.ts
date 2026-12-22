import type { CollectionJersey } from './catalog/types';

/** Only the Owner gets how a Jersey was acquired: purchase or gift, Store, price, giver. Visitors get the date. */
export function forViewer(jerseys: CollectionJersey[], isOwner: boolean): CollectionJersey[] {
	if (isOwner) return jerseys;
	return jerseys.map((j) => ({
		...j,
		acquisition: {
			kind: 'hidden',
			date: j.acquisition.kind === 'purchase' ? j.acquisition.bought : j.acquisition.date
		}
	}));
}
