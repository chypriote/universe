<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { imageUrl, loadBatch, setDecision, setLink, undoChange } from '#lib/client/api';
	import { decodeFolder } from '#lib/folder-id';
	import type { BatchPhoto, BatchView } from '#lib/types';

	let batch = $state<BatchView | null>(null);
	let error = $state('');
	let selected = $state(0);
	let busy = $state(false);

	const dir = $derived(decodeFolder(page.params.folder ?? ''));
	const current = $derived<BatchPhoto | undefined>(batch?.photos[selected]);

	function show(view: BatchView) {
		batch = view;
		error = '';
		selected = Math.min(selected, Math.max(0, view.photos.length - 1));
	}

	function fail(reason: unknown) {
		error = reason instanceof Error ? reason.message : String(reason);
	}

	$effect(() => {
		const target = dir;
		if (!target) return;
		batch = null;
		selected = 0;
		loadBatch(target).then(show).catch(fail);
	});

	function time(iso: string) {
		return new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'medium' });
	}

	async function decide(decision: 'kept' | 'rejected' | null) {
		if (!batch || !current || busy) return;
		busy = true;
		try {
			show(await setDecision(batch.dir, current.id, decision));
		} catch (reason) {
			fail(reason);
		} finally {
			busy = false;
		}
	}

	async function undo() {
		if (!batch || busy) return;
		busy = true;
		try {
			show(await undoChange(batch.dir));
		} catch (reason) {
			fail(reason);
		} finally {
			busy = false;
		}
	}

	async function link(action: 'join' | 'split') {
		if (!batch || !current || busy) return;
		busy = true;
		try {
			show(await setLink(batch.dir, current.id, action));
		} catch (reason) {
			fail(reason);
		} finally {
			busy = false;
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (!batch || event.ctrlKey || event.metaKey || event.altKey) return;
		const key = event.key.toLowerCase();
		const handled: Record<string, () => void> = {
			ArrowRight: () => (selected = Math.min(batch!.photos.length - 1, selected + 1)),
			ArrowLeft: () => (selected = Math.max(0, selected - 1)),
			k: () => decide('kept'),
			x: () => decide('rejected'),
			u: () => decide(null),
			j: () => link('join'),
			s: () => link('split'),
			z: () => undo(),
			Escape: () => goto(resolve('/'))
		};
		const action = handled[event.key] ?? handled[key];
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
		<span class="counts readout">
			<span>K <span class="amber">{String(batch.counts.kept).padStart(3, '0')}</span></span>
			<span>X {String(batch.counts.rejected).padStart(3, '0')}</span>
			<span>U {String(batch.counts.undecided).padStart(3, '0')} / {batch.counts.total}</span>
		</span>
	{/if}
</header>

{#if error}
	<p class="error pad">{error}</p>
{:else if !batch}
	<p class="readout pad">Reading the folder…</p>
{:else if batch.photos.length === 0}
	<p class="readout pad">No Photos in this folder.</p>
{:else if current}
	<section class="view">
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
					GRP {String(current.group.group).padStart(2, '0')} · {current.group.place}/{current.group
						.size}
				</span>
			{/if}
			<span class="amber">{selected + 1} / {batch.photos.length}</span>
		</p>
		<ol class="strip">
			{#each batch.photos as photo, index (photo.id)}
				<li class:rejected={photo.decision === 'rejected'} class:grouped={photo.group !== null}>
					<button
						class="thumb"
						class:selected={index === selected}
						onclick={() => (selected = index)}
						aria-label={photo.names.join(', ')}
					>
						<img src={imageUrl(batch!.dir, photo.id, 'thumb')} alt="" loading="lazy" />
						{#if photo.decision === 'kept'}<span class="tag keep">KEEP</span>{/if}
						{#if photo.decision === 'rejected'}<span class="tag rej">REJ</span>{/if}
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
		grid-template-rows: 1fr auto auto;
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
	.tag.rej {
		top: 50%;
		left: 4px;
		right: 4px;
		text-decoration: line-through;
		color: var(--text);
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
	}
</style>
