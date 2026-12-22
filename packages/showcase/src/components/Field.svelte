<script lang="ts">
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { Input } from './ui/input/index.js';
	import { Label } from './ui/label/index.js';
	import { getUiLabels } from '../ui-labels.js';

	const ui = getUiLabels();

	let {
		value = $bindable(''),
		label,
		type = 'text',
		required = false,
		placeholder = undefined,
		error = null,
		list = undefined,
		autocomplete = undefined
	}: {
		value?: string;
		label: string;
		/** id of a `<datalist>` with suggestions. */
		list?: string;
		/** HTML `autocomplete` token, e.g. `current-password`. Dates always use `off`. */
		autocomplete?: HTMLInputAttributes['autocomplete'];
		/** `date`: a text input for `YYYY` or `YYYY-MM-DD` (native date inputs cannot hold a year only). */
		type?: 'text' | 'password' | 'number' | 'date' | 'price';
		/** `price`: a text input for euros, `12,50` or `12.5`, with the decimal keyboard on phones. */
		required?: boolean;
		placeholder?: string;
		error?: string | null;
	} = $props();

	const id = $props.id();
	const isDate = $derived(type === 'date');
	const isPrice = $derived(type === 'price');

	let picker = $state<HTMLInputElement | null>(null);
	function openPicker() {
		if (!picker) return;
		// Only a full date can seed the picker; a year alone cannot.
		picker.value = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
		picker.showPicker();
	}
</script>

<div class="flex flex-col gap-1.5">
	<Label for={id}>{label}</Label>
	<div class="relative">
		<Input
			{id}
			type={isDate || isPrice ? 'text' : type}
			inputmode={isPrice ? 'decimal' : undefined}
			{required}
			{list}
			bind:value
			placeholder={placeholder ?? (isDate ? '2024 or 2024-05-12' : undefined)}
			autocomplete={isDate ? 'off' : autocomplete}
			step={type === 'number' ? '0.01' : undefined}
			class={isDate ? 'pe-12' : undefined}
			aria-invalid={error ? true : undefined}
			aria-describedby={error ? `${id}-error` : undefined}
		/>
		{#if isDate}
			<button
				type="button"
				class="absolute end-1 top-1/2 inline-flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-foreground outline-ring hover:bg-muted focus-visible:outline-3 focus-visible:outline-solid"
				onclick={openPicker}
			>
				<CalendarIcon class="size-5" />
				<span class="sr-only">{ui().pickDate.replace('{label}', label)}</span>
			</button>
			<input
				bind:this={picker}
				type="date"
				tabindex="-1"
				aria-hidden="true"
				class="pointer-events-none absolute end-0 bottom-0 size-0 opacity-0"
				onchange={() => picker?.value && (value = picker.value)}
			/>
		{/if}
	</div>
	{#if error}
		<p id="{id}-error" class="text-sm font-bold text-destructive">! {error}</p>
	{/if}
</div>
