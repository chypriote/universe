import { describe, expect, it } from 'vitest';
import { gatesKey, itineraryOf, newTrip, parseRegion } from '../src';
import regionFile from './toy/region.json';

const WAY = 'way.inland-town.peak-city.mountain-pass';

/** The toy Region with another visit time at the mountain pass, and maybe a guide that sleeps there. */
function toy(passHours: number, nightStop = false) {
	const file = structuredClone(regionFile);
	file.places.find((place) => place.id === 'mountain-pass')!.durationHours = passHours;
	// A Day that ends at the pass, before the Day that starts there.
	if (nightStop) file.guides[1].days.splice(3, 0, { places: ['mountain-pass'] });
	return parseRegion(file);
}

function halfDays(passHours: number, answers: string[], nightStop = false) {
	const region = toy(passHours, nightStop);
	const trip = { ...newTrip('toy'), answers: [gatesKey('inland-town', 'peak-city'), ...answers] };
	return itineraryOf(region, trip).halfDays;
}

describe('a long Day', () => {
	it('counts as one Day when it arrives at a Hub within 10.5 hours', () => {
		// 2 h to the pass, 3.5 h there, 4.5 h to the city: 10 h
		expect(halfDays(3.5, [WAY])).toBe(2);
	});

	it('runs into the next Day when the Hub is more than 10.5 hours away', () => {
		// 11 h: 8 h, then 3 h
		expect(halfDays(4.5, [WAY])).toBe(3);
	});

	it('runs into the next Day when it passes 8 hours away from a Hub', () => {
		// 7 h at the salt lake, 2 h to the pass, 4.5 h to the city: 8 h, then 5.5 h
		expect(halfDays(0, ['stay.inland-town.salt-lake', WAY])).toBe(4);
	});

	it('ends at a Night stop, a Place where a Route guide sleeps', () => {
		// 7 h at the salt lake, 2 h to the pass: 9 h, then 4.5 h
		expect(halfDays(0, ['stay.inland-town.salt-lake', WAY], true)).toBe(3);
	});
});
