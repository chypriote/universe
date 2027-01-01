<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { DayRow, RecentRow } from './api/open/+server';
	import { encodeFolder } from '#lib/folder-id';
	import { checkFolder } from '#lib/client/api';

	let path = $state('');
	let error = $state('');
	let recent = $state<RecentRow[]>([]);
	let days = $state<DayRow[]>([]);

	$effect(() => {
		fetch('/api/open')
			.then((response) => response.json())
			.then((data: { recent: RecentRow[]; days: DayRow[] }) => {
				recent = data.recent;
				days = data.days;
			})
			.catch(() => (error = 'Could not read the recent Batches.'));
	});

	async function open(event: SubmitEvent) {
		event.preventDefault();
		if (!path.trim()) {
			error = 'Paste the full path of a folder.';
			return;
		}
		try {
			await checkFolder(path.trim());
		} catch (reason) {
			error = reason instanceof Error ? reason.message : String(reason);
			return;
		}
		error = '';
		goto(resolve('/batch/[folder]', { folder: encodeFolder(path.trim()) }));
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.target instanceof HTMLInputElement) return;
		if (event.key.toLowerCase() === 'g') {
			event.preventDefault();
			goto(resolve('/settings'));
		}
	}
</script>

<svelte:head><title>Loupe</title></svelte:head>

<svelte:window {onkeydown} />

<header class="top">
	<span class="brand">[ LOUPE ]</span>
	<a class="readout" href={resolve('/settings')}>[G] settings</a>
</header>

<main>
	<section>
		<h2 class="label">// Open a Batch</h2>
		<form onsubmit={open}>
			<label class="readout" for="path">Folder path</label>
			<div class="row">
				<input id="path" bind:value={path} placeholder="C:\Photos\2026-12-11" />
				<button class="primary" type="submit">Open</button>
			</div>
			<p class="help">The folder itself, not its subfolders. Loupe reads the Photos in it.</p>
			{#if error}<p class="error" role="alert">ERROR {error}</p>{/if}
		</form>
	</section>

	<section>
		<h2 class="label">// Recent Batches</h2>
		{#if recent.length === 0}
			<p class="readout">No Batch opened yet.</p>
		{:else}
			<ul class="rows">
				{#each recent as row (row.path)}
					<li>
						<a href={resolve('/batch/[folder]', { folder: encodeFolder(row.path) })}>{row.name}</a>
						<span class="counts readout">
							<span>K {row.kept}</span>
							<span>X {row.rejected}</span>
							<span>U {row.undecided} / {row.photos}</span>
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section>
		<h2 class="label">// Day folders</h2>
		{#if days.length === 0}
			<p class="readout">
				No Day folders. Set the Day folder root in <a href={resolve('/settings')}>settings</a>.
			</p>
		{:else}
			<ul class="rows">
				{#each days as day (day.path)}
					<li>
						<a href={resolve('/batch/[folder]', { folder: encodeFolder(day.path) })}>{day.name}</a>
						{#if day.isNew}<span class="tag new">NEW</span>{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>

<style>
	.top {
		height: 48px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 16px;
		border-bottom: 1px solid var(--rule);
	}
	.brand {
		color: var(--amber);
		font-weight: 700;
		letter-spacing: 0.06em;
	}
	main {
		max-width: 880px;
		margin: 0 auto;
		padding: 24px 16px;
		display: grid;
		gap: 24px;
	}
	.label {
		margin: 0 0 12px;
		font-size: 11px;
		font-weight: 500;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		border-bottom: 1px solid var(--rule);
		padding-bottom: 8px;
	}
	form {
		display: grid;
		gap: 8px;
	}
	.row {
		display: flex;
		gap: 8px;
	}
	input {
		flex: 1;
		height: 32px;
		padding: 0 8px;
		background: var(--black);
		border: 1px solid var(--rule-strong);
		border-radius: 0;
	}
	.help {
		margin: 0;
		color: var(--muted);
	}
	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.rows li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 10px 0;
		border-bottom: 1px solid var(--rule);
	}
	.rows a,
	.readout a {
		color: var(--text);
		text-decoration: none;
	}
	.counts {
		display: flex;
		gap: 16px;
	}
	.tag.new {
		border: 1px solid var(--amber);
		color: var(--amber);
		padding: 0 6px;
		font-size: 10px;
		letter-spacing: 0.06em;
	}
</style>
