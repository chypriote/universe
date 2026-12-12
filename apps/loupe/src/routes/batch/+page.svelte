<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { BatchView, PhotoView } from '$lib/types';

	let batch = $state<BatchView | null>(null);
	let error = $state('');
	let selected = $state(0);

	const dir = $derived(page.url.searchParams.get('dir') ?? '');
	const current = $derived<PhotoView | undefined>(batch?.photos[selected]);

	$effect(() => {
		const target = dir;
		if (!target) return;
		batch = null;
		error = '';
		selected = 0;
		fetch(`/api/batch?dir=${encodeURIComponent(target)}`)
			.then(async (response) => {
				if (!response.ok) throw new Error((await response.json()).message);
				batch = await response.json();
			})
			.catch((reason: Error) => (error = reason.message));
	});

	function url(photo: PhotoView, size: 'preview' | 'thumb') {
		return `/api/image?dir=${encodeURIComponent(dir)}&id=${encodeURIComponent(photo.id)}&size=${size}`;
	}

	function time(iso: string) {
		return new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'medium' });
	}

	function onkeydown(event: KeyboardEvent) {
		if (!batch) return;
		if (event.key === 'ArrowRight') {
			selected = Math.min(batch.photos.length - 1, selected + 1);
		} else if (event.key === 'ArrowLeft') {
			selected = Math.max(0, selected - 1);
		} else if (event.key === 'Escape') {
			goto(resolve('/'));
			return;
		} else {
			return;
		}
		event.preventDefault();
	}
</script>

<svelte:window {onkeydown} />

<header class="top">
	<a class="brand" href={resolve('/')}>[ LOUPE ]</a>
	{#if batch}
		<span class="name">{batch.name}</span>
		<span class="readout">{batch.photos.length} photos</span>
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
			<img src={url(current, 'preview')} alt={current.names.join(', ')} />
			<span class="corner tl"></span><span class="corner tr"></span>
			<span class="corner bl"></span><span class="corner br"></span>
		</div>
		<p class="readout readline">
			<span class="text">{current.names.join(' + ')}</span>
			<span>{time(current.captureTime)}{current.captureFromExif ? '' : ' (file time)'}</span>
			<span class="amber">{selected + 1} / {batch.photos.length}</span>
		</p>
		<ol class="strip">
			{#each batch.photos as photo, index (photo.id)}
				<li>
					<button
						class="thumb"
						class:selected={index === selected}
						onclick={() => (selected = index)}
						aria-label={photo.names.join(', ')}
					>
						<img src={url(photo, 'thumb')} alt="" loading="lazy" />
					</button>
					<span class="readout">{photo.frame}</span>
				</li>
			{/each}
		</ol>
	</section>
	<footer class="keys readout">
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
	.name {
		color: var(--text);
	}
	.pad {
		padding: 16px;
	}
	.view {
		display: grid;
		gap: 12px;
		padding: 12px 16px;
		height: calc(100vh - 48px - 48px - 130px);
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
	.thumb {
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
	.keys {
		display: flex;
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
