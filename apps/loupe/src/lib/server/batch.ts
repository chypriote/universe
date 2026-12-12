import { basename, join } from 'node:path';
import { scanBatch, type PhotoView } from './photos';
import { readState, updateState, type BatchState, type Decision } from './state';
import { sidecarsAfterWrite } from './sidecars';
import { remember, recall } from './history';
import { imageFor } from './images';
import { cacheDir } from './paths';
import { cachedPHash } from './phash';
import { groupKey } from './sorter';
import { formGroups, linkChange, type GroupMembership } from './groups';
import type { BatchPhoto, BatchView } from '#lib/types';

/** pHash of every Photo, from its preview. Four at a time; cached after the first open. */
async function hashes(dir: string, photos: PhotoView[]): Promise<Map<string, string>> {
	const result = new Map<string, string>();
	for (let start = 0; start < photos.length; start += 4) {
		const chunk = photos.slice(start, start + 4);
		const values = await Promise.all(
			chunk.map(async (photo) => {
				const kind = photo.sourceKind;
				const preview = await imageFor(
					{ path: join(dir, photo.source), kind },
					'preview',
					cacheDir()
				);
				return [photo.id, await cachedPHash(preview)] as const;
			})
		);
		for (const [id, hash] of values) result.set(id, hash);
	}
	return result;
}

function inGroup(
	member: GroupMembership | undefined
): (GroupMembership & { group: number }) | null {
	return member && member.group !== null ? { ...member, group: member.group } : null;
}

/** The Batch as the screen shows it: Photos in capture order, each with its Decision and Group. */
export async function batchView(dir: string): Promise<BatchView> {
	const [photos, state] = await Promise.all([scanBatch(dir), readState(dir)]);
	const hash = await hashes(dir, photos);
	const membership = formGroups(
		photos.map((photo) => ({ id: photo.id, hash: hash.get(photo.id) ?? '0'.repeat(16) })),
		state.links
	);
	const idsByGroup = new Map<number, string[]>();
	for (const photo of photos) {
		const group = inGroup(membership.get(photo.id));
		if (group) idsByGroup.set(group.group, [...(idsByGroup.get(group.group) ?? []), photo.id]);
	}
	const decided: BatchPhoto[] = photos.map((photo) => {
		const group = inGroup(membership.get(photo.id));
		const key = group ? groupKey(idsByGroup.get(group.group) ?? []) : '';
		const suggestion = state.suggestions[key]?.find((item) => item.id === photo.id);
		return {
			...photo,
			decision: state.decisions[photo.id] ?? null,
			group,
			critique: state.critiques[photo.id] ?? null,
			suggestion: suggestion ? { reason: suggestion.reason } : null
		};
	});
	const kept = decided.filter((p) => p.decision === 'kept').length;
	const rejected = decided.filter((p) => p.decision === 'rejected').length;
	return {
		dir,
		name: basename(dir),
		photos: decided,
		counts: { kept, rejected, undecided: decided.length - kept - rejected, total: decided.length },
		groups: new Set(
			[...membership.values()]
				.filter((m): m is GroupMembership & { group: number } => m.group !== null)
				.map((m) => m.group)
		).size
	};
}

/** Applies one change to the state, keeping a snapshot for undo. */
async function change(dir: string, update: (state: BatchState) => BatchState): Promise<void> {
	await updateState(
		dir,
		(state) => {
			remember(dir, JSON.stringify({ decisions: state.decisions, links: state.links }));
			return update(state);
		},
		sidecarsAfterWrite(dir)
	);
}

/** Sets (or clears, with `null`) the Decision of one Photo. The change can be undone. */
export async function setDecision(
	dir: string,
	id: string,
	decision: Decision | null
): Promise<void> {
	await change(dir, (state) => {
		const decisions = { ...state.decisions };
		if (decision) decisions[id] = decision;
		else delete decisions[id];
		return { ...state, decisions };
	});
}

/** Joins a Photo with the next shot, or takes it out of its Group. The change can be undone. */
export async function setLink(dir: string, id: string, action: 'join' | 'split'): Promise<void> {
	const photos = await scanBatch(dir);
	const hash = await hashes(dir, photos);
	const ordered = photos.map((photo) => ({ id: photo.id, hash: hash.get(photo.id) ?? '' }));
	const changes = linkChange(ordered, id, action);
	await change(dir, (state) => ({ ...state, links: { ...state.links, ...changes } }));
}

/** Undoes the last change of this Batch. Returns false when there is nothing to undo. */
export async function undo(dir: string): Promise<boolean> {
	const snapshot = recall(dir);
	if (snapshot === undefined) return false;
	const saved = JSON.parse(snapshot) as Pick<BatchState, 'decisions' | 'links'>;
	// Only Decisions and hand links are undone; Critiques and Suggestions stay as they are.
	await updateState(
		dir,
		(state) => ({ ...state, decisions: saved.decisions, links: saved.links }),
		sidecarsAfterWrite(dir)
	);
	return true;
}

/**
 * Finishes the Group of `anchor`: the Picks become Kept and the other Photos of the Group become
 * Rejected. One change, so Z in the Batch view undoes the whole Group.
 */
export async function finishGroup(dir: string, anchor: string, picks: string[]): Promise<void> {
	const view = await batchView(dir);
	const member = view.photos.find((photo) => photo.id === anchor);
	if (!member?.group) throw new Error('This Photo is in no Group.');
	const groupNumber = member.group.group;
	const members = view.photos
		.filter((photo) => photo.group?.group === groupNumber)
		.map((p) => p.id);
	if (picks.length === 0) throw new Error('Mark at least one Pick.');
	if (!picks.every((id) => members.includes(id))) throw new Error('A Pick is not in this Group.');
	await change(dir, (state) => {
		const decisions = { ...state.decisions };
		for (const id of members) decisions[id] = picks.includes(id) ? 'kept' : 'rejected';
		return { ...state, decisions };
	});
}
