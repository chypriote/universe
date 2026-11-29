import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRegion, parseTrip, serialize, view, type Trip } from '@universe/planner-engine';
import { bestRoutes, guideEntry } from './best';
import { generate, pathOf } from './generate';

const read = (name: string) =>
	JSON.parse(readFileSync(new URL(`../regions/xinjiang/${name}`, import.meta.url), 'utf8'));
const region = parseRegion(read('region.json'));

// The same search runs in several tests, so it runs once.
let found: ReturnType<typeof bestRoutes> | undefined;
const baseRoutes = () => (found ??= bestRoutes(region, { cap: 300 }));

describe('bestRoutes', () => {
	it('gives at most 5 Itineraries, best Score first, the fewest Days on a tie', () => {
		const results = baseRoutes();
		expect(results.length).toBeGreaterThan(0);
		expect(results.length).toBeLessThanOrEqual(5);
		for (let i = 1; i < results.length; i++) {
			const [a, b] = [results[i - 1], results[i]];
			expect(a.score > b.score || (a.score === b.score && a.days <= b.days)).toBe(true);
		}
	});

	it('scores each Itinerary with the engine', () => {
		for (const result of baseRoutes()) {
			const shown = view(region, result.trip);
			expect(shown.score).toBe(result.score);
			expect(shown.itinerary.halfDays / 2).toBe(result.days);
		}
	});

	it('keeps to the Days range', () => {
		// The first paths of a big Region have no fixed length, so take the range from one of them.
		const [any] = baseRoutes();
		const [min, max] = [any.days - 1, any.days + 1];
		const results = bestRoutes(region, { cap: 300, days: { min, max } });
		expect(results.length).toBeGreaterThan(0);
		for (const result of results) {
			expect(result.days).toBeGreaterThanOrEqual(min);
			expect(result.days).toBeLessThanOrEqual(max);
		}
		expect(bestRoutes(region, { cap: 300, days: { min: 100, max: 101 } })).toEqual([]);
	});

	it('finds Itineraries in a long Days range, where a shortest-first search finds none', () => {
		const results = bestRoutes(region, { cap: 300, days: { min: 21, max: 28 } });
		expect(results.length).toBeGreaterThan(0);
		for (const result of results) {
			expect(result.days).toBeGreaterThanOrEqual(21);
			expect(result.days).toBeLessThanOrEqual(28);
		}
	});

	it('shows the Best period without a start date, and drops a Closed Place with one', () => {
		for (const result of baseRoutes()) expect(result.best).toBeDefined();
		const dated = (startDate: string): Trip => ({
			regionId: region.id,
			configuration: { interests: [], famous: {}, startDate },
			ratings: {},
			answers: [],
			later: [],
			removed: [],
			skipped: {}
		});
		const every = [...Array(12).keys()].map((m) => `2028-${String(m + 1).padStart(2, '0')}-15`);
		for (const date of every)
			for (const result of bestRoutes(region, { cap: 300, from: dated(date) })) {
				expect(result.best).toBeUndefined();
				expect(result.flags.some((f) => f.level === 'closed')).toBe(false);
			}
	});

	it('uses the Ratings of a Saved trip', () => {
		const high = baseRoutes()[0];
		const place = high.itinerary.places.find(
			(id) => !region.places.find((p) => p.id === id)!.city
		)!;
		const from: Trip = { ...high.trip, answers: [], later: [], ratings: { [place]: 5 } };
		const changed = bestRoutes(region, { cap: 300, from })[0];
		expect(changed.score).not.toBe(
			bestRoutes(region, { cap: 300, from: { ...from, ratings: {} } })[0].score
		);
	});

	it('writes Saved trip files the planner reads back', () => {
		for (const result of baseRoutes()) {
			const back = parseTrip(region, serialize(result.trip));
			expect(back.stoppedAt).toBeUndefined();
			expect(back.trip.answers).toEqual(result.trip.answers);
		}
	});

	it('prints the best one as a Route guide entry that the generator accepts', () => {
		const [best] = baseRoutes();
		const entry = guideEntry(region, best, 'best-test');
		const research = {
			...read('places.json'),
			transfers: read('transfers.json'),
			guides: [...read('guides.json'), entry],
			timing: read('timing.json'),
			sources: read('sources.json')
		};
		const built = generate(research);
		expect(() => pathOf(built, built.guides.at(-1)!)).not.toThrow();
		expect(entry.days.length).toBeGreaterThan(0);
		expect(entry.days.every((day) => day.places.length > 0)).toBe(true);
	});
});
