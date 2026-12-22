import { error, json } from '@sveltejs/kit';
import { isAbsolute, resolve } from 'node:path';
import { stat } from 'node:fs/promises';
import { batchView } from './batch';

/** The Batch folder a request names, in one spelling. Refuses a path that is not a full one. */
export function batchFolder(value: string | null | undefined): string {
	if (!value || !isAbsolute(value)) error(400, 'Give the full path of a folder.');
	return resolve(value);
}

/** As `batchFolder`, and the folder must be there. */
export async function existingBatchFolder(value: string | null | undefined): Promise<string> {
	const dir = batchFolder(value);
	const info = await stat(dir).catch(() => null);
	if (!info) error(400, 'That folder does not exist.');
	if (!info.isDirectory()) error(400, 'That path is not a folder.');
	return dir;
}

/** Runs one action on a Batch. The message of a refused action reaches the Owner. */
export async function act<T>(action: () => Promise<T>): Promise<T> {
	try {
		return await action();
	} catch (reason) {
		error(400, reason instanceof Error ? reason.message : String(reason));
	}
}

/** Runs one action on a Batch, then answers with the Batch as it is now. */
export async function actAndShow(dir: string, action: () => Promise<unknown>): Promise<Response> {
	await act(action);
	return json(await batchView(dir));
}
