<script lang="ts">
	import ShirtIcon from '@lucide/svelte/icons/shirt';
	import WalletIcon from '@lucide/svelte/icons/wallet';
	import { resolve } from '$app/paths';
	import { tick, untrack } from 'svelte';
	import type { PageProps } from './$types';
	import type { CollectionJersey } from '#lib/server/catalog/types';
	import { formatCents, formatDate } from '@universe/universe/format';
	import { fitLabels, kitTypeText, versionLabels } from '#lib/labels';
	import { mainPictureUrl } from '#lib/pictures';
	import { deleteRow } from '#lib/forms';
	import { kitPictures } from '#lib/kit-pictures.svelte';
	import PictureCleaner from '#lib/components/PictureCleaner.svelte';
	import AddPictures from '#lib/components/AddPictures.svelte';
	import { kitArchiveUrl } from '#lib/kit-archive';
	import { scrollBehavior } from '#lib/scroll-behavior';
	import AddAction from '@universe/showcase/components/AddAction.svelte';
	import Button from '@universe/showcase/components/Button.svelte';
	import DeleteAction from '#lib/components/DeleteAction.svelte';
	import JerseyForm from '#lib/components/JerseyForm.svelte';
	import Chip from '@universe/showcase/components/Chip.svelte';
	import CoverageMap from '#lib/components/CoverageMap.svelte';
	import MultiSelectFilter from '@universe/showcase/components/MultiSelectFilter.svelte';
	import EmptyState from '@universe/showcase/components/EmptyState.svelte';
	import LoginAction from '@universe/showcase/components/LoginAction.svelte';
	import Popup from '#lib/components/Popup.svelte';
	import SearchField from '@universe/showcase/components/SearchField.svelte';
	import Select from '@universe/showcase/components/Select.svelte';
	import SortDirection from '@universe/showcase/components/SortDirection.svelte';
	import StickyBar from '@universe/showcase/components/StickyBar.svelte';
	import { lists } from '#lib/lists';
	import { listView } from '#lib/list-view';
	import { page } from '$app/state';
	import { syncQueryState } from '@universe/showcase/url-state';
	import Tile from '#lib/components/Tile.svelte';
	import TileGrid from '@universe/showcase/components/TileGrid.svelte';
	import { printName, printNumber } from '#lib/print-number';

	let { data }: PageProps = $props();

	const acquiredOn = (j: CollectionJersey) =>
		j.acquisition.kind === 'purchase' ? j.acquisition.bought : j.acquisition.date;

	const list = listView<CollectionJersey>({
		sorts: [
			{
				value: 'acquired',
				label: 'Sort: acquired',
				usual: 'desc',
				compare: (a, b) =>
					acquiredOn(a) < acquiredOn(b) ? -1 : acquiredOn(a) > acquiredOn(b) ? 1 : 0
			},
			{ value: 'team', label: 'Sort: team', usual: 'asc' },
			{
				value: 'season',
				label: 'Sort: season',
				usual: 'desc',
				compare: (a, b) => parseInt(a.kit.season) - parseInt(b.kit.season)
			}
		],
		defaultSort: 'acquired',
		searched: (j) => `${j.kit.team.name} ${j.print ?? ''}`
	});

	// Search, Countries and sort are in the URL, so Back and a reload keep them. They run here, over the loaded list.
	let view = $state(untrack(() => list.read(page.url.searchParams, data.jerseys)));
	syncQueryState(() => list.urlValues(view));

	const totalSpentCents = $derived(
		data.jerseys.reduce(
			(sum, j) => sum + (j.acquisition.kind === 'purchase' ? (j.acquisition.priceCents ?? 0) : 0),
			0
		)
	);

	const countryGroups = $derived(list.countryGroups(data.jerseys));
	const isFiltering = $derived(view.search.trim() !== '' || view.countries.length > 0);
	const jerseys = $derived(list.apply(data.jerseys, view));

	function clearFilters() {
		view.search = '';
		view.countries = [];
	}

	let results = $state<HTMLElement>();

	// A click on the map: only that Country, then down to the first Tile shown.
	async function filterByCountry(countryId: number) {
		view.search = '';
		view.countries = [String(countryId)];
		await tick();
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		results
			?.querySelector('li')
			?.scrollIntoView({ behavior: scrollBehavior(reduced), block: 'start' });
	}

	const caption = (j: CollectionJersey) => `${j.kit.season} · ${kitTypeText(j.kit)}`;

	let selectedId = $state<number | null>(null);
	const selected = $derived(data.jerseys.find((j) => j.id === selectedId) ?? null);
	let anchor = $state<HTMLElement | null>(null);
	let open = $state(false);
	const pictures = kitPictures(() => selected?.kit.id ?? null);

	// Owner: "Edit" turns the Jersey Popup into the JerseyForm. "Delete" asks first.
	let editing = $state(false);

	function select(jersey: CollectionJersey, el: HTMLElement) {
		editing = false;
		selectedId = jersey.id;
		anchor = el;
		open = true;
	}
</script>

<svelte:head><title>Jerseys | Collection</title></svelte:head>

<StickyBar
	current="collection"
	links={lists}
	searchActive={view.search.trim() !== ''}
	filtersActive={view.countries.length > 0}
>
	{#snippet title()}Jerseys{/snippet}
	{#snippet chips()}
		<div class="flex flex-wrap gap-1.5 sm:gap-2">
			<Chip tone="highlight" label="jerseys" value={String(jerseys.length)} icon={ShirtIcon} />
			{#if data.isOwner}
				<Chip tone="success" label="spent" value={formatCents(totalSpentCents)} icon={WalletIcon} />
			{/if}
		</div>
	{/snippet}
	{#snippet login()}
		<LoginAction isOwner={data.isOwner} adminHref={resolve('/admin')} />
	{/snippet}
	{#snippet action()}
		{#if data.form}
			{@const lists = data.form}
			<AddAction title="Add a jersey" wide>
				{#snippet form(close)}
					<JerseyForm {...lists} onDone={close} />
				{/snippet}
			</AddAction>
		{/if}
	{/snippet}
	{#snippet searchBox()}
		<SearchField
			bind:value={view.search}
			label="Search team or print"
			placeholder="Search team or print"
		/>
	{/snippet}
	{#snippet controls()}
		<MultiSelectFilter bind:value={view.countries} label="Countries" groups={countryGroups} />
		<Select
			bind:value={
				() => view.sort,
				(next) => {
					view.sort = next;
					view.direction = list.usualDirection(next);
				}
			}
			label="Sort by"
			options={list.sorts}
		/>
		<SortDirection bind:value={view.direction} />
	{/snippet}
</StickyBar>

{#if data.form}
	<PictureCleaner kits={data.jerseys.map((j) => j.kit)} />
{/if}

<main id="main">
	<!-- On phones the map folds away while a search or filter is on, so the results start at the top. -->
	<div
		class="ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))] pb-4 {isFiltering
			? 'max-sm:hidden'
			: ''}"
	>
		<CoverageMap countries={data.coverage} jerseys={data.jerseys} onSelect={filterByCountry} />
	</div>
	<!-- Tall enough that the first Tile can always scroll up under the StickyBar. -->
	<div bind:this={results} class="min-h-[calc(100dvh-12rem)]">
		{#if data.jerseys.length === 0}
			<EmptyState message="No jerseys yet" />
		{:else if jerseys.length === 0}
			<EmptyState message="No match">
				{#snippet action()}
					{#if isFiltering}
						<Button onclick={clearFilters}>Clear filters</Button>
					{/if}
				{/snippet}
			</EmptyState>
		{:else}
			<TileGrid>
				{#each jerseys as jersey (jersey.id)}
					<li class="min-w-0 scroll-mt-48">
						<Tile
							team={jersey.kit.team.name}
							season={jersey.kit.season}
							kitType={kitTypeText(jersey.kit)}
							mainPictureUrl={mainPictureUrl(jersey.kit)}
							name={printName(jersey.print)}
							number={printNumber(jersey.print)}
							onSelect={(el) => select(jersey, el)}
						/>
					</li>
				{/each}
			</TileGrid>
		{/if}
	</div>
</main>

{#snippet row(label: string, value: string | null | undefined)}
	{#if value}
		<dt class="text-muted-foreground">{label}</dt>
		<dd>{value}</dd>
	{/if}
{/snippet}

{#snippet editAction()}
	<Button onclick={() => (editing = true)}>Edit</Button>
	{#if selected}
		{@const jersey = selected}
		<DeleteAction
			what={`${jersey.kit.team.name} ${caption(jersey)}`}
			text="This deletes the jersey from the collection. Its Kit stays."
			onDelete={() => deleteRow('?/deleteJersey', jersey.id, () => (open = false))}
		/>
		<AddPictures
			kitId={jersey.kit.id}
			onAdded={pictures.reload}
			findUrl={kitArchiveUrl(jersey.kit.team.name, jersey.kit.season, jersey.kit.kitType)}
		/>
	{/if}
{/snippet}

{#snippet pictureAction(index: number)}
	<DeleteAction
		icon
		what="this picture"
		text="Every Jersey and the Wishlist Item of this Kit lose it."
		onDelete={() => pictures.delete(index)}
	/>
{/snippet}

{#if selected}
	<Popup
		bind:open
		{anchor}
		title={editing ? 'Edit jersey' : selected.kit.team.name}
		subtitle={caption(selected)}
		mainPictureUrl={mainPictureUrl(selected.kit)}
		pictureUrls={pictures.urls}
		wide={editing}
		actions={data.form && !editing ? editAction : undefined}
		pictureAction={data.form && !editing ? pictureAction : undefined}
	>
		{#snippet details()}
			{@const a = selected.acquisition}
			{#if editing && data.form}
				<JerseyForm jersey={selected} {...data.form} onDone={() => (editing = false)} />
			{:else}
				<dl
					class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-md [&_dd]:font-bold [&_dd]:[overflow-wrap:anywhere]"
				>
					{@render row('Version', versionLabels[selected.version])}
					{@render row('Print', selected.print)}
					{@render row('Size', selected.size)}
					{@render row('Fit', selected.fit && fitLabels[selected.fit])}
					{#if a.kind === 'purchase'}
						{@render row('Store', a.store?.name)}
						{@render row('Price', a.priceCents === null ? null : formatCents(a.priceCents))}
						{@render row('Bought', formatDate(a.bought))}
						{@render row('Sent', a.sent && formatDate(a.sent))}
						{@render row('Received', a.received && formatDate(a.received))}
					{:else if a.kind === 'gift'}
						{@render row('Acquired', 'Gift')}
						{@render row('Date', formatDate(a.date))}
						{@render row('From', a.giver)}
					{:else}
						{@render row('Date', formatDate(a.date))}
					{/if}
				</dl>
			{/if}
		{/snippet}
	</Popup>
{/if}
