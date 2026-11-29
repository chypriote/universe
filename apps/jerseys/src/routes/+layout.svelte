<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import Signature from '@universe/showcase/components/Signature.svelte';
	import ShareMeta from '@universe/showcase/components/ShareMeta.svelte';
	import SkipLink from '@universe/showcase/components/SkipLink.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<ShareMeta
	title="Jerseys"
	description="Nico's football jersey collection and wishlist."
	image="/og.png"
/>

<SkipLink />

<!-- layer.safe-area: page-color strip over the top inset, above the sticky bar. -->
<div
	aria-hidden="true"
	class="pointer-events-none fixed inset-x-0 top-0 z-(--layer-safe-area) h-[env(safe-area-inset-top)] bg-background"
></div>

<div class="min-h-dvh bg-background text-foreground">
	{@render children()}
	<Signature label="Nico's jerseys" />
</div>
