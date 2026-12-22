import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sortBatch, type BatchServer, type Screen } from '../src/lib/client/sorting';
import type { BatchPhoto, BatchView } from '../src/lib/types';

const DIR = '/photos/day';

function photo(id: string, change: Partial<BatchPhoto> = {}): BatchPhoto {
	return {
		id,
		source: `${id}.jpg`,
		frame: id,
		names: [`${id}.jpg`],
		sourceKind: 'jpeg',
		captureTime: '2026-12-01T10:00:00.000Z',
		captureFromExif: true,
		decision: null,
		group: null,
		critique: null,
		suggestion: null,
		...change
	};
}

/** A Batch of single shots and Groups, in capture order: `batchOf('a', ['b', 'c'])`. */
function batchOf(...shots: (string | string[])[]): BatchView {
	const groups = shots.filter((item) => Array.isArray(item));
	const photos = shots.flat().map((id) => photo(id));
	return {
		dir: DIR,
		name: 'day',
		photos,
		counts: { kept: 0, rejected: 0, undecided: photos.length, total: photos.length },
		groups: groups.map((ids) => ({ key: ids.join('|'), photos: ids }))
	};
}

/** A promise the test settles by hand. */
function pending<T>() {
	let resolve!: (value: T) => void;
	let reject!: (reason: Error) => void;
	const promise = new Promise<T>((yes, no) => ((resolve = yes), (reject = no)));
	return { promise, resolve, reject };
}

const IDLE = { running: false, done: 0, total: 0, error: '' };
const COPIED = { copied: 1, skipped: 0, updated: 0, removed: 0, warnings: [] };

let batch: BatchView;
let server: { [K in keyof BatchServer]: ReturnType<typeof vi.fn<BatchServer[K]>> };
let screen: Screen;
let sorting: ReturnType<typeof sortBatch>;

const settle = () => vi.advanceTimersByTimeAsync(0);
const ids = (photos: BatchPhoto[]) => photos.map((item) => item.id);

async function open() {
	sorting = sortBatch(DIR, server, (next) => (screen = next));
	await settle();
}

beforeEach(async () => {
	vi.useFakeTimers();
	batch = batchOf('a', ['b', 'c'], 'd');
	server = {
		loadBatch: vi.fn<BatchServer['loadBatch']>(async () => batch),
		setDecision: vi.fn<BatchServer['setDecision']>(async () => batch),
		setLink: vi.fn<BatchServer['setLink']>(async () => batch),
		undoChange: vi.fn<BatchServer['undoChange']>(async () => batch),
		finishGroup: vi.fn<BatchServer['finishGroup']>(async () => batch),
		askCritique: vi.fn<BatchServer['askCritique']>(async () => batch),
		sorterStatus: vi.fn<BatchServer['sorterStatus']>(async () => IDLE),
		startSorterRun: vi.fn<BatchServer['startSorterRun']>(async () => ({
			...IDLE,
			running: true,
			total: 1
		})),
		copyKeepersRun: vi.fn<BatchServer['copyKeepersRun']>(async () => ({
			result: COPIED,
			view: batch
		}))
	};
	await open();
});

afterEach(() => {
	sorting.close();
	vi.useRealTimers();
});

describe('the Batch view', () => {
	it('starts on the first Photo and moves inside the Batch', () => {
		expect(screen.current?.id).toBe('a');
		sorting.step(-1);
		expect(screen.current?.id).toBe('a');
		for (let i = 0; i < 9; i++) sorting.step(1);
		expect(screen.current?.id).toBe('d');
	});

	it('orders by Score with the Photos without a Critique last, and keeps the selected Photo', async () => {
		const critique = (score: number) => ({ score }) as BatchPhoto['critique'];
		batch.photos[1].critique = critique(4);
		batch.photos[3].critique = critique(9);
		sorting.toggleOrder();
		expect(ids(screen.ordered)).toEqual(['d', 'b', 'a', 'c']);
		expect(screen.current?.id).toBe('a');
	});

	it('keeps the Batch on screen when an action is refused, until the next action', async () => {
		server.setLink.mockRejectedValue(new Error('This is the last shot. Nothing to join.'));
		await sorting.link('join');
		expect(screen.error).toBe('This is the last shot. Nothing to join.');
		expect(screen.batch).toBe(batch);
		sorting.step(1);
		expect(screen.error).toBe('');
	});

	it('makes one change at a time', async () => {
		const answer = pending<BatchView>();
		server.setDecision.mockReturnValue(answer.promise);
		void sorting.decide('kept');
		void sorting.decide('rejected');
		answer.resolve(batch);
		await settle();
		expect(server.setDecision.mock.calls).toEqual([[DIR, 'a', 'kept']]);
	});

	it('goes to the next undecided Photo after a keep or a reject', async () => {
		server.setDecision.mockImplementation(async (_dir, id, decision) => {
			batch.photos.find((photo) => photo.id === id)!.decision = decision;
			return batch;
		});
		batch.photos[2].decision = 'kept';
		await sorting.decide('rejected');
		expect(screen.current?.id).toBe('b');
		await sorting.decide('kept');
		expect(screen.current?.id).toBe('d');
	});

	it('stays on the last Photo when no undecided Photo comes after it, and after Undecided', async () => {
		server.setDecision.mockImplementation(async (_dir, id, decision) => {
			batch.photos.find((photo) => photo.id === id)!.decision = decision;
			return batch;
		});
		sorting.select('d');
		await sorting.decide('kept');
		expect(screen.current?.id).toBe('d');
		sorting.select('a');
		await sorting.decide(null);
		expect(screen.current?.id).toBe('a');
	});

	it('says why a Batch cannot be read', async () => {
		server.loadBatch.mockRejectedValue(new Error('That folder does not exist.'));
		await open();
		expect(screen.batch).toBeNull();
		expect(screen.error).toBe('That folder does not exist.');
	});
});

describe('the Group view', () => {
	beforeEach(() => {
		sorting.select('c');
		sorting.enterGroup();
	});

	it('opens the Group of the selected Photo only when it has one', () => {
		expect(screen.mode).toBe('group');
		expect(ids(screen.members)).toEqual(['b', 'c']);
		sorting.leaveGroup();
		expect(screen.current?.id).toBe('b');
		sorting.select('a');
		sorting.enterGroup();
		expect(screen.mode).toBe('batch');
	});

	it('finishes the Group with its Picks and goes back to the Batch', async () => {
		sorting.togglePick('b');
		sorting.togglePick('c');
		sorting.togglePick('b');
		expect(screen.picks).toEqual(['c']);
		await sorting.finishGroup();
		expect(server.finishGroup).toHaveBeenCalledWith(DIR, 'c', ['c']);
		expect(screen).toMatchObject({ mode: 'batch', picks: [], selectedId: 'b' });
	});

	it('stays in the Group when the finish is refused', async () => {
		server.finishGroup.mockRejectedValue(new Error('Mark at least one Pick.'));
		await sorting.finishGroup();
		expect(screen).toMatchObject({ mode: 'group', error: 'Mark at least one Pick.' });
	});

	it('takes the Suggestions of the Sorter as Picks', async () => {
		batch.photos[1].suggestion = { reason: 'Sharper eyes' };
		await open();
		sorting.select('c');
		sorting.enterGroup();
		sorting.takeSuggestions();
		expect(screen.picks).toEqual(['b']);
	});

	it('stays on the same Group when a Send adds an earlier Group', async () => {
		sorting.togglePick('b');
		server.askCritique.mockResolvedValue(batchOf(['x', 'y'], 'a', ['b', 'c'], 'd'));
		await sorting.critique();
		expect(screen.mode).toBe('group');
		expect(ids(screen.members)).toEqual(['b', 'c']);
		expect(screen.picks).toEqual(['b']);
	});

	it('goes back to the Batch when the Group is gone', async () => {
		server.askCritique.mockResolvedValue(batchOf('a', 'b', 'c', 'd'));
		await sorting.critique();
		expect(screen).toMatchObject({ mode: 'batch', picks: [], selectedId: 'c' });
	});
});

describe('the slow steps', () => {
	it('names the Photo whose Critique failed, and lets the Owner go on meanwhile', async () => {
		const answer = pending<BatchView>();
		server.askCritique.mockReturnValue(answer.promise);
		void sorting.critique();
		expect(screen.critiquing?.id).toBe('a');
		sorting.step(1);
		answer.reject(new Error('Usage limit reached.'));
		await settle();
		expect(screen.critiquing).toBeNull();
		expect(screen.critiqueError).toEqual({ id: 'a', message: 'Usage limit reached.' });
		expect(screen.current?.id).toBe('b');
	});

	it('runs Copy keepers once at a time and tells the result', async () => {
		const answer = pending<{ result: typeof COPIED; view: BatchView }>();
		server.copyKeepersRun.mockReturnValue(answer.promise);
		void sorting.copyKeepers();
		void sorting.copyKeepers();
		expect(screen.copying).toBe(true);
		answer.resolve({ result: COPIED, view: batch });
		await settle();
		expect(server.copyKeepersRun).toHaveBeenCalledTimes(1);
		expect(screen.copying).toBe(false);
		expect(screen.copyMessage).toContain('Copied 1');
	});

	it('follows the Sorter until it stops, then reads the Batch again', async () => {
		await sorting.runSorter();
		expect(screen.sorter?.running).toBe(true);
		server.sorterStatus.mockResolvedValue({ ...IDLE, done: 1, total: 1, error: 'Usage limit.' });
		const read = server.loadBatch.mock.calls.length;
		await vi.advanceTimersByTimeAsync(1000);
		expect(screen.sorter?.running).toBe(false);
		expect(screen.sorterError).toBe('Usage limit.');
		expect(server.loadBatch).toHaveBeenCalledTimes(read + 1);
	});

	it('shows nothing more and asks nothing more after the page is closed', async () => {
		await sorting.runSorter();
		const asked = server.sorterStatus.mock.calls.length;
		const last = screen;
		sorting.close();
		sorting.step(1);
		await vi.advanceTimersByTimeAsync(5000);
		expect(server.sorterStatus).toHaveBeenCalledTimes(asked);
		expect(screen).toBe(last);
	});
});
