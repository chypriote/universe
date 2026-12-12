import { json } from '@sveltejs/kit';
import { basename, join } from 'node:path';
import { stat } from 'node:fs/promises';
import { listPhotoFiles } from '#lib/server/photos';
import { readSettings, listDayFolders } from '#lib/server/settings';
import { readState } from '#lib/server/state';
import type { RequestHandler } from './$types';

export interface RecentRow {
	path: string;
	name: string;
	photos: number;
	kept: number;
	rejected: number;
	undecided: number;
}

export interface DayRow {
	name: string;
	path: string;
	isNew: boolean;
}

/** What the Open a Batch page lists: recent Batches with counts, and the Day folders. */
export const GET: RequestHandler = async () => {
	const settings = await readSettings();
	const recent: RecentRow[] = [];
	const opened = new Set(settings.recentBatches.map((batch) => batch.path));

	for (const batch of settings.recentBatches) {
		try {
			if (!(await stat(batch.path)).isDirectory()) continue;
		} catch {
			continue;
		}
		const [photos, state] = await Promise.all([listPhotoFiles(batch.path), readState(batch.path)]);
		const values = photos.map((photo) => state.decisions[photo.id]);
		const kept = values.filter((value) => value === 'kept').length;
		const rejected = values.filter((value) => value === 'rejected').length;
		recent.push({
			path: batch.path,
			name: basename(batch.path),
			photos: photos.length,
			kept,
			rejected,
			undecided: photos.length - kept - rejected
		});
	}

	let days: DayRow[] = [];
	if (settings.dayRoot) {
		try {
			days = (await listDayFolders(settings.dayRoot)).map((name) => {
				const path = join(settings.dayRoot!, name);
				return { name, path, isNew: !opened.has(path) };
			});
		} catch {
			days = [];
		}
	}
	return json({ recent, days });
};
