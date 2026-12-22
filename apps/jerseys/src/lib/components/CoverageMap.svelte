<script lang="ts">
	import { onMount } from 'svelte';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import type { CollectionJersey, CoverageCountry } from '#lib/server/catalog/types';
	import { kitLabel } from '#lib/labels';
	import { mapCountries, mapCountryNamed, mapViewBox } from '#lib/map';

	let {
		countries,
		jerseys,
		onSelect
	}: {
		countries: CoverageCountry[];
		jerseys: CollectionJersey[];
		/** A covered Country was clicked. */
		onSelect?: (countryId: number) => void;
	} = $props();

	const [x, y, width, height] = mapViewBox;
	// Where Europe sits across the map, from 0 (west) to 1 (east).
	const EUROPE = 0.52;
	const DOT_BELOW_PX = 8;
	const DOT_RADIUS_PX = 4;

	// Every map shape is drawn; only a Country of the app can be covered or get a dot.
	const drawn = $derived.by(() => {
		const states = new Map(countries.map((c) => [mapCountryNamed(c.name), c.covered]));
		return mapCountries.map((shape) => ({
			...shape,
			inApp: states.has(shape),
			covered: states.get(shape) === true
		}));
	});
	// The Jerseys of each Country of the app, by map shape name.
	const kitsByShape = $derived.by(() => {
		const byShape: Record<string, string[]> = {};
		for (const j of jerseys) {
			const { team, season, kitType } = j.kit;
			const shape = mapCountryNamed(team.country.name);
			if (shape) (byShape[shape.name] ??= []).push(kitLabel(team.name, season, kitType));
		}
		return byShape;
	});
	const appShapes = $derived(new Set(drawn.filter((c) => c.inApp).map((c) => c.name)));

	function pickCountry(e: MouseEvent) {
		const shape = (e.target as Element).getAttribute('data-shape');
		const country = countries.find((c) => c.covered && mapCountryNamed(c.name)?.name === shape);
		if (country) onSelect?.(country.id);
	}

	// Hover only: a touch screen scrolls the map, so a tap shows nothing.
	let innerWidth = $state(0);
	let innerHeight = $state(0);
	let tip = $state<{ name: string; x: number; y: number } | null>(null);
	function showTip(e: PointerEvent) {
		const name = (e.target as Element).getAttribute('data-shape');
		if (e.pointerType === 'touch' || !name || !appShapes.has(name)) {
			tip = null;
			return;
		}
		tip = { name, x: e.clientX, y: e.clientY };
	}

	const coveredNames = $derived(countries.filter((c) => c.covered).map((c) => c.name));

	let scroller = $state<HTMLElement>();
	// Before the first measure (server render), assume the narrowest drawing.
	let drawnWidth = $state(900);
	const pxPerUnit = $derived(drawnWidth / width);
	const dots = $derived(drawn.filter((c) => c.inApp && c.size * pxPerUnit < DOT_BELOW_PX));

	const headingId = $props.id();

	const STORAGE_KEY = 'coverage-map-open';
	let open = $state(true);
	const panelId = `${headingId}-panel`;

	// The saved choice applies after mount, so the server render and first paint match.
	onMount(() => {
		try {
			open = localStorage.getItem(STORAGE_KEY) !== 'false';
		} catch {
			// Storage blocked: the map stays open.
		}
	});

	function toggle() {
		open = !open;
		try {
			localStorage.setItem(STORAGE_KEY, String(open));
		} catch {
			// Storage blocked: the choice lasts until reload.
		}
	}

	// Opens centred on Europe when the map is wider than the card; runs each time the map is shown.
	// Until then the map stays hidden, so the server render (scrolled to the west) never shows.
	let positioned = $state(false);
	$effect(() => {
		if (open && scroller) {
			scroller.scrollLeft = scroller.scrollWidth * EUROPE - scroller.clientWidth / 2;
			positioned = true;
		}
	});
</script>

<section class="rounded-md bg-card pt-3 pb-2 shadow-(--shadow-raised)" aria-labelledby={headingId}>
	<h2 id={headingId} class="text-base font-normal">
		<button
			type="button"
			onclick={toggle}
			aria-expanded={open}
			aria-controls={panelId}
			class="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-4 pb-2 text-start"
		>
			<span>
				<b class="font-extrabold tabular-nums">{coveredNames.length}</b> of
				<span class="tabular-nums">{countries.length}</span> countries
			</span>
			<ChevronDownIcon
				aria-hidden="true"
				class="size-5 shrink-0 transition-transform {open ? 'rotate-180' : ''}"
			/>
		</button>
	</h2>
	<div id={panelId} hidden={!open}>
		<!-- The map scrolls sideways on phones, so the keyboard must reach it (axe scrollable-region-focusable). -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			bind:this={scroller}
			tabindex="0"
			role="region"
			aria-label="Coverage map, scrolls sideways"
			class="max-h-[min(40vh,20rem)] overflow-x-auto overscroll-x-contain"
			class:invisible={!positioned}
		>
			<div class="min-w-(--map-width-min)" bind:clientWidth={drawnWidth}>
				<!-- A pointer shortcut: the Country filter does the same by keyboard. -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
				<svg
					viewBox="{x} {y} {width} {height}"
					role="img"
					aria-label="Countries covered: {coveredNames.join(', ')}"
					onclick={pickCountry}
					onpointermove={showTip}
					onpointerleave={() => (tip = null)}
					class="block h-auto w-full [&_path]:stroke-(--map-country-border) [&_path]:stroke-(length:--map-country-border-width) [&_path]:[stroke-linejoin:round] [&_path]:[vector-effect:non-scaling-stroke]"
				>
					{#each drawn as country (country.name)}
						<path
							d={country.d}
							data-shape={country.name}
							class={country.covered
								? 'cursor-pointer fill-(--map-country-covered)'
								: country.inApp
									? 'fill-(--map-country-empty)'
									: 'fill-(--map-country-absent)'}
						/>
					{/each}
					{#each dots as country (country.name)}
						<circle
							cx={country.centre[0]}
							cy={country.centre[1]}
							data-shape={country.name}
							r={DOT_RADIUS_PX / pxPerUnit}
							class="stroke-(--map-country-border) stroke-1 [vector-effect:non-scaling-stroke] {country.covered
								? 'cursor-pointer fill-(--map-country-covered)'
								: 'fill-(--map-country-empty)'}"
						/>
					{/each}
				</svg>
			</div>
		</div>
		<ul class="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-2 text-sm text-muted-foreground">
			<li class="flex items-center gap-1.5">
				<span aria-hidden="true" class="size-3 rounded-sm bg-(--map-country-covered)"></span>
				Covered
			</li>
			<li class="flex items-center gap-1.5">
				<span aria-hidden="true" class="size-3 rounded-sm bg-(--map-country-empty)"></span>
				No jersey yet
			</li>
			<li class="flex items-center gap-1.5">
				<span aria-hidden="true" class="size-3 rounded-sm bg-(--map-country-absent)"></span>
				Not in the collection
			</li>
		</ul>
	</div>

	{#if tip}
		{@const kits = kitsByShape[tip.name] ?? []}
		<div
			role="tooltip"
			class="pointer-events-none fixed z-(--layer-sticky) max-w-64 rounded-md bg-card px-3 py-2 text-sm shadow-(--shadow-raised) ring-1 ring-border"
			style:left="{tip.x}px"
			style:top="{tip.y}px"
			style:transform="translate({tip.x > innerWidth / 2 ? 'calc(-100% - 12px)' : '12px'}, {tip.y >
			innerHeight / 2
				? 'calc(-100% - 12px)'
				: '12px'})"
		>
			<p class="font-extrabold">{tip.name}</p>
			{#if kits.length === 0}
				<p class="text-muted-foreground">No jersey yet</p>
			{:else}
				<ul>
					{#each kits as kit, i (i)}
						<li>{kit}</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
</section>

<svelte:window bind:innerWidth bind:innerHeight />
