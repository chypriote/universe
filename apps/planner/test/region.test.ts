import { describe, expect, it } from 'vitest';
import { parseRegion, type Region, type Text } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { loadRegion, regionIds } from '../app/lib/regions';
import type { Edits } from '../app/lib/merge';

const region: Region = parseRegion(toy);
const stay = region.tree.stays[0];
const place = region.places[0];
const text = (en: string): Text => ({ en, local: en });

function bucket(edits?: Edits) {
	return {
		get: async (key: string) =>
			edits && key === `edits/${region.id}.json` ? ({ json: async () => edits } as never) : null
	};
}
const load = (edits?: Edits, written: Record<string, Text> = {}) =>
	loadRegion(region.id, bucket(edits), {
		regions: { [region.id]: region },
		texts: { [region.id]: written }
	});

describe('loadRegion', () => {
	it('returns the repo Region when there are no edits', async () => {
		expect(await load()).toEqual({ ...region, texts: {} });
	});

	it('returns null for an unknown Region', async () => {
		expect(await loadRegion('nowhere', bucket())).toBeNull();
	});

	it('lists the toy Region', () => {
		expect(regionIds()).toContain(region.id);
	});

	it('shows an edit and a photo', async () => {
		const photo = { url: '/photos/a.jpg', credit: 'Someone' };
		const merged = await load({
			places: { [place.id]: { summary: text('Edited') } },
			photos: { [place.id]: [photo] }
		});
		const edited = merged!.places.find((p) => p.id === place.id)!;
		expect(edited.summary.en).toBe('Edited');
		expect(edited.photos).toEqual([photo]);
	});

	it('drops a text and an edit whose Key is gone', async () => {
		const merged = await load(
			{ texts: { 'stay.gone': text('Gone') }, places: { gone: { summary: text('Gone') } } },
			{ 'way.gone.gone.x': text('Gone') }
		);
		expect(merged!.texts).toEqual({});
		expect(merged!.places).toEqual(region.places);
	});

	it('lets an edit win over a written text', async () => {
		const merged = await load(
			{ texts: { [stay.textKey]: text('Edited') } },
			{ [stay.textKey]: text('Written') }
		);
		expect(merged!.texts[stay.textKey].en).toBe('Edited');
	});

	it('uses a written text when there is no edit', async () => {
		const merged = await load({}, { [stay.textKey]: text('Written') });
		expect(merged!.texts[stay.textKey].en).toBe('Written');
	});
});
