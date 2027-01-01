import { error, json } from '@sveltejs/kit';
import { resolve } from 'node:path';
import { checkFolder, readSettings, writeSettings } from '#lib/server/settings';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const { dayRoot, smallRoot, selectionFolder } = await readSettings();
	return json({
		dayRoot: dayRoot ?? '',
		smallRoot: smallRoot ?? '',
		selectionFolder: selectionFolder ?? ''
	});
};

/** Body: `{ dayRoot, smallRoot, selectionFolder }`. An empty value clears that setting. */
export const PUT: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as {
		dayRoot?: string;
		smallRoot?: string;
		selectionFolder?: string;
	};
	const dayRoot = body.dayRoot?.trim() ?? '';
	const smallRoot = body.smallRoot?.trim() ?? '';
	const selectionFolder = body.selectionFolder?.trim() ?? '';
	try {
		if (dayRoot) await checkFolder(dayRoot, 'Day folder root');
		if (smallRoot) await checkFolder(smallRoot, 'Small copy root');
		if (smallRoot && dayRoot && resolve(smallRoot) === resolve(dayRoot)) {
			throw new Error('The Small copy root must not be the Day folder root.');
		}
		if (selectionFolder) await checkFolder(selectionFolder, 'Selection folder');
	} catch (reason) {
		error(400, (reason as Error).message);
	}
	const settings = await readSettings();
	await writeSettings({
		...settings,
		dayRoot: dayRoot || undefined,
		smallRoot: smallRoot || undefined,
		selectionFolder: selectionFolder || undefined
	});
	return json({ dayRoot, smallRoot, selectionFolder });
};
