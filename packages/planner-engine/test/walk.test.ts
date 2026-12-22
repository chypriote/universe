import { describe, expect, it } from 'vitest';
import {
	DAY_HOURS,
	FINISH,
	HALF_DAY_HOURS,
	TripError,
	answer,
	gatesKey,
	gatesOf,
	goBack,
	newTrip,
	parseRegion,
	parseTrip,
	remove,
	replay,
	restoreTrip,
	serialize,
	startTrip,
	stayNights,
	view,
	type Trip
} from '../src';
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

function walk(answers: string[], trip: Trip = newTrip('toy'), toy = region) {
	return answers.reduce((current, key) => answer(toy, current, key), trip);
}

function options(trip: Trip, toy = region) {
	const { decision } = view(toy, trip);
	return decision && decision.kind !== 'gates' ? decision.options : [];
}

describe('walking the Tree', () => {
	it('starts with the Gates, then asks how long at the arrival Hub', () => {
		const start = view(region, newTrip('toy'));
		expect(start.decision).toMatchObject({ kind: 'gates', arrivals: ['harbor', 'peak-city'] });
		const next = view(region, walk([PATH[0]]));
		expect(next.decision).toMatchObject({ kind: 'stay', hub: 'harbor' });
	});

	it('reaches the end of a full path and gives its Itinerary', () => {
		const done = view(region, walk(PATH));
		expect(done.complete).toBe(true);
		expect(done.decision).toBeNull();
		expect(done.itinerary.places).toEqual([
			'harbor',
			'lighthouse',
			'cliff-path',
			'fishing-village',
			'inland-town',
			'salt-lake',
			'mountain-pass',
			'peak-city',
			'night-bazaar'
		]);
		expect(done.itinerary.days.at(-1)?.sleeps).toBe('peak-city');
	});

	it('says where each Option goes: new Places for a Stay, every stop for a Way', () => {
		const at = walk(PATH.slice(0, 2));
		const way = options(at).find((option) => option.key === PATH[2]);
		expect(way).toMatchObject({
			route: ['harbor', 'cliff-path', 'fishing-village', 'inland-town']
		});
		const stays = (trip: Trip, toy = region) =>
			options(trip, toy).flatMap((option) => (option.kind === 'stay' ? [option.route] : []));
		const town = walk([PATH[2]], at);
		expect(stays(town)).toEqual([
			['inland-town', 'salt-lake'],
			['inland-town', 'salt-lake', 'canyon']
		]);
		expect(stays(remove(region, town, 'salt-lake')).at(-1)).toEqual(['inland-town', 'canyon']);
		// A Day trip to a Place already seen on the Way.
		const again = {
			...region,
			tree: {
				...region.tree,
				stays: region.tree.stays.map((stay) =>
					stay.key === 'stay.inland-town.canyon'
						? { ...stay, places: ['cliff-path', ...stay.places] }
						: stay
				)
			}
		};
		expect(stays(town, again).at(-1)).toEqual(['inland-town', 'salt-lake', 'canyon']);
	});

	it('gives a night to every Day but the last', () => {
		const { days, nights } = view(region, walk(PATH)).itinerary;
		expect(nights).toEqual(days.slice(0, -1).map((day) => day.sleeps));
		expect(view(region, newTrip('toy')).itinerary.nights).toEqual([]);
	});

	it('reads the Gates back from their answer only', () => {
		expect(gatesOf(PATH[0])).toEqual({ arrival: 'harbor', exit: 'peak-city' });
		for (const answer of [undefined, '', FINISH, PATH[1]]) expect(gatesOf(answer)).toBeUndefined();
	});

	it('refuses an answer the Decision does not offer', () => {
		expect(() =>
			answer(region, walk([PATH[0]]), 'way.harbor.inland-town.cliff-path.fishing-village')
		).toThrow(TripError);
	});

	it('offers only Options that can still reach the exit Gate', () => {
		const cut = structuredClone(regionFile);
		cut.tree.ways = cut.tree.ways.filter((way) => way.key !== 'way.peak-city.harbor.direct');
		cut.tree.decisions = cut.tree.decisions.filter((d) => d.key !== 'decide.way.peak-city');
		const trimmed = parseRegion(cut);
		const start = view(trimmed, newTrip('toy')).decision;
		expect(start).toMatchObject({
			exits: { harbor: ['harbor', 'peak-city'], 'peak-city': ['peak-city'] }
		});
		const atHarbor = walk(
			[gatesKey('harbor', 'harbor'), 'stay.harbor.lighthouse'],
			newTrip('toy'),
			trimmed
		);
		expect(options(atHarbor, trimmed).map((option) => option.key)).toEqual([FINISH]);
	});

	it('gives each Option its Days, with Half days', () => {
		const atHarbor = walk([PATH[0], 'stay.harbor.lighthouse']);
		const days = Object.fromEntries(options(atHarbor).map((option) => [option.key, option.days]));
		expect(days).toEqual({
			'way.harbor.inland-town.cliff-path.fishing-village': 1.5,
			'way.harbor.inland-town.cliff-path': 1.5,
			'way.harbor.inland-town.direct': 0.5,
			'way.harbor.peak-city.direct': 0.5
		});
		expect(view(region, walk(PATH)).itinerary.halfDays / 2).toBe(4);
	});

	it('puts an evening Place in the evening, outside the hours of the Day', () => {
		const file = structuredClone(regionFile);
		file.places.find((place) => place.id === 'night-bazaar')!.evening = true;
		const evening = parseRegion(file);
		const plain = view(region, walk(PATH)).itinerary;
		const late = view(evening, walk(PATH, newTrip('toy'), evening)).itinerary;
		expect(late.hours).toBe(plain.hours - 3);
		const bazaar = late.days.find((day) => day.places.includes('night-bazaar'))!;
		// it takes the evening of the Day on which the daytime before it ends
		const items = late.segments.flatMap((segment) => segment.items);
		const at = items.findIndex((item) => item.kind === 'visit' && item.place === 'night-bazaar');
		const before = items.slice(0, at).reduce((sum, item) => sum + item.hours, 0);
		expect(late.days.indexOf(bazaar)).toBe(Math.ceil(before / DAY_HOURS) - 1);
	});

	it('counts the nights of a Stay with the evening rule, like its Days', () => {
		const places = structuredClone(regionFile.places);
		const stay = ['night-bazaar', 'glass-temple'];
		expect(stayNights(places, region.transfers, 'peak-city', stay)).toBe(2);
		places.find((place) => place.id === 'night-bazaar')!.evening = true;
		expect(stayNights(places, region.transfers, 'peak-city', stay)).toBe(1);
	});

	it('adds up the hours of visits and Transfers, and rounds up only at the end', () => {
		const atInland = walk([
			PATH[0],
			'stay.harbor.lighthouse',
			'way.harbor.inland-town.direct',
			'stay.inland-town.salt-lake'
		]);
		const before = view(region, atInland).itinerary;
		const after = view(
			region,
			walk(['way.inland-town.peak-city.mountain-pass'], atInland)
		).itinerary;
		// 2 h of road to the pass, a visit of 1 h, 4.5 h to the city
		expect(after.hours).toBe(before.hours + 7.5);
		expect(after.halfDays).toBe(Math.ceil(after.hours / HALF_DAY_HOURS));
	});
});

describe('where a Day sleeps', () => {
	it('sleeps at the Hub during a Stay, and may sleep at a Place on a Way', () => {
		const long = [
			PATH[0],
			PATH[1],
			PATH[2],
			'stay.inland-town.canyon',
			PATH[4],
			'stay.peak-city.glass-temple',
			FINISH
		];
		const { days } = view(region, walk(long)).itinerary;
		const dayTrips = ['lighthouse', 'salt-lake', 'canyon', 'night-bazaar', 'glass-temple'];
		expect(days.map((day) => day.sleeps).filter((at) => dayTrips.includes(at))).toEqual([]);
		// Day 1 runs on to the Fishing village, a Night stop
		expect(days[0].sleeps).toBe('fishing-village');
	});
});

describe('the Transfers of a Day', () => {
	it('cuts a Transfer at the end of a Day: the next Day lists the rest as continued', () => {
		// The Peak city and its Night bazaar take 4.5 h. Then the car to the Harbor takes 11 h.
		const { days } = view(
			region,
			walk([
				gatesKey('peak-city', 'harbor'),
				'stay.peak-city.night-bazaar',
				'way.peak-city.harbor.direct'
			])
		).itinerary;
		const toHarbor = { from: 'peak-city', to: 'harbor', mode: 'car' };
		expect(days.map((day) => day.transfers.filter((transfer) => transfer.to === 'harbor'))).toEqual(
			[[{ ...toHarbor, hours: 3.5 }], [{ ...toHarbor, hours: 7.5, continued: true }]]
		);
		// The whole Transfer is one item, on the Day where it starts.
		expect(days.map((day) => day.items.filter((item) => item.hours === 11).length)).toEqual([1, 0]);
	});
});

describe('a Hub on a Way', () => {
	it('is passed with no visit: a Stay visits it', () => {
		const file = structuredClone(regionFile);
		file.tree.ways.find((way) => way.key === 'way.harbor.peak-city.direct')!.places = [
			'inland-town'
		];
		const through = parseRegion(file);
		const trip = walk([PATH[0], PATH[1], 'way.harbor.peak-city.direct'], newTrip('toy'), through);
		const { itinerary } = view(through, trip);
		const items = itinerary.days.flatMap((day) => day.items);
		expect(items.some((item) => item.kind === 'transfer' && item.to === 'inland-town')).toBe(true);
		expect(itinerary.places).not.toContain('inland-town');
	});
});

describe('an Itinerary with no length', () => {
	it('gives no Days', () => {
		const file = structuredClone(regionFile);
		file.places.find((place) => place.id === 'harbor')!.durationHours = 0;
		const toy = parseRegion(file);
		const trip = walk([PATH[0], PATH[1]], { ...newTrip('toy'), removed: ['lighthouse'] }, toy);
		expect(view(toy, trip).itinerary.days).toEqual([]);
	});
});

describe('going back', () => {
	it('keeps the earlier answer marked and replays until one no longer fits', () => {
		const back = goBack(region, walk(PATH), 2);
		expect(back.answers).toEqual(PATH.slice(0, 2));
		const marked = view(region, back).decision;
		expect(marked).toMatchObject({
			kind: 'way',
			previous: 'way.harbor.inland-town.cliff-path.fishing-village'
		});

		const changed = answer(region, back, 'way.harbor.inland-town.direct');
		const replayed = replay(region, changed);
		expect(replayed.stoppedAt).toBeUndefined();
		expect(view(region, replayed.trip).complete).toBe(true);
	});

	it('stops at the first later answer that no longer fits', () => {
		const rewound = goBack(region, walk(PATH), 0);
		const moved = answer(region, rewound, gatesKey('harbor', 'harbor'));
		const { trip, stoppedAt } = replay(region, moved);
		expect(stoppedAt).toEqual({ step: 6, answer: FINISH });
		expect(trip.answers).toEqual([gatesKey('harbor', 'harbor'), ...PATH.slice(1, 6)]);
	});

	it('replays a later answer that fits again after other answers that no longer fit', () => {
		const back = goBack(region, walk(PATH), 2);
		const direct = answer(region, back, 'way.harbor.peak-city.direct');
		const { trip, stoppedAt } = replay(region, direct);
		expect(stoppedAt).toBeUndefined();
		expect(trip.answers).toEqual([
			...PATH.slice(0, 2),
			'way.harbor.peak-city.direct',
			...PATH.slice(5)
		]);
		expect(trip.later).toEqual([]);
	});

	it('refuses a step that was never answered', () => {
		expect(() => goBack(region, walk([PATH[0]]), 5)).toThrow(TripError);
	});
});

describe('the Saved trip file', () => {
	it('gives the same Saved trip back, with a format version and the Region id', () => {
		const trip = walk(PATH.slice(0, 4));
		const file = JSON.parse(serialize(trip));
		expect(file).toMatchObject({ format: 1, region: 'toy', arrival: 'harbor', exit: 'peak-city' });
		const loaded = parseTrip(region, serialize(trip));
		expect(loaded.stoppedAt).toBeUndefined();
		expect(loaded.trip).toEqual(trip);
	});

	it('holds the trip as it is now: answers waiting after going back are left out', () => {
		const back = goBack(region, walk(PATH), 3);
		const loaded = parseTrip(region, serialize(back));
		expect(JSON.parse(serialize(back)).choices).toEqual(PATH.slice(1, 3));
		expect(loaded.stoppedAt).toBeUndefined();
		expect(loaded.trip).toEqual({ ...back, later: [] });
	});

	it('stops at the first answer that no longer fits and says which', () => {
		const file = JSON.stringify({
			format: 1,
			region: 'toy',
			arrival: 'harbor',
			exit: 'peak-city',
			choices: ['stay.harbor.lighthouse', 'way.gone.gone.g9', 'stay.inland-town.salt-lake']
		});
		const { trip, stoppedAt } = parseTrip(region, file);
		expect(stoppedAt).toEqual({ step: 2, answer: 'way.gone.gone.g9' });
		expect(trip.answers).toEqual([gatesKey('harbor', 'peak-city'), 'stay.harbor.lighthouse']);
	});

	it('rejects a file with a date that does not exist or a Trip length that runs backwards', () => {
		const file = (configuration: object) =>
			JSON.stringify({ format: 1, region: 'toy', configuration });
		expect(() => parseTrip(region, file({ startDate: '2027-13-45' }))).toThrow(TripError);
		expect(() => parseTrip(region, file({ tripLength: { min: 9, max: 3 } }))).toThrow(TripError);
	});

	it('drops a Famous sight the Region no longer has', () => {
		const file = JSON.stringify({
			format: 1,
			region: 'toy',
			configuration: { famous: { gone: 'must', lighthouse: 'excluded' } }
		});
		const { trip } = parseTrip(region, file);
		expect(trip.configuration.famous).toEqual({ lighthouse: 'excluded' });
	});

	it('rejects a file that is not a Saved trip, from another Region or from a newer planner', () => {
		expect(() => parseTrip(region, 'nope')).toThrow(TripError);
		expect(() => parseTrip(region, JSON.stringify({ format: 1, region: 'other' }))).toThrow(
			/other/
		);
		expect(() => parseTrip(region, JSON.stringify({ format: 99, region: 'toy' }))).toThrow(/newer/);
	});
});

describe('the stored Saved trip', () => {
	it('comes back as it was, with the answers that wait after going back', () => {
		const back = goBack(region, walk(PATH), 3);
		expect(restoreTrip(region, JSON.parse(JSON.stringify(back)))).toEqual(back);
	});

	it('keeps everything but the answers from the first one the Region no longer has', () => {
		const trip = {
			...walk(PATH.slice(0, 2)),
			ratings: { 'salt-lake': 4 },
			removed: ['lighthouse']
		};
		const stored = { ...trip, answers: [...trip.answers, 'way.gone.gone.g9', PATH[3]] };
		expect(restoreTrip(region, stored)).toEqual({ ...trip, later: ['way.gone.gone.g9', PATH[3]] });
	});

	it('drops the Places the Region no longer has, so that the Configuration stays valid', () => {
		const stored = {
			...newTrip('toy'),
			configuration: { interests: [], famous: { gone: 'must', lighthouse: 'must' } },
			ratings: { gone: 4 },
			removed: ['gone'],
			skipped: { gone: 'remove' }
		};
		expect(restoreTrip(region, stored)).toEqual({
			...newTrip('toy'),
			configuration: { interests: [], famous: { lighthouse: 'must' } }
		});
	});

	it('keeps an answer that a Removed Place took out of the offer', () => {
		const trip = PATH.slice(1, 5).reduce(
			(current, key) => answer(region, current, key),
			walk([gatesKey('harbor', 'harbor')])
		);
		const again = walk(['stay.peak-city.night-bazaar', 'way.peak-city.harbor.direct'], trip);
		const removed = region.places.reduce((current, { id }) => remove(region, current, id), again);
		expect(restoreTrip(region, removed)).toEqual(removed);
		expect(parseTrip(region, serialize(removed))).toEqual({ trip: removed });
	});

	it('refuses what is not a Saved trip of this Region', () => {
		for (const stored of [undefined, 'nope', {}, newTrip('other')])
			expect(restoreTrip(region, stored)).toBeUndefined();
	});
});

describe('a Region with one Gate', () => {
	const single = { ...region, tree: { ...region.tree, gates: ['harbor'] } };
	const gates = gatesKey('harbor', 'harbor');

	it('starts after the Gates, with nothing to go back to', () => {
		const trip = startTrip(single, { interests: ['nature'] });
		expect(trip.answers).toEqual([gates]);
		expect(trip.configuration.interests).toEqual(['nature']);
		expect(view(single, trip).decision?.kind).toBe('stay');
		expect(view(single, trip).history).toEqual([]);
	});

	it('answers its Gates again for a stored trip, a file and after going back', () => {
		expect(restoreTrip(single, newTrip('toy'))?.answers).toEqual([gates]);
		expect(parseTrip(single, serialize(newTrip('toy'))).trip.answers).toEqual([gates]);
		const back = goBack(single, walk([PATH[1]], startTrip(single), single), 0);
		expect(back).toMatchObject({ answers: [gates], later: [PATH[1]] });
	});

	it('leaves the Gates to the Visitor when there are more', () => {
		expect(startTrip(region)).toEqual(newTrip('toy'));
	});
});

describe('dead ends', () => {
	it('offers no Way that needs a Way already used to reach the exit Gate', () => {
		const answers = [
			gatesKey('harbor', 'harbor'),
			'stay.harbor.lighthouse',
			'way.harbor.peak-city.direct',
			'stay.peak-city.night-bazaar',
			'way.peak-city.harbor.direct'
		];
		let trip = newTrip('toy');
		for (const key of answers) {
			for (const option of options(trip)) {
				if (option.kind !== 'finish') expect(option.shortestTrip, option.key).toBeDefined();
			}
			trip = answer(region, trip, key);
		}
		expect(options(trip).map((option) => option.key)).toEqual([FINISH]);
	});
});

describe('the Way to the exit Gate', () => {
	it('is offered even when all its Places are seen and another Way has something new', () => {
		const shortcut = 'way.inland-town.harbor.shortcut';
		const toy = JSON.parse(JSON.stringify(region)) as typeof region;
		toy.tree.ways.push({
			key: shortcut,
			from: 'inland-town',
			to: 'harbor',
			places: ['cliff-path']
		} as (typeof toy.tree.ways)[number]);
		const decision = toy.tree.decisions.find((d) => d.kind === 'way' && d.hub === 'inland-town')!;
		decision.options.push(shortcut);
		const trip = walk(
			[
				gatesKey('harbor', 'harbor'),
				'stay.harbor.lighthouse',
				'way.harbor.inland-town.cliff-path.fishing-village',
				'stay.inland-town.salt-lake'
			],
			newTrip('toy'),
			toy
		);
		expect(options(trip, toy).map((option) => option.key)).toContain(shortcut);
	});
});

describe('back at a Hub already stayed in', () => {
	it('offers the Stays with a new Place and one Stay with nothing new', () => {
		const back = walk([
			gatesKey('peak-city', 'peak-city'),
			'stay.peak-city.night-bazaar',
			'way.peak-city.harbor.direct',
			'stay.harbor.lighthouse',
			'way.harbor.peak-city.direct'
		]);
		const stays = options(back);
		expect(stays.map((option) => option.key)).toEqual([
			'stay.peak-city.night-bazaar',
			'stay.peak-city.glass-temple'
		]);
		expect(stays[0]).toMatchObject({ kind: 'stay', back: true, days: 0, gains: [] });
		const after = answer(region, back, 'stay.peak-city.night-bazaar');
		expect(options(after).map((option) => option.key)).toEqual([FINISH]);
	});
});

describe('a Way back to a Hub already stayed in', () => {
	const back = 'way.inland-town.harbor.back';
	const toy = JSON.parse(JSON.stringify(region)) as typeof region;
	toy.tree.ways.push({
		key: back,
		from: 'inland-town',
		to: 'harbor',
		places: ['cliff-path']
	} as (typeof toy.tree.ways)[number]);
	toy.tree.decisions.find((d) => d.kind === 'way' && d.hub === 'inland-town')!.options.push(back);
	// Back at the exit Gate: the Hub inland-town was stayed in for one night, its longer Stay is unseen.
	const answers = [
		gatesKey('harbor', 'harbor'),
		'stay.harbor.lighthouse',
		'way.harbor.inland-town.cliff-path.fishing-village',
		'stay.inland-town.salt-lake',
		'way.inland-town.peak-city.mountain-pass',
		'stay.peak-city.night-bazaar',
		'way.peak-city.harbor.direct'
	];
	const again = 'way.harbor.inland-town.cliff-path';

	it('is not offered only to take a longer Stay there', () => {
		const keys = options(walk(answers, newTrip('toy'), toy), toy).map((option) => option.key);
		expect(keys).toContain(FINISH);
		expect(keys).not.toContain(again);
	});

	it('is offered when the longer Stay holds a Must-see', () => {
		const trip = newTrip('toy');
		trip.configuration.famous = { canyon: 'must' };
		const keys = options(walk(answers, trip, toy), toy).map((option) => option.key);
		expect(keys).toContain(again);
	});

	it('is not offered as a direct Way either: the Visitor does not leave the exit Gate again', () => {
		const keys = options(walk(answers, newTrip('toy'), toy), toy).map((option) => option.key);
		expect(keys).toEqual([FINISH]);
	});

	it('is not offered when its only new Place is a Removed Place', () => {
		const trip = remove(toy, walk(answers, newTrip('toy'), toy), 'cliff-path');
		expect(options(trip, toy).map((option) => option.key)).not.toContain(again);
	});

	it('is not offered when only its Hub is a Removed Place', () => {
		const trip = remove(toy, walk(answers, newTrip('toy'), toy), 'inland-town');
		expect(options(trip, toy).map((option) => option.key)).not.toContain(again);
	});
});
