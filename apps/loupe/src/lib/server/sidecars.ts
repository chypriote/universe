import { listPhotoFiles } from './photos';
import { editorFields, sidecarPath, writeSidecar } from './xmp';
import type { BatchState } from './state';

/** The Photos whose Decision or Critique is not the same in the two states. */
function changedPhotos(before: BatchState, after: BatchState): string[] {
	const changed = new Set<string>();
	for (const id of new Set([...Object.keys(before.decisions), ...Object.keys(after.decisions)])) {
		if (before.decisions[id] !== after.decisions[id]) changed.add(id);
	}
	for (const id of new Set([...Object.keys(before.critiques), ...Object.keys(after.critiques)])) {
		if (before.critiques[id]?.createdAt !== after.critiques[id]?.createdAt) changed.add(id);
	}
	return [...changed];
}

/** Writes the XMP sidecar of each changed Photo that has a RAW file, NEF or DNG (ADR 0002). */
export async function syncSidecars(
	dir: string,
	before: BatchState,
	after: BatchState
): Promise<void> {
	const ids = changedPhotos(before, after);
	if (ids.length === 0) return;
	const files = await listPhotoFiles(dir);
	for (const id of ids) {
		const raw = files.find((photo) => photo.id === id)?.raw;
		if (raw) await writeSidecar(sidecarPath(dir, raw), editorFields(after, id));
	}
}
