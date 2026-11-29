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
		const trip = configure(region, walk(SHORT, mustSee('lighthouse')), {
			tripLength: { min: 1, max: 4 }
		});
		const fix = fixes(region, trip).find((f) => f.kind === 'remove' && f.place === 'lighthouse');
		expect(fix?.skipsMustSee).toEqual(['lighthouse']);
		const applied = applyFix(region, trip, fix!);
		expect(applied.skipped).toEqual({ lighthouse: 'remove' });
		expect(view(region, applied).warnings).toContainEqual({
			kind: 'must-see',
			place: 'lighthouse',
			fix: 'remove'
		});
		expect(parseTrip(region, serialize(applied)).trip.skipped).toEqual({ lighthouse: 'remove' });
	});
});
