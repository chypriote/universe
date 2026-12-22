<script lang="ts">
	import FilterIcon from '@lucide/svelte/icons/sliders-horizontal';
	import SearchIcon from '@lucide/svelte/icons/search';
	import type { Snippet } from 'svelte';
	import { Button } from './ui/button/index.js';
	import Tabs from './Tabs.svelte';
	import ThemeToggle from './ThemeToggle.svelte';

	let {
		title,
		current,
		links,
		chips,
		login,
		action,
		count,
		searchBox,
		controls,
		searchActive = false,
		filtersActive = false
	}: {
		/** The page title, rendered inside the `<h1>`. */
		title: Snippet;
		current: string;
		/** The app's lists for Tabs, `href` already resolved. */
		links: { key: string; href: string; label: string }[];
		chips?: Snippet;
		/** LoginAction, in the title row. */
		login?: Snippet;
		/** Add button (Owner), next to the tabs. */
		action?: Snippet;
		/** One Chip, after the Add button, in the tabs row. */
		count?: Snippet;
		/** SearchField. */
		searchBox?: Snippet;
		/** Filters, Selects, SortDirection. */
		controls?: Snippet;
		/** Show a dot on the closed toggle when a search or filter is set. */
		searchActive?: boolean;
		filtersActive?: boolean;
	} = $props();

	// Below `sm`, search and filters sit behind icon toggles; from `sm` up they are always shown.
	let panel = $state<'search' | 'filters' | null>(null);

	function toggle(next: 'search' | 'filters') {
		panel = panel === next ? null : next;
	}

	// The bar height depends on wrapping and breakpoint, so measure the row that sticks (the whole header from `sm` up, the tabs row below).
	let header = $state<HTMLElement>();
	let tabsRow = $state<HTMLElement>();

	$effect(() => {
		const root = document.documentElement;
		const fromSm = matchMedia('(min-width: 40rem)');
		const update = () => {
			const sticky = fromSm.matches ? header : tabsRow;
			root.style.setProperty('--sticky-bar-height', `${sticky?.offsetHeight ?? 0}px`);
		};
		const observer = new ResizeObserver(update);
		if (header) observer.observe(header);
		if (tabsRow) observer.observe(tabsRow);
		fromSm.addEventListener('change', update);
		update();
		return () => {
			observer.disconnect();
			fromSm.removeEventListener('change', update);
			root.style.removeProperty('--sticky-bar-height');
		};
	});
</script>

{#snippet toggleButton(key: 'search' | 'filters', label: string, active: boolean)}
	<Button
		variant={panel === key ? 'default' : 'neutral'}
		size="icon"
		class="sm:hidden"
		aria-expanded={panel === key}
		onclick={() => toggle(key)}
	>
		{#if key === 'search'}
			<SearchIcon aria-hidden="true" class="size-4" />
		{:else}
			<FilterIcon aria-hidden="true" class="size-4" />
		{/if}
		<span class="sr-only">{label}</span>
		{#if active && panel !== key}
			<span aria-hidden="true" class="absolute end-1.5 top-1.5 size-2.5 rounded-full bg-icon-accent"
			></span>
		{/if}
	</Button>
{/snippet}

<!-- Below `sm` the header has no box, so the tabs row sticks within the page, not within this bar. From `sm` up the whole bar sticks. -->
<header
	bind:this={header}
	class="contents sm:sticky sm:top-0 sm:z-(--layer-sticky) sm:flex sm:flex-col sm:bg-background"
>
	<div
		class="flex items-center justify-between gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] pe-[max(1rem,env(safe-area-inset-right))] pb-3 ps-[max(1rem,env(safe-area-inset-left))] sm:flex-wrap sm:gap-x-3"
	>
		<h1>{@render title()}</h1>
		<div class="flex items-center gap-1.5 sm:flex-wrap sm:gap-2">
			<div class="flex gap-1.5 sm:gap-2" aria-live="polite">
				{@render chips?.()}
			</div>
			{@render login?.()}
			<ThemeToggle />
		</div>
	</div>
	<div
		bind:this={tabsRow}
		class="flex flex-wrap items-center gap-2 bg-background pe-[max(1rem,env(safe-area-inset-right))] pb-3 ps-[max(1rem,env(safe-area-inset-left))] max-sm:sticky max-sm:top-0 max-sm:z-(--layer-sticky)"
	>
		<Tabs {current} {links} />
		{@render action?.()}
		{@render count?.()}
		<div class="flex gap-2 sm:hidden">
			{@render toggleButton('search', 'Search', searchActive)}
			{@render toggleButton('filters', 'Filters and sort', filtersActive)}
		</div>
	</div>
	<div
		class="{panel
			? 'flex'
			: 'hidden'} flex-wrap items-center gap-2 pe-[max(1rem,env(safe-area-inset-right))] pb-3 ps-[max(1rem,env(safe-area-inset-left))] sm:flex"
	>
		<div class={panel === 'search' ? 'contents' : 'hidden sm:contents'}>
			{@render searchBox?.()}
		</div>
		<div class={panel === 'filters' ? 'contents' : 'hidden sm:contents'}>
			{@render controls?.()}
		</div>
	</div>
</header>
