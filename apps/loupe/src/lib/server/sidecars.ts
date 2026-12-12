import { listPhotoFiles } from './photos';
import { starsFor } from './stars';
import { sidecarPath, writeSidecar } from './xmp';
import { writeState, type BatchState } from './state';

/**
 * Writes the XMP sidecar of each changed Photo that has a NEF (ADR 0002). Rejected: rating -1.
 * Otherwise, with a Critique: the Stars and its title. A Kept Photo with no Critique gets a
 * sidecar with no rating. An Undecided Photo with no Critique gets no sidecar; an old one
 * loses the two fields Loupe writes.
 */
export async function syncSidecars(dir: string, ids: string[], state: BatchState): Promise<void> {
	if (ids.length === 0) return;
	const files = await listPhotoFiles(dir);
	for (const id of ids) {
		const raw = files.find((photo) => photo.id === id)?.raw;
		if (!raw) continue;
		const decision = state.decisions[id];
		const critique = state.critiques[id];
		const path = sidecarPath(dir, raw);
		if (decision === 'rejected') {
			await writeSidecar(path, { rating: -1, title: critique?.title });
		} else if (critique) {
			await writeSidecar(path, { rating: starsFor(critique.score), title: critique.title });
		} else if (decision === 'kept') {
			await writeSidecar(path, {});
		} else {
			await writeSidecar(path, { clear: true });
		}
	}
}

/**
 * Saves a new state and then the sidecars of every Photo whose Decision or Critique changed.
 */
export async function saveState(dir: string, before: BatchState, after: BatchState): Promise<void> {
	const changed = new Set<string>();
	for (const id of new Set([...Object.keys(before.decisions), ...Object.keys(after.decisions)])) {
		if (before.decisions[id] !== after.decisions[id]) changed.add(id);
	}
	for (const id of new Set([...Object.keys(before.critiques), ...Object.keys(after.critiques)])) {
		if (before.critiques[id]?.createdAt !== after.critiques[id]?.createdAt) changed.add(id);
	}
	await writeState(dir, after);
	await syncSidecars(dir, [...changed], after);
}
