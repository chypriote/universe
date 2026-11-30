import { describe, expect, it } from 'vitest';
import {
	FINISH,
	answer,
	applyFix,
	configure,
	fixes,
	gatesKey,
	newTrip,
	parseRegion,
	parseTrip,
	putBack,
	remove,
	serialize,
	view,
	type Trip
} from '../src';
import regionFile from './toy/region.json';

// The Canyon, only in the longer Stay at the Inland town, as a Famous sight.
const file = structuredClone(regionFile);
file.places.find((place) => place.id === 'canyon')!.famous = true;
const region = parseRegion(file);
const walk = (answers: string[], trip: Trip) =>
	answers.reduce((current, key) => answer(region, current, key), trip);
const keys = (trip: Trip) => {
	const { decision } = view(region, trip);
	return decision && decision.kind !== 'gates' ? decision.options.map((option) => option.key) : [];
};
const mustSee = (place: string) =>
	configure(region, newTrip('toy'), { famous: { [place]: 'must' } });

describe('Must-sees while planning', () => {
	it('offers only the Stays that keep a Must-see', () => {
		const trip = walk(
			[gatesKey('harbor', 'peak-city'), 'stay.harbor.lighthouse', 'way.harbor.inland-town.direct'],
			mustSee('canyon')
		);
		expect(keys(trip)).toEqual(['stay.inland-town.canyon']);
	});

	it('does not offer Finish while a Must-see can still be reached', () => {
		const trip = walk(
			[gatesKey('peak-city', 'peak-city'), 'stay.peak-city.night-bazaar'],
			mustSee('salt-lake')
		);
		expect(keys(trip)).toEqual(['way.peak-city.harbor.direct']);
	});

	it('does not offer a Way to the exit Gate that leaves a Must-see behind', () => {
		// From Peak city, the exit Gate, the Visitor does not go back to the Harbor for the Salt lake.
		const trip = walk(
			[gatesKey('harbor', 'peak-city'), 'stay.harbor.lighthouse'],
			mustSee('salt-lake')
		);
		expect(keys(trip)).not.toContain('way.harbor.peak-city.direct');
		expect(keys(trip).length).toBeGreaterThan(0);
	});

	it('offers Finish when the Must-see can no longer be reached', () => {
		const late = walk(
			[
				gatesKey('harbor', 'peak-city'),
				'stay.harbor.lighthouse',
				'way.harbor.inland-town.cliff-path.fishing-village',
				'stay.inland-town.salt-lake',
				'way.inland-town.peak-city.mountain-pass',
				'stay.peak-city.night-bazaar'
			],
			newTrip('toy')
		);
		const trip = configure(region, late, { famous: { canyon: 'must' } });
		expect(keys(trip)).toContain(FINISH);
	});
});

describe('Must-sees on the Gates step', () => {
	it('says which Gate pairs cannot reach a Must-see', () => {
		// From the Peak city to the Harbor there is one Way, and no Way back from the Inland town.
		const { decision } = view(region, mustSee('salt-lake'));
		if (decision?.kind !== 'gates') throw new Error('unexpected');
		expect(decision.losesMustSee).toEqual({ [gatesKey('peak-city', 'harbor')]: ['salt-lake'] });
	});

	it('says nothing without a Must-see', () => {
		const { decision } = view(region, newTrip('toy'));
		if (decision?.kind !== 'gates') throw new Error('unexpected');
		expect(decision.losesMustSee).toEqual({});
	});
});

describe('Must-sees in Fixes', () => {
	const SHORT = [
		gatesKey('harbor', 'peak-city'),
		'stay.harbor.lighthouse',
		'way.harbor.inland-town.cliff-path.fishing-village',
		'stay.inland-town.salt-lake',
		'way.inland-town.peak-city.mountain-pass',
		'stay.peak-city.night-bazaar',
		FINISH
	];

	it('gives a Fix that adds a missed Must-see', () => {
		const trip = configure(region, walk(SHORT, newTrip('toy')), {
			famous: { canyon: 'must' }
		});
		expect(fixes(region, trip)).toContainEqual(
			expect.objectContaining({ kind: 'add', place: 'canyon' })
		);
	});

	it('says which Fix skips a Must-see, and records it in the Saved trip', () => {
		const trip = configure(region, walk(SHORT, mustSee('salt-lake')), {
			tripLength: { min: 1, max: 3 }
		});
		const fix = fixes(region, trip).find((f) => f.kind === 'remove' && f.place === 'salt-lake');
		expect(fix?.skipsMustSee).toEqual(['salt-lake']);
		const applied = applyFix(region, trip, fix!);
		expect(applied.skipped).toEqual({ 'salt-lake': 'remove' });
		expect(view(region, applied).warnings).toContainEqual({
			kind: 'must-see',
			place: 'salt-lake',
			fix: 'remove'
		});
		expect(parseTrip(region, serialize(applied)).trip.skipped).toEqual({ 'salt-lake': 'remove' });
	});
});

describe('A Must-see the Visitor removes by hand', () => {
	const AT_INLAND_TOWN = [
		gatesKey('harbor', 'peak-city'),
		'stay.harbor.lighthouse',
		'way.harbor.inland-town.cliff-path.fishing-village',
		'stay.inland-town.salt-lake'
	];
	const TO_END = ['way.inland-town.peak-city.mountain-pass', 'stay.peak-city.night-bazaar', FINISH];
	const removed = remove(region, walk(AT_INLAND_TOWN, mustSee('salt-lake')), 'salt-lake');

	it('records it in the Saved trip as skipped by "remove"', () => {
		expect(removed.skipped).toEqual({ 'salt-lake': 'remove' });
		expect(parseTrip(region, serialize(removed)).trip.skipped).toEqual({ 'salt-lake': 'remove' });
	});

	it('records nothing for a Place that is not a Must-see', () => {
		expect(remove(region, removed, 'lighthouse').skipped).toEqual({ 'salt-lake': 'remove' });
	});

	it('does not list it as lost on the Options', () => {
		const { decision } = view(region, removed);
		const options = decision && decision.kind !== 'gates' ? decision.options : [];
		expect(options.length).toBeGreaterThan(0);
		for (const option of options)
			if (option.kind !== 'finish') expect(option.losesMustSee).toEqual([]);
	});

	it('says at the end that it was removed, and gives no Fix to add it', () => {
		const done = walk(TO_END, removed);
		expect(view(region, done).warnings).toEqual([
			{ kind: 'must-see', place: 'salt-lake', fix: 'remove' }
		]);
		expect(fixes(region, done).filter((fix) => fix.kind === 'add')).toEqual([]);
	});

	it('clears the record when the Visitor puts it back', () => {
		const back = putBack(region, walk(TO_END, removed), 'salt-lake');
		expect(back.skipped).toEqual({});
		expect(view(region, back).warnings).toEqual([]);
	});
});
