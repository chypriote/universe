import { join } from 'node:path';
import sorterPrompt from '../../../prompts/sorter.md?raw';
import { runClaude } from './claude';
import { imageFor } from './images';
import { cacheDir } from './paths';
import { listPhotoFiles } from './photos';
import { readState, updateState, type Suggestion } from './state';
import { batchView } from './batch';

const CONCURRENCY = 3;

export const SORTER_SCHEMA = {
	type: 'object',
	properties: {
		picks: {
			type: 'array',
			maxItems: 2,
			items: {
				type: 'object',
				properties: {
					photo: { type: 'integer', minimum: 1 },
					reason: { type: 'string' }
				},
				required: ['photo', 'reason'],
				additionalProperties: false
			}
		}
	},
	required: ['picks'],
	additionalProperties: false
} as const;

/** Identifies a Group by its Photos, so its Suggestions go stale when the Group changes. */
export function groupKey(ids: string[]): string {
	return ids.join('|');
}

export interface SorterProgress {
	running: boolean;
	done: number;
	total: number;
	error: string;
}

const jobs = new Map<string, SorterProgress>();

export function sorterProgress(dir: string): SorterProgress {
	return jobs.get(dir) ?? { running: false, done: 0, total: 0, error: '' };
}

/**
 * Starts the Sorter for a Batch in the background: one call per Group that has no Suggestions yet,
 * three at a time. A failure stops new calls; Groups without a result are left for the next run.
 */
export function startSorter(dir: string): SorterProgress {
	const current = jobs.get(dir);
	if (current?.running) return current;
	const progress: SorterProgress = { running: true, done: 0, total: 0, error: '' };
	jobs.set(dir, progress);
	void run(dir, progress).finally(() => {
		progress.running = false;
	});
	return progress;
}

async function run(dir: string, progress: SorterProgress): Promise<void> {
	try {
		const view = await batchView(dir);
		const state = await readState(dir);
		const byGroup = new Map<number, string[]>();
		for (const photo of view.photos) {
			const number = photo.group?.group;
			if (number === undefined || number === null) continue;
			byGroup.set(number, [...(byGroup.get(number) ?? []), photo.id]);
		}
		const todo = [...byGroup.values()].filter((ids) => !(groupKey(ids) in state.suggestions));
		progress.total = todo.length;

		let next = 0;
		let stopped = false;
		const worker = async () => {
			while (!stopped && next < todo.length) {
				const ids = todo[next++];
				try {
					await sortGroup(dir, ids);
				} catch (reason) {
					stopped = true;
					progress.error = reason instanceof Error ? reason.message : String(reason);
				}
				progress.done++;
			}
		};
		await Promise.all(Array.from({ length: CONCURRENCY }, worker));
	} catch (reason) {
		progress.error = reason instanceof Error ? reason.message : String(reason);
	}
}

async function sortGroup(dir: string, ids: string[]): Promise<void> {
	const files = await listPhotoFiles(dir);
	const previews: string[] = [];
	for (const id of ids) {
		const photo = files.find((p) => p.id === id);
		if (!photo) continue;
		previews.push(
			await imageFor(
				{ path: join(dir, photo.source), kind: photo.sourceKind },
				'preview',
				cacheDir()
			)
		);
	}
	const list = previews.map((path, index) => `${index + 1}. ${path}`).join('\n');
	const output = (await runClaude({
		model: 'haiku',
		prompt: `${sorterPrompt}${list}\n`,
		schema: SORTER_SCHEMA,
		readFrom: cacheDir()
	})) as { picks: { photo: number; reason: string }[] };

	const suggestions: Suggestion[] = output.picks
		.filter((pick) => pick.photo >= 1 && pick.photo <= ids.length)
		.slice(0, 2)
		.map((pick) => ({ id: ids[pick.photo - 1], reason: pick.reason }));
	await updateState(dir, (state) => ({
		...state,
		suggestions: { ...state.suggestions, [groupKey(ids)]: suggestions }
	}));
}
