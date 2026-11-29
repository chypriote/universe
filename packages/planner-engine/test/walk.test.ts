import { describe, expect, it } from 'vitest';
import {
	FINISH,
	TripError,
	answer,
	gatesKey,
	goBack,
	newTrip,
	parseRegion,
	parseTrip,
	replay,
	serialize,
	view,
	type Trip
} from '../src';
import regionFile from './toy/region.json';

const region = parseRegion(regionFile);
const PATH = [
	gatesKey('harbor', 'peak-city'),
	'stay.harbor.1',
	'way.harbor.inland-town.g1',
	'stay.inland-town.1',
	'way.inland-town.peak-city.g1',
	'stay.peak-city.1',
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
			'mountain-pass',
			'peak-city',
			'glass-temple'
		]);
		expect(done.itinerary.days.at(-1)?.sleeps).toBe('peak-city');
	});

	it('refuses an answer the Decision does not offer', () => {
		expect(() => answer(region, walk([PATH[0]]), 'way.harbor.inland-town.g1')).toThrow(TripError);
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
		const atHarbor = walk([gatesKey('harbor', 'harbor'), 'stay.harbor.1'], newTrip('toy'), trimmed);
		expect(options(atHarbor, trimmed).map((option) => option.key)).toEqual([FINISH]);
	});

	it('gives each Option its Days, with Half days', () => {
		const atHarbor = walk([PATH[0], 'stay.harbor.1']);
		const days = Object.fromEntries(options(atHarbor).map((option) => [option.key, option.days]));
		expect(days).toEqual({
			'way.harbor.inland-town.g1': 1.5,
			'way.harbor.inland-town.g1.cliff-path': 2,
			'way.harbor.inland-town.g2': 0.5,
			'way.harbor.peak-city.direct': 0.5
		});
		expect(view(region, walk(PATH)).itinerary.halfDays / 2).toBe(5.5);
	});

	it('counts a car Transfer of 1 h 30 as nothing and a train Transfer of 3 h as a Half day', () => {
		const atInland = walk([
			PATH[0],
			'stay.harbor.1',
			'way.harbor.inland-town.g2',
			'stay.inland-town.1'
		]);
		const way = options(atInland).find((option) => option.key === 'way.inland-town.peak-city.g1');
		// 2 h of road to the pass (a Half day), a visit of 1 h (a Half day), 3 h to the city (a Half day)
		expect(way?.days).toBe(1.5);
		const train = walk([PATH[0], 'stay.harbor.1']);
		expect(options(train).find((option) => option.key === 'way.harbor.inland-town.g2')?.days).toBe(
			0.5
		);
	});
});

describe('going back', () => {
	it('keeps the earlier answer marked and replays until one no longer fits', () => {
		const back = goBack(region, walk(PATH), 2);
		expect(back.answers).toEqual(PATH.slice(0, 2));
		const marked = view(region, back).decision;
		expect(marked).toMatchObject({ kind: 'way', previous: 'way.harbor.inland-town.g1' });

		const changed = answer(region, back, 'way.harbor.inland-town.g2');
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

	it('stops at the first answer that no longer fits and says which', () => {
		const file = JSON.stringify({
			format: 1,
			region: 'toy',
			arrival: 'harbor',
			exit: 'peak-city',
			choices: ['stay.harbor.1', 'way.gone.gone.g9', 'stay.inland-town.1']
		});
		const { trip, stoppedAt } = parseTrip(region, file);
		expect(stoppedAt).toEqual({ step: 2, answer: 'way.gone.gone.g9' });
		expect(trip.answers).toEqual([gatesKey('harbor', 'peak-city'), 'stay.harbor.1']);
	});

	it('rejects a file that is not a Saved trip, from another Region or from a newer planner', () => {
		expect(() => parseTrip(region, 'nope')).toThrow(TripError);
		expect(() => parseTrip(region, JSON.stringify({ format: 1, region: 'other' }))).toThrow(
			/other/
		);
		expect(() => parseTrip(region, JSON.stringify({ format: 99, region: 'toy' }))).toThrow(/newer/);
	});
});

describe('dead ends', () => {
	it('offers no Way that needs a Way already used to reach the exit Gate', () => {
		const answers = [
			gatesKey('harbor', 'harbor'),
			'stay.harbor.1',
			'way.harbor.peak-city.direct',
			'stay.peak-city.1',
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

describe('back at a Hub already stayed in', () => {
	it('offers the Stays with a new Place and one Stay with nothing new', () => {
		const back = walk([
			gatesKey('peak-city', 'peak-city'),
			'stay.peak-city.1',
			'way.peak-city.harbor.direct',
			'stay.harbor.1',
			'way.harbor.peak-city.direct'
		]);
		const stays = options(back);
		expect(stays.map((option) => option.key)).toEqual(['stay.peak-city.1', 'stay.peak-city.2']);
		expect(stays[0]).toMatchObject({ kind: 'stay', back: true, days: 0, gains: [] });
		const after = answer(region, back, 'stay.peak-city.1');
		expect(options(after).map((option) => option.key)).toEqual([FINISH]);
	});
});
