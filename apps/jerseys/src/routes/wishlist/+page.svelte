<script lang="ts">
	import ErrorMessage from '@universe/showcase/components/ErrorMessage.svelte';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import type { PageProps } from './$types';
	import type { WishlistItem } from '#lib/server/catalog/types';
	import { kitTypeText, versionLabels } from '#lib/labels';
	import { mainPictureUrl } from '#lib/pictures';
	import { kitPictures } from '#lib/kit-pictures.svelte';
	import PictureCleaner from '#lib/components/PictureCleaner.svelte';
	import AddPictures from '#lib/components/AddPictures.svelte';
	import { kitArchiveUrl } from '#lib/kit-archive';
	import { postAction } from '#lib/forms';
	import AddAction from '@universe/showcase/components/AddAction.svelte';
	import Button from '@universe/showcase/components/Button.svelte';
	import DeleteAction from '#lib/components/DeleteAction.svelte';
	import Chip from '@universe/showcase/components/Chip.svelte';
	import MultiSelectFilter from '@universe/showcase/components/MultiSelectFilter.svelte';
	import EmptyState from '@universe/showcase/components/EmptyState.svelte';
	import GotItForm from '#lib/components/GotItForm.svelte';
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
	import WishlistItemForm from '#lib/components/WishlistItemForm.svelte';

	let { data }: PageProps = $props();

	const list = listView<WishlistItem>({
		sorts: [
			{ value: 'team', label: 'Sort: team', usual: 'asc' },
			{
				value: 'season',
				label: 'Sort: season',
				usual: 'desc',
				compare: (a, b) => parseInt(a.kit.season) - parseInt(b.kit.season)
			}
		],
		defaultSort: 'season',
		// A Wishlist Item has no Print: search covers the Team name.
		searched: (i) => i.kit.team.name
	});

	// Search, Countries and sort are in the URL, so Back and a reload keep them. They run here, over the loaded list.
	let view = $state(untrack(() => list.read(page.url.searchParams, data.items)));
	syncQueryState(() => list.urlValues(view));

	const countryGroups = $derived(list.countryGroups(data.items));
	const isFiltering = $derived(view.search.trim() !== '' || view.countries.length > 0);
	const items = $derived(list.apply(data.items, view));

	function clearFilters() {
		view.search = '';
		view.countries = [];
	}

	const caption = (i: WishlistItem) => `${i.kit.season} · ${kitTypeText(i.kit)}`;

	let selectedId = $state<number | null>(null);
	const selected = $derived(data.items.find((i) => i.id === selectedId) ?? null);
	let anchor = $state<HTMLElement | null>(null);
	let open = $state(false);
	const pictures = kitPictures(() => selected?.kit.id ?? null);

	// Owner: "Got it" turns the Popup into the GotItForm; "Drop" takes the Wishlist Item off the Wishlist at once.
	let gettingIt = $state(false);
	let dropping = $state(false);
	let actionError = $state<string | null>(null);

	async function drop(item: WishlistItem) {
		dropping = true;
		const outcome = await postAction('?/drop', { id: item.id });
		dropping = false;
		if (outcome.ok) open = false;
		else actionError = outcome.error;
	}

	function select(item: WishlistItem, el: HTMLElement) {
		gettingIt = false;
		actionError = null;
		selectedId = item.id;
		anchor = el;
		open = true;
	}
</script>

<svelte:head><title>Jerseys | Wishlist</title></svelte:head>

<StickyBar
	current="wishlist"
	links={lists}
	searchActive={view.search.trim() !== ''}
	filtersActive={view.countries.length > 0}
>
	{#snippet title()}Jerseys{/snippet}
	{#snippet chips()}
		<Chip tone="info" label="wanted" value={String(data.items.length)} />
	{/snippet}
	{#snippet login()}
		<LoginAction isOwner={data.isOwner} adminHref={resolve('/admin')} />
	{/snippet}
	{#snippet action()}
		{#if data.form}
			{@const lists = data.form}
			<AddAction title="Add a wishlist item" wide>
				{#snippet form(close)}
					<WishlistItemForm
						teams={lists.teams}
						countries={lists.countries}
						pictured={lists.pictured}
						kits={lists.kits}
						onDone={close}
					/>
				{/snippet}
			</AddAction>
		{/if}
	{/snippet}
	{#snippet searchBox()}
		<SearchField bind:value={view.search} label="Search team" placeholder="Search team" />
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
	<PictureCleaner kits={data.items.map((i) => i.kit)} />
{/if}

<main id="main">
	{#if data.items.length === 0}
		<EmptyState message="Nothing on the wishlist" />
	{:else if items.length === 0}
		<EmptyState message="No match">
			{#snippet action()}
				{#if isFiltering}
					<Button onclick={clearFilters}>Clear filters</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<TileGrid>
			{#each items as item (item.id)}
				<li class="min-w-0">
					<Tile
						team={item.kit.team.name}
						season={item.kit.season}
						kitType={kitTypeText(item.kit)}
						mainPictureUrl={mainPictureUrl(item.kit)}
						onSelect={(el) => select(item, el)}
					/>
				</li>
			{/each}
		</TileGrid>
	{/if}
</main>

{#snippet itemActions()}
	{#if selected}
		{@const item = selected}
		<Button intent="success" onclick={() => (gettingIt = true)}>Got it</Button>
		<Button loading={dropping} onclick={() => drop(item)}>Drop</Button>
		<AddPictures
			kitId={item.kit.id}
			onAdded={pictures.reload}
			findUrl={kitArchiveUrl(item.kit.team.name, item.kit.season, item.kit.kitType)}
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
		title={gettingIt ? 'Got it' : selected.kit.team.name}
		subtitle={caption(selected)}
		mainPictureUrl={mainPictureUrl(selected.kit)}
		pictureUrls={pictures.urls}
		wide={gettingIt}
		actions={data.form && !gettingIt ? itemActions : undefined}
		pictureAction={data.form && !gettingIt ? pictureAction : undefined}
	>
		{#snippet details()}
			{#if gettingIt && data.form}
				<GotItForm
					wishlistItemId={selected.id}
					version={selected.version}
					stores={data.form.stores}
					onDone={() => (open = false)}
					onCancel={() => (gettingIt = false)}
				/>
			{:else}
				<dl
					class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-md [&_dd]:font-bold [&_dd]:[overflow-wrap:anywhere]"
				>
					<dt class="text-muted-foreground">Version</dt>
					<dd>{selected.version ? versionLabels[selected.version] : 'Any version'}</dd>
				</dl>
				{#if actionError}
					<ErrorMessage message={actionError} />
				{/if}
			{/if}
		{/snippet}
	</Popup>
{/if}
