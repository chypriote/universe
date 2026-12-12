import { basename } from 'node:path';
import { scanBatch } from './photos';
import { readState, writeState, type BatchState, type Decision } from './state';
import { remember, recall } from './history';
import type { BatchView } from '$lib/types';

/** The Batch as the screen shows it: Photos in capture order, each with its Decision. */
export async function batchView(dir: string): Promise<BatchView> {
	const [photos, state] = await Promise.all([scanBatch(dir), readState(dir)]);
	const decided = photos.map((photo) => ({
		...photo,
		decision: state.decisions[photo.id] ?? null
	}));
	const kept = decided.filter((p) => p.decision === 'kept').length;
	const rejected = decided.filter((p) => p.decision === 'rejected').length;
	return {
		dir,
		name: basename(dir),
		photos: decided,
		counts: { kept, rejected, undecided: decided.length - kept - rejected, total: decided.length }
	};
}

/** Sets (or clears, with `null`) the Decision of one Photo. The change can be undone. */
export async function setDecision(
	dir: string,
	id: string,
	decision: Decision | null
): Promise<void> {
	const state = await readState(dir);
	remember(dir, JSON.stringify(state));
	const next: BatchState = { ...state, decisions: { ...state.decisions } };
	if (decision) next.decisions[id] = decision;
	else delete next.decisions[id];
	await writeState(dir, next);
}

/** Undoes the last change of this Batch. Returns false when there is nothing to undo. */
export async function undo(dir: string): Promise<boolean> {
	const snapshot = recall(dir);
	if (snapshot === undefined) return false;
	await writeState(dir, JSON.parse(snapshot) as BatchState);
	return true;
}
