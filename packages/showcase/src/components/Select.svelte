<script lang="ts">
	import { NativeSelect, NativeSelectOption } from './ui/native-select/index.js';

	import type { Component } from 'svelte';

	let {
		value = $bindable(),
		label,
		options,
		disabled = false,
		icon
	}: {
		value?: string;
		label: string;
		options: { value: string; label: string }[];
		disabled?: boolean;
		icon?: Component<{ class?: string }>;
	} = $props();
</script>

<NativeSelect bind:value aria-label={label} {disabled} {icon}>
	{#each options as option (option.value)}
		<NativeSelectOption value={option.value}>{option.label}</NativeSelectOption>
	{/each}
</NativeSelect>
