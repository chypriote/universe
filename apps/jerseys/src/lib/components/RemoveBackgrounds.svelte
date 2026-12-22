<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { cleanMainPictures } from '#lib/clean-pictures';
	import type { KitView } from '#lib/server/catalog/types';
	import Button from '@universe/showcase/components/Button.svelte';

	let { kits }: { kits: KitView[] } = $props();

	let running = $state(false);
	let message = $state<string | null>(null);

	/**
	 * Removes the flat background of every Main Picture, one after the other, in the browser.
	 * A picture already without one is left as it is, so the button can be pressed again.
	 */
	async function run() {
		running = true;
		message = null;
		let result;
		try {
			result = await cleanMainPictures(kits, {
				recheck: true,
				onProgress: (current, total) => (message = `${current} of ${total}…`)
			});
		} finally {
			running = false;
			await invalidateAll();
		}
		const { total, changed, failed } = result;
		message = `${changed} changed of ${total}${failed ? `, ${failed} failed` : ''}.`;
	}
</script>

<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
	<Button loading={running} onclick={run}>Remove picture backgrounds</Button>
	{#if message}
		<p class="text-sm text-muted-foreground" aria-live="polite">{message}</p>
	{/if}
</div>
