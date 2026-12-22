<script lang="ts">
	import { resolve } from '$app/paths';
	import DiscIcon from '@lucide/svelte/icons/disc-3';
	import WalletIcon from '@lucide/svelte/icons/wallet';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import type { PageProps } from './$types';
	import type { WithCoverUrl } from '#lib/covers';
	import type { Acquisition, HiddenAcquisition, RecordView } from '#lib/server/catalog/types';
	import { formatCents, formatDate } from '@universe/universe/format';
	import MultiSelectFilter from '@universe/showcase/components/MultiSelectFilter.svelte';
	import Button from '@universe/showcase/components/Button.svelte';
	import ErrorMessage from '@universe/showcase/components/ErrorMessage.svelte';
	import CoverPicker from '#lib/components/CoverPicker.svelte';
	import Chip from '@universe/showcase/components/Chip.svelte';
	import Cover from '#lib/components/Cover.svelte';
	import TileGrid from '@universe/showcase/components/TileGrid.svelte';
	import EmptyState from '@universe/showcase/components/EmptyState.svelte';
	import AddAction from '@universe/showcase/components/AddAction.svelte';
	import LoginAction from '@universe/showcase/components/LoginAction.svelte';
	import Popup from '#lib/components/Popup.svelte';
	import RecordForm from '#lib/components/RecordForm.svelte';
	import SearchField from '@universe/showcase/components/SearchField.svelte';
	import SortDirection from '@universe/showcase/components/SortDirection.svelte';
	import Select from '@universe/showcase/components/Select.svelte';
	import StickyBar from '@universe/showcase/components/StickyBar.svelte';
	import { lists } from '#lib/lists';
	import { page } from '$app/state';
	import { syncQueryState } from '@universe/showcase/url-state';

	type Row = WithCoverUrl<
		Omit<RecordView, 'acquisition'> & { acquisition: Acquisition | HiddenAcquisition }
	>;

	let { data }: PageProps = $props();

	const sorts = [
		{ value: 'artist', label: 'Sort: artist' },
		{ value: 'album', label: 'Sort: album' },
		{ value: 'year', label: 'Sort: release year' },
		{ value: 'acquired', label: 'Sort: acquired' }
	];

	// The usual direction of each sort: the latest or most first for year, acquired and desire.
	const usualDirection: Record<string, string> = {
		artist: 'asc',
		album: 'asc',
		year: 'desc',
		acquired: 'desc'
	};

	// Search, artists and sort are in the URL, so Back and a reload keep them. The Catalog applies them, through /api/records.
	const params = page.url.searchParams;
	let search = $state(params.get('search') ?? '');
	let selectedArtists = $state<string[]>(params.getAll('artist'));
	let sort = $state(params.get('sort') ?? 'acquired');
	let direction = $state(
		params.get('direction') ?? usualDirection[params.get('sort') ?? 'acquired']
	);

	syncQueryState(() => ({
		search: search.trim(),
		artist: selectedArtists,
		sort: sort === 'acquired' ? '' : sort,
		direction: direction === usualDirection[sort] ? '' : direction
	}));
	let filtered = $state<Row[] | null>(null);
	let loading = $state(false);
	let filterError = $state<string | null>(null);

	const artistNames = $derived(
		[...new Set(data.records.map((r) => r.album.artist))].sort((a, b) =>
			a.localeCompare(b, undefined, { sensitivity: 'base' })
		)
	);
	const isFiltering = $derived(search.trim() !== '' || selectedArtists.length > 0);
	const records = $derived(filtered ?? data.records);

	$effect(() => {
		void data.records; // refetch the filtered list after a change
		if (!isFiltering && sort === 'acquired' && direction === 'desc') {
			filtered = null;
			loading = false;
			filterError = null;
			return;
		}
		const query = new SvelteURLSearchParams({ sort, direction });
		if (search.trim()) query.set('search', search.trim());
		for (const name of selectedArtists) query.append('artist', name);
		const controller = new AbortController();
		const timer = setTimeout(async () => {
			loading = true;
			filterError = null;
			try {
				const response = await fetch(`/api/records?${query}`, { signal: controller.signal });
				if (!response.ok) throw new Error(`Filter failed: ${response.status}`);
				filtered = ((await response.json()) as { records: Row[] }).records;
			} catch {
				// Aborted by a newer filter: the newer request sets the state.
				if (controller.signal.aborted) return;
				filterError = 'Could not filter the list. Try again.';
			} finally {
				if (!controller.signal.aborted) loading = false;
			}
		}, 150);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	function clearFilters() {
		search = '';
		selectedArtists = [];
	}

	let selectedId = $state<number | null>(null);
	const selected = $derived<Row | null>(data.records.find((row) => row.id === selectedId) ?? null);
	// A Viewer's rows have a hidden Acquisition; only the Owner edits, and gets the full one.
	const editable = $derived(
		selected && selected.acquisition.kind !== 'hidden'
			? (selected as Row & { acquisition: Acquisition })
			: null
	);
	let anchor = $state<HTMLElement | null>(null);
	let open = $state(false);
	let editOpen = $state(false);
	let changingCover = $state(false);

	// The row can disappear after a change (deleted, got, discarded): close its Popups.
	$effect(() => {
		if (selectedId !== null && !selected) {
			open = false;
			editOpen = false;
			selectedId = null;
		}
	});

	function select(record: Row, el: HTMLElement) {
		selectedId = record.id;
		anchor = el;
		open = true;
	}
</script>

<svelte:head><title>Vinyles | Collection</title></svelte:head>

<StickyBar
	current="collection"
	links={lists}
	searchActive={search.trim() !== ''}
	filtersActive={selectedArtists.length > 0}
>
	{#snippet title()}Vinyles<span class="text-icon-accent">.</span>{/snippet}
	{#snippet chips()}
		<Chip tone="highlight" label="records" value={String(records.length)} icon={DiscIcon} />
		{#if data.totals.totalSpentCents !== undefined}
			<Chip
				tone="success"
				label="spent"
				value={formatCents(data.totals.totalSpentCents)}
				icon={WalletIcon}
			/>
		{/if}
	{/snippet}
	{#snippet login()}
		<LoginAction isOwner={data.isOwner} adminHref={resolve('/admin')} />
	{/snippet}
	{#snippet action()}
		{#if data.isOwner}
			<AddAction title="Add a record">
				{#snippet form(close)}
					<RecordForm artists={data.artists} stores={data.stores} onDone={close} />
				{/snippet}
			</AddAction>
		{/if}
	{/snippet}
	{#snippet searchBox()}
		<SearchField
			bind:value={search}
			label="Search artist or album"
			placeholder="Search artist or album"
		/>
	{/snippet}
	{#snippet controls()}
		<MultiSelectFilter
			bind:value={selectedArtists}
			label="Artists"
			groups={[{ options: artistNames.map((name) => ({ value: name, label: name })) }]}
		/>
		<div class="flex items-center gap-2">
			<Select
				bind:value={
					() => sort,
					(next) => {
						sort = next;
						direction = usualDirection[next];
					}
				}
				label="Sort by"
				options={sorts}
			/>
			<SortDirection bind:value={direction} />
		</div>
	{/snippet}
</StickyBar>

<main id="main">
	{#if filterError}<ErrorMessage message={filterError} />{/if}
	{#if loading}<p class="text-sm font-medium text-muted-foreground" role="status">Loading…</p>{/if}
	{#if data.records.length === 0}
		<EmptyState message="No records yet" />
	{:else if records.length === 0}
		<EmptyState message="No match">
			{#snippet action()}
				<Button onclick={clearFilters}>Clear filters</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<TileGrid>
			{#each records as record (record.id)}
				<li>
					<Cover
						album={record.album.title}
						artist={record.album.artist}
						coverUrl={record.album.coverUrl}
						onSelect={(el) => select(record, el)}
					/>
				</li>
			{/each}
		</TileGrid>
	{/if}
</main>

{#if selected}
	<Popup
		bind:open
		large
		{anchor}
		album={selected.album.title}
		artist={selected.album.artist}
		coverUrl={selected.album.coverUrl}
	>
		{#snippet details()}
			<dl
				class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-md [&_dd]:font-extrabold [&_dd]:[overflow-wrap:break-word]"
			>
				<dt class="text-muted-foreground">Year</dt>
				<dd>{selected?.album.releaseYear ?? 'Unknown'}</dd>
				{#if selected?.variant}
					<dt class="text-muted-foreground">Variant</dt>
					<dd>{selected.variant}</dd>
				{/if}
				{#if selected?.acquisition.kind === 'hidden'}
					<dt class="text-muted-foreground">Acquired</dt>
					<dd>{formatDate(selected.acquisition.date)}</dd>
				{:else if selected?.acquisition.kind === 'purchase'}
					<dt class="text-muted-foreground">Acquired</dt>
					<dd>
						Purchase · <span class="whitespace-nowrap">
							{formatDate(selected.acquisition.date)}
						</span>
					</dd>
					<dt class="text-muted-foreground">Store</dt>
					<dd>{selected.acquisition.store.name}</dd>
					<dt class="text-muted-foreground">Price</dt>
					<dd>{formatCents(selected.acquisition.priceCents)}</dd>
				{:else if selected}
					<dt class="text-muted-foreground">Acquired</dt>
					<dd>
						Gift · <span class="whitespace-nowrap">{formatDate(selected.acquisition.date)}</span>
					</dd>
					{#if selected.acquisition.giver}
						<dt class="text-muted-foreground">From</dt>
						<dd>{selected.acquisition.giver}</dd>
					{/if}
				{/if}
			</dl>
		{/snippet}
		{#snippet actions()}
			{#if data.isOwner}
				<Button
					onclick={() => {
						open = false;
						editOpen = true;
					}}
				>
					Edit
				</Button>
			{/if}
		{/snippet}
	</Popup>
{/if}

{#if data.isOwner && editable}
	<Popup
		bind:open={editOpen}
		album="Edit record"
		wide={changingCover}
		onDismiss={() => (changingCover = false)}
	>
		{#snippet details()}
			{#if changingCover}
				<CoverPicker
					albumId={editable.album.id}
					query={`${editable.album.artist} ${editable.album.title}`}
					onBack={() => (changingCover = false)}
					onDone={() => {
						changingCover = false;
						editOpen = false;
					}}
				/>
			{:else}
				<RecordForm
					record={editable}
					artists={data.artists}
					stores={data.stores}
					onDone={() => (editOpen = false)}
					onChangeCover={() => (changingCover = true)}
				/>
			{/if}
		{/snippet}
	</Popup>
{/if}
