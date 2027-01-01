import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import shortListPrompt from '../../../prompts/short-list.md?raw';
import { batchView } from './batch';
import { runClaude } from './claude';
import { inTurn, photoImage, writeFileAtomic } from './images';
import { appDataDir, cacheDir, FolderMap } from './paths';
import { listPhotoFiles } from './photos';

/** The Owner's private Folder rule, as the Loupe app sends it. */
export interface FolderRule {
	name: string;
	description: string;
}

export interface DayResult {
	/** null until the step has run */
	shortList: { id: string; reason: string }[] | null;
	/** the Folder rule name guessed per Photo id */
	guesses: Record<string, string>;
}

const RESULT_FILE = 'loupe-app.json';
/** Photographs in one call, and how many a call passes on to the next round. */
const SET_SIZE = 20;
const WINNERS_PER_SET = 8;
/** At most this many Photographs in the last call. */
const FINAL_SIZE = 40;
const CONCURRENCY = 3;

export async function readRules(root = appDataDir()): Promise<FolderRule[]> {
	try {
		return JSON.parse(await readFile(join(root, 'folder-rules.json'), 'utf8')) as FolderRule[];
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
		throw error;
	}
}

export async function writeRules(rules: FolderRule[], root = appDataDir()): Promise<void> {
	await writeFile(join(root, 'folder-rules.json'), JSON.stringify(rules, null, '\t') + '\n');
}

export async function readResult(dir: string): Promise<DayResult> {
	const path = join(dir, RESULT_FILE);
	try {
		return JSON.parse(await inTurn(path, () => readFile(path, 'utf8'))) as DayResult;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { shortList: null, guesses: {} };
		throw error;
	}
}

const writeResult = (dir: string, result: DayResult) =>
	writeFileAtomic(join(dir, RESULT_FILE), JSON.stringify(result, null, '\t') + '\n');

export interface StepProgress {
	running: boolean;
	error: string;
}

const jobs = new FolderMap<StepProgress>();

export function shortListProgress(dir: string): StepProgress {
	return jobs.get(dir) ?? { running: false, error: '' };
}

/** Starts the short list step of a Day in the background, unless it is running. */
export async function startShortList(dir: string): Promise<void> {
	if (jobs.get(dir)?.running) return;
	const progress: StepProgress = { running: true, error: '' };
	jobs.set(dir, progress);
	await writeResult(dir, { shortList: null, guesses: {} });
	void run(dir)
		.catch((reason) => {
			progress.error = reason instanceof Error ? reason.message : String(reason);
		})
		.finally(() => {
			progress.running = false;
		});
}

interface Shot {
	id: string;
	preview: string;
	/** false for a Rejected Photo: it gets a Folder guess only */
	candidate: boolean;
}

async function run(dir: string): Promise<void> {
	const [view, files, rules] = await Promise.all([
		batchView(dir),
		listPhotoFiles(dir),
		readRules()
	]);
	const shots: Shot[] = [];
	for (const photo of view.photos) {
		const file = files.find((item) => item.id === photo.id)!;
		shots.push({
			id: photo.id,
			preview: await photoImage(dir, file),
			candidate: photo.decision !== 'rejected'
		});
	}

	const guesses: Record<string, string> = {};
	const sets = chunk(shots);
	// One set is also the last round: it makes the Short list itself.
	let picks = (await inParallel(sets, (set) => ask(set, sets.length === 1, rules, guesses))).flat();

	if (sets.length > 1) {
		while (picks.length > FINAL_SIZE) {
			const next = chunk(picks.map((pick) => pick.shot));
			picks = (await inParallel(next, (set) => ask(set, false, [], guesses))).flat();
		}
		picks = await ask(
			picks.map((pick) => pick.shot),
			true,
			[],
			guesses
		);
	}

	await writeResult(dir, {
		shortList: picks.map((pick) => ({ id: pick.shot.id, reason: pick.reason })),
		guesses
	});
}

function chunk(shots: Shot[]): Shot[][] {
	const sets: Shot[][] = [];
	for (let start = 0; start < shots.length; start += SET_SIZE) {
		sets.push(shots.slice(start, start + SET_SIZE));
	}
	return sets;
}

async function inParallel<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
	const results: R[] = [];
	let next = 0;
	const worker = async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await work(items[index]);
		}
	};
	await Promise.all(Array.from({ length: CONCURRENCY }, worker));
	return results;
}

const answer = (properties: object) => ({
	type: 'array',
	items: {
		type: 'object',
		properties: { photo: { type: 'integer', minimum: 1 }, ...properties },
		required: ['photo', ...Object.keys(properties)],
		additionalProperties: false
	}
});

/** One call: picks among the candidates of a set and, with rules, a Folder guess for each shot. */
async function ask(
	set: Shot[],
	last: boolean,
	rules: FolderRule[],
	guesses: Record<string, string>
): Promise<{ shot: Shot; reason: string }[]> {
	const count = last
		? 'Pick 8 to 15 photographs, more only if many are strong. With fewer than 8 good ones, pick only those.'
		: `Pick at most ${WINNERS_PER_SET} photographs: the strongest of this set.`;
	const folders = rules.length
		? `\n\nAlso give "folders": for every photograph listed, also the ones marked "do not pick", the name of the one folder it belongs to, or an empty string when no folder fits. Folders:\n${rules.map((rule) => `- ${rule.name}: ${rule.description}`).join('\n')}`
		: '';
	const list = set
		.map((shot, index) => `${index + 1}. ${shot.preview}${shot.candidate ? '' : ' (do not pick)'}`)
		.join('\n');
	const properties = {
		picks: answer({ reason: { type: 'string' } }),
		...(rules.length && { folders: answer({ folder: { type: 'string' } }) })
	};
	const output = (await runClaude({
		model: 'sonnet',
		prompt: `${shortListPrompt}${count}${folders}\n\nPhotographs:\n${list}\n`,
		schema: {
			type: 'object',
			properties,
			required: Object.keys(properties),
			additionalProperties: false
		},
		readFrom: cacheDir(),
		timeoutMs: 600_000
	})) as {
		picks: { photo: number; reason: string }[];
		folders?: { photo: number; folder: string }[];
	};

	for (const guess of output.folders ?? []) {
		const shot = set[guess.photo - 1];
		if (shot && rules.some((rule) => rule.name === guess.folder)) guesses[shot.id] = guess.folder;
	}
	const picked = new Map<Shot, string>();
	for (const pick of output.picks) {
		const shot = set[pick.photo - 1];
		if (shot?.candidate) picked.set(shot, pick.reason);
	}
	const picks = [...picked].map(([shot, reason]) => ({ shot, reason }));
	return last ? picks : picks.slice(0, WINNERS_PER_SET);
}
