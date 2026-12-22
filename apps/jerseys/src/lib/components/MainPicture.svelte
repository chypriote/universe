<script lang="ts">
	import { page } from '$app/state';
	import { storeThumb } from '@universe/showcase/thumbnail';
	import { smallCopyUrl } from '#lib/pictures';
	import ShirtOutline from './ShirtOutline.svelte';

	let { url = null }: { url?: string | null } = $props();

	// The tile asks for the small copy first, then the Main Picture. An extra Picture has no copy.
	// Only the Owner stores a missing copy.
	let copyFailed = $state(false);
	let failed = $state(false);
	let img = $state<HTMLImageElement | null>(null);
	const copyUrl = $derived(url ? smallCopyUrl(url) : null);
	const src = $derived(copyFailed ? url : (copyUrl ?? url));

	$effect(() => {
		void url;
		copyFailed = false;
		failed = false;
	});

	// A failed request: the copy falls back to the Main Picture, and a failed picture shows the outline.
	function fallback() {
		if (copyFailed || !copyUrl) failed = true;
		else copyFailed = true;
	}

	// An image can fail before hydration, so the error event is already gone.
	$effect(() => {
		if (img && img.complete && img.naturalWidth === 0) fallback();
	});

	// Hydration keeps the `src` of the server-rendered image even when the page state now asks for
	// another one (a browser that restores the search field on reload filters the list while the
	// page hydrates). Set it again once hydrated.
	$effect(() => {
		if (img && src && img.getAttribute('src') !== src) img.src = src;
	});

	function onloaded() {
		if (copyFailed && page.data.isOwner && copyUrl && img) storeThumb(copyUrl, img, 'contain');
	}
</script>

{#if url && !failed}
	<img
		bind:this={img}
		{src}
		alt=""
		loading="lazy"
		class="size-full object-contain p-[8%] mix-blend-multiply dark:mix-blend-normal"
		onerror={fallback}
		onload={onloaded}
	/>
{:else}
	<ShirtOutline class="size-4/5" />
{/if}
