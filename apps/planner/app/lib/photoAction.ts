import { writeEdits } from './edits';
import {
	MAX_PHOTO_BYTES,
	PHOTO_TYPES,
	applyPhotoChange,
	newPhotoKey,
	photoKey,
	type Photo,
	type PhotoChange
} from './photos';
import { loadRegion, readEdits } from './regions';

type Files = Pick<R2Bucket, 'get' | 'put' | 'delete'>;

async function upload(files: Files, regionId: string, placeId: string, file: unknown) {
	if (!(file instanceof File) || file.size === 0) throw new Error('Choose a photo file');
	if (!PHOTO_TYPES[file.type]) throw new Error('A photo must be a JPEG, PNG or WebP file');
	if (file.size > MAX_PHOTO_BYTES) throw new Error('A photo must be 5 MB or less');
	const key = newPhotoKey(regionId, placeId, file.type);
	await files.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
	return `/${key}`;
}

/** Upload, replace, remove, reorder or re-credit a Place photo, then save the Place's list in R2. */
export async function savePhotoChange(files: Files, regionId: string, form: FormData) {
	const get = (name: string) => String(form.get(name) ?? '');
	const placeId = get('id');
	const region = await loadRegion(regionId, files);
	const place = region?.places.find((p) => p.id === placeId);
	if (!region || !place) throw new Error('Unknown Place');
	const index = Number(get('index'));
	const credit = get('credit').trim();
	const intent = get('intent');

	let change: PhotoChange;
	let uploaded: string | undefined;
	if (intent === 'photo-add' || intent === 'photo-replace') {
		if (intent === 'photo-add' && !credit) throw new Error('A photo needs a credit');
		uploaded = await upload(files, regionId, placeId, form.get('file'));
		const kept = intent === 'photo-replace' ? place.photos[index]?.credit : '';
		const photo: Photo = { url: uploaded, credit: credit || kept || '' };
		change = intent === 'photo-add' ? { kind: 'add', photo } : { kind: 'replace', index, photo };
	} else if (intent === 'photo-remove') change = { kind: 'remove', index };
	else if (intent === 'photo-move') change = { kind: 'move', index, to: Number(get('to')) };
	else if (intent === 'photo-credit') {
		if (!credit) throw new Error('A photo needs a credit');
		change = { kind: 'credit', index, credit };
	} else throw new Error('Unknown change');

	try {
		const { photos, dropped } = applyPhotoChange(place.photos, change);
		const edits = await readEdits(files, regionId);
		await writeEdits(files, regionId, {
			...edits,
			photos: { ...edits.photos, [placeId]: photos }
		});
		const gone = dropped && photoKey(dropped, regionId);
		if (gone) await files.delete(gone);
	} catch (error) {
		if (uploaded) await files.delete(uploaded.slice(1));
		throw error;
	}
}
