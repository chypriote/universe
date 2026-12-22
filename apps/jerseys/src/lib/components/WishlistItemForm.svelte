<script lang="ts">
	import FormActions from '@universe/showcase/components/FormActions.svelte';
	import ErrorMessage from '@universe/showcase/components/ErrorMessage.svelte';
	import { mainPictureUpload, postAction, teamProblem } from '#lib/forms';
	import { labelOptions, versionLabels } from '#lib/labels';
	import { createKitSave } from '#lib/kit-save';
	import type {
		Country,
		KitKey,
		KitType,
		KitView,
		TeamChoice,
		TeamView,
		Version
	} from '#lib/server/catalog/types';
	import Button from '@universe/showcase/components/Button.svelte';
	import KitFields from './KitFields.svelte';
	import ToggleGroup from '@universe/showcase/components/ToggleGroup.svelte';

	let {
		teams,
		countries,
		pictured,
		kits,
		onDone
	}: {
		teams: TeamView[];
		countries: Country[];
		pictured: KitKey[];
		kits: KitView[];
		/** Save succeeded, or Cancel. */
		onDone: () => void;
	} = $props();

	let team = $state<TeamChoice | null>(null);
	let season = $state('');
	let kitType = $state<KitType>('home');
	let comment = $state('');
	// "any" is the ToggleGroup value of no Version.
	let version = $state<Version | 'any'>('any');
	let mainPicture = $state<File | null>(null);
	let mainPictureUrl = $state('');
	let error = $state<string | null>(null);
	let teamError = $state<string | null>(null);
	let alreadyOwned = $state(false);
	let busy = $state(false);
	let addingAnyway = $state(false);
	const saveKit = createKitSave({ upload: mainPictureUpload, post: postAction });

	const versionOptions = [{ value: 'any' as const, label: 'Any' }, ...labelOptions(versionLabels)];

	async function save(addAnyway: boolean) {
		teamError = teamProblem(team);
		if (!team || teamError) return;
		busy = true;
		addingAnyway = addAnyway;
		const outcome = await saveKit(
			'?/addWishlistItem',
			{ team, season, kitType, comment, mainPicture, mainPictureUrl },
			{ version: version === 'any' ? null : version, addAnyway }
		);
		if (!outcome) return;
		busy = false;
		if (!outcome.ok) error = outcome.error;
		else if (outcome.alreadyOwned) alreadyOwned = true;
		else onDone();
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		alreadyOwned = false;
		void save(false);
	}
</script>

<!-- Two columns from `sm` (Popup `wide`). -->
<form class="grid grid-cols-1 gap-4 sm:grid-cols-2" onsubmit={submit}>
	<KitFields
		bind:team
		bind:season
		bind:kitType
		bind:comment
		bind:mainPicture
		bind:mainPictureUrl
		{teams}
		{countries}
		{pictured}
		{kits}
		{teamError}
	/>
	<ToggleGroup label="Version" bind:value={version} options={versionOptions} />
	{#if alreadyOwned}
		<div class="flex flex-col gap-2 rounded-xl bg-muted p-3 sm:col-span-2" role="status">
			<p class="text-sm font-bold">Already owned</p>
			<div>
				<Button disabled={busy} loading={busy && addingAnyway} onclick={() => save(true)}>
					Add anyway
				</Button>
			</div>
		</div>
	{/if}
	{#if error}
		<ErrorMessage message={error} class="sm:col-span-2" />
	{/if}
	<div class="sm:col-span-2">
		<FormActions busy={busy && !addingAnyway} disabled={busy && addingAnyway} onCancel={onDone} />
	</div>
</form>
