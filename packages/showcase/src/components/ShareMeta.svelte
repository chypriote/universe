<script lang="ts">
	import { page } from '$app/state';

	type Props = {
		title: string;
		description: string;
		/** Path under the app's own origin, for example `/og.png`. Omit for no preview image. */
		image?: string;
	};

	let { title, description, image }: Props = $props();
</script>

<svelte:head>
	<meta name="description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={page.url.href} />
	{#if image}
		<meta property="og:image" content={new URL(image, page.url.origin).href} />
	{/if}
	<meta name="twitter:card" content={image ? 'summary_large_image' : 'summary'} />
</svelte:head>
