import type { BatchView, Decision } from '#lib/types';

/** Calls the local server. A failed call throws with the server's message. */
async function call<T>(path: string, init?: RequestInit): Promise<T> {
	const response = await fetch(path, init);
	if (!response.ok) {
		const body = (await response.json().catch(() => ({}))) as { message?: string };
		throw new Error(body.message ?? `Request failed (${response.status}).`);
	}
	return (await response.json()) as T;
}

const post = <T = BatchView>(path: string, body: unknown) =>
	call<T>(path, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});

export const loadBatch = (dir: string) =>
	call<BatchView>(`/api/batch?dir=${encodeURIComponent(dir)}`);

export const setDecision = (dir: string, id: string, decision: Decision | null) =>
	post('/api/decision', { dir, id, decision });

export const undoChange = (dir: string) => post('/api/undo', { dir });

export function imageUrl(dir: string, id: string, size: 'preview' | 'thumb'): string {
	return `/api/image?dir=${encodeURIComponent(dir)}&id=${encodeURIComponent(id)}&size=${size}`;
}

export const setLink = (dir: string, id: string, action: 'join' | 'split') =>
	post('/api/link', { dir, id, action });

export const finishGroup = (dir: string, anchor: string, picks: string[]) =>
	post('/api/group/finish', { dir, anchor, picks });

export const askCritique = (dir: string, id: string) => post('/api/critique', { dir, id });

export interface SorterProgress {
	running: boolean;
	done: number;
	total: number;
	error: string;
}

export const sorterStatus = (dir: string) =>
	call<SorterProgress>(`/api/sorter?dir=${encodeURIComponent(dir)}`);

export const startSorterRun = (dir: string) =>
	call<SorterProgress>('/api/sorter', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ dir })
	});

export interface CopyResult {
	copied: number;
	skipped: number;
	updated: number;
	removed: number;
	warnings: string[];
}

export const copyKeepersRun = (dir: string) =>
	post<{ result: CopyResult; view: BatchView }>('/api/copy', { dir });

export const checkFolder = (path: string) =>
	call<{ ok: true }>(`/api/folder?path=${encodeURIComponent(path)}`);
