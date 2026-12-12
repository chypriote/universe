<script lang="ts">
	import { resolve } from '$app/paths';

	let path = $state('');
	let error = $state('');

	function check(event: SubmitEvent) {
		if (!path.trim()) {
			event.preventDefault();
			error = 'Paste the full path of a folder.';
		}
	}
</script>

<header class="top">
	<span class="brand">[ LOUPE ]</span>
</header>

<main>
	<form action={resolve('/batch')} method="get" onsubmit={check}>
		<label class="readout" for="path">Batch folder</label>
		<div class="row">
			<input id="path" name="dir" bind:value={path} placeholder="C:\Photos\2026-12-11" />
			<button class="primary" type="submit">Open</button>
		</div>
		{#if error}<p class="error">{error}</p>{/if}
	</form>
</main>

<style>
	.top {
		height: 48px;
		display: flex;
		align-items: center;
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
</style>
