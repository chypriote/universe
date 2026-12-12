<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import {
		askCritique,
		copyKeepersRun,
		finishGroup,
		imageUrl,
		loadBatch,
		setDecision,
		setLink,
		sorterStatus,
		startSorterRun,
		undoChange,
		type SorterProgress
	} from '#lib/client/api';
	import CritiquePanel from '#lib/client/CritiquePanel.svelte';
	import { decodeFolder } from '#lib/folder-id';
	import type { BatchPhoto, BatchView } from '#lib/types';

	let batch = $state<BatchView | null>(null);
	let error = $state('');
	let selectedId = $state('');
	let busy = $state(false);
	/** `time`: capture order; `score`: the global Score, Photos without a Critique last */
	let order = $state<'time' | 'score'>('time');
	let critiquing = $state<{ id: string; started: number } | null>(null);
	let now = $state(Date.now());
	let critiqueError = $state('');
	let sorter = $state<SorterProgress | null>(null);
	let sorterError = $state('');
	let copyMessage = $state('');
	let copyError = $state('');
	/** `batch` shows every Photo; `group` shows the shots of one Group and marks Picks */
	let mode = $state<'batch' | 'group'>('batch');
	let groupNumber = $state(0);
	let groupSelected = $state(0);
	let picks = $state<string[]>([]);

	const dir = $derived(decodeFolder(page.params.folder ?? ''));
	const steps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
	const ordered = $derived<BatchPhoto[]>(
		batch
			? order === 'time'
				? batch.photos
				: [...batch.photos].sort(
						(a, b) =>
							(b.critique?.score ?? -1) - (a.critique?.score ?? -1) ||
							batch!.photos.indexOf(a) - batch!.photos.indexOf(b)
					)
			: []
	);
	const current = $derived<BatchPhoto | undefined>(
		ordered.find((photo) => photo.id === selectedId) ?? ordered[0]
	);
	const position = $derived(current ? ordered.indexOf(current) : 0);
	const members = $derived<BatchPhoto[]>(
		batch ? batch.photos.filter((photo) => photo.group?.group === groupNumber) : []
	);
	const groupCurrent = $derived<BatchPhoto | undefined>(members[groupSelected]);

	function show(view: BatchView) {
		batch = view;
		error = '';
		if (!view.photos.some((photo) => photo.id === selectedId)) {
			selectedId = view.photos[0]?.id ?? '';
		}
	}

	function fail(reason: unknown) {
		error = reason instanceof Error ? reason.message : String(reason);
	}

	$effect(() => {
		const target = dir;
		if (!target) return;
		batch = null;
		selectedId = '';
		mode = 'batch';
		loadBatch(target).then(show).catch(fail);
		sorterStatus(target)
			.then((progress) => (sorter = progress))
			.catch(() => undefined);
	});

	function time(iso: string) {
		return new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'medium' });
	}

	/** Runs one server call, then shows the Batch it returns. */
	async function run(call: () => Promise<BatchView>, after?: () => void) {
		if (busy) return;
		busy = true;
		try {
			show(await call());
			after?.();
		} catch (reason) {
			fail(reason);
		} finally {
			busy = false;
		}
	}

	/** Starts the Sorter in the background, then polls until it stops and reloads the Batch. */
	function runSorter() {
		if (!batch) return;
		sorterError = '';
		startSorterRun(batch.dir)
			.then((progress) => (sorter = progress))
			.catch(
				(reason: unknown) =>
					(sorterError = reason instanceof Error ? reason.message : String(reason))
			);
	}

	$effect(() => {
		const target = batch?.dir;
		if (!target || !sorter?.running) return;
		const timer = setInterval(async () => {
			try {
				const progress = await sorterStatus(target);
				sorter = progress;
				if (!progress.running) {
					sorterError = progress.error;
					show(await loadBatch(target));
				}
			} catch (reason) {
				sorterError = reason instanceof Error ? reason.message : String(reason);
				sorter = { ...sorter!, running: false };
			}
		}, 1000);
		return () => clearInterval(timer);
	});

	function copyKeepers() {
		if (!batch || busy) return;
		copyMessage = '';
		copyError = '';
		copyKeepersRun(batch.dir)
			.then(({ result, view }) => {
				show(view);
				copyMessage = `Copied ${result.copied} · already there ${result.skipped} · updated ${result.updated} · removed ${result.removed}`;
				copyError = result.warnings.join(' · ');
			})
			.catch((reason: unknown) => {
				copyError = reason instanceof Error ? reason.message : String(reason);
			});
	}

	function takeSuggestions() {
		picks = members.filter((photo) => photo.suggestion).map((photo) => photo.id);
	}

	const suggested = $derived(members.filter((photo) => photo.suggestion));

	function ask() {
		if (!batch || !current || critiquing) return;
		const id = current.id;
		critiquing = { id, started: Date.now() };
		critiqueError = '';
		askCritique(batch.dir, id)
			.then((view) => show(view))
			.catch((reason: unknown) => {
				critiqueError = reason instanceof Error ? reason.message : String(reason);
			})
			.finally(() => (critiquing = null));
	}

	$effect(() => {
		if (!critiquing) return;
		now = Date.now();
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});

	function step(delta: number) {
		const index = Math.min(ordered.length - 1, Math.max(0, position + delta));
		selectedId = ordered[index]?.id ?? selectedId;
	}

	function decide(decision: 'kept' | 'rejected' | null) {
		if (!batch || !current) return;
		const id = current.id;
		run(() => setDecision(batch!.dir, id, decision));
	}

	function link(action: 'join' | 'split') {
		if (!batch || !current) return;
		const id = current.id;
		run(() => setLink(batch!.dir, id, action));
	}

	function enterGroup() {
		const member = current?.group;
		if (!member || member.group === null) return;
		groupNumber = member.group;
		groupSelected = member.place - 1;
		picks = [];
		mode = 'group';
	}

	function leaveGroup() {
		mode = 'batch';
		picks = [];
		const first = batch?.photos.findIndex((photo) => photo.group?.group === groupNumber) ?? -1;
		if (first >= 0) selectedId = batch?.photos[first].id ?? selectedId;
	}

	function togglePick(index: number) {
		const photo = members[index];
		if (!photo) return;
		picks = picks.includes(photo.id) ? picks.filter((id) => id !== photo.id) : [...picks, photo.id];
	}

	function finish() {
		if (!batch || !groupCurrent) return;
		const anchor = groupCurrent.id;
		run(() => finishGroup(batch!.dir, anchor, picks), leaveGroup);
	}

	function onkeydown(event: KeyboardEvent) {
		if (!batch || event.ctrlKey || event.metaKey || event.altKey) return;
		if (mode === 'group') {
			handleGroupKey(event);
			return;
		}
		const key = event.key.toLowerCase();
		const handled: Record<string, () => void> = {
			ArrowRight: () => step(1),
			ArrowLeft: () => step(-1),
			c: () => ask(),
			o: () => (order = order === 'time' ? 'score' : 'time'),
			r: () => runSorter(),
			k: () => decide('kept'),
			x: () => decide('rejected'),
			u: () => decide(null),
			j: () => link('join'),
			s: () => link('split'),
			z: () => run(() => undoChange(batch!.dir)),
			Enter: () => enterGroup(),
			Escape: () => goto(resolve('/'))
		};
		const action = handled[event.key] ?? handled[key];
		if (!action) return;
		event.preventDefault();
		action();
	}

	function handleGroupKey(event: KeyboardEvent) {
		const digit = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : -1;
		const handled: Record<string, () => void> = {
			ArrowRight: () => (groupSelected = Math.min(members.length - 1, groupSelected + 1)),
			ArrowLeft: () => (groupSelected = Math.max(0, groupSelected - 1)),
			' ': () => togglePick(groupSelected),
			Enter: () => finish(),
			a: () => takeSuggestions(),
			A: () => takeSuggestions(),
			Escape: () => leaveGroup()
		};
		if (digit >= 0) {
			event.preventDefault();
			togglePick(digit);
			return;
		}
		const action = handled[event.key];
		if (!action) return;
		event.preventDefault();
		action();
	}
</script>

<svelte:window {onkeydown} />

<header class="top">
	<a class="brand" href={resolve('/')}>[ LOUPE ]</a>
	{#if batch}
		<span class="name">{batch.name}</span>
		<span class="readout">GRP {batch.groups}</span>
		<button class="primary copy-button" onclick={copyKeepers}>Copy keepers</button>
		{#if sorter?.running}
			<span class="readout sorter">
				SORTER <span class="meter" aria-hidden="true">
					{#each steps as step (step)}<i
							class:on={step <= Math.round((sorter.done / Math.max(1, sorter.total)) * 10)}
						></i>{/each}
				</span>
				<span class="amber">GRP {String(sorter.done).padStart(2, '0')} / {sorter.total}</span>
			</span>
		{:else if mode === 'batch'}
			<button class="sorter-button" onclick={runSorter}>Run Sorter</button>
		{/if}
		<span class="counts readout">
			{#if mode === 'group'}
				<span class="amber">GROUP {String(groupNumber).padStart(2, '0')}</span>
				<span>PICK {picks.length} / {members.length}</span>
			{:else}
				<span>K <span class="amber">{String(batch.counts.kept).padStart(3, '0')}</span></span>
				<span>X {String(batch.counts.rejected).padStart(3, '0')}</span>
				<span>U {String(batch.counts.undecided).padStart(3, '0')} / {batch.counts.total}</span>
			{/if}
		</span>
	{/if}
</header>

{#if sorterError}
	<p class="error pad">Sorter: {sorterError}</p>
{/if}
{#if copyMessage || copyError}
	<p class="readout pad">{copyMessage}</p>
	{#if copyError}<p class="error pad">{copyError}</p>{/if}
{/if}
{#if error}
	<p class="error pad">{error}</p>
{:else if !batch}
	<p class="readout pad">Reading the folder…</p>
{:else if batch.photos.length === 0}
	<p class="readout pad">No Photos in this folder.</p>
{:else if mode === 'group' && groupCurrent}
	<section class="view">
		<div class="stage">
			<div class="photo">
				<div class="frame">
					<img
						src={imageUrl(batch.dir, groupCurrent.id, 'preview')}
						alt={groupCurrent.names.join(', ')}
					/>
					<span class="corner tl"></span><span class="corner tr"></span>
					<span class="corner bl"></span><span class="corner br"></span>
				</div>
				<p class="readout readline">
					<span class="text">{groupCurrent.names.join(' + ')}</span>
					<span>{time(groupCurrent.captureTime)}</span>
					<span class="amber">{groupSelected + 1} / {members.length}</span>
				</p>
			</div>
			<aside class="panel" aria-label="Sorter suggestions">
				<div class="readout">// SORTER SUGGESTIONS</div>
				{#if suggested.length > 0}
					{#each suggested as photo (photo.id)}
						<section class="criterion">
							<div class="readout"><span>{photo.frame}</span><span class="amber">AI</span></div>
							<p>{photo.suggestion?.reason}</p>
						</section>
					{/each}
					<button class="take" onclick={takeSuggestions}>Take suggestions [A]</button>
				{:else}
					<p class="readout">No suggestions for this Group.</p>
				{/if}
			</aside>
		</div>
		<ol class="strip group">
			{#each members as photo, index (photo.id)}
				<li>
					<button
						class="thumb"
						class:selected={index === groupSelected}
						class:picked={picks.includes(photo.id)}
						onclick={() => (groupSelected = index)}
						aria-label={photo.names.join(', ')}
					>
						<img src={imageUrl(batch.dir, photo.id, 'thumb')} alt="" loading="lazy" />
						{#if picks.includes(photo.id)}<span class="tag pick">PICK</span>{/if}
					</button>
					<span class="readout">[{index + 1}] {photo.frame}</span>
				</li>
			{/each}
		</ol>
	</section>
	<footer class="keys readout">
		<span>[←→] move</span>
		<span>[Space] or [1-9] pick</span>
		<span>[A] take suggestions</span>
		<span>[Enter] finish group</span>
		<span>[Esc] leave, no change</span>
	</footer>
{:else if current}
	<section class="view">
		<div class="stage">
			<div class="photo">
				<div class="frame">
					<img src={imageUrl(batch.dir, current.id, 'preview')} alt={current.names.join(', ')} />
					<span class="corner tl"></span><span class="corner tr"></span>
					<span class="corner bl"></span><span class="corner br"></span>
				</div>
				<p class="readout readline">
					<span class="text">{current.names.join(' + ')}</span>
					<span>{time(current.captureTime)}{current.captureFromExif ? '' : ' (file time)'}</span>
					{#if current.group}
						<span class="amber">
							GRP {String(current.group.group).padStart(2, '0')} · {current.group.place}/{current
								.group.size}
						</span>
					{/if}
					{#if current.suggestion}
						<span class="amber">▸ SORTER: {current.suggestion.reason}</span>
					{/if}
					<span class="amber">
						{position + 1} / {batch.photos.length}{order === 'score' ? ' · BY SCORE' : ''}
					</span>
				</p>
			</div>
			<CritiquePanel
				critique={current.critique}
				running={critiquing?.id === current.id
					? Math.floor((now - critiquing.started) / 1000)
					: null}
				error={critiqueError}
			/>
		</div>
		<ol class="strip">
			{#each ordered as photo, index (photo.id)}
				<li class:rejected={photo.decision === 'rejected'} class:grouped={photo.group !== null}>
					<button
						class="thumb"
						class:selected={index === position}
						onclick={() => (selectedId = photo.id)}
						aria-label={photo.names.join(', ')}
					>
						<img src={imageUrl(batch!.dir, photo.id, 'thumb')} alt="" loading="lazy" />
						{#if photo.decision === 'kept'}<span class="tag keep">KEEP</span>{/if}
						{#if photo.decision === 'rejected'}<span class="tag rej">REJ</span>{/if}
						{#if photo.suggestion}<span class="tag ai">AI</span>{/if}
					</button>
					<span class="readout">{photo.frame}</span>
				</li>
			{/each}
		</ol>
	</section>
	<footer class="keys readout">
		<span>[K] keep</span>
		<span>[X] reject</span>
		<span>[U] undecided</span>
		<span>[J] join next</span>
		<span>[S] split</span>
		<span>[Enter] group</span>
		<span>[C] critique</span>
		<span>[O] order</span>
		<span>[Z] undo</span>
		<span>[←→] move</span>
		<span>[Esc] back</span>
	</footer>
{/if}

<style>
	.top {
		height: 48px;
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 0 16px;
		border-bottom: 1px solid var(--rule);
	}
	.brand {
		color: var(--amber);
		font-weight: 700;
		letter-spacing: 0.06em;
		text-decoration: none;
	}
	.counts {
		margin-left: auto;
		display: flex;
		gap: 16px;
	}
	.pad {
		padding: 16px;
	}
	.view {
		display: grid;
		gap: 12px;
		padding: 12px 16px;
		height: calc(100vh - 48px - 40px - 130px);
		min-height: 360px;
		grid-template-rows: 1fr auto;
	}
	.stage {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(320px, 380px);
		gap: 16px;
		min-height: 0;
	}
	.photo {
		display: grid;
		grid-template-rows: 1fr auto;
		gap: 12px;
		min-height: 0;
	}
	.frame {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 0;
		padding: 14px;
	}
	.frame img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}
	.corner {
		position: absolute;
		width: 28px;
		height: 28px;
		border: 0 solid var(--text);
	}
	.tl {
		top: 0;
		left: 0;
		border-top-width: 2px;
		border-left-width: 2px;
	}
	.tr {
		top: 0;
		right: 0;
		border-top-width: 2px;
		border-right-width: 2px;
	}
	.bl {
		bottom: 0;
		left: 0;
		border-bottom-width: 2px;
		border-left-width: 2px;
	}
	.br {
		bottom: 0;
		right: 0;
		border-bottom-width: 2px;
		border-right-width: 2px;
	}
	.readline {
		display: flex;
		gap: 16px;
		flex-wrap: wrap;
		margin: 0;
	}
	.readline .text {
		color: var(--text);
	}
	.strip {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		list-style: none;
		margin: 0;
		padding: 0 0 4px;
	}
	.strip li {
		display: grid;
		gap: 4px;
		flex: 0 0 auto;
	}
	.strip li.grouped {
		border-bottom: 2px solid var(--muted);
	}
	.strip li.rejected .thumb img {
		opacity: 0.4;
	}
	.strip.group {
		gap: 16px;
	}
	.strip.group .thumb {
		width: 144px;
		height: 96px;
	}
	.thumb {
		position: relative;
		width: 96px;
		height: 64px;
		padding: 0;
		border: 0;
	}
	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.thumb.selected {
		outline: 2px solid var(--amber);
		outline-offset: 2px;
	}
	.thumb.picked {
		outline: 1px solid var(--amber);
		outline-offset: -1px;
	}
	.tag {
		position: absolute;
		top: 4px;
		left: 4px;
		padding: 0 4px;
		font-size: 10px;
		letter-spacing: 0.06em;
	}
	.tag.keep {
		background: var(--amber);
		color: var(--on-amber);
	}
	.tag.pick {
		border: 1px solid var(--amber);
		color: var(--amber);
		background: var(--black);
	}
	.tag.rej {
		top: 50%;
		left: 4px;
		right: 4px;
		text-decoration: line-through;
		color: var(--text);
		background: var(--black);
	}
	.sorter {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.meter {
		display: inline-flex;
		gap: 2px;
		margin-left: 4px;
	}
	.meter i {
		width: 6px;
		height: 8px;
		background: var(--meter-off);
	}
	.meter i.on {
		background: var(--amber);
	}
	.copy-button {
		height: 28px;
		margin-left: 8px;
	}
	.sorter-button {
		height: 28px;
		margin-left: 8px;
	}
	.panel {
		border-left: 1px solid var(--rule);
		padding-left: 16px;
		display: grid;
		align-content: start;
		gap: 8px;
		min-height: 0;
		overflow: auto;
	}
	.criterion {
		border-top: 1px solid var(--rule);
		padding-top: 8px;
	}
	.criterion p {
		margin: 4px 0 0;
		color: var(--text-soft);
		line-height: 1.55;
	}
	.take {
		justify-self: start;
		height: 32px;
		padding: 0 12px;
	}
	.tag.ai {
		top: auto;
		bottom: 4px;
		left: auto;
		right: 4px;
		border: 1px solid var(--amber);
		color: var(--amber);
		background: var(--black);
	}
	.keys {
		display: flex;
		flex-wrap: wrap;
		gap: 24px;
		padding: 8px 16px;
		border-top: 1px solid var(--rule);
	}
	@media (max-width: 900px) {
		.view {
			height: auto;
		}
		.stage {
			grid-template-columns: 1fr;
		}
	}
</style>
