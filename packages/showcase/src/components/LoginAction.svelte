<script lang="ts">
	import LockIcon from '@lucide/svelte/icons/lock';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import Button from './Button.svelte';
	import LoginForm from './LoginForm.svelte';
	import { Button as UiButton } from './ui/button/index.js';
	import * as Dialog from './ui/dialog/index.js';

	let {
		isOwner,
		adminHref
	}: {
		isOwner: boolean;
		/** The app's admin page, already resolved (`resolve('/admin')`). */
		adminHref: string;
	} = $props();

	let loginOpen = $state(false);
</script>

{#if isOwner}
	<UiButton variant="neutral" size="icon-sm" href={adminHref}>
		<SettingsIcon aria-hidden="true" class="size-4" />
		<span class="sr-only">Admin</span>
	</UiButton>
{:else}
	<Button intent="neutral" size="icon-sm" onclick={() => (loginOpen = true)}>
		<LockIcon aria-hidden="true" class="size-4" />
		<span class="sr-only">Owner login</span>
	</Button>

	<Dialog.Root bind:open={loginOpen}>
		<Dialog.Content>
			<Dialog.Title>Owner login</Dialog.Title>
			<LoginForm onSuccess={() => (loginOpen = false)} />
		</Dialog.Content>
	</Dialog.Root>
{/if}
