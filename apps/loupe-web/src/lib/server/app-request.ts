import { error, json } from '@sveltejs/kit';
import { appDay, AppError } from './app-day';

/** Runs one request of the Loupe app on the folder of its Day. */
export async function forApp(
	request: Request,
	day: string,
	action: (dir: string) => Promise<unknown>
): Promise<Response> {
	try {
		const dir = await appDay(request.headers.get('x-loupe-token'), day);
		return json((await action(dir)) ?? {});
	} catch (reason) {
		if (reason instanceof AppError) error(reason.status, reason.message);
		error(500, reason instanceof Error ? reason.message : String(reason));
	}
}
