import { error, json } from '@sveltejs/kit';
import { readSettings } from '#lib/server/settings';
import { isPaired, saveSend, SendError } from '#lib/server/send';
import type { RequestHandler } from './$types';

/** One photo per request, in the `file` field. The token comes in the `x-loupe-token` header. */
export const POST: RequestHandler = async ({ request }) => {
	if (!(await isPaired(request.headers.get('x-loupe-token')))) {
		error(401, 'This phone is not paired. Pair it again on the PC.');
	}
	const { dayRoot } = await readSettings();
	if (!dayRoot) error(400, 'Set the Day folder root on the PC first.');

	const form = await request.formData();
	const file = form.get('file');
	if (!(file instanceof File)) error(400, 'No photo in the request.');
	try {
		const modified = Number(form.get('modified'));
		const outcome = await saveSend(
			dayRoot,
			file.name,
			Buffer.from(await file.arrayBuffer()),
			modified ? new Date(modified) : undefined,
			String(form.get('day') ?? '')
		);
		return json(outcome);
	} catch (reason) {
		if (reason instanceof SendError) error(400, reason.message);
		throw reason;
	}
};
