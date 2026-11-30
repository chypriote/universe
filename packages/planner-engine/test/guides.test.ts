import { describe, expect, it } from 'vitest';
import { guideNights } from '../src/index';

const places = [
	{ id: 'town', city: true },
	{ id: 'port', city: true },
	{ id: 'lake', city: false },
	{ id: 'ridge', city: false }
];
const nights = (...days: string[][]) =>
	guideNights(places, { id: 'g', source: 's', days: days.map((list) => ({ places: list })) });

describe('where a Route guide sleeps', () => {
	it('sleeps in the last City of a Day: a Place after it is a Day trip', () => {
		expect(nights(['town', 'lake'], ['ridge', 'port'])).toEqual(['town', 'port']);
	});

	it('sleeps at the last Place of a Day when the next Day starts there', () => {
		expect(nights(['town', 'lake'], ['lake', 'port'])).toEqual(['lake', 'port']);
	});

	it('makes a Day with no City a Day trip when the next Day with a City comes back', () => {
		expect(nights(['town'], ['lake'], ['town', 'port'])).toEqual(['town', 'town', 'port']);
	});

	it('sleeps at the last Place of a Day with no City when the guide goes on to another City', () => {
		expect(nights(['town'], ['lake', 'ridge'], ['port'])).toEqual(['town', 'ridge', 'port']);
	});
});
