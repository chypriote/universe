import { describe, expect, it } from 'vitest';
import {
	answer,
	gatesKey,
	itineraryOf,
	newTrip,
	parseRegion,
	type OptionView,
	rate,
	ratingOf,
	remove,
	view
} from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { loadLang, loadTrip, saveLang, saveTrip } from '../app/lib/storage';
import { coverOf, placesByArea, timingText } from '../app/lib/places';
import { optionShape } from '../app/lib/route';
import {
	areaName,
	bothNames,
	dayDate,
	dayLabel,
	daysByArea,
	nameOf,
	pick,
	textFor
} from '../app/lib/texts';
import { complete } from './walk';

const region = parseRegion(toy);

function memory() {
	const data = new Map<string, string>();
	return {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => void data.set(key, value)
	};
}

describe('texts', () => {
	it('falls back to English when a local text is empty', () => {
		expect(pick({ en: 'Hello', local: '' }, 'local')).toBe('Hello');
		expect(pick({ en: 'Hello', local: 'Ni hao' }, 'local')).toBe('Ni hao');
	});

	it('tells two Ways to the same destination apart by their Via Places', () => {
		const [a, b, c] = region.places.map((place) => place.id);
		const way = (route: string[]) =>
			({
				kind: 'way',
				key: route.join('>'),
				from: a,
				to: c,
				route,
				textKey: 'none'
			}) as unknown as OptionView;
		const direct = textFor({ ...region, texts: {} }, way([a, c]), 'en').title;
		const viaB = textFor({ ...region, texts: {} }, way([a, b, c]), 'en').title;
		expect(direct).not.toBe(viaB);
		expect(viaB).toBe(
			`${nameOf(region, a, 'en')} to ${nameOf(region, c, 'en')} via ${nameOf(region, b, 'en')}`
		);
	});

	it('writes a default title for every Option', () => {
		const gates = region.tree.gates;
		const trip = answer(region, newTrip(region.id), gatesKey(gates[0], gates.at(-1)!));
		const current = view(region, trip);
		const options =
			current.decision && current.decision.kind !== 'gates' ? current.decision.options : [];
		expect(options.length).toBeGreaterThan(0);
		for (const option of options) {
			expect(textFor(region, option, 'en').title).not.toBe('');
			expect(textFor(region, option, 'local').title).not.toBe('');
		}
	});

	it('titles a Stay back at a Hub by its new Places', () => {
		const back = [
			gatesKey('peak-city', 'peak-city'),
			'stay.peak-city.night-bazaar',
			'way.peak-city.harbor.direct',
			'stay.harbor.lighthouse',
			'way.harbor.peak-city.direct'
		].reduce((trip, key) => answer(region, trip, key), newTrip(region.id));
		const current = view(region, back);
		const options =
			current.decision && current.decision.kind !== 'gates' ? current.decision.options : [];
		const titles = options.map((option) => textFor(region, option, 'en').title);
		expect(titles).toEqual(['Back in Peak city: go on', 'Back in Peak city: + Glass temple']);
	});

	it('promises no Day trip to a Removed Place', () => {
		const town = [
			gatesKey('harbor', 'peak-city'),
			'stay.harbor.lighthouse',
			'way.harbor.inland-town.direct'
		].reduce((trip, key) => answer(region, trip, key), newTrip(region.id));
		const { decision } = view(region, remove(region, town, 'salt-lake'));
		const options = decision && decision.kind !== 'gates' ? decision.options : [];
		const bodies = options.map((option) => textFor({ ...region, texts: {} }, option, 'en').body);
		expect(bodies.at(-1)).toBe('Day trips to Canyon.');
	});

	it('counts Days by Area', () => {
		const itinerary = itineraryOf(region, newTrip(region.id));
		expect(daysByArea(region, itinerary).reduce((sum, a) => sum + a.days, 0)).toBe(
			itinerary.days.length
		);
		expect(areaName(region, '', 'en')).toBe('Elsewhere');
	});
});

describe('storage', () => {
	it('keeps the Saved trip and the language', () => {
		const store = memory();
		const trip = answer(
			region,
			newTrip(region.id),
			gatesKey(region.tree.gates[0], region.tree.gates[0])
		);
		saveTrip(store, trip);
		saveLang(store, 'local');
		expect(loadTrip(store, region)).toEqual(trip);
		expect(loadLang(store)).toBe('local');
	});

	it('starts a new Region with the general answers but not the Famous sights', () => {
		const store = memory();
		const trip = newTrip('one');
		saveTrip(store, {
			...trip,
			configuration: {
				interests: ['nature'],
				tripLength: { min: 5, max: 9 },
				famous: { x: 'must' }
			}
		});
		const next = loadTrip(store, { ...region, id: 'two' });
		expect(next.regionId).toBe('two');
		expect(next.configuration).toEqual({
			interests: ['nature'],
			tripLength: { min: 5, max: 9 },
			famous: {}
		});
	});

	it('ignores a broken or foreign save', () => {
		const store = memory();
		store.setItem('planner.trip.toy', '{broken');
		expect(loadTrip(store, region)).toEqual(newTrip('toy'));
		store.setItem('planner.trip.toy', JSON.stringify(newTrip('other')));
		expect(loadTrip(store, region).regionId).toBe('toy');
	});

	it('keeps the Ratings and the first answers when the Region no longer has an answer', () => {
		const store = memory();
		const gates = gatesKey(region.tree.gates[0], region.tree.gates[0]);
		const [place] = region.places;
		const old = {
			...newTrip(region.id),
			ratings: { [place.id]: 4 },
			answers: [gates, 'stay-that-no-longer-exists']
		};
		saveTrip(store, old);
		expect(() => view(region, old)).toThrow();
		expect(loadTrip(store, region)).toEqual({
			...old,
			answers: [gates],
			later: ['stay-that-no-longer-exists']
		});
		const trip = answer(
			region,
			newTrip(region.id),
			gatesKey(region.tree.gates[0], region.tree.gates[0])
		);
		saveTrip(store, trip);
		expect(loadTrip(store, region)).toEqual(trip);
	});
});

describe('places', () => {
	it('groups every Place by Area, route Places first', () => {
		const trip = answer(
			region,
			newTrip(region.id),
			gatesKey(region.tree.gates[0], region.tree.gates[0])
		);
		const itinerary = itineraryOf(region, trip);
		const groups = placesByArea(region, itinerary);
		expect(groups.flatMap((g) => g.places).length).toBe(region.places.length);
		const first = groups.flatMap((g) => g.places).map((p) => p.id);
		expect(first.slice(0, itinerary.places.length).sort()).toEqual([...itinerary.places].sort());
	});

	it('writes the timing rules as plain text', () => {
		const withRule = Object.keys(region.timing)[0];
		if (!withRule) return;
		expect(
			timingText(region, withRule, 'en').every((line) => /^(Best time|Degraded|Closed)/.test(line))
		).toBe(true);
	});

	it('updates the Suggested rating mark after the Visitor rates', () => {
		const place = region.places.find((p) => !p.city)!;
		const rated = rate(region, newTrip(region.id), place.id, 4);
		expect(ratingOf(region, rated, place.id)).toEqual({ value: 4, suggested: false });
		expect(ratingOf(region, newTrip(region.id), place.id).suggested).toBe(true);
	});
});

describe('Atlas page helpers', () => {
	const gates = region.tree.gates;
	const started = answer(region, newTrip(region.id), gatesKey(gates[0], gates.at(-1)!));
	const options = (() => {
		const decision = view(region, started).decision;
		return decision && decision.kind !== 'gates' ? decision.options : [];
	})();

	it('writes a Day date with its weekday', () => {
		expect(dayDate('2027-05-20')).toBe('Thu 20 May');
	});

	it('gives every Day a short label', () => {
		const itinerary = itineraryOf(region, complete(region, newTrip(region.id)));
		expect(itinerary.days.length).toBeGreaterThan(0);
		for (const day of itinerary.days) expect(dayLabel(region, day, 'en')).not.toBe('');
	});

	it('writes both names of a Place, the chosen language first', () => {
		const place = region.places.find((p) => p.name.en !== p.name.local)!;
		expect(bothNames(region, place.id, 'en')).toBe(`${place.name.en} ${place.name.local}`);
		expect(bothNames(region, place.id, 'local')).toBe(`${place.name.local} ${place.name.en}`);
	});

	it('takes the cover photo from the first Place that has one', () => {
		const [first, second] = region.places;
		const withPhoto = {
			...region,
			places: region.places.map((p) =>
				p.id === second.id
					? { ...p, photos: [{ url: '/b.jpg', credit: 'Bo' }] }
					: { ...p, photos: [] }
			)
		};
		expect(coverOf(withPhoto, [first.id, second.id])?.url).toBe('/b.jpg');
		expect(coverOf(withPhoto, [first.id])).toBeUndefined();
	});

	it('draws a Way Option from its start to its end', () => {
		const way = options.find((o) => o.kind === 'way');
		if (!way || way.kind !== 'way') return;
		const shape = optionShape(region, way);
		const point = (id: string) => {
			const place = region.places.find((p) => p.id === id)!;
			return [place.lat, place.lng];
		};
		expect(shape.line[0]).toEqual(point(way.from));
		expect(shape.line.at(-1)).toEqual(point(way.to));
	});
});
