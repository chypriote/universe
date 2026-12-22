import { FolderMap } from './paths';

/**
 * Undo for one Batch: a stack of snapshots taken before each change. Kept in memory, so a
 * restart of the server clears it; the Decisions themselves are in `loupe.json`.
 */
const LIMIT = 100;
const stacks = new FolderMap<string[]>();

export function remember(dir: string, snapshot: string): void {
	const stack = stacks.get(dir) ?? [];
	stack.push(snapshot);
	if (stack.length > LIMIT) stack.shift();
	stacks.set(dir, stack);
}

export function recall(dir: string): string | undefined {
	return stacks.get(dir)?.pop();
}

export function clearHistory(): void {
	stacks.clear();
}
