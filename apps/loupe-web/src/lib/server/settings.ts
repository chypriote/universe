import { readFile, rename, stat, writeFile, mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { appDataDir } from './paths';

export interface RecentBatch {
	path: string;
	lastOpened: string;
}

/** Kept in the app data folder, never in the repo. */
export interface Settings {
	version: 1;
	dayRoot?: string;
	/** root of the Day folders that hold the Small copies of the Loupe app */
	smallRoot?: string;
	selectionFolder?: string;
	/** the token the paired phone sends with every Send; a new one unpairs the old phone */
	pairedToken?: string;
	recentBatches: RecentBatch[];
}

const RECENT_LIMIT = 20;

export function settingsFile(root = appDataDir()): string {
	return join(root, 'settings.json');
}

export async function readSettings(root = appDataDir()): Promise<Settings> {
	try {
		const parsed = JSON.parse(await readFile(settingsFile(root), 'utf8')) as Partial<Settings>;
		return {
			version: 1,
			dayRoot: parsed.dayRoot,
			smallRoot: parsed.smallRoot,
			selectionFolder: parsed.selectionFolder,
			pairedToken: parsed.pairedToken,
			recentBatches: parsed.recentBatches ?? []
		};
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
			return { version: 1, recentBatches: [] };
		}
		throw error;
	}
}

export async function writeSettings(settings: Settings, root = appDataDir()): Promise<void> {
	await mkdir(root, { recursive: true });
	const target = settingsFile(root);
	const tmp = `${target}.${process.pid}.tmp`;
	await writeFile(tmp, JSON.stringify(settings, null, '\t') + '\n');
	await rename(tmp, target);
}

/** Moves a Batch to the top of the recent list. */
export async function rememberBatch(path: string, root = appDataDir()): Promise<void> {
	const settings = await readSettings(root);
	const rest = settings.recentBatches.filter((batch) => batch.path !== path);
	settings.recentBatches = [{ path, lastOpened: new Date().toISOString() }, ...rest].slice(
		0,
		RECENT_LIMIT
	);
	await writeSettings(settings, root);
}

/** A path must exist and be a folder. Throws a plain message otherwise. */
export async function checkFolder(path: string, label: string): Promise<void> {
	try {
		if ((await stat(path)).isDirectory()) return;
	} catch {
		// reported below
	}
	throw new Error(`${label}: "${path}" is not a folder that exists on this PC.`);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Day folders (`YYYY-MM-DD`) directly under the Day folder root, newest first. */
export async function listDayFolders(root: string): Promise<string[]> {
	const entries = await readdir(root, { withFileTypes: true });
	return entries
		.filter((entry) => entry.isDirectory() && DAY.test(entry.name))
		.map((entry) => entry.name)
		.sort()
		.reverse();
}
