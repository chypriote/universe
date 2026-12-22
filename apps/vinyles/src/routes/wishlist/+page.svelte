<script lang="ts">
	import ErrorMessage from '@universe/showcase/components/ErrorMessage.svelte';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import type { PageProps } from './$types';
	import type { WithCoverUrl } from '#lib/covers';
	import type { Desire, PriceQuote, Store, WishlistItemView } from '#lib/server/catalog/types';
	import { formatCents, formatDate } from '@universe/universe/format';
	import { postAction } from '#lib/forms';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import MultiSelectFilter from '@universe/showcase/components/MultiSelectFilter.svelte';
	import Button from '@universe/showcase/components/Button.svelte';
	import { Button as UiButton } from '@universe/showcase/ui/button';
	import Chip from '@universe/showcase/components/Chip.svelte';
	import Cover from '#lib/components/Cover.svelte';
	import CoverPicker from '#lib/components/CoverPicker.svelte';
	import TileGrid from '@universe/showcase/components/TileGrid.svelte';
	import DesireDots from '#lib/components/DesireDots.svelte';
	import DesireSelect from '#lib/components/DesireSelect.svelte';
	import EmptyState from '@universe/showcase/components/EmptyState.svelte';
	import AddAction from '@universe/showcase/components/AddAction.svelte';
	import WishlistItemForm from '#lib/components/WishlistItemForm.svelte';
	import LoginAction from '@universe/showcase/components/LoginAction.svelte';
	import ProductLinks from '#lib/components/ProductLinks.svelte';
	import WishlistEditForm from '#lib/components/WishlistEditForm.svelte';
	import GotItForm from '#lib/components/GotItForm.svelte';
	import Popup from '#lib/components/Popup.svelte';
	import SearchField from '@universe/showcase/components/SearchField.svelte';
	import SortDirection from '@universe/showcase/components/SortDirection.svelte';
	import Select from '@universe/showcase/components/Select.svelte';
	import StickyBar from '@universe/showcase/components/StickyBar.svelte';
	import { lists } from '#lib/lists';
	import { page } from '$app/state';
	import { syncQueryState } from '@universe/showcase/url-state';

	type Row = WithCoverUrl<WishlistItemView>;

	let { data }: PageProps = $props();

	const sorts = [
		{ value: 'desire', label: 'Sort: most wanted' },
		{ value: 'artist', label: 'Sort: artist' },
		{ value: 'album', label: 'Sort: album' },
		{ value: 'year', label: 'Sort: release year' },
		{ value: 'added', label: 'Sort: last added' }
	];

	// The usual direction of each sort: the latest or most first for year, acquired and desire.
	const usualDirection: Record<string, string> = {
		desire: 'desc',
		artist: 'asc',
		album: 'asc',
		year: 'desc',
		added: 'desc'
	};

	// Search, artists, desires and sort are in the URL, so Back and a reload keep them. The Catalog applies them, through /api/wishlist.
	const params = page.url.searchParams;
	let search = $state(params.get('search') ?? '');
	let selectedArtists = $state<string[]>(params.getAll('artist'));
	let sort = $state(params.get('sort') ?? 'desire');
	let direction = $state(params.get('direction') ?? usualDirection[params.get('sort') ?? 'desire']);
	let desires = $state<Desire[]>(
		(params.get('desires') ?? '').split(',').filter(Boolean).map(Number) as Desire[]
	);

	syncQueryState(() => ({
		search: search.trim(),
		artist: selectedArtists,
		desires: desires.join(','),
		sort: sort === 'desire' ? '' : sort,
		direction: direction === usualDirection[sort] ? '' : direction
	}));
	let filtered = $state<Row[] | null>(null);
	let filterError = $state('');

	const artistNames = $derived(
		[...new Set(data.items.map((i) => i.album.artist))].sort((a, b) =>
			a.localeCompare(b, undefined, { sensitivity: 'base' })
		)
	);
	const isFiltering = $derived(
		search.trim() !== '' || selectedArtists.length > 0 || desires.length > 0
	);
	// Items of the same desire show in random order, fixed until the page reloads.
	// Shuffle only after mount: a different order at hydration mismatches the server HTML.
	let mounted = $state(false);
	onMount(() => (mounted = true));
	const tieOrder: Record<number, number> = {};
	const randomOrder = (id: number) => (tieOrder[id] ??= Math.random());
	const items = $derived.by(() => {
		const rows = filtered ?? data.items;
		if (!mounted || sort !== 'desire') return rows;
		const sign = direction === 'asc' ? 1 : -1;
		return [...rows].sort(
			(a, b) => sign * (a.desire - b.desire) || randomOrder(a.id) - randomOrder(b.id)
		);
	});

	$effect(() => {
		void data.items; // refetch the filtered list after a change
		if (!isFiltering && sort === 'desire' && direction === 'desc') {
			filtered = null;
			filterError = '';
			return;
		}
		const query = new SvelteURLSearchParams({ sort, direction, desires: desires.join(',') });
		if (search.trim()) query.set('search', search.trim());
		for (const name of selectedArtists) query.append('artist', name);
		const controller = new AbortController();
		const timer = setTimeout(async () => {
			filterError = '';
			try {
				const response = await fetch(`/api/wishlist?${query}`, { signal: controller.signal });
				if (!response.ok) throw new Error(`Filter failed: ${response.status}`);
				filtered = ((await response.json()) as { items: Row[] }).items;
			} catch {
				// Aborted by a newer filter: the newer request sets the state.
				if (controller.signal.aborted) return;
				filterError = 'Could not filter the list. Try again.';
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
		desires = [];
	}

	let selectedId = $state<number | null>(null);
	const selected = $derived<Row | null>(data.items.find((row) => row.id === selectedId) ?? null);
	/** One row per Store with a price or a Product Link. A Store with only a link shows no price. */
	const storeRows = $derived.by(() => {
		if (!selected) return [];
		const rows: { store: Store; url?: string; quote?: PriceQuote }[] = selected.productLinks.map(
			(link) => ({
				store: link.store,
				url: link.url,
				quote: selected!.priceQuotes.find((q) => q.store.id === link.store.id)
			})
		);
		for (const quote of selected.priceQuotes)
			if (!rows.some((r) => r.store.id === quote.store.id))
				rows.push({ store: quote.store, url: quote.url, quote });
		return rows.sort((a, b) => a.store.name.localeCompare(b.store.name));
	});
	let anchor = $state<HTMLElement | null>(null);
	let open = $state(false);
	let gotItOpen = $state(false);
	let editOpen = $state(false);
	let coverOpen = $state(false);
	let linksOpen = $state(false);

	let discarding = $state(false);
	let refreshing = $state(false);
	// The error of a Drop or a price Refresh, and of a Desire change.
	let actionError = $state('');
	let desireError = $state('');
	let settingDesire = $state(false);
	let selecting = $state(false);
	let checked = $state<number[]>([]);

	async function setDesire(ids: number[], desire: Desire) {
		settingDesire = true;
		desireError = '';
		const outcome = await postAction('?/setDesire', { ids, desire });
		settingDesire = false;
		if (!outcome.ok) desireError = outcome.error;
		return outcome.ok;
	}

	async function setChecked(desire: Desire | null) {
		if (!desire) return;
		if (await setDesire(checked, desire)) checked = [];
	}

	function toggleSelecting() {
		selecting = !selecting;
		checked = [];
		desireError = '';
	}

	async function refreshPrices() {
		if (!selected) return;
		refreshing = true;
		actionError = '';
		const outcome = await postAction('?/refreshPrices', { id: selected.id });
		refreshing = false;
		if (!outcome.ok) actionError = outcome.error;
	}

	async function discard() {
		if (!selected) return;
		discarding = true;
		actionError = '';
		const outcome = await postAction('?/discard', { id: selected.id });
		discarding = false;
		if (outcome.ok) open = false;
		else actionError = outcome.error;
	}

	// The row can disappear after a change (deleted, got, discarded): close its Popups.
	$effect(() => {
		if (selectedId !== null && !selected) {
			open = false;
			gotItOpen = false;
			editOpen = false;
			coverOpen = false;
			linksOpen = false;
			selectedId = null;
		}
	});

	function select(item: Row, el: HTMLElement) {
		if (selecting) {
			checked = checked.includes(item.id)
				? checked.filter((id) => id !== item.id)
				: [...checked, item.id];
			return;
		}
		actionError = '';
		desireError = '';
		selectedId = item.id;
		anchor = el;
		open = true;
	}
</script>

<svelte:head><title>Vinyles | Wishlist</title></svelte:head>

<StickyBar
	current="wishlist"
	links={lists}
	searchActive={search.trim() !== ''}
	filtersActive={selectedArtists.length > 0 || desires.length > 0}
>
	{#snippet title()}Vinyles<span class="text-icon-accent">.</span>{/snippet}
	{#snippet chips()}
		<Chip tone="info" label="wanted" value={String(data.count)} />
	{/snippet}
	{#snippet login()}
		<LoginAction isOwner={data.isOwner} adminHref={resolve('/admin')} />
	{/snippet}
	{#snippet action()}
		{#if data.isOwner}
			<AddAction title="Add to wishlist">
				{#snippet form(close)}
					<WishlistItemForm artists={data.artists} stores={data.stores} onDone={close} />
				{/snippet}
			</AddAction>
			<Button onclick={toggleSelecting}>{selecting ? 'Done' : 'Select'}</Button>
			{#if selecting}
				<span class="text-sm font-extrabold">{checked.length} selected</span>
				{#if checked.length > 0}
					<DesireSelect
						label="Set desire of selected"
						placeholder="Set desire…"
						disabled={settingDesire}
						onPick={setChecked}
					/>
				{/if}
				{#if desireError}<ErrorMessage message={desireError} />{/if}
			{/if}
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
		<DesireSelect
			label="Filter by desire"
			placeholder="Any desire"
			value={desires[0] ?? null}
			onPick={(level) => (desires = level ? [level] : [])}
		/>
	{/snippet}
</StickyBar>

<main id="main">
	{#if filterError}<ErrorMessage message={filterError} />{/if}
	{#if data.items.length === 0}
		<EmptyState message="Nothing on the wishlist" />
	{:else if items.length === 0}
		<EmptyState message="No match">
			{#snippet action()}
				<Button onclick={clearFilters}>Clear filters</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<TileGrid>
			{#each items as item (item.id)}
				<li>
					<Cover
						album={item.album.title}
						artist={item.album.artist}
						coverUrl={item.album.coverUrl}
						desire={item.desire}
						selected={selecting ? checked.includes(item.id) : undefined}
						onSelect={(el) => select(item, el)}
					/>
				</li>
			{/each}
		</TileGrid>
	{/if}
</main>

{#if selected}
	<Popup
		bind:open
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
				{#if selected}
					<dt class="text-muted-foreground">Desire</dt>
					<dd class="flex items-center gap-1.5">
						<DesireDots
							value={selected.desire}
							disabled={settingDesire}
							onPick={data.isOwner
								? (level) => selected && setDesire([selected.id], level)
								: undefined}
						/>
						<span class="font-medium whitespace-nowrap text-muted-foreground">
							{selected.desire}/5
						</span>
					</dd>
				{/if}
			</dl>
			{#if desireError}<ErrorMessage message={desireError} />{/if}
		{/snippet}
		{#snippet below()}
			{#if selected}
				<p class="text-xs text-muted-foreground">
					{selected.refreshedAt
						? `Prices checked ${formatDate(selected.refreshedAt)}`
						: 'Prices never checked'}
				</p>
			{/if}
			{#if selected && storeRows.length > 0}
				<ul class="flex flex-col gap-2" aria-label="Prices">
					{#each storeRows as row (row.store.id)}
						<li class="flex items-center gap-3">
							<span class="flex min-w-0 flex-1 flex-col">
								<span class="font-extrabold [overflow-wrap:anywhere]">{row.store.name}</span>
								{#if row.quote?.foundAt}
									<span class="text-xs text-muted-foreground">
										Found {formatDate(row.quote.foundAt)}
									</span>
								{/if}
								{#if data.isOwner && row.quote?.typed}
									<span class="text-xs text-muted-foreground">Typed by you (italic)</span>
								{/if}
							</span>
							{#if row.quote}
								<span class="font-extrabold whitespace-nowrap {row.quote.typed ? 'italic' : ''}">
									{formatCents(row.quote.priceCents)}
								</span>
							{:else}
								<span class="text-sm whitespace-nowrap text-muted-foreground">No price</span>
							{/if}
							{#if row.url}
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external store page -->
								<UiButton
									variant="neutral"
									size="icon"
									href={row.url}
									target="_blank"
									rel="noopener noreferrer"
									aria-label={`Open ${row.store.name}`}
								>
									<ExternalLinkIcon class="size-4" />
								</UiButton>
							{:else}
								<span class="size-11 shrink-0" aria-hidden="true"></span>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		{/snippet}
		{#snippet actions()}
			{#if data.isOwner}
				<div class="flex w-full gap-2">
					<Button
						intent="success"
						onclick={() => {
							open = false;
							gotItOpen = true;
						}}
					>
						Got it
					</Button>
					<Button loading={discarding} onclick={discard}>Drop</Button>
				</div>
				<Button
					onclick={() => {
						open = false;
						editOpen = true;
					}}
				>
					Edit
				</Button>
				<Button
					onclick={() => {
						open = false;
						coverOpen = true;
					}}
				>
					Change cover
				</Button>
				<Button loading={refreshing} onclick={refreshPrices}>Refresh prices</Button>
				<Button
					onclick={() => {
						open = false;
						linksOpen = true;
					}}
				>
					Product links
				</Button>
				{#if actionError}
					<ErrorMessage message={actionError} />
				{/if}
			{/if}
		{/snippet}
	</Popup>
{/if}

{#if data.isOwner && selected}
	<Popup bind:open={gotItOpen} album={`Got ${selected.album.title}`}>
		{#snippet details()}
			{#if selected}
				<GotItForm
					wishlistItemId={selected.id}
					variant={selected.variant}
					stores={data.stores}
					onDone={() => (gotItOpen = false)}
				/>
			{/if}
		{/snippet}
	</Popup>
{/if}

{#if data.isOwner && selected}
	<Popup bind:open={editOpen} album={`Edit ${selected.album.title}`}>
		{#snippet details()}
			{#if selected}
				<WishlistEditForm
					item={selected}
					artists={data.artists}
					onDone={() => (editOpen = false)}
				/>
			{/if}
		{/snippet}
	</Popup>
{/if}

{#if data.isOwner && selected}
	<Popup bind:open={linksOpen} album={`Links for ${selected.album.title}`}>
		{#snippet details()}
			{#if selected}
				<ProductLinks
					itemId={selected.id}
					links={selected.productLinks}
					quotes={selected.priceQuotes}
					stores={data.stores}
					onDone={() => {
						linksOpen = false;
						open = true;
					}}
				/>
			{/if}
		{/snippet}
	</Popup>
{/if}

{#if data.isOwner && selected}
	<Popup bind:open={coverOpen} album="Change cover" wide>
		{#snippet details()}
			{#if selected}
				<CoverPicker
					albumId={selected.album.id}
					query={`${selected.album.artist} ${selected.album.title}`}
					onBack={() => (coverOpen = false)}
					onDone={() => (coverOpen = false)}
				/>
			{/if}
		{/snippet}
	</Popup>
{/if}
