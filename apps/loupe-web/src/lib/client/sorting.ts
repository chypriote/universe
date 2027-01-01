import type { BatchPhoto, BatchView, Decision } from '#lib/types';
import type * as api from './api';

/** The server calls that sorting needs: `api.ts` over HTTP, a stand-in in the tests. */
export type BatchServer = Pick<
	typeof api,
	| 'askCritique'
	| 'copyKeepersRun'
	| 'finishGroup'
	| 'loadBatch'
	| 'setDecision'
	| 'setLink'
	| 'sorterStatus'
	| 'startSorterRun'
	| 'undoChange'
>;

interface State {
	/** null until the Batch is read */
	batch: BatchView | null;
	/** `batch` shows every Photo; `group` shows the shots of one Group and marks Picks */
	mode: 'batch' | 'group';
	/** the selected Photo; in the Group view it also says which Group is open */
	selectedId: string;
	/** `time`: capture order; `score`: the global Score, Photos without a Critique last */
	order: 'time' | 'score';
	/** Photo ids */
	picks: string[];
	/** why the last action was refused; the next action clears it */
	error: string;
	critiquing: { id: string; started: number } | null;
	critiqueError: { id: string; message: string } | null;
	sorter: api.SorterProgress | null;
	sorterError: string;
	copying: boolean;
	copyMessage: string;
	copyError: string;
}

/** What the page draws. */
export interface Screen extends State {
	/** the Photos of the Batch in the chosen order */
	ordered: BatchPhoto[];
	/** the selected Photo */
	current: BatchPhoto | undefined;
	/** the Photos of the Group of the selected Photo */
	members: BatchPhoto[];
	/** the members the Sorter suggests */
	suggested: BatchPhoto[];
}

const START: State = {
	batch: null,
	mode: 'batch',
	selectedId: '',
	order: 'time',
	picks: [],
	error: '',
	critiquing: null,
	critiqueError: null,
	sorter: null,
	sorterError: '',
	copying: false,
	copyMessage: '',
	copyError: ''
};

const POLL_MS = 1000;

const messageOf = (reason: unknown) => (reason instanceof Error ? reason.message : String(reason));

function screenOf(state: State): Screen {
	const photos = state.batch?.photos ?? [];
	const score = (photo: BatchPhoto) => photo.critique?.score ?? -1;
	const ordered = state.order === 'time' ? photos : [...photos].sort((a, b) => score(b) - score(a));
	const current = photos.find((photo) => photo.id === state.selectedId);
	const group = state.batch?.groups.find((item) => item.photos.includes(state.selectedId));
	const members = photos.filter((photo) => group?.photos.includes(photo.id));
	const suggested = members.filter((photo) => photo.suggestion);
	return { ...state, ordered, current, members, suggested };
}

/**
 * One Batch while the Owner sorts it: what is on screen, and the Owner's actions. An action never
 * throws; what went wrong is on the screen it gives. `show` gets the new screen after each change.
 */
export function sortBatch(dir: string, server: BatchServer, show: (screen: Screen) => void) {
	let state = START;
	let screen = screenOf(state);
	/** one change of the Batch at a time */
	let busy = false;
	let closed = false;
	let poll: ReturnType<typeof setTimeout> | undefined;

	function set(change: Partial<State>) {
		if (closed) return;
		state = { ...state, ...change };
		screen = screenOf(state);
		show(screen);
	}

	/** Shows the Batch as the server has it now. The open Group and its Picks stay, if they still exist. */
	function setBatch(batch: BatchView) {
		const known = batch.photos.some((photo) => photo.id === state.selectedId);
		const selectedId = known ? state.selectedId : (batch.photos[0]?.id ?? '');
		const group = batch.groups.find((item) => item.photos.includes(selectedId));
		const stays = state.mode === 'group' && known && group !== undefined;
		set({
			batch,
			selectedId,
			mode: stays ? 'group' : 'batch',
			picks: stays ? state.picks.filter((id) => group.photos.includes(id)) : []
		});
	}

	async function change(call: () => Promise<BatchView>, after?: () => void) {
		if (busy || !state.batch) return;
		busy = true;
		set({ error: '' });
		try {
			setBatch(await call());
			after?.();
		} catch (reason) {
			set({ error: messageOf(reason) });
		} finally {
			busy = false;
		}
	}

	/** Follows a running Sorter, then shows the Batch with its Suggestions. */
	function follow(progress: api.SorterProgress) {
		set({ sorter: progress });
		if (!progress.running || closed) return;
		poll = setTimeout(async () => {
			try {
				const next = await server.sorterStatus(dir);
				if (!next.running) {
					set({ sorterError: next.error });
					setBatch(await server.loadBatch(dir));
				}
				follow(next);
			} catch (reason) {
				set({ sorterError: messageOf(reason), sorter: { ...progress, running: false } });
			}
		}, POLL_MS);
	}

	/** Selects the next undecided Photo after `from`, in the order on screen. Stays put when there is none. */
	function selectNextUndecided(from: string) {
		const ordered = screenOf(state).ordered;
		const at = ordered.findIndex((photo) => photo.id === from);
		const next = ordered.slice(at + 1).find((photo) => photo.decision === null);
		if (next) set({ selectedId: next.id, error: '' });
	}

	function leaveGroup() {
		const selectedId = screen.members[0]?.id ?? state.selectedId;
		set({ mode: 'batch', picks: [], error: '', selectedId });
	}

	show(screen);
	server
		.loadBatch(dir)
		.then(setBatch)
		.catch((reason) => set({ error: messageOf(reason) }));
	server
		.sorterStatus(dir)
		.then(follow)
		.catch(() => undefined);

	return {
		select(id: string) {
			set({ selectedId: id, error: '' });
		},

		/** Moves to the next or the previous Photo on screen. */
		step(delta: 1 | -1) {
			const shown = state.mode === 'group' ? screen.members : screen.ordered;
			const at = shown.findIndex((photo) => photo.id === state.selectedId);
			const next = shown[Math.min(shown.length - 1, Math.max(0, at + delta))];
			if (next) set({ selectedId: next.id, error: '' });
		},

		toggleOrder() {
			set({ order: state.order === 'time' ? 'score' : 'time' });
		},

		/** Keeps or rejects the selected Photo; K and X then go to the next undecided Photo. */
		decide(decision: Decision | null) {
			const id = state.selectedId;
			return change(
				() => server.setDecision(dir, id, decision),
				decision === null ? undefined : () => selectNextUndecided(id)
			);
		},

		link(action: 'join' | 'split') {
			const id = state.selectedId;
			return change(() => server.setLink(dir, id, action));
		},

		undo() {
			return change(() => server.undoChange(dir));
		},

		/** Opens the Group of the selected Photo, if it is in one. */
		enterGroup() {
			if (screen.members.length > 0) set({ mode: 'group', picks: [], error: '' });
		},

		leaveGroup,

		/** Marks a Photo of the open Group as a Pick, or takes the mark off. */
		togglePick(id: string | undefined) {
			if (!id) return;
			const picks = state.picks.includes(id)
				? state.picks.filter((pick) => pick !== id)
				: [...state.picks, id];
			set({ picks, error: '' });
		},

		takeSuggestions() {
			set({ picks: screen.suggested.map((photo) => photo.id), error: '' });
		},

		/** Keeps the Picks, rejects the other Photos of the Group and goes back to the Batch. */
		finishGroup() {
			const { selectedId, picks } = state;
			return change(() => server.finishGroup(dir, selectedId, picks), leaveGroup);
		},

		/** Asks for a Critique of the selected Photo. The Owner can go on while it runs. */
		async critique() {
			const id = state.selectedId;
			if (!id || state.critiquing) return;
			set({ critiquing: { id, started: Date.now() }, critiqueError: null });
			try {
				setBatch(await server.askCritique(dir, id));
			} catch (reason) {
				set({ critiqueError: { id, message: messageOf(reason) } });
			}
			set({ critiquing: null });
		},

		async runSorter() {
			if (!state.batch || state.sorter?.running) return;
			set({ sorterError: '' });
			try {
				follow(await server.startSorterRun(dir));
			} catch (reason) {
				set({ sorterError: messageOf(reason) });
			}
		},

		async copyKeepers() {
			if (!state.batch || busy || state.copying) return;
			set({ copying: true, copyMessage: '', copyError: '' });
			try {
				const { result, view } = await server.copyKeepersRun(dir);
				setBatch(view);
				set({
					copyMessage: `Copied ${result.copied} · already there ${result.skipped} · updated ${result.updated} · removed ${result.removed}`,
					copyError: result.warnings.join(' · ')
				});
			} catch (reason) {
				set({ copyError: messageOf(reason) });
			}
			set({ copying: false });
		},

		/** The page is gone: nothing more is shown. */
		close() {
			closed = true;
			clearTimeout(poll);
		}
	};
}
