import sorterPrompt from '../../../prompts/sorter.md?raw';
import { runClaude } from './claude';
import { photoImage } from './images';
import { cacheDir, FolderMap } from './paths';
import { listPhotoFiles } from './photos';
import { readState, updateState, type Suggestion } from './state';
import { batchView } from './batch';
import type { BatchGroup } from '#lib/types';

const CONCURRENCY = 3;

/** Asked for the Loupe app only, which does not show a Similar set of food. */
const FOOD_PROMPT = 'Also give "food": true when the subject of the shots is food or drinks.';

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

export interface SorterProgress {
	running: boolean;
	done: number;
	total: number;
	error: string;
}

const jobs = new FolderMap<SorterProgress>();

export function sorterProgress(dir: string): SorterProgress {
	return jobs.get(dir) ?? { running: false, done: 0, total: 0, error: '' };
}

/**
 * Starts the Sorter for a Batch in the background: one call per Group that has no Suggestions yet,
 * three at a time. A failure stops new calls; Groups without a result are left for the next run.
 */
export function startSorter(dir: string, flagFood = false): SorterProgress {
	const current = jobs.get(dir);
	if (current?.running) return current;
	const progress: SorterProgress = { running: true, done: 0, total: 0, error: '' };
	jobs.set(dir, progress);
	void run(dir, progress, flagFood).finally(() => {
		progress.running = false;
	});
	return progress;
}

async function run(dir: string, progress: SorterProgress, flagFood: boolean): Promise<void> {
	try {
		const view = await batchView(dir);
		const state = await readState(dir);
		const todo = view.groups.filter((group) => !(group.key in state.suggestions));
		progress.total = todo.length;

		let next = 0;
		let stopped = false;
		const worker = async () => {
			while (!stopped && next < todo.length) {
				const group = todo[next++];
				try {
					await sortGroup(dir, group, flagFood);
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

async function sortGroup(dir: string, group: BatchGroup, flagFood: boolean): Promise<void> {
	const files = await listPhotoFiles(dir);
	// The numbers Claude answers with count these shots; a Photo whose file is gone is not one.
	const shots: { id: string; preview: string }[] = [];
	for (const id of group.photos) {
		const photo = files.find((p) => p.id === id);
		if (!photo) continue;
		shots.push({ id, preview: await photoImage(dir, photo) });
	}
	const list = shots.map((shot, index) => `${index + 1}. ${shot.preview}`).join('\n');
	const output = (await runClaude({
		model: 'haiku',
		prompt: `${sorterPrompt}${list}\n${flagFood ? `\n${FOOD_PROMPT}\n` : ''}`,
		schema: flagFood
			? {
					...SORTER_SCHEMA,
					properties: { ...SORTER_SCHEMA.properties, food: { type: 'boolean' } },
					required: ['picks', 'food']
				}
			: SORTER_SCHEMA,
		readFrom: cacheDir()
	})) as { picks: { photo: number; reason: string }[]; food?: boolean };

	const suggestions: Suggestion[] = output.picks
		.filter((pick) => pick.photo >= 1 && pick.photo <= shots.length)
		.slice(0, 2)
		.map((pick) => ({ id: shots[pick.photo - 1].id, reason: pick.reason }));
	await updateState(dir, (state) => ({
		...state,
		suggestions: { ...state.suggestions, [group.key]: suggestions },
		...(output.food && { food: [...(state.food ?? []), group.key] })
	}));
}
