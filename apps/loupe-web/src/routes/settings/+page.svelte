<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	let dayRoot = $state('');
	let smallRoot = $state('');
	let selectionFolder = $state('');
	let message = $state('');
	let error = $state('');
	let pairing = $state<{
		paired: boolean;
		token: string | null;
		url: string | null;
		qr: string | null;
		tailscale: boolean;
	} | null>(null);

	async function loadPairing(method: 'GET' | 'POST') {
		const response = await fetch('/api/pairing', { method });
		pairing = await response.json();
	}

	$effect(() => {
		loadPairing('GET');
	});

	$effect(() => {
		fetch('/api/settings')
			.then((response) => response.json())
			.then((data: { dayRoot: string; smallRoot: string; selectionFolder: string }) => {
				dayRoot = data.dayRoot;
				smallRoot = data.smallRoot;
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
			body: JSON.stringify({ dayRoot, smallRoot, selectionFolder })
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

<svelte:head><title>Settings · Loupe</title></svelte:head>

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

		<label class="readout" for="small-root">Small copy root</label>
		<input id="small-root" bind:value={smallRoot} placeholder="D:\Small" />
		<p class="help">
			The Loupe app sends Small copies to a Day folder under this folder. Copy keepers is not
			available for them.
		</p>

		<label class="readout" for="selection">Selection folder</label>
		<input id="selection" bind:value={selectionFolder} placeholder="D:\Selects" />
		<p class="help">
			Copy keepers puts the Kept Photos of every Batch here. Loupe never moves or deletes Originals.
		</p>

		<div class="actions">
			<button class="primary" type="submit">Save</button>
			{#if message}<span class="readout">{message}</span>{/if}
			{#if error}<span class="error" role="alert">ERROR {error}</span>{/if}
		</div>
	</form>

	<section class="phone">
		<h2 class="label">// Phone</h2>
		{#if pairing}
			{#if !pairing.tailscale}
				<p class="error" role="alert">
					ERROR Tailscale is not running on this PC. The phone cannot reach Loupe.
				</p>
			{/if}
			{#if pairing.paired && pairing.qr}
				<!-- The QR code is an SVG the server made from our own pairing link. -->
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				<div class="qr">{@html pairing.qr}</div>
				<p class="readout">
					Scan with the phone camera. Pair once; a new token unpairs the old phone.
				</p>
				<p class="readout token">Token <code>{pairing.token}</code></p>
			{:else}
				<p class="readout">No phone paired yet.</p>
			{/if}
			<button onclick={() => loadPairing('POST')}>
				{pairing.paired ? 'New token (unpairs the old phone)' : 'Pair a phone'}
			</button>
		{/if}
	</section>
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
	.phone {
		margin-top: 24px;
		display: grid;
		gap: 12px;
	}
	.qr {
		width: 220px;
		background: var(--qr-ground);
		padding: 8px;
	}
	.token code {
		color: var(--amber);
		word-break: break-all;
	}
	.qr :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	.phone button {
		justify-self: start;
		height: 32px;
		border: 1px solid var(--rule-strong);
		background: transparent;
		color: inherit;
		font: inherit;
		padding: 0 12px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		font-size: 11px;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 16px;
	}
</style>
