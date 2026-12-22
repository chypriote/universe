import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { itineraryOf, newTrip, parseRegion } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { OptionsMap } from '../app/components/OptionsMap';
import { RouteMap } from '../app/components/RouteMap';
import { complete } from './walk';

const region = parseRegion(toy);

describe('map roles', () => {
	const trip = complete(region, newTrip(region.id));
	const itinerary = itineraryOf(region, trip);
	const hub = region.places[0].id;

	it('marks the route map as a region, so its buttons stay reachable', () => {
		const html = renderToStaticMarkup(
			createElement(RouteMap, { region, trip, itinerary, lang: 'en' } as never)
		);
		expect(html).toContain('role="region"');
		expect(html).not.toContain('role="img"');
	});

	it('marks the Options map as a region, so its buttons stay reachable', () => {
		const html = renderToStaticMarkup(
			createElement(OptionsMap, {
				region,
				trip,
				itinerary,
				hub,
				options: [],
				lang: 'en'
			} as never)
		);
		expect(html).toContain('role="region"');
		expect(html).not.toContain('role="img"');
	});
});
