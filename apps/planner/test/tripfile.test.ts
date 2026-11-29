import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { newTrip, parseRegion, rate } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { TripFile } from '../app/components/TripFile';
import { exportTrip, importTrip } from '../app/lib/tripfile';
import { complete } from './walk';

const region = parseRegion(toy);
const place = region.places.find((p) => !p.city)!;

describe('Saved trip file', () => {
	it('shows Export and Import', () => {
		const html = renderToStaticMarkup(
			createElement(TripFile, {
				region,
				trip: newTrip(region.id),
				lang: 'en',
				onImport: () => {},
				onError: () => {}
			})
		);
		expect(html).toContain('Export');
		expect(html).toContain('Import');
	});

	it('imports what it exported', () => {
		const trip = rate(region, complete(region, newTrip(region.id)), place.id, 4);
		const result = importTrip(region, exportTrip(trip), 'en');
		expect(result).toEqual({ trip });
	});

	it('stops at the first answer that no longer fits and names it', () => {
		const trip = complete(region, newTrip(region.id));
		const file = JSON.parse(exportTrip(trip));
		file.choices = ['stay.gone.9', ...file.choices];
		const result = importTrip(region, JSON.stringify(file), 'en');
		if (!('trip' in result)) throw new Error('expected a trip');
		expect(result.trip.answers).toHaveLength(1);
		expect(result.message).toContain('Decision 2');
		expect(result.message).toContain('stay.gone.9');
	});

	it('rejects a file that is not a Saved trip, or is for another Region', () => {
		expect(importTrip(region, 'nope', 'en')).toEqual({ error: 'This is not a Saved trip file' });
		const other = JSON.parse(exportTrip(newTrip('elsewhere')));
		expect(importTrip(region, JSON.stringify(other), 'en')).toEqual({
			error: 'This Saved trip is for Region "elsewhere"'
		});
	});
});
