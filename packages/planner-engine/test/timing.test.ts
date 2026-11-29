import { describe, expect, it } from 'vitest';
import { FINISH, answer, configure, gatesKey, newTrip, parseRegion, view, type Trip } from '../src';
import regionFile from './toy/region.json';

const region = parseRegion(regionFile);
const PATH = [
	gatesKey('harbor', 'peak-city'),
	'stay.harbor.lighthouse',
	'way.harbor.inland-town.cliff-path.fishing-village',
	'stay.inland-town.salt-lake',
	'way.inland-town.peak-city.mountain-pass',
	'stay.peak-city.night-bazaar',
	FINISH
];
// Same route through the long Stay at the Inland town, which visits the canyon.
const WITH_CANYON = [
	PATH[0],
	PATH[1],
	PATH[2],
	'stay.inland-town.canyon',
	PATH[4],
	PATH[5],
	FINISH
];

function walk(answers: string[], startDate?: string, toy = region): Trip {
	const trip = configure(toy, newTrip('toy'), { startDate });
	return answers.reduce((current, key) => answer(toy, current, key), trip);
}

const flags = (trip: Trip, toy = region) =>
	Object.fromEntries(view(toy, trip).flags.map((flag) => [flag.place, flag.level]));

describe('Timing flags', () => {
	it('flags a Closed weekday and a Closed range on their Day, and marks a Closed Place closed', () => {
		const trip = walk(PATH, '2027-11-29'); // a Monday
		expect(flags(trip)).toEqual({ lighthouse: 'closed', 'mountain-pass': 'closed' });
		const lighthouse = view(region, trip).flags.find((flag) => flag.place === 'lighthouse');
		expect(lighthouse).toMatchObject({ day: 1, date: '2027-11-29' });
	});

	it('gives each Day its date', () => {
		const days = view(region, walk(PATH, '2027-06-08')).itinerary.days;
		expect(days.slice(0, 3).map((day) => day.date)).toEqual([
			'2027-06-08',
			'2027-06-09',
			'2027-06-10'
		]);
	});

	it('flags nothing on normal dates', () => {
		expect(flags(walk(PATH, '2027-06-08'))).toEqual({});
	});

	it('flags a Degraded range that runs over the new year', () => {
		expect(flags(walk(WITH_CANYON, '2028-01-11'))).toMatchObject({ canyon: 'degraded' });
		expect(flags(walk(WITH_CANYON, '2027-12-20'))).toMatchObject({ canyon: 'degraded' });
		expect(flags(walk(WITH_CANYON, '2027-06-08'))).toEqual({});
		const flag = view(region, walk(WITH_CANYON, '2028-01-11')).flags.find(
			(f) => f.place === 'canyon'
		);
		expect(flag?.text?.en).toBe('Icy paths');
	});

	it('lets a Closed or Degraded rule win over a Best rule on the same date', () => {
		const fixed = structuredClone(regionFile);
		fixed.timing.canyon.push({
			kind: 'best',
			range: { from: '01-01', to: '01-31' },
			text: { en: 'Frost', local: '霜' }
		} as never);
		const toy = parseRegion(fixed);
		expect(flags(walk(WITH_CANYON, '2028-01-11', toy), toy)).toMatchObject({ canyon: 'degraded' });
		expect(flags(walk(WITH_CANYON, '2027-12-02', toy), toy)).toMatchObject({ canyon: 'degraded' });
	});

	it('shows no flag without a start date, on Options too', () => {
		const trip = walk(PATH.slice(0, 2));
		expect(view(region, trip).flags).toEqual([]);
		const { decision } = view(region, trip);
		const gains =
			decision?.kind === 'way'
				? decision.options.flatMap((o) => (o.kind === 'finish' ? [] : o.gains))
				: [];
		expect(gains.some((gain) => gain.flag)).toBe(false);
	});

	it('shows the flag on the Option that visits the Place', () => {
		const trip = walk([PATH[0]], '2027-11-29');
		const { decision } = view(region, trip);
		const stay = decision?.kind === 'stay' ? decision.options[0] : undefined;
		expect(
			stay?.kind === 'stay' && stay.gains.find((gain) => gain.place === 'lighthouse')?.flag
		).toBe('closed');
	});

	it('never changes the Score', () => {
		const dates = ['2027-11-29', '2027-06-08', undefined];
		const scores = dates.map((date) => view(region, walk(PATH, date)).score);
		expect(new Set(scores).size).toBe(1);
	});
});

describe('Best period', () => {
	const open = structuredClone(regionFile);
	delete (open.timing as Record<string, unknown>).lighthouse;

	it('is shown at the end of the Tree, never with a start date', () => {
		const toy = parseRegion(open);
		expect(view(toy, walk(PATH.slice(0, 5), undefined, toy)).bestPeriod).toBeUndefined();
		expect(view(toy, walk(PATH, '2027-06-08', toy)).bestPeriod).toBeUndefined();
		expect(view(toy, walk(PATH, undefined, toy)).bestPeriod).toBeDefined();
	});

	it('ranks start dates by no Closed Place first', () => {
		const shut = structuredClone(open);
		delete (shut.timing as Record<string, unknown>)['salt-lake'];
		delete (shut.timing as Record<string, unknown>)['night-bazaar'];
		const toy = parseRegion(shut);
		// the pass is closed from 1 Nov to 31 Mar and is visited on Day 4
		expect(view(toy, walk(PATH, undefined, toy)).bestPeriod).toEqual({
			from: '03-29',
			to: '10-28',
			closed: []
		});
	});

	it('ranks by fewest Degraded, then most at Best time', () => {
		const weekdays = structuredClone(open);
		delete (weekdays.timing as Record<string, unknown>)['night-bazaar'];
		const toy = parseRegion(weekdays);
		const period = view(toy, walk(WITH_CANYON, undefined, toy)).bestPeriod;
		// nothing closed or degraded from April to October; the salt lake is at its best in summer,
		// and it is visited 2 days after the start
		expect(period).toEqual({ from: '05-30', to: '08-29', closed: [] });
	});

	it('leaves weekday rules out', () => {
		// The night bazaar is at its best on Fridays and Saturdays.
		const toy = parseRegion(open);
		const period = view(toy, walk(WITH_CANYON, undefined, toy)).bestPeriod;
		expect(period).toEqual({ from: '05-30', to: '08-29', closed: [] });
	});

	it('says so, and names the Place, when every start date has a Closed Place', () => {
		const shut = structuredClone(open);
		shut.timing['mountain-pass'] = [
			{ kind: 'closed', range: { from: '01-01', to: '12-31' } }
		] as never;
		const toy = parseRegion(shut);
		expect(view(toy, walk(PATH, undefined, toy)).bestPeriod?.closed).toEqual(['mountain-pass']);
	});
});
