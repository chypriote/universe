import { describe, expect, it } from 'vitest';
import {
	FINISH,
	TripError,
	answer,
	applyFix,
	configure,
	fixes,
	gatesKey,
	newTrip,
	parseRegion,
	putBack,
	rate,
	remove,
	view,
	type Trip
} from '../src';
import regionFile from './toy/region.json';

const region = parseRegion(regionFile);
const G = gatesKey('harbor', 'peak-city');
const SHORT = [
	G,
	'stay.harbor.lighthouse',
	'way.harbor.inland-town.cliff-path.fishing-village',
	'stay.inland-town.salt-lake',
	'way.inland-town.peak-city.mountain-pass',
	'stay.peak-city.night-bazaar',
	FINISH
];
const LONG = [
	G,
	'stay.harbor.lighthouse',
	'way.harbor.inland-town.cliff-path.fishing-village',
	'stay.inland-town.canyon',
	'way.inland-town.peak-city.mountain-pass',
	'stay.peak-city.glass-temple',
	FINISH
];

const walk = (answers: string[], trip: Trip = newTrip('toy')) =>
	answers.reduce((current, key) => answer(region, current, key), trip);
const days = (trip: Trip) => view(region, trip).itinerary.halfDays / 2;

describe('Removed Places', () => {
	it('offers no longer Stay whose only new Places are Removed', () => {
		const trip = remove(
			region,
			walk([G, 'stay.harbor.lighthouse', 'way.harbor.inland-town.direct']),
			'canyon'
		);
		const { decision } = view(region, trip);
		const keys = decision && decision.kind !== 'gates' ? decision.options.map((o) => o.key) : [];
		expect(keys).toEqual(['stay.inland-town.salt-lake']);
	});

	it('recounts Days, and putting the Place back restores them', () => {
		const trip = walk(SHORT);
		expect(days(trip)).toBe(4);
		const without = remove(region, trip, 'salt-lake');
		expect(days(without)).toBe(3);
		expect(view(region, without).itinerary.places).not.toContain('salt-lake');
		expect(days(putBack(region, without, 'salt-lake'))).toBe(4);
	});

	it('frees a Day trip with a Stay, and only the visit with a Way', () => {
		const trip = walk(SHORT);
		const transfers = (t: Trip) =>
			view(region, t).itinerary.segments.flatMap((s) =>
				s.items.filter((i) => i.kind === 'transfer')
			).length;
		expect(transfers(remove(region, trip, 'lighthouse'))).toBe(transfers(trip) - 2);
		expect(transfers(remove(region, trip, 'cliff-path'))).toBe(transfers(trip));
	});

	it('leaves a Removed Place out of the Options', () => {
		const trip = remove(region, walk(SHORT.slice(0, 2)), 'cliff-path');
		const { decision } = view(region, trip);
		const way =
			decision?.kind === 'way'
				? decision.options.find(
						(o) => o.key === 'way.harbor.inland-town.cliff-path.fishing-village'
					)
				: undefined;
		expect(way?.kind === 'way' && way.gains.map((g) => g.place)).toEqual(['fishing-village']);
	});
});

describe('Fixes', () => {
	it('adds a missed rated Place by changing the latest Decision that brings it', () => {
		const trip = configure(region, rate(region, walk(SHORT), 'canyon', 4), {
			tripLength: { min: 4, max: 4.5 }
		});
		const [fix, ...rest] = fixes(region, trip);
		expect(rest).toEqual([]);
		expect(fix).toMatchObject({
			kind: 'add',
			place: 'canyon',
			days: 1,
			changed: 1,
			fits: false
		});
		expect(fix.gained).toEqual(['canyon']);
		expect(fix.answers).toContain('stay.inland-town.canyon');
		expect(fix.before.halfDays).toBe(8);
		expect(fix.after.halfDays).toBe(10);
	});

	it('adds a missed rated Place that needs another Way and the longer Stay after it', () => {
		const direct = [
			G,
			'stay.harbor.lighthouse',
			'way.harbor.peak-city.direct',
			'stay.peak-city.night-bazaar',
			FINISH
		];
		const trip = rate(region, walk(direct), 'canyon', 4);
		const add = fixes(region, trip).find((fix) => fix.kind === 'add');
		expect(add).toMatchObject({ place: 'canyon' });
		expect(add!.answers).toContain('stay.inland-town.canyon');
		expect(view(region, applyFix(region, trip, add!)).itinerary.places).toContain('canyon');
	});

	it('says an added Place fits when the Days left are enough', () => {
		const trip = configure(region, rate(region, walk(SHORT), 'canyon', 4), {
			tripLength: { min: 5, max: 9 }
		});
		expect(fixes(region, trip)[0].fits).toBe(true);
	});

	it('gives a Saved trip that view accepts', () => {
		const trip = rate(region, walk(SHORT), 'canyon', 4);
		const applied = applyFix(region, trip, fixes(region, trip)[0]);
		const after = view(region, applied);
		expect(after.complete).toBe(true);
		expect(after.itinerary.places).toContain('canyon');
		expect(applied.ratings).toEqual({ canyon: 4 });
	});

	it('refuses a Fix whose answers no longer fit the Tree', () => {
		const trip = rate(region, walk(SHORT), 'canyon', 4);
		const [fix] = fixes(region, trip);
		expect(() => applyFix(region, trip, { ...fix, answers: [G, 'way.gone'] })).toThrow(TripError);
	});

	it('offers routes without a Removed Place, the smallest change first', () => {
		const trip = remove(region, walk(SHORT), 'cliff-path');
		const routes = fixes(region, trip);
		expect(routes.map((fix) => fix.kind)).toEqual(['avoid', 'avoid']);
		expect(routes.map((fix) => fix.changed)).toEqual([1, 1]);
		expect(routes.map((fix) => fix.avoids)).toEqual([['cliff-path'], ['cliff-path']]);
		expect(routes[0].answers).toContain('way.harbor.inland-town.direct');
		expect(routes[0].lost).toEqual(['fishing-village']);
		for (const fix of routes)
			expect(fix.answers).not.toContain('way.harbor.inland-town.cliff-path.fishing-village');
	});

	it('names only the Removed Places on the route', () => {
		const trip = remove(region, remove(region, walk(SHORT), 'glass-temple'), 'cliff-path');
		for (const fix of fixes(region, trip)) expect(fix.avoids).toEqual(['cliff-path']);
	});

	it('offers no other route when no Removed Place is on the route', () => {
		expect(fixes(region, walk(SHORT))).toEqual([]);
	});

	it('over the most Days: up to 3 Fixes, the fewest Rating points lost per Half day freed', () => {
		const trip = configure(region, walk(LONG), { tripLength: { min: 3, max: 5 } });
		const list = fixes(region, trip);
		expect(list.length).toBeLessThanOrEqual(3);
		expect(list.length).toBeGreaterThan(0);
		for (const fix of list) expect(fix.days).toBeLessThan(0);
		const rates = list.map((fix) => fix.points / (-fix.days * 2));
		expect(rates).toEqual([...rates].sort((a, b) => a - b));
	});

	it('offers a shorter Stay or one Removed Place, never a City', () => {
		const trip = configure(region, walk(LONG), { tripLength: { min: 3, max: 5 } });
		const list = fixes(region, trip);
		expect(list.map((fix) => fix.kind).sort()).toEqual(['remove', 'shorter', 'shorter']);
		for (const fix of list.filter((f) => f.kind === 'remove'))
			expect(region.places.find((p) => p.id === fix.place)?.city).toBe(false);
		const shorter = list.find((fix) => fix.kind === 'shorter')!;
		expect(shorter.lost.length).toBeGreaterThan(0);
		expect(shorter.answers.length).toBe(LONG.length);
	});

	it('under the fewest Days: up to 3 longer Stays, the most Rating points gained', () => {
		const trip = configure(region, walk(SHORT), { tripLength: { min: 8, max: 12 } });
		const list = fixes(region, trip);
		expect(list.map((fix) => fix.kind)).toEqual(['longer', 'longer']);
		expect(list.map((fix) => fix.points)).toEqual([3, 3]);
		for (const fix of list) {
			expect(fix.days).toBeGreaterThan(0);
			expect(applyFix(region, trip, fix).answers).toEqual(fix.answers);
		}
	});

	it('gives nothing within the Trip length, and nothing before the Tree is finished', () => {
		expect(
			fixes(region, configure(region, walk(SHORT), { tripLength: { min: 4, max: 5 } }))
		).toEqual([]);
		expect(fixes(region, walk(SHORT.slice(0, 3)))).toEqual([]);
	});
});
