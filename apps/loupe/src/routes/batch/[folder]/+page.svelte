<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import * as server from '#lib/client/api';
	import CritiquePanel from '#lib/client/CritiquePanel.svelte';
	import { sortBatch, type Screen } from '#lib/client/sorting';
	import { leavesKeyToControl } from '#lib/client/keys';
	import { scrollToReveal } from '#lib/client/strip';
	import { decodeFolder } from '#lib/folder-id';

	const { imageUrl } = server;
	const steps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
	const dir = $derived(decodeFolder(page.params.folder ?? ''));

	let sorting = $state.raw<ReturnType<typeof sortBatch>>();
	let screen = $state.raw<Screen>();
	let now = $state(Date.now());

	$effect(() => {
		if (!dir) return;
		const opened = sortBatch(dir, server, (next) => (screen = next));
		sorting = opened;
		return () => opened.close();
	});

	const batch = $derived(screen?.batch);
	const current = $derived(screen?.current);
	const members = $derived(screen?.members ?? []);
	const picks = $derived(screen?.picks ?? []);
	const inGroup = $derived(screen?.mode === 'group');
	const critiquing = $derived(screen?.critiquing);

	/** Keeps the selected thumbnail of the Batch strip in view, without animation. */
	$effect(() => {
		if (!current) return;
		const strip = document.querySelector<HTMLElement>('ol.strip');
		const thumb = strip?.querySelector<HTMLElement>('.thumb.selected');
		if (!strip || !thumb) return;
		const item = thumb.getBoundingClientRect();
		const view = strip.getBoundingClientRect();
		strip.scrollLeft += scrollToReveal(
			{ left: item.left, right: item.right },
			{ left: view.left, right: view.right }
		);
	});

	$effect(() => {
		if (!critiquing) return;
		now = Date.now();
		const timer = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(timer);
	});

	function time(iso: string) {
		return new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'medium' });
	}

	type Keys = Record<string, () => void>;

	function batchKeys(sort: NonNullable<typeof sorting>): Keys {
		return {
			arrowright: () => sort.step(1),
			arrowleft: () => sort.step(-1),
			c: sort.critique,
			o: sort.toggleOrder,
			r: sort.runSorter,
			g: () => goto(resolve('/settings')),
			k: () => sort.decide('kept'),
			x: () => sort.decide('rejected'),
			u: () => sort.decide(null),
			j: () => sort.link('join'),
			s: () => sort.link('split'),
			z: sort.undo,
			enter: sort.enterGroup,
			escape: () => goto(resolve('/'))
		};
	}

	function groupKeys(sort: NonNullable<typeof sorting>): Keys {
		const keys: Keys = {
			arrowright: () => sort.step(1),
			arrowleft: () => sort.step(-1),
			' ': () => sort.togglePick(current?.id),
			enter: sort.finishGroup,
			a: sort.takeSuggestions,
			escape: sort.leaveGroup
		};
		for (let n = 1; n <= 9; n++) keys[n] = () => sort.togglePick(members[n - 1]?.id);
		return keys;
	}

	function onkeydown(event: KeyboardEvent) {
		if (!sorting || !batch || event.ctrlKey || event.metaKey || event.altKey) return;
		if (leavesKeyToControl(event.key, event.target as Element | null)) return;
		const keys = inGroup ? groupKeys(sorting) : batchKeys(sorting);
		const action = keys[event.key.toLowerCase()];
		if (!action) return;
		event.preventDefault();
		action();
	}
</script>

<svelte:head><title>{batch ? batch.name + ' · Loupe' : 'Loupe'}</title></svelte:head>

<svelte:window {onkeydown} />

<div class="page">
	<header class="top">
		<a class="brand" href={resolve('/')}>[ LOUPE ]</a>
		{#if batch}
			<h1 class="name">{batch.name}</h1>
			<span class="readout">GRP {batch.groups.length}</span>
			<button class="primary copy-button" onclick={sorting?.copyKeepers} disabled={screen?.copying}>
				Copy keepers
			</button>
			{#if screen?.sorter?.running}
				{@const sorter = screen.sorter}
				<span class="readout sorter">
					SORTER <span class="meter" aria-hidden="true">
						{#each steps as step (step)}<i
								class:on={step <= Math.round((sorter.done / Math.max(1, sorter.total)) * 10)}
							></i>{/each}
					</span>
					<span class="amber">GRP {String(sorter.done).padStart(2, '0')} / {sorter.total}</span>
				</span>
			{:else if !inGroup}
				<button class="sorter-button" onclick={sorting?.runSorter}>Run Sorter</button>
			{/if}
			{#if screen?.copyMessage || screen?.copyError}
				<span class="readout copy-note">
					{screen.copyMessage}
					{#if screen.copyError}<span class="error" role="alert">
							ERROR {screen.copyError}
						</span>{/if}
				</span>
			{/if}
			<span class="counts readout">
				{#if inGroup}
					<span class="amber">GROUP {String(current?.group?.group).padStart(2, '0')}</span>
					<span>PICK {picks.length} / {members.length}</span>
				{:else}
					<span>K <span class="amber">{String(batch.counts.kept).padStart(3, '0')}</span></span>
					<span>X {String(batch.counts.rejected).padStart(3, '0')}</span>
					<span>U {String(batch.counts.undecided).padStart(3, '0')} / {batch.counts.total}</span>
				{/if}
			</span>
		{/if}
	</header>

	<main class="body">
		{#if screen?.sorterError}
			<p class="error pad" role="alert">ERROR Sorter: {screen.sorterError}</p>
		{/if}
		{#if screen?.error}
			<p class="error pad" role="alert">ERROR {screen.error}</p>
		{/if}
		{#if !screen || !batch}
			{#if !screen?.error}<p class="readout pad">Reading the folder…</p>{/if}
		{:else if batch.photos.length === 0}
			<p class="readout pad">No Photos in this folder.</p>
		{:else if inGroup && current}
			<section class="view">
				<div class="stage">
					<div class="photo">
						<div class="frame">
							<img
								src={imageUrl(batch.dir, current.id, 'preview')}
								alt={current.names.join(', ')}
							/>
							<span class="corner tl"></span><span class="corner tr"></span>
							<span class="corner bl"></span><span class="corner br"></span>
						</div>
						<p class="readout readline">
							<span class="text">{current.names.join(' + ')}</span>
							<span>{time(current.captureTime)}</span>
							<span class="amber">{members.indexOf(current) + 1} / {members.length}</span>
						</p>
					</div>
					<aside class="panel" aria-label="Sorter suggestions">
						<div class="readout">// SORTER SUGGESTIONS</div>
						{#if screen.suggested.length > 0}
							{#each screen.suggested as photo (photo.id)}
								<section class="criterion">
									<div class="readout"><span>{photo.frame}</span><span class="amber">AI</span></div>
									<p>{photo.suggestion?.reason}</p>
								</section>
							{/each}
							<button class="take" onclick={sorting?.takeSuggestions}>Take suggestions [A]</button>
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
								class:selected={photo.id === current.id}
								class:picked={picks.includes(photo.id)}
								onclick={() => sorting?.select(photo.id)}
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
							<img
								src={imageUrl(batch.dir, current.id, 'preview')}
								alt={current.names.join(', ')}
							/>
							<span class="corner tl"></span><span class="corner tr"></span>
							<span class="corner bl"></span><span class="corner br"></span>
						</div>
						<p class="readout readline">
							<span class="text">{current.names.join(' + ')}</span>
							<span>
								{time(current.captureTime)}{current.captureFromExif ? '' : ' (file time)'}
							</span>
							{#if current.group}
								<span class="amber">
									GRP {String(current.group.group).padStart(2, '0')} · {current.group
										.place}/{current.group.size}
								</span>
							{/if}
							{#if current.suggestion}
								<span class="amber">▸ SORTER: {current.suggestion.reason}</span>
							{/if}
							<span class="amber">
								{screen.ordered.indexOf(current) + 1} / {batch.photos.length}{screen.order ===
								'score'
									? ' · BY SCORE'
									: ''}
							</span>
						</p>
					</div>
					<CritiquePanel
						critique={current.critique}
						running={critiquing?.id === current.id
							? Math.floor((now - critiquing.started) / 1000)
							: null}
						error={screen.critiqueError?.id === current.id ? screen.critiqueError.message : ''}
					/>
				</div>
				<ol class="strip">
					{#each screen.ordered as photo (photo.id)}
						<li class:rejected={photo.decision === 'rejected'} class:grouped={photo.group !== null}>
							<button
								class="thumb"
								class:selected={photo.id === current.id}
								onclick={() => sorting?.select(photo.id)}
								aria-label={photo.names.join(', ')}
							>
								<img src={imageUrl(batch.dir, photo.id, 'thumb')} alt="" loading="lazy" />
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
				<span>[R] run Sorter</span>
				<span>[O] order</span>
				<span>[Z] undo</span>
				<span>[G] settings</span>
				<span>[←→] move</span>
				<span>[Esc] back</span>
			</footer>
		{/if}
	</main>
</div>

<style>
	.body {
		display: contents;
	}
	.name {
		margin: 0;
		font: inherit;
	}
	.page {
		display: flex;
		flex-direction: column;
		height: 100vh;
	}
	.top {
		min-height: 48px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 16px;
		padding: 8px 16px;
		border-bottom: 1px solid var(--rule);
	}
	.top > * {
		white-space: nowrap;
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
		flex: 1 1 auto;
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
		padding: 4px;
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
		font-size: 11px;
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
	.copy-note {
		white-space: normal;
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
		.page {
			height: auto;
			min-height: 100vh;
		}
		.view {
			flex: none;
			height: auto;
		}
		.stage {
			grid-template-columns: 1fr;
		}
	}
</style>
