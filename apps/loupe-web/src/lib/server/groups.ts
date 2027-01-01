import { hammingDistance } from './phash';

/**
 * Two neighbouring shots (in capture time order) join one Group when their pHashes differ by
 * at most this many bits. 10 of 64, the usual near-duplicate cut for a 64-bit pHash. The Owner
 * kept this value on 2026-12-12; it is not tuned on real Batches yet.
 */
export const GROUP_THRESHOLD = 10;

/** The Owner's hand links, per Photo id: `join` joins it to the next shot, `split` cuts it off. */
export type Links = Record<string, 'join' | 'split'>;

export interface GroupedPhoto {
	id: string;
	hash: string;
}

export interface GroupMembership {
	/** 1-based number of the Group in the Batch, or null when the Photo is in no Group */
	group: number | null;
	/** 1-based place of the Photo in its Group */
	place: number;
	size: number;
}

/** Names a Group by its Photos, so what is kept under it (Suggestions) goes stale when the Group changes. */
export function groupKey(ids: string[]): string {
	return ids.join('|');
}

/**
 * Whether shot `i` and shot `i + 1` are in one Group. The Owner's hand link wins over the
 * pHash distance.
 */
function linked(photos: GroupedPhoto[], index: number, links: Links): boolean {
	const choice = links[photos[index].id];
	if (choice) return choice === 'join';
	return hammingDistance(photos[index].hash, photos[index + 1].hash) <= GROUP_THRESHOLD;
}

/** Groups of two or more Photos, numbered in Batch order. Photos in no Group get `null`. */
export function formGroups(photos: GroupedPhoto[], links: Links): Map<string, GroupMembership> {
	const result = new Map<string, GroupMembership>();
	let groupNumber = 0;
	let start = 0;
	while (start < photos.length) {
		let end = start;
		while (end < photos.length - 1 && linked(photos, end, links)) end++;
		const size = end - start + 1;
		if (size >= 2) {
			groupNumber++;
			for (let i = start; i <= end; i++) {
				result.set(photos[i].id, { group: groupNumber, place: i - start + 1, size });
			}
		} else {
			result.set(photos[start].id, { group: null, place: 1, size: 1 });
		}
		start = end + 1;
	}
	return result;
}

/**
 * The links to set for a hand change. `join` joins the Photo with the next shot. `split` takes
 * the Photo out of its Group: the link before it and the link after it are both cut.
 */
export function linkChange(photos: GroupedPhoto[], id: string, action: 'join' | 'split'): Links {
	const index = photos.findIndex((photo) => photo.id === id);
	if (index < 0) throw new Error('No such Photo in this Batch.');
	if (action === 'join') {
		if (index >= photos.length - 1) throw new Error('This is the last shot. Nothing to join.');
		return { [id]: 'join' };
	}
	const changes: Links = { [id]: 'split' };
	if (index > 0) changes[photos[index - 1].id] = 'split';
	return changes;
}
