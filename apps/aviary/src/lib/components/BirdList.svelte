<script lang="ts">
	import AddBird from './AddBird.svelte';
	import { untrack } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import EggIcon from '@lucide/svelte/icons/egg';
	import EyeIcon from '@lucide/svelte/icons/eye';
	import MapPinOffIcon from '@lucide/svelte/icons/map-pin-off';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import MusicIcon from '@lucide/svelte/icons/music';
	import PlaneTakeoffIcon from '@lucide/svelte/icons/plane-takeoff';
	import TreePineIcon from '@lucide/svelte/icons/tree-pine';
	import AdminLink from './AdminLink.svelte';
	import Chip from '@universe/showcase/components/Chip.svelte';
	import Button from '@universe/showcase/components/Button.svelte';
	import EmptyState from '@universe/showcase/components/EmptyState.svelte';
	import SearchField from '@universe/showcase/components/SearchField.svelte';
	import Select from '@universe/showcase/components/Select.svelte';
	import StickyBar from '@universe/showcase/components/StickyBar.svelte';
	import TileGrid from '@universe/showcase/components/TileGrid.svelte';
	import { label, type Labels } from '#lib/labels';
	import { lists } from '#lib/lists';
	import type { BirdTile, BirdView } from '#lib/server/catalog/types';
	import BirdPopup from './BirdPopup.svelte';
	import BirdTileCard from './BirdTile.svelte';
	import { invalidateAll } from '$app/navigation';

	type Option = { id: number; name: string };
	type Filters = {
		habitat?: number;
		song?: number;
		seen: 'all' | 'only' | 'not';
		nest: 'all' | 'only' | 'not';
		roosted: 'all' | 'only';
		flown: 'all' | 'only' | 'not';
		lost: 'all' | 'only' | 'not';
		search: string;
	};

	let {
		view,
		birds,
		labels,
		filters,
		habitats,
		songs
	}: {
		view: BirdView;
		birds: BirdTile[];
		labels: Labels;
		filters: Filters;
		habitats: Option[];
		songs: Option[];
	} = $props();

	// The filters live in the URL so the server load applies them; the fields start from it.
	let search = $state(untrack(() => filters.search));
	let habitat = $state(untrack(() => String(filters.habitat ?? '')));
	let song = $state(untrack(() => String(filters.song ?? '')));
	let seen = $state<string>(untrack(() => filters.seen));
	let nest = $state<string>(untrack(() => filters.nest));
	let roosted = $state<string>(untrack(() => filters.roosted));
	let flown = $state<string>(untrack(() => filters.flown));
	let lost = $state<string>(untrack(() => filters.lost));

	const searchActive = $derived(search.trim() !== '');
	const filtersActive = $derived(
		habitat !== '' ||
			song !== '' ||
			seen !== 'all' ||
			nest !== 'all' ||
			roosted !== 'all' ||
			flown !== 'all' ||
			lost !== 'all'
	);
	const isFiltering = $derived(searchActive || filtersActive);

	function queryOf(
		searchValue: string,
		habitatValue: string | number | undefined,
		songValue: string | number | undefined,
		seenValue: string,
		nestValue: string,
		roostedValue: string,
		flownValue: string,
		lostValue: string
	) {
		const params = new SvelteURLSearchParams();
		if (searchValue.trim()) params.set('search', searchValue.trim());
		if (habitatValue) params.set('habitat', String(habitatValue));
		if (songValue) params.set('song', String(songValue));
		if (seenValue !== 'all') params.set('seen', seenValue);
		if (nestValue !== 'all') params.set('nest', nestValue);
		if (roostedValue !== 'all') params.set('roosted', roostedValue);
		if (flownValue !== 'all') params.set('flown', flownValue);
		if (lostValue !== 'all') params.set('lost', lostValue);
		return params.toString();
	}

	function apply() {
		const query = queryOf(search, habitat, song, seen, nest, roosted, flown, lost);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- same page, new query
		void goto(`${page.url.pathname}${query ? `?${query}` : ''}`, {
			replace: true,
			reset: false
		});
	}

	// A change of any field reloads the tab; typing waits a moment.
	let applied = $state(
		untrack(() =>
			queryOf(
				filters.search,
				filters.habitat,
				filters.song,
				filters.seen,
				filters.nest,
				filters.roosted,
				filters.flown,
				filters.lost
			)
		)
	);
	$effect(() => {
		const wanted = queryOf(search, habitat, song, seen, nest, roosted, flown, lost);
		if (wanted === untrack(() => applied)) return;
		const timer = setTimeout(() => {
			applied = wanted;
			apply();
		}, 250);
		return () => clearTimeout(timer);
	});

	function clearFilters() {
		search = '';
		habitat = '';
		song = '';
		seen = 'all';
		nest = 'all';
		roosted = 'all';
		flown = 'all';
		lost = 'all';
	}

	const all = (codeName: string) => [{ value: '', label: label(labels, codeName) }];
	const options = (list: Option[]) => list.map((o) => ({ value: String(o.id), label: o.name }));
	const seenOptions = $derived([
		{ value: 'all', label: label(labels, 'SeenAll') },
		{ value: 'only', label: label(labels, 'SeenOnly') },
		{ value: 'not', label: label(labels, 'SeenNot') }
	]);
	const nestOptions = $derived([
		{ value: 'all', label: label(labels, 'NestAll') },
		{ value: 'only', label: label(labels, 'NestOnly') },
		{ value: 'not', label: label(labels, 'NestNot') }
	]);
	const roostedOptions = $derived([
		{ value: 'all', label: label(labels, 'RoostedAll') },
		{ value: 'only', label: label(labels, 'RoostedOnly') }
	]);

	const flownOptions = $derived([
		{ value: 'all', label: label(labels, 'FlownAll') },
		{ value: 'only', label: label(labels, 'FlownOnly') },
		{ value: 'not', label: label(labels, 'FlownNot') }
	]);
	const lostOptions = $derived([
		{ value: 'all', label: label(labels, 'LostAll') },
		{ value: 'only', label: label(labels, 'LostOnly') },
		{ value: 'not', label: label(labels, 'LostNot') }
	]);

	let open = $state(false);
	let anchor = $state<HTMLElement | null>(null);
	let selectedId = $state<number | null>(null);
	const selected = $derived(birds.find((bird) => bird.id === selectedId) ?? null);

	function select(bird: BirdTile, el: HTMLElement) {
		selectedId = bird.id;
		anchor = el;
		open = true;
	}

	const appLabel = $derived(label(labels, 'Aviary'));
	const viewLabel = $derived(
		label(labels, { flock: 'Flock', aloft: 'Aloft', grounded: 'Grounded', seen: 'Seen' }[view])
	);
</script>

<svelte:head><title>{appLabel} | {viewLabel}</title></svelte:head>

<StickyBar current={view} links={lists(labels)} {searchActive} {filtersActive}>
	{#snippet action()}<AddBird {labels} />{/snippet}
	{#snippet count()}
		<div aria-live="polite">
			<Chip tone="highlight" label={viewLabel} value={String(birds.length)} />
		</div>
	{/snippet}
	{#snippet login()}<AdminLink label={label(labels, 'Admin')} />{/snippet}
	{#snippet title()}{appLabel}<span class="text-icon-accent">.</span>{/snippet}
	{#snippet searchBox()}
		<SearchField
			bind:value={search}
			label={label(labels, 'SearchBirds')}
			placeholder={label(labels, 'SearchBirds')}
		/>
	{/snippet}
	{#snippet controls()}
		<Select
			icon={TreePineIcon}
			bind:value={habitat}
			label={label(labels, 'Habitat')}
			options={[...all('AllHabitats'), ...options(habitats)]}
		/>
		<Select
			icon={MusicIcon}
			bind:value={song}
			label={label(labels, 'Songs')}
			options={[...all('AllSongs'), ...options(songs)]}
		/>
		{#if view === 'seen'}
			<Select
				icon={EggIcon}
				bind:value={nest}
				label={label(labels, 'Nest')}
				options={nestOptions}
			/>
			<Select
				icon={MoonIcon}
				bind:value={roosted}
				label={label(labels, 'Roosted')}
				options={roostedOptions}
			/>
		{:else}
			<Select
				icon={EyeIcon}
				bind:value={seen}
				label={label(labels, 'Seen')}
				options={seenOptions}
			/>
			<Select
				icon={PlaneTakeoffIcon}
				bind:value={flown}
				label={label(labels, 'Flown')}
				options={flownOptions}
			/>
			<Select
				icon={MapPinOffIcon}
				bind:value={lost}
				label={label(labels, 'Lost')}
				options={lostOptions}
			/>
		{/if}
	{/snippet}
</StickyBar>

<main id="main">
	{#if birds.length === 0 && isFiltering}
		<EmptyState message={label(labels, 'NoMatch')}>
			{#snippet action()}
				<Button onclick={clearFilters}>{label(labels, 'ClearFilters')}</Button>
			{/snippet}
		</EmptyState>
	{:else if birds.length === 0}
		<EmptyState message={label(labels, 'NoBirds')} />
	{:else}
		<TileGrid>
			{#each birds as bird (bird.id)}
				<BirdTileCard {bird} {labels} onSelect={(el) => select(bird, el)} />
			{/each}
		</TileGrid>
	{/if}
</main>

{#if selected}
	<BirdPopup
		bind:open
		{anchor}
		birdId={selected.id}
		name={selected.name}
		{labels}
		onChanged={() => invalidateAll()}
	/>
{/if}
