import { describe, expect, it } from 'vitest';
import { newTrip, parseRegion, view } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { pdfModel, project } from '../app/lib/pdf';
import { complete } from './walk';

const region = parseRegion(toy);
const trip = complete(region, newTrip(region.id));
const current = view(region, trip);

describe('pdfModel', () => {
	it('holds the name, the Days, the Places of each Day and the map', () => {
		const model = pdfModel(region, trip, current, 'en');
		expect(model.title).toBe(region.name.en);
		expect(model.summary).toContain('Day');
		expect(model.days).toHaveLength(current.itinerary.days.length);
		expect(model.route.legs.length).toBeGreaterThan(0);
		const shown = model.days.flatMap((day) => day.places.map((place) => place.name));
		for (const id of current.itinerary.places)
			expect(shown).toContain(region.places.find((p) => p.id === id)!.name.en);
	});

	it('writes in the chosen language', () => {
		const model = pdfModel(region, trip, current, 'local');
		expect(model.title).toBe(region.name.local);
	});

	it('leaves out the Score', () => {
		expect(JSON.stringify(pdfModel(region, trip, current, 'en'))).not.toContain('Score');
	});

	it('flags Excluded sights that stay', () => {
		const place = current.itinerary.places[0];
		const warned = pdfModel(
			region,
			trip,
			{ ...current, warnings: [{ kind: 'excluded', place }] },
			'en'
		);
		expect(warned.notes[0]).toContain('excluded');
	});

	it('shows timing flags on their Day', () => {
		const place = current.itinerary.places[0];
		const flagged = pdfModel(
			region,
			trip,
			{ ...current, flags: [{ place, level: 'closed', day: 1, date: '2027-01-01' }] },
			'en'
		);
		expect(flagged.days[0].flags.join(' ')).toContain('closed');
	});

	it('gives each Day its Places with both names, its Transfers and its night', () => {
		const model = pdfModel(region, trip, current, 'en');
		const named = (id: string) => region.places.find((p) => p.id === id)!.name;
		current.itinerary.days.forEach((day, at) => {
			expect(model.days[at].places).toEqual(
				day.places.map((id) => ({
					name: named(id).en,
					other: named(id).local === named(id).en ? '' : named(id).local
				}))
			);
			expect(model.days[at].transfers).toHaveLength(
				day.items.filter((item) => item.kind === 'transfer').length
			);
			expect(model.days[at].sleep.name).toBe(named(day.sleeps).en);
		});
	});

	it('gives each Place and each Transfer of a Day its own line, with both names', () => {
		const model = pdfModel(region, trip, current, 'en');
		current.itinerary.days.forEach((day, at) => {
			const lines = model.days[at].lines;
			for (const id of day.places) {
				const place = region.places.find((p) => p.id === id)!;
				expect(lines.some((l) => l.includes(place.name.en) && l.includes(place.name.local))).toBe(
					true
				);
			}
			const transfers = day.items.filter((item) => item.kind === 'transfer');
			expect(lines.length).toBeGreaterThanOrEqual(day.places.length + transfers.length);
		});
	});
});

describe('project', () => {
	it('keeps points inside the box, north up', () => {
		const at = project(
			[
				[0, 0],
				[10, 10]
			],
			{ x: 0, y: 0, w: 100, h: 100 }
		);
		const [, northY] = at([10, 5]);
		const [, southY] = at([0, 5]);
		expect(northY).toBeLessThan(southY);
		for (const point of [at([0, 0]), at([10, 10])]) {
			expect(point[0]).toBeGreaterThanOrEqual(0);
			expect(point[1]).toBeLessThanOrEqual(100);
		}
	});
});
