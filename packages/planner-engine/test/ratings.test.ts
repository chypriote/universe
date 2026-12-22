import { describe, expect, it } from 'vitest';
import {
	FINISH,
	TripError,
	answer,
	configure,
	gatesKey,
	newTrip,
	parseRegion,
	rate,
	ratingOf,
	remove,
	view,
	type Trip
} from '../src';
import regionFile from './toy/region.json';

const region = parseRegion(regionFile);

function walk(answers: string[], trip: Trip = newTrip('toy'), toy = region) {
	return answers.reduce((current, key) => answer(toy, current, key), trip);
}

const AT_HARBOR = [gatesKey('harbor', 'peak-city'), 'stay.harbor.lighthouse'];

function options(trip: Trip, toy = region) {
	const { decision } = view(toy, trip);
	if (!decision || decision.kind === 'gates') throw new Error('no options');
	return Object.fromEntries(decision.options.map((option) => [option.key, option]));
}

describe('Ratings', () => {
	const rating = (trip: Trip, place: string) => ratingOf(region, trip, place);

	it('lets the Visitor Rating win over the Suggested rating', () => {
		const trip = rate(region, newTrip('toy'), 'lighthouse', 1);
		expect(rating(trip, 'lighthouse')).toEqual({ value: 1, suggested: false });
		const raised = configure(region, trip, { firstTime: true, interests: ['history'] });
		expect(rating(raised, 'lighthouse').value).toBe(1);
		expect(rating(rate(region, trip, 'lighthouse', undefined), 'lighthouse')).toEqual({
			value: 3,
			suggested: true
		});
	});

	it('suggests the own value, or 1 + 3 x guides listing it / the most any Place has, rounded', () => {
		const trip = newTrip('toy');
		expect(rating(trip, 'lighthouse').value).toBe(3);
		expect(rating(trip, 'mountain-pass').value).toBe(4);
		expect(rating(trip, 'salt-lake').value).toBe(3);
		expect(rating(trip, 'harbor').value).toBeUndefined();
	});

	it('divides by the most guides of a Place that is not a City', () => {
		// A third guide stays in the Harbor only: the Harbor is in 3 guides, the Mountain pass in 2.
		const file = structuredClone(regionFile);
		file.guides.push({ id: 'g3', source: file.guides[0].source, days: [{ places: ['harbor'] }] });
		const toy = parseRegion(file);
		expect(ratingOf(toy, newTrip('toy'), 'mountain-pass').value).toBe(4);
		expect(ratingOf(toy, newTrip('toy'), 'lighthouse').value).toBe(3);
	});

	it('raises Famous sights on a first time and picked Interests by 1, 4 at most', () => {
		const first = configure(region, newTrip('toy'), { firstTime: true });
		expect(rating(first, 'salt-lake').value).toBe(4);
		expect(rating(first, 'canyon').value).toBe(3);
		const nature = configure(region, newTrip('toy'), { interests: ['nature'] });
		expect(rating(nature, 'canyon').value).toBe(4);
		expect(rating(nature, 'mountain-pass').value).toBe(4);
		expect(rating(nature, 'night-bazaar').value).toBe(3);
		expect(rating(first, 'harbor').value).toBeUndefined();
	});

	it('refuses a Rating outside 1 to 4', () => {
		expect(() => rate(region, newTrip('toy'), 'canyon', 5)).toThrow(TripError);
	});
});

describe('Configuration', () => {
	it('keeps Ratings, chosen Options and Removed Places when it changes', () => {
		const trip = { ...rate(region, walk(AT_HARBOR), 'canyon', 2), removed: ['lighthouse'] };
		const changed = configure(region, trip, { firstTime: true, tripLength: { min: 8, max: 10 } });
		expect(changed.ratings).toEqual({ canyon: 2 });
		expect(changed.answers).toEqual(AT_HARBOR);
		expect(changed.removed).toEqual(['lighthouse']);
		expect(changed.configuration).toMatchObject({
			firstTime: true,
			tripLength: { min: 8, max: 10 }
		});
	});

	it('refuses a start date that is not a real date', () => {
		expect(() => configure(region, newTrip('toy'), { startDate: 'soon' })).toThrow(TripError);
		expect(() => configure(region, newTrip('toy'), { startDate: '2027-02-30' })).toThrow(TripError);
		expect(
			configure(region, newTrip('toy'), { startDate: '2028-02-29' }).configuration
		).toMatchObject({ startDate: '2028-02-29' });
	});

	it('knows only Famous sights and a sound Trip length', () => {
		expect(() => configure(region, newTrip('toy'), { famous: { canyon: 'must' } })).toThrow(
			TripError
		);
		expect(() => configure(region, newTrip('toy'), { tripLength: { min: 9, max: 5 } })).toThrow(
			TripError
		);
		expect(() => configure(region, newTrip('toy'), { tripLength: { min: -1, max: 5 } })).toThrow(
			TripError
		);
	});
});

describe('Score', () => {
	const PATH = [
		...AT_HARBOR,
		'way.harbor.inland-town.cliff-path.fishing-village',
		'stay.inland-town.salt-lake',
		'way.inland-town.peak-city.mountain-pass',
		'stay.peak-city.night-bazaar',
		FINISH
	];

	// Day 3 has 8 h of road and visits only the Mountain pass, rated 2 here: 3 - 1 = 2 off.
	const lowPass = (trip: Trip) => rate(region, walk(PATH, trip), 'mountain-pass', 2);

	it('adds the Ratings of the Places seen, minus the Long travel cost', () => {
		expect(view(region, walk(PATH)).score).toBe(17);
		expect(view(region, lowPass(newTrip('toy'))).score).toBe(17 - 2 - 2);
		expect(view(region, rate(region, lowPass(newTrip('toy')), 'cliff-path', 1)).score).toBe(13 - 3);
	});

	it('counts an Excluded Famous sight as 0', () => {
		const trip = configure(region, newTrip('toy'), { famous: { lighthouse: 'excluded' } });
		expect(view(region, lowPass(trip)).score).toBe(13 - 3);
		const choices = options(walk([AT_HARBOR[0]], trip));
		expect(choices['stay.harbor.lighthouse']).toMatchObject({ scoreChange: 0 });
	});

	// Peak city, then 11 h of car to a Harbor that is not visited: 7 h of it on Day 1, a long Day.
	const long = remove(
		region,
		walk([
			gatesKey('peak-city', 'harbor'),
			'stay.peak-city.night-bazaar',
			'way.peak-city.harbor.direct'
		]),
		'night-bazaar'
	);

	it('takes a long Day off: 3 by road, minus 1 per Place visited on it, Cities too', () => {
		expect(view(region, long).score).toBe(0 - (3 - 1));
	});

	it('takes nothing off when a Place visited on the long Day is rated 4', () => {
		expect(view(region, rate(region, long, 'peak-city', 4)).score).toBe(4);
	});

	it('does not count a Place the long Day only arrives at', () => {
		expect(view(region, rate(region, long, 'harbor', 4)).score).toBe(0 - (3 - 1));
	});

	describe('a Day filled by Transfers around Places', () => {
		// The Peak city, a Day trip to the Night bazaar, then a car of 4 h here: one Day with 4.5 h of
		// Transfers and these two Places.
		const file = structuredClone(regionFile);
		file.transfers.find((row) => row.from === 'peak-city' && row.to === 'harbor')!.hours = 4;
		const near = parseRegion(file);
		const trip = walk(
			[
				gatesKey('peak-city', 'harbor'),
				'stay.peak-city.night-bazaar',
				'way.peak-city.harbor.direct'
			],
			newTrip('toy'),
			near
		);
		const score = (bazaar: number, city: number) =>
			view(near, rate(near, rate(near, trip, 'night-bazaar', bazaar), 'peak-city', city)).score;

		it('takes 3 minus the Places visited on it off', () => {
			expect(score(2, 2)).toBe(2 + 2 - (3 - 2));
		});

		it('takes nothing off when it visits one Place rated 4', () => {
			expect(score(4, 1)).toBe(4 + 1);
		});

		it('takes nothing off when it visits two Places rated 3', () => {
			expect(score(3, 3)).toBe(3 + 3);
			expect(score(3, 2)).toBe(3 + 2 - (3 - 2));
		});
	});
});

describe('Option values', () => {
	it('lists gains best Rating first, and misses from the other Options', () => {
		const choices = options(walk(AT_HARBOR));
		const long = choices['way.harbor.inland-town.cliff-path.fishing-village'];
		expect(long.kind).toBe('way');
		if (long.kind === 'finish') throw new Error('unexpected');
		expect(long.gains.map((gain) => gain.place)).toEqual(['cliff-path', 'fishing-village']);
		expect(long.gains[0]).toMatchObject({ rating: 4, note: 'later' });
		expect(long.days).toBe(1.5);
		// The Cliff path (4); the Day ends at the Fishing village, a Night stop, so no Day is long.
		expect(long.scoreChange).toBe(4);
		const short = choices['way.harbor.inland-town.direct'];
		if (short.kind === 'finish') throw new Error('unexpected');
		expect(short.misses.map((miss) => [miss.place, miss.note])).toEqual([
			['cliff-path', 'last-chance'],
			['fishing-village', 'similar-later']
		]);
		expect(short.scoreChange).toBe(0);
	});

	it('notes a missed Place that can still be seen later, or a similar one', () => {
		const atInland = walk([...AT_HARBOR, 'way.harbor.inland-town.direct']);
		const choices = options(atInland);
		const short = choices['stay.inland-town.salt-lake'];
		if (short.kind === 'finish') throw new Error('unexpected');
		expect(short.misses.map((miss) => [miss.place, miss.note])).toEqual([
			['canyon', 'last-chance']
		]);
		const long = choices['stay.inland-town.canyon'];
		if (long.kind === 'finish') throw new Error('unexpected');
		expect(long.gains.map((gain) => gain.place)).toEqual(['salt-lake', 'canyon', 'inland-town']);
	});

	it('lists a Place as missed when only a Way out of the exit Gate again reaches it', () => {
		// Harbor, Peak city (the exit Gate): the Visitor does not go back to the Harbor for the Cliff path.
		const direct = options(walk(AT_HARBOR))['way.harbor.peak-city.direct'];
		if (direct.kind === 'finish') throw new Error('unexpected');
		expect(direct.misses.map((miss) => [miss.place, miss.note])).toContainEqual([
			'cliff-path',
			'last-chance'
		]);
		const atExit = walk([
			...AT_HARBOR,
			'way.harbor.peak-city.direct',
			'stay.peak-city.night-bazaar'
		]);
		expect(Object.keys(options(atExit))).toEqual([FINISH]);
	});

	it('gives the shortest full trip after the Option', () => {
		const choices = options(walk(AT_HARBOR));
		expect(choices['way.harbor.peak-city.direct']).toMatchObject({ shortestTrip: 1 });
		expect(choices['way.harbor.inland-town.cliff-path.fishing-village']).toMatchObject({
			shortestTrip: 4
		});
	});

	it('says an Option loses a Must-see when no Option can keep it', () => {
		// The Canyon, only in the longer Stay, as a Famous sight.
		const file = structuredClone(regionFile);
		file.places.find((place) => place.id === 'canyon')!.famous = true;
		const toy = parseRegion(file);
		const stayed = walk(
			[...AT_HARBOR, 'way.harbor.inland-town.direct', 'stay.inland-town.salt-lake'],
			newTrip('toy'),
			toy
		);
		const trip = configure(toy, stayed, { famous: { canyon: 'must' } });
		const only = options(trip, toy)['way.inland-town.peak-city.mountain-pass'];
		if (only.kind === 'finish') throw new Error('unexpected');
		expect(only.losesMustSee).toEqual(['canyon']);
	});

	it('warns when the Itinerary keeps an Excluded Famous sight', () => {
		const trip = configure(region, newTrip('toy'), { famous: { lighthouse: 'excluded' } });
		const kept = view(region, walk(AT_HARBOR, trip));
		expect(kept.warnings).toEqual([{ kind: 'excluded', place: 'lighthouse' }]);
		expect(view(region, walk([AT_HARBOR[0]], trip)).warnings).toEqual([]);
	});
});
