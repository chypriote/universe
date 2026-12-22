import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
	fixes,
	gatesKey,
	parseRegion,
	parseTrip,
	remove,
	serialize,
	view,
	newTrip
} from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { ItineraryView } from '../app/components/Itinerary';
import { warningText } from '../app/lib/texts';
import { complete } from './walk';

const region = parseRegion(toy);

describe('ItineraryView', () => {
	it('renders an Itinerary from a saved file', () => {
		const file = serialize(complete(region, newTrip(region.id)));
		const { trip } = parseTrip(region, file);
		const html = renderToStaticMarkup(
			createElement(ItineraryView, {
				region,
				trip,
				view: view(region, trip),
				lang: 'en',
				run: () => {}
			})
		);
		expect(html).toContain('Day 1');
		expect(html).toContain('Score');
		expect(html.includes('Fixes')).toBe(fixes(region, trip).length > 0);
	});

	it('shows the Stay text above its first Day, in the chosen language', () => {
		const { trip } = parseTrip(region, serialize(complete(region, newTrip(region.id))));
		const stay = region.tree.stays.find((s) => trip.answers.includes(s.key))!;
		const texted = {
			...region,
			texts: { [stay.textKey]: { en: 'Written stay', local: 'Local stay' } }
		};
		const render = (lang: 'en' | 'local') =>
			renderToStaticMarkup(
				createElement(ItineraryView, {
					region: texted,
					trip,
					view: view(texted, trip),
					lang,
					run: () => {}
				})
			);
		expect(render('en')).toContain('Written stay');
		expect(render('local')).toContain('Local stay');
	});

	it('names the Place a Fix avoids', () => {
		const answers = [
			gatesKey('harbor', 'peak-city'),
			'stay.harbor.lighthouse',
			'way.harbor.inland-town.cliff-path.fishing-village',
			'stay.inland-town.salt-lake',
			'way.inland-town.peak-city.mountain-pass',
			'stay.peak-city.night-bazaar',
			'finish'
		];
		const trip = remove(region, { ...newTrip(region.id), answers }, 'cliff-path');
		const html = renderToStaticMarkup(
			createElement(ItineraryView, {
				region,
				trip,
				view: view(region, trip),
				lang: 'en',
				run: () => {}
			})
		);
		expect(html).toContain('<b>Avoid Cliff path</b>');
	});

	it('flags a removed Place as put back later', () => {
		const { trip } = parseTrip(region, serialize(complete(region, newTrip(region.id))));
		const place = view(region, trip).itinerary.places[0];
		const removed = { ...trip, removed: [place] };
		const html = renderToStaticMarkup(
			createElement(ItineraryView, {
				region,
				trip: removed,
				view: view(region, removed),
				lang: 'en',
				run: () => {}
			})
		);
		expect(html).toContain('Put back');
	});
});

describe('ItineraryView short trip', () => {
	const finished = () => {
		const { trip } = parseTrip(region, serialize(complete(region, newTrip(region.id))));
		const days = view(region, trip).itinerary.halfDays / 2;
		return { trip, days };
	};
	const render = (trip: ReturnType<typeof finished>['trip'], onConfigure = () => {}) =>
		renderToStaticMarkup(
			createElement(ItineraryView, {
				region,
				trip,
				view: view(region, trip),
				lang: 'en',
				run: () => {},
				onConfigure
			})
		);

	it('says how many Days are left to the shortest Trip length', () => {
		const { trip, days } = finished();
		const short = {
			...trip,
			configuration: { ...trip.configuration, tripLength: { min: days + 11, max: days + 15 } }
		};
		const html = render(short);
		expect(html).toContain('11 Days are left');
		expect(html).toContain('Change the Trip length');
	});

	it('says nothing when the trip is within the Trip length', () => {
		const { trip, days } = finished();
		const fits = {
			...trip,
			configuration: { ...trip.configuration, tripLength: { min: days, max: days + 2 } }
		};
		expect(render(fits)).not.toContain('Days are left');
	});

	it('uses the full width when there is no Fix and no Removed Place', () => {
		const { trip, days } = finished();
		const short = {
			...trip,
			configuration: { ...trip.configuration, tripLength: { min: days + 11, max: days + 15 } }
		};
		const html = render(short);
		expect(html.includes('itinerary-full')).toBe(fixes(region, short).length === 0);
	});
});

describe('warningText', () => {
	it('says where a skipped Must-see comes from', () => {
		const trip = { ...newTrip(region.id), removed: ['salt-lake'] };
		const text = (place: string, fix?: 'remove' | 'shorter') =>
			warningText(region, trip, { kind: 'must-see', place, fix }, 'en');
		expect(text('lighthouse', 'shorter')).toContain('the Fix "Make the trip shorter" skipped it');
		expect(text('salt-lake')).toContain('you removed it');
		expect(text('lighthouse')).toContain('no route reaches it');
	});

	it('says "you removed it" for a Must-see recorded as skipped by "remove"', () => {
		const trip = {
			...newTrip(region.id),
			removed: ['salt-lake'],
			skipped: { 'salt-lake': 'remove' as const }
		};
		const text = warningText(
			region,
			trip,
			{ kind: 'must-see', place: 'salt-lake', fix: 'remove' },
			'en'
		);
		expect(text).toContain('you removed it');
	});
});
