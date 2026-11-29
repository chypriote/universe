import type { Region, Text } from '@universe/planner-engine';
import type { Edits } from './merge';

type Extra = NonNullable<NonNullable<Edits['places']>[string]['extra']>;
export type PlaceField = 'summary' | 'tips' | 'extra';

export type Change =
	| { kind: 'text'; key: string; text: Text }
	| { kind: 'place'; id: string; field: 'summary' | 'tips'; text: Text }
	| { kind: 'place'; id: string; field: 'extra'; extra: Extra }
	| { kind: 'reset-text'; key: string }
	| { kind: 'reset-place'; id: string; field: PlaceField };

/** The Owner's edits after one change. A reset removes the edit, so the repo text or default shows again. */
export function applyChange(edits: Edits, change: Change): Edits {
	const texts = { ...edits.texts };
	const places = { ...edits.places };
	if (change.kind === 'text') texts[change.key] = change.text;
	else if (change.kind === 'reset-text') delete texts[change.key];
	else if (change.kind === 'place') {
		places[change.id] = {
			...places[change.id],
			[change.field]: change.field === 'extra' ? change.extra : change.text
		};
	} else {
		const rest = { ...places[change.id] };
		delete rest[change.field];
		if (Object.keys(rest).length > 0) places[change.id] = rest;
		else delete places[change.id];
	}
	return { ...edits, texts, places };
}

export async function writeEdits(files: Pick<R2Bucket, 'put'>, id: string, edits: Edits) {
	await files.put(`edits/${id}.json`, JSON.stringify(edits), {
		httpMetadata: { contentType: 'application/json' }
	});
}

export type Draft = { key: string; kind: 'stay' | 'way'; hub: string };

/** A text is written when both languages are written. Draft texts, sorted by Hub. */
export function draftsOf(region: Region): Draft[] {
	const all = new Map<string, Draft>();
	for (const stay of region.tree.stays)
		all.set(stay.textKey, { key: stay.textKey, kind: 'stay', hub: stay.hub });
	for (const way of region.tree.ways)
		all.set(way.key, { key: way.key, kind: 'way', hub: way.from });
	const order = (hub: string) => region.tree.hubs.indexOf(hub);
	return [...all.values()]
		.filter(({ key }) => {
			const text = region.texts[key];
			return !text || !text.en.trim() || !text.local.trim();
		})
		.sort((a, b) => order(a.hub) - order(b.hub) || a.key.localeCompare(b.key));
}

/** Read the form of the admin page into a change. Throws on a form that makes no sense. */
export function changeFromForm(form: FormData): Change {
	const get = (name: string) => String(form.get(name) ?? '');
	const text = (): Text => ({ en: get('en'), local: get('local') });
	const intent = get('intent');
	if (intent === 'text') return { kind: 'text', key: get('key'), text: text() };
	if (intent === 'reset-text') return { kind: 'reset-text', key: get('key') };
	const field = get('field') as PlaceField;
	if (field !== 'summary' && field !== 'tips' && field !== 'extra')
		throw new Error('Unknown field');
	if (intent === 'reset-place') return { kind: 'reset-place', id: get('id'), field };
	if (intent !== 'place') throw new Error('Unknown change');
	if (field !== 'extra') return { kind: 'place', id: get('id'), field, text: text() };
	const rows = form.getAll('label-en').map((_, i) => ({
		label: { en: String(form.getAll('label-en')[i]), local: String(form.getAll('label-local')[i]) },
		text: { en: String(form.getAll('text-en')[i]), local: String(form.getAll('text-local')[i]) }
	}));
	return {
		kind: 'place',
		id: get('id'),
		field,
		extra: rows.filter((row) => row.label.en.trim() || row.label.local.trim())
	};
}
