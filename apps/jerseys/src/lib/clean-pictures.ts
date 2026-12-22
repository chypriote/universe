import { mainPictureUrl, prepareImage } from './pictures';

type PicturedKit = { id: number; mainPictureKey: string | null; mainPictureVersion: number };

/**
 * Removes the flat background of the Kit's Main Picture and saves it (browser only). Answers the
 * new version, or null when the picture did not change. Throws when it cannot read or save.
 */
async function cleanMainPicture(kit: PicturedKit): Promise<number | null> {
	const response = await fetch(mainPictureUrl(kit)!);
	if (!response.ok) throw new Error('read failed');
	const image = await prepareImage(await response.blob());
	if (!image.changed) return null;
	const saved = await fetch(`/api/kits/${kit.id}/main-picture-clean?v=${kit.mainPictureVersion}`, {
		method: 'POST',
		headers: { 'content-type': image.blob.type },
		body: image.blob
	});
	if (!saved.ok) throw new Error('save failed');
	return ((await saved.json()) as { version: number }).version;
}

const CHECKED = 'checkedMainPictures-v2';

/** The "{kit id}:{version}" of the Main Pictures this browser has already cleaned or found clean. */
function checkedPictures(): Set<string> {
	try {
		return new Set(JSON.parse(localStorage.getItem(CHECKED) ?? '[]') as string[]);
	} catch {
		return new Set();
	}
}

function rememberChecked(checked: Set<string>) {
	try {
		localStorage.setItem(CHECKED, JSON.stringify([...checked]));
	} catch {
		// Without storage the pictures are checked again on the next visit.
	}
}

const checkKey = (id: number, version: number) => `${id}:${version}`;

/**
 * Cleans the Main Pictures of the Kits, one after the other, and remembers them as checked. Skips
 * the pictures already checked, unless `recheck`. A failed picture is not remembered.
 */
export async function cleanMainPictures(
	kits: PicturedKit[],
	options: { recheck?: boolean; onProgress?: (current: number, total: number) => void } = {}
) {
	const checked = checkedPictures();
	const todo = kits.filter(
		(k) =>
			k.mainPictureKey && (options.recheck || !checked.has(checkKey(k.id, k.mainPictureVersion)))
	);
	let changed = 0;
	let failed = 0;
	if (todo.length === 0) return { total: 0, changed, failed };
	try {
		for (const [index, kit] of todo.entries()) {
			options.onProgress?.(index + 1, todo.length);
			try {
				const version = await cleanMainPicture(kit);
				checked.add(checkKey(kit.id, version ?? kit.mainPictureVersion));
				if (version !== null) changed++;
			} catch {
				failed++;
			}
		}
	} finally {
		rememberChecked(checked);
	}
	return { total: todo.length, changed, failed };
}
