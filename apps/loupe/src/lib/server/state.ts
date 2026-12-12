import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Links } from './groups';

export type Decision = 'kept' | 'rejected';

/** What the Owner decided in one Batch. Kept in `loupe.json` in the Batch folder. */
export interface BatchState {
	version: 1;
	/** a Photo id with no entry is Undecided */
	decisions: Record<string, Decision>;
	/** the Owner's hand joins and splits between neighbouring shots */
	links: Links;
}

export const STATE_FILE = 'loupe.json';

export function emptyState(): BatchState {
	return { version: 1, decisions: {}, links: {} };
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
	return { version: 1, decisions: parsed.decisions ?? {}, links: parsed.links ?? {} };
}

export async function writeState(dir: string, state: BatchState): Promise<void> {
	const target = join(dir, STATE_FILE);
	const tmp = `${target}.${process.pid}.tmp`;
	await writeFile(tmp, JSON.stringify(state, null, '\t') + '\n');
	await rename(tmp, target);
}
