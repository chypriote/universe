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

const AT_HARBOR = [gatesKey('harbor', 'peak-city'), 'stay.harbor.1'];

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
	});
});

describe('Score', () => {
	const PATH = [
		...AT_HARBOR,
		'way.harbor.inland-town.g1',
		'stay.inland-town.1',
		'way.inland-town.peak-city.g1',
		'stay.peak-city.1',
		FINISH
	];

	it('adds the Ratings of the Places seen', () => {
		expect(view(region, walk(PATH)).score).toBe(16);
		expect(view(region, rate(region, walk(PATH), 'cliff-path', 1)).score).toBe(13);
	});

	it('counts an Excluded Famous sight as 0', () => {
		const trip = configure(region, newTrip('toy'), { famous: { lighthouse: 'excluded' } });
		expect(view(region, walk(PATH, trip)).score).toBe(16 - 3);
		const choices = options(walk([AT_HARBOR[0]], trip));
		expect(choices['stay.harbor.1']).toMatchObject({ scoreChange: 0 });
	});

	// Peak city, then 11 h of car to a Harbor that is not rated and not visited: one long Day.
	const long = remove(
		region,
		walk([gatesKey('peak-city', 'harbor'), 'stay.peak-city.1', 'way.peak-city.harbor.direct']),
		'night-bazaar'
	);

	it('takes a long Day off: 3 by road, minus 1 per Place on it', () => {
		expect(view(region, long).score).toBe(0 - (3 - 2));
	});

	it('takes nothing off when the long Day passes a Place rated 4', () => {
		expect(view(region, rate(region, long, 'harbor', 4)).score).toBe(0);
	});

	describe('a Day filled by two Transfers around a Place', () => {
		// A pass with no visit time: 2 h of road, the pass, 3 h of road make one long Day.
		// The lighthouse and the salt lake are removed, and the inland town takes 3 h, so that
		// nothing else falls on that Day.
		const flat = structuredClone(regionFile);
		flat.places.find((place) => place.id === 'mountain-pass')!.durationHours = 0;
		flat.places.find((place) => place.id === 'inland-town')!.durationHours = 3;
		const toy = parseRegion(flat);
		const trip = remove(
			toy,
			remove(
				toy,
				walk(
					[
						...AT_HARBOR,
						'way.harbor.inland-town.g2',
						'stay.inland-town.1',
						'way.inland-town.peak-city.g1'
					],
					newTrip('toy'),
					toy
				),
				'salt-lake'
			),
			'lighthouse'
		);
		const score = (pass: number, city: number) =>
			view(toy, rate(toy, rate(toy, trip, 'mountain-pass', pass), 'peak-city', city)).score;

		it('takes 3 minus the Places on it off', () => {
			expect(score(2, 2)).toBe(score(1, 2) + 1);
			// the pass and the city are on the Day: 3 - 2 = 1 point off
			expect(score(2, 2)).toBe(view(toy, rate(toy, trip, 'mountain-pass', 2)).score);
		});

		it('takes nothing off when it passes one Place rated 4', () => {
			expect(score(4, 1)).toBe(score(2, 1) + 2 + 1);
		});

		it('takes nothing off when it passes two Places rated 3', () => {
			expect(score(3, 3)).toBe(score(2, 3) + 1 + 1);
			expect(score(3, 2)).toBe(score(2, 2) + 1);
		});
	});
});

describe('Option values', () => {
	it('lists gains best Rating first, and misses from the other Options', () => {
		const choices = options(walk(AT_HARBOR));
		const long = choices['way.harbor.inland-town.g1'];
		expect(long.kind).toBe('way');
		if (long.kind === 'finish') throw new Error('unexpected');
		expect(long.gains.map((gain) => gain.place)).toEqual(['cliff-path', 'fishing-village']);
		expect(long.gains[0]).toMatchObject({ rating: 4, note: 'later' });
		expect(long.days).toBe(1.5);
		expect(long.scoreChange).toBe(3);
		const short = choices['way.harbor.inland-town.g2'];
		if (short.kind === 'finish') throw new Error('unexpected');
		expect(short.misses.map((miss) => [miss.place, miss.note])).toEqual([
			['cliff-path', 'last-chance'],
			['fishing-village', 'similar-later']
		]);
		expect(short.scoreChange).toBe(0);
	});

	it('notes a missed Place that can still be seen later, or a similar one', () => {
		const atInland = walk([...AT_HARBOR, 'way.harbor.inland-town.g2']);
		const choices = options(atInland);
		const short = choices['stay.inland-town.1'];
		if (short.kind === 'finish') throw new Error('unexpected');
		expect(short.misses.map((miss) => [miss.place, miss.note])).toEqual([
			['canyon', 'last-chance']
		]);
		const long = choices['stay.inland-town.3'];
		if (long.kind === 'finish') throw new Error('unexpected');
		expect(long.gains.map((gain) => gain.place)).toEqual(['salt-lake', 'canyon', 'inland-town']);
	});

	it('does not list a Place as missed when the route reaches it later through a Hub stayed in', () => {
		// Harbor, Peak city, back to the Harbor, then the long Way to the Inland town.
		const direct = options(walk(AT_HARBOR))['way.harbor.peak-city.direct'];
		if (direct.kind === 'finish') throw new Error('unexpected');
		expect(direct.misses.map((miss) => miss.place)).not.toContain('cliff-path');
	});

	it('gives the shortest full trip after the Option', () => {
		const choices = options(walk(AT_HARBOR));
		expect(choices['way.harbor.peak-city.direct']).toMatchObject({ shortestTrip: 2 });
		expect(choices['way.harbor.inland-town.g1']).toMatchObject({ shortestTrip: 5 });
	});

	it('says an Option loses a Must-see when no Option can keep it', () => {
		// The Canyon, only in the longer Stay, as a Famous sight.
		const file = structuredClone(regionFile);
		file.places.find((place) => place.id === 'canyon')!.famous = true;
		const toy = parseRegion(file);
		const stayed = walk(
			[...AT_HARBOR, 'way.harbor.inland-town.g2', 'stay.inland-town.1'],
			newTrip('toy'),
			toy
		);
		const trip = configure(toy, stayed, { famous: { canyon: 'must' } });
		const only = options(trip, toy)['way.inland-town.peak-city.g1'];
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
