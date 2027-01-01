import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Links } from './groups';
import { FolderMap } from './paths';
import { syncSidecars } from './sidecars';

export type Decision = 'kept' | 'rejected';

/** What the Owner decided in one Batch. Kept in `loupe.json` in the Batch folder. */
export interface Criterion {
	score: number;
	text: string;
}

export interface Critique {
	title: string;
	score: number;
	impact: Criterion;
	composition: Criterion;
	originality: Criterion;
	createdAt: string;
}

export interface Suggestion {
	/** the Photo the Sorter suggests as a Pick */
	id: string;
	reason: string;
}

/** One copy of a Photo in the Selection folder, as Copy keepers wrote it. */
export interface CopyRecord {
	stars: number | null;
	title: string | null;
	files: { name: string; source: string; size: number }[];
}

export interface BatchState {
	version: 1;
	/** a Photo id with no entry is Undecided */
	decisions: Record<string, Decision>;
	/** the Owner's hand joins and splits between neighbouring shots */
	links: Links;
	/** the AI Critique of a Photo, if the Owner asked for one; a new one replaces the old */
	critiques: Record<string, Critique>;
	/** the Sorter's Suggestions per Group, keyed by the Group's Photo ids; [] means "asked, none" */
	suggestions: Record<string, Suggestion[]>;
	/** the keys of the Groups of food or drinks, as the Sorter found them for the Loupe app */
	food?: string[];
	/** the copies of this Batch in the Selection folder, per Photo id */
	copies: Record<string, CopyRecord>;
}

export const STATE_FILE = 'loupe.json';

export function emptyState(): BatchState {
	return { version: 1, decisions: {}, links: {}, critiques: {}, suggestions: {}, copies: {} };
}

export async function readState(dir: string): Promise<BatchState> {
	let raw: string;
	try {
		raw = await readFile(join(dir, STATE_FILE), 'utf8');
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyState();
		throw error;
	}
	const parsed = JSON.parse(raw) as BatchState;
	if (parsed.version !== 1) throw new Error(`${STATE_FILE} has an unknown version.`);
	return {
		version: 1,
		decisions: parsed.decisions ?? {},
		links: parsed.links ?? {},
		critiques: parsed.critiques ?? {},
		suggestions: parsed.suggestions ?? {},
		food: parsed.food,
		copies: parsed.copies ?? {}
	};
}

export async function writeState(dir: string, state: BatchState): Promise<void> {
	const target = join(dir, STATE_FILE);
	const tmp = `${target}.${process.pid}.tmp`;
	await writeFile(tmp, JSON.stringify(state, null, '\t') + '\n');
	await rename(tmp, target);
}

const queues = new FolderMap<Promise<unknown>>();

/**
 * The only writer of `loupe.json`. Every update reads the state inside the queue of its folder,
 * so no two updates (Decisions, Critiques, Suggestions, Copy keepers) can overwrite each other.
 * It also writes the XMP sidecar of each Photo whose Decision or Critique changed (ADR 0002).
 */
export function updateState(dir: string, update: (state: BatchState) => BatchState): Promise<void> {
	const previous = queues.get(dir) ?? Promise.resolve();
	const next = previous
		.catch(() => undefined)
		.then(async () => {
			const before = await readState(dir);
			const after = update(before);
			await writeState(dir, after);
			await syncSidecars(dir, before, after);
		});
	queues.set(dir, next);
	return next;
}
