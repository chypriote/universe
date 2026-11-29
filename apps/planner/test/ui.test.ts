import { describe, expect, it } from 'vitest';
import {
	answer,
	gatesKey,
	itineraryOf,
	newTrip,
	parseRegion,
	view
} from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { loadLang, loadTrip, saveLang, saveTrip } from '../app/lib/storage';
import { areaName, daysByArea, pick, textFor } from '../app/lib/texts';

const region = parseRegion(toy);

function memory() {
	const data = new Map<string, string>();
	return {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => void data.set(key, value)
	};
}

describe('texts', () => {
	it('falls back to English when a local text is empty', () => {
		expect(pick({ en: 'Hello', local: '' }, 'local')).toBe('Hello');
		expect(pick({ en: 'Hello', local: 'Ni hao' }, 'local')).toBe('Ni hao');
	});

	it('writes a default title for every Option', () => {
		const gates = region.tree.gates;
		const trip = answer(region, newTrip(region.id), gatesKey(gates[0], gates.at(-1)!));
		const current = view(region, trip);
		const options =
			current.decision && current.decision.kind !== 'gates' ? current.decision.options : [];
		expect(options.length).toBeGreaterThan(0);
		for (const option of options) {
			expect(textFor(region, option, 'en').title).not.toBe('');
			expect(textFor(region, option, 'local').title).not.toBe('');
		}
	});

	it('counts Days by Area', () => {
		const itinerary = itineraryOf(region, newTrip(region.id));
		expect(daysByArea(region, itinerary).reduce((sum, a) => sum + a.days, 0)).toBe(
			itinerary.days.length
		);
		expect(areaName(region, '', 'en')).toBe('Elsewhere');
	});
});

describe('storage', () => {
	it('keeps the Saved trip and the language', () => {
		const store = memory();
		const trip = answer(
			region,
			newTrip(region.id),
			gatesKey(region.tree.gates[0], region.tree.gates[0])
		);
		saveTrip(store, trip);
		saveLang(store, 'local');
		expect(loadTrip(store, region.id)).toEqual(trip);
		expect(loadLang(store)).toBe('local');
	});

	it('starts a new Region with the general answers but not the Famous sights', () => {
		const store = memory();
		const trip = newTrip('one');
		saveTrip(store, {
			...trip,
			configuration: {
				interests: ['nature'],
				tripLength: { min: 5, max: 9 },
				famous: { x: 'must' }
			}
		});
		const next = loadTrip(store, 'two');
		expect(next.regionId).toBe('two');
		expect(next.configuration).toEqual({
			interests: ['nature'],
			tripLength: { min: 5, max: 9 },
			famous: {}
		});
	});

	it('ignores a broken or foreign save', () => {
		const store = memory();
		store.setItem('planner.trip.toy', '{broken');
		expect(loadTrip(store, 'toy')).toEqual(newTrip('toy'));
		store.setItem('planner.trip.toy', JSON.stringify(newTrip('other')));
		expect(loadTrip(store, 'toy').regionId).toBe('toy');
	});
});
