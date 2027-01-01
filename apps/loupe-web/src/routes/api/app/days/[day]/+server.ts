import { dayStatus } from '#lib/server/app-day';
import { forApp } from '#lib/server/app-request';
import type { RequestHandler } from './$types';

/** The Similar sets, the Suggestions, the Short list and the Folder guesses of a Day, as ready. */
export const GET: RequestHandler = ({ request, params }) => forApp(request, params.day, dayStatus);
