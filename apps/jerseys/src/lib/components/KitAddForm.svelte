<script lang="ts">
	import FormActions from '@universe/showcase/components/FormActions.svelte';
	import ErrorMessage from '@universe/showcase/components/ErrorMessage.svelte';
	import { untrack } from 'svelte';
	import { mainPictureUpload, postAction, teamProblem } from '#lib/forms';
	import { createKitSave } from '#lib/kit-save';
	import type {
		Country,
		KitKey,
		KitType,
		KitView,
		TeamChoice,
		TeamView
	} from '#lib/server/catalog/types';
	import KitFields from './KitFields.svelte';

	let {
		teams,
		countries,
		pictured,
		kits,
		teamId = null,
		onSuccess
	}: {
		teams: TeamView[];
		countries: Country[];
		pictured: KitKey[];
		/** Every Kit: the Seasons they have are offered. */
		kits: KitView[];
		/** The Team the form starts with. */
		teamId?: number | null;
		onSuccess: () => void;
	} = $props();

	// The form is mounted per opening, so the starting Team is read once.
	let team = $state<TeamChoice | null>(untrack(() => (teamId ? { teamId } : null)));
	let season = $state('');
	let kitType = $state<KitType>('home');
	let comment = $state('');
	let mainPicture = $state<File | null>(null);
	let mainPictureUrl = $state('');
	let error = $state<string | null>(null);
	let teamError = $state<string | null>(null);
	let busy = $state(false);
	const saveKit = createKitSave({ upload: mainPictureUpload, post: postAction });

	async function save(event: SubmitEvent) {
		event.preventDefault();
		teamError = teamProblem(team);
		if (!team || teamError) return;
		error = null;
		busy = true;
		const outcome = await saveKit('?/addKit', {
			team,
			season,
			kitType,
			comment,
			mainPicture,
			mainPictureUrl
		});
		if (!outcome) return;
		busy = false;
		if (outcome.ok) onSuccess();
		else error = outcome.error;
	}
</script>

<!-- Two columns from `sm` (Popup `wide`). -->
<form class="grid grid-cols-1 gap-4 sm:grid-cols-2" onsubmit={save}>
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
	{#if error}
		<ErrorMessage message={error} class="sm:col-span-2" />
	{/if}
	<div class="sm:col-span-2"><FormActions {busy} /></div>
</form>
