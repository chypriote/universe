import { describe, expect, it } from 'vitest';
import { newTrip, parseRegion, view } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { bearing, daysText, routeOf } from '../app/lib/route';
import { complete } from './walk';

const region = parseRegion(toy);
const trip = complete(region, newTrip(region.id));
const { itinerary } = view(region, trip);

describe('routeOf', () => {
	it('draws every Transfer in order with its mode', () => {
		const route = routeOf(region, itinerary, trip);
		const transfers = itinerary.days.flatMap((d) => d.items).filter((i) => i.kind === 'transfer');
		expect(route.legs.map((l) => [l.from, l.to, l.mode])).toEqual(
			transfers.map((t) => [t.from, t.to, t.mode])
		);
	});

	it('puts Day numbers at each night stop', () => {
		const route = routeOf(region, itinerary, trip);
		expect(route.nights.flatMap((n) => n.days).sort()).toEqual(itinerary.days.map((d) => d.number));
	});

	it('counts the nights at each stop, none for the last Day', () => {
		const { nights } = routeOf(region, itinerary, trip);
		expect(nights.reduce((sum, stop) => sum + stop.nights, 0)).toBe(itinerary.days.length - 1);
	});

	it('marks a rated Place the route misses apart from the Places it sees', () => {
		const route = routeOf(region, itinerary, trip);
		for (const place of route.places.filter((p) => p.kind === 'seen'))
			expect(itinerary.places).toContain(place.id);
		const skipped = region.places.find((p) => !p.city && !itinerary.places.includes(p.id));
		if (!skipped) return;
		const rated = { ...trip, ratings: { [skipped.id]: 4 } };
		const missed = routeOf(region, itinerary, rated).places.find((p) => p.id === skipped.id);
		expect(missed?.kind).toBe('missed');
	});

	it('uses the Area colour', () => {
		const area = region.areas[0];
		if (!area) return;
		const place = region.places.find((p) => p.area === area.id)!;
		const found = routeOf(region, itinerary, trip).places.find((p) => p.id === place.id);
		if (found) expect(found.color).toBe(area.color);
	});
});

describe('map helpers', () => {
	it('gives the direction of a leg', () => {
		expect(
			Math.round(
				bearing([
					[0, 0],
					[1, 0]
				])
			)
		).toBe(0);
		expect(
			Math.round(
				bearing([
					[0, 0],
					[0, 1]
				])
			)
		).toBe(90);
	});

	it('writes ranges of Days', () => {
		expect(daysText([1, 2, 3, 5])).toBe('1-3, 5');
		expect(daysText([4])).toBe('4');
	});
});
