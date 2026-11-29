import { describe, expect, it } from 'vitest';
import { newTrip, parseRegion, view } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { pdfModel, project } from '../app/lib/pdf';
import { complete } from './walk';

const region = parseRegion(toy);
const trip = complete(region, newTrip(region.id));
const current = view(region, trip);

describe('pdfModel', () => {
	it('holds the name, Days, Places, Score, a card per Day and the map', () => {
		const model = pdfModel(region, trip, current, 'en');
		expect(model.title).toBe(region.name.en);
		expect(model.summary.join(' ')).toContain(`Score ${current.score}`);
		expect(model.days).toHaveLength(current.itinerary.days.length);
		expect(model.route.legs.length).toBeGreaterThan(0);
		for (const id of current.itinerary.places)
			expect(model.summary.join(' ')).toContain(region.places.find((p) => p.id === id)!.name.en);
	});

	it('writes in the chosen language', () => {
		const model = pdfModel(region, trip, current, 'local');
		expect(model.title).toBe(region.name.local);
	});

	it('flags Excluded sights that stay and lists photo credits', () => {
		const place = current.itinerary.places[0];
		const withPhoto = {
			...region,
			places: region.places.map((p) =>
				p.id === place ? { ...p, photos: [{ url: '/a.jpg', credit: 'Ann' }] } : p
			)
		};
		const model = pdfModel(withPhoto, trip, current, 'en');
		expect(model.credits.some((c) => c.endsWith(': Ann'))).toBe(true);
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
		expect(flagged.days[0].lines.join(' ')).toContain('closed');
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
