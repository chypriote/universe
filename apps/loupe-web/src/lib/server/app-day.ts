import { mkdir, writeFile, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { batchView } from './batch';
import { readSettings } from './settings';
import {
	readResult,
	shortListProgress,
	startShortList,
	writeRules,
	type FolderRule
} from './short-list';
import { sorterProgress, startSorter } from './sorter';
import { readState, updateState, type Decision } from './state';
import { isPaired } from './send';

/** A refused request of the Loupe app, with its HTTP status. */
export class AppError extends Error {
	constructor(
		message: string,
		readonly status = 400
	) {
		super(message);
	}
}

/**
 * The folder of the Small copies of one Day. The app names a Day, never a path, and shows the
 * Paired phone token.
 */
export async function appDay(token: string | null, day: string, root?: string): Promise<string> {
	if (!(await isPaired(token, root))) {
		throw new AppError('This phone is not paired. Copy the token from Loupe again.', 401);
	}
	const { smallRoot } = await readSettings(root);
	if (!smallRoot) throw new AppError('Set the Small copy root on the PC first.');
	if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new AppError(`${day}: not a date.`);
	return join(smallRoot, day);
}

async function existingDay(dir: string): Promise<void> {
	const info = await stat(dir).catch(() => null);
	if (!info?.isDirectory()) throw new AppError('This Day was not sent to Loupe.', 404);
}

/** Saves one Small copy. The app names it by the id of its Photo; a second Send replaces it. */
export async function saveSmallCopy(dir: string, name: string, bytes: Buffer): Promise<void> {
	if (!/^\d+\.jpg$/.test(name)) throw new AppError(`${name}: not the name of a Small copy.`);
	if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new AppError(`${name}: not a JPEG.`);
	await mkdir(dir, { recursive: true });
	const tmp = join(dir, `.${name}.tmp`);
	await writeFile(tmp, bytes);
	await rename(tmp, join(dir, name));
}

/** "Send done": keeps the Folder rules and starts the Sorter. */
export async function sendDone(dir: string, rules: FolderRule[], root?: string): Promise<void> {
	await existingDay(dir);
	await writeRules(rules, root);
	startSorter(dir, true);
}

/** "Sets done": in every Similar set the kept Photos are Kept and the others Rejected. */
export async function setsDone(dir: string, kept: string[]): Promise<void> {
	await existingDay(dir);
	const { groups } = await batchView(dir);
	await updateState(dir, (state) => {
		const decisions = { ...state.decisions };
		for (const id of groups.flatMap((group) => group.photos)) {
			decisions[id] = kept.includes(id) ? 'kept' : 'rejected';
		}
		return { ...state, decisions };
	});
	await startShortList(dir);
}

/** The Owner's choices on the Short list. */
export async function shortListDone(dir: string, choices: Record<string, Decision>): Promise<void> {
	await existingDay(dir);
	await updateState(dir, (state) => ({
		...state,
		decisions: { ...state.decisions, ...choices }
	}));
}

/** Everything the app asks for when it is open. */
export async function dayStatus(dir: string) {
	await existingDay(dir);
	// Asked before the files are read: a step that ends in between must not answer "done" with old files.
	const sorter = { ...sorterProgress(dir) };
	const shortList = { ...shortListProgress(dir) };
	const [view, state, result] = await Promise.all([
		batchView(dir),
		readState(dir),
		readResult(dir)
	]);
	const { running, error } = sorter;
	return {
		sorter: {
			running,
			error,
			done: view.groups.every((group) => group.key in state.suggestions)
		},
		sets: view.groups
			.filter((group) => !state.food?.includes(group.key))
			.map((group) => ({
				photos: group.photos,
				suggestions: state.suggestions[group.key] ?? []
			})),
		shortList: { ...shortList, picks: result.shortList },
		guesses: result.guesses
	};
}
