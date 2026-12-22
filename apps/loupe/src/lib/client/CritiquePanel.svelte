<script lang="ts">
	import type { Critique } from '#lib/server/state';
	import { starsFor } from '#lib/stars';

	interface Props {
		critique: Critique | null;
		/** seconds the Critique has been running, or null when it is not running */
		running: number | null;
		error: string;
	}

	let { critique, running, error }: Props = $props();

	const stars = (score: number) => {
		const filled = starsFor(score);
		return '★'.repeat(filled) + '☆'.repeat(5 - filled);
	};

	const clock = (seconds: number) =>
		`${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

	const steps = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

	const criteria = $derived(
		critique
			? [
					{ name: 'Overall impact', value: critique.impact },
					{ name: 'Composition', value: critique.composition },
					{ name: 'Originality', value: critique.originality }
				]
			: []
	);
</script>

<aside class="panel" aria-label="Critique">
	<div class="head readout">
		<span>// Critique</span>
		{#if running !== null}<span class="amber">RUNNING · {clock(running)}</span>{/if}
	</div>

	{#if critique}
		<h2 class="title">{critique.title}</h2>
		<div class="score">
			<span class="big amber">
				{running !== null ? '--' : String(critique.score).padStart(2, '0')}
			</span>
			<span class="readout">/10 · {stars(critique.score)}</span>
		</div>
	{:else}
		<div class="score">
			<span class="big amber">--</span>
		</div>
	{/if}

	<div class="scale readout"><span>1</span><span>5</span><span>10</span></div>
	<div class="meter" aria-hidden="true">
		{#each steps as step (step)}
			<span class="step" class:on={critique !== null && running === null && step <= critique.score}
			></span>
		{/each}
	</div>

	{#if !critique && running === null}
		<p class="readout">No Critique yet. Press [C] to ask for one.</p>
	{/if}

	{#each criteria as item (item.name)}
		<section class="criterion">
			<div class="readout">
				<span>{item.name}</span>
				<span class="amber">{String(item.value.score).padStart(2, '0')}/10</span>
			</div>
			<p>{item.value.text}</p>
		</section>
	{/each}

	{#if error}<p class="error" role="alert">ERROR {error}</p>{/if}
</aside>

<style>
	.panel {
		border-left: 1px solid var(--rule);
		padding-left: 16px;
		display: grid;
		align-content: start;
		gap: 8px;
		min-height: 0;
		overflow: auto;
	}
	.head {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	.title {
		margin: 0;
		font-size: 18px;
		font-weight: 500;
		text-transform: uppercase;
		letter-spacing: 0.02em;
	}
	.score {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.big {
		font-size: 56px;
		font-weight: 700;
		line-height: 1;
	}
	.meter {
		display: grid;
		grid-template-columns: repeat(10, 1fr);
		gap: 3px;
	}
	.step {
		height: 8px;
		background: var(--meter-off);
	}
	.step.on {
		background: var(--amber);
	}
	.scale {
		display: flex;
		justify-content: space-between;
	}
	.criterion {
		border-top: 1px solid var(--rule);
		padding-top: 8px;
	}
	.criterion p {
		margin: 4px 0 0;
		color: var(--text-soft);
		line-height: 1.55;
	}
	p {
		margin: 0;
	}
</style>
