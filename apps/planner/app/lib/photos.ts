import type { Edits } from './merge';

export type Photo = NonNullable<Edits['photos']>[string][number];

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp'
};

export type PhotoChange =
	| { kind: 'add'; photo: Photo }
	| { kind: 'replace'; index: number; photo: Photo }
	| { kind: 'remove'; index: number }
	| { kind: 'move'; index: number; to: number }
	| { kind: 'credit'; index: number; credit: string };

/**
 * A Place's photos after one change. The first photo is the cover. `dropped` is the photo whose
 * file is no longer used. An empty list brings the repo photos back.
 */
export function applyPhotoChange(
	photos: Photo[],
	change: PhotoChange
): { photos: Photo[]; dropped?: Photo } {
	const next = [...photos];
	if (change.kind === 'add') return { photos: [...next, change.photo] };
	const at = change.index;
	if (!next[at]) throw new Error('No such photo');
	if (change.kind === 'replace') {
		const [old] = next.splice(at, 1, change.photo);
		return { photos: next, dropped: old };
	}
	if (change.kind === 'remove') {
		const [old] = next.splice(at, 1);
		return { photos: next, dropped: old };
	}
	if (change.kind === 'credit') {
		next[at] = { ...next[at], credit: change.credit };
		return { photos: next };
	}
	if (change.to < 0 || change.to >= next.length) throw new Error('No such place in the list');
	const [moved] = next.splice(at, 1);
	next.splice(change.to, 0, moved);
	return { photos: next };
}

/** The file of an uploaded photo in R2, or undefined for a photo from the repo. */
export const photoKey = (photo: Photo, regionId: string) =>
	photo.url.startsWith(`/photos/${regionId}/`) ? photo.url.slice(1) : undefined;

export const newPhotoKey = (regionId: string, placeId: string, type: string) =>
	`photos/${regionId}/${placeId}/${crypto.randomUUID()}.${PHOTO_TYPES[type]}`;
