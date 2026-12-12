<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	let dayRoot = $state('');
	let selectionFolder = $state('');
	let message = $state('');
	let error = $state('');

	$effect(() => {
		fetch('/api/settings')
			.then((response) => response.json())
			.then((data: { dayRoot: string; selectionFolder: string }) => {
				dayRoot = data.dayRoot;
				selectionFolder = data.selectionFolder;
			});
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		message = '';
		error = '';
		const response = await fetch('/api/settings', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ dayRoot, selectionFolder })
		});
		if (!response.ok) {
			error = ((await response.json()) as { message: string }).message;
			return;
		}
		message = 'Saved.';
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && !(event.target instanceof HTMLInputElement)) {
			goto(resolve('/'));
		}
	}
</script>

<svelte:window {onkeydown} />

<header class="top">
	<a class="brand" href={resolve('/')}>[ LOUPE ]</a>
	<span class="readout">Settings</span>
</header>

<main>
	<form onsubmit={save}>
		<h2 class="label">// Folders</h2>

		<label class="readout" for="day-root">Day folder root</label>
		<input id="day-root" bind:value={dayRoot} placeholder="D:\Phone" />
		<p class="help">
			Phone Sends land in a Day folder (YYYY-MM-DD) under this folder. Leave empty to turn it off.
		</p>

		<label class="readout" for="selection">Selection folder</label>
		<input id="selection" bind:value={selectionFolder} placeholder="D:\Selects" />
		<p class="help">
			Copy keepers puts the Kept Photos of every Batch here. Loupe never moves or deletes Originals.
		</p>

		<div class="actions">
			<button class="primary" type="submit">Save</button>
			{#if message}<span class="readout">{message}</span>{/if}
			{#if error}<span class="error">{error}</span>{/if}
		</div>
	</form>
</main>

<style>
	.top {
		height: 48px;
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 0 16px;
		border-bottom: 1px solid var(--rule);
	}
	.brand {
		color: var(--amber);
		font-weight: 700;
		letter-spacing: 0.06em;
		text-decoration: none;
	}
	main {
		max-width: 880px;
		margin: 0 auto;
		padding: 24px 16px;
	}
	form {
		display: grid;
		gap: 8px;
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
	input {
		height: 32px;
		padding: 0 8px;
		background: var(--black);
		border: 1px solid var(--rule-strong);
		border-radius: 0;
	}
	.help {
		margin: 0 0 12px;
		color: var(--muted);
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 16px;
	}
</style>
