import { error, json } from '@sveltejs/kit';
import { checkFolder, readSettings, writeSettings } from '#lib/server/settings';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const { dayRoot, selectionFolder } = await readSettings();
	return json({ dayRoot: dayRoot ?? '', selectionFolder: selectionFolder ?? '' });
};

/** Body: `{ dayRoot, selectionFolder }`. An empty value clears that setting. */
export const PUT: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { dayRoot?: string; selectionFolder?: string };
	const dayRoot = body.dayRoot?.trim() ?? '';
	const selectionFolder = body.selectionFolder?.trim() ?? '';
	try {
		if (dayRoot) await checkFolder(dayRoot, 'Day folder root');
		if (selectionFolder) await checkFolder(selectionFolder, 'Selection folder');
	} catch (reason) {
		error(400, (reason as Error).message);
	}
	const settings = await readSettings();
	await writeSettings({
		...settings,
		dayRoot: dayRoot || undefined,
		selectionFolder: selectionFolder || undefined
	});
	return json({ dayRoot, selectionFolder });
};
