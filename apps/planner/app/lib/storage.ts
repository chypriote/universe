import {
	restoreTrip,
	startTrip,
	type Configuration,
	type Region,
	type Trip
} from '@universe/planner-engine';
import type { Lang } from './texts';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The answers asked once and reused for every Region (the Famous sights belong to a Region). */
export type General = Pick<Configuration, 'firstTime' | 'interests' | 'tripLength' | 'startDate'>;

const tripKey = (regionId: string) => `planner.trip.${regionId}`;

function read<T>(store: Store | undefined, key: string): T | undefined {
	try {
		const text = store?.getItem(key);
		return text ? (JSON.parse(text) as T) : undefined;
	} catch {
		return undefined;
	}
}

function write(store: Store | undefined, key: string, value: unknown) {
	try {
		store?.setItem(key, JSON.stringify(value));
	} catch {
		// Storage can be full or blocked; the page still works without it.
	}
}

/** The Saved trip of a Region, or a new one that starts from the general answers. */
export function loadTrip(store: Store | undefined, region: Region): Trip {
	return (
		restoreTrip(region, read<unknown>(store, tripKey(region.id))) ??
		startTrip(region, read<General>(store, 'planner.general'))
	);
}

export function saveTrip(store: Store | undefined, trip: Trip) {
	write(store, tripKey(trip.regionId), trip);
	const { firstTime, interests, tripLength, startDate } = trip.configuration;
	write(store, 'planner.general', {
		firstTime,
		interests,
		tripLength,
		startDate
	} satisfies General);
}

export const loadLang = (store: Store | undefined): Lang =>
	read<Lang>(store, 'planner.lang') === 'local' ? 'local' : 'en';

export const saveLang = (store: Store | undefined, lang: Lang) =>
	write(store, 'planner.lang', lang);
