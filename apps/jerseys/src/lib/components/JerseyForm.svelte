<script lang="ts">
	import FormActions from '@universe/showcase/components/FormActions.svelte';
	import ErrorMessage from '@universe/showcase/components/ErrorMessage.svelte';
	import { untrack } from 'svelte';
	import {
		acquisitionState,
		addStore,
		emptyAcquisition,
		mainPictureUpload,
		postAction,
		teamProblem,
		toAcquisitionInput
	} from '#lib/forms';
	import { fitLabels, labelOptions, versionLabels } from '#lib/labels';
	import { createKitSave } from '#lib/kit-save';
	import type {
		CollectionJersey,
		Country,
		KitKey,
		Fit,
		KitType,
		KitView,
		Size,
		Store,
		TeamChoice,
		TeamView,
		Version
	} from '#lib/server/catalog/types';
	import AcquisitionFields from './AcquisitionFields.svelte';
	import Field from '@universe/showcase/components/Field.svelte';
	import KitFields from './KitFields.svelte';
	import ToggleGroup from '@universe/showcase/components/ToggleGroup.svelte';

	let {
		jersey = null,
		teams,
		countries,
		pictured,
		kits,
		stores,
		onDone
	}: {
		/** Set to edit this Jersey: the form starts from it. */
		jersey?: CollectionJersey | null;
		teams: TeamView[];
		countries: Country[];
		pictured: KitKey[];
		kits: KitView[];
		stores: Store[];
		/** Save succeeded, or Cancel. */
		onDone: () => void;
	} = $props();

	// The form is mounted per opening, so the starting values are read once.
	const start = untrack(() => jersey);
	let team = $state<TeamChoice | null>(start ? { teamId: start.kit.team.id } : null);
	let season = $state(start?.kit.season ?? '');
	let kitType = $state<KitType>(start?.kit.kitType ?? 'home');
	let comment = $state(start?.kit.comment ?? '');
	let version = $state<Version>(start?.version ?? 'fan');
	// An imported Jersey may have no Size or Fit, and may keep it so.
	let size = $state<Size | 'unknown'>(start ? (start.size ?? 'unknown') : 'M');
	let fit = $state<Fit | 'unknown'>(start ? (start.fit ?? 'unknown') : 'good');
	const unknown = { value: 'unknown' as const, label: 'Unknown' };
	const sizes = (['S', 'M', 'L'] as const).map((s) => ({ value: s, label: s }));
	const sizeOptions = start && !start.size ? [unknown, ...sizes] : sizes;
	const fits = labelOptions(fitLabels);
	const fitOptions = start && !start.fit ? [unknown, ...fits] : fits;
	let print = $state(start?.print ?? '');
	// The form is Owner only: a Visitor never gets the acquisition to edit.
	let acquisition = $state(
		start && start.acquisition.kind !== 'hidden'
			? acquisitionState(start.acquisition)
			: emptyAcquisition()
	);
	let mainPicture = $state<File | null>(null);
	let mainPictureUrl = $state('');
	let error = $state<string | null>(null);
	let teamError = $state<string | null>(null);
	let busy = $state(false);
	const saveKit = createKitSave({ upload: mainPictureUpload, post: postAction });

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		teamError = teamProblem(team);
		if (!team || teamError) return;
		error = null;
		const acquisitionInput = toAcquisitionInput(acquisition);
		if (typeof acquisitionInput === 'string') {
			error = acquisitionInput;
			return;
		}
		busy = true;
		const outcome = await saveKit(
			jersey ? '?/editJersey' : '?/addJersey',
			{ team, season, kitType, comment, mainPicture, mainPictureUrl },
			{
				id: jersey?.id,
				version,
				size: size === 'unknown' ? null : size,
				fit: fit === 'unknown' ? null : fit,
				print: print.trim() || null,
				acquisition: acquisitionInput
			}
		);
		if (!outcome) return;
		busy = false;
		if (outcome.ok) onDone();
		else error = outcome.error;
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
	<ToggleGroup label="Version" bind:value={version} options={labelOptions(versionLabels)} />
	<ToggleGroup label="Size" bind:value={size} options={sizeOptions} />
	<ToggleGroup label="Fit" bind:value={fit} options={fitOptions} />
	<Field label="Print" bind:value={print} />
	<AcquisitionFields bind:acquisition {stores} onAddStore={addStore} />
	{#if error}
		<ErrorMessage message={error} class="sm:col-span-2" />
	{/if}
	<div class="sm:col-span-2"><FormActions {busy} onCancel={onDone} /></div>
</form>
