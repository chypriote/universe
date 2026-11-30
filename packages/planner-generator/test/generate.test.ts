import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toyResearch } from '../../planner-engine/test/toy';
import { estimatedLegs, generate, pathOf } from '../src/generate';

const toy = generate(toyResearch);

describe('generate', () => {
	it('builds a Region that parseRegion accepts', () => {
		expect(toy.tree.hubs).toEqual(['harbor', 'inland-town', 'peak-city']);
		expect(toy.tree.gates).toEqual(['harbor', 'peak-city']);
	});

	it('writes Keys and no text', () => {
		expect(toy.texts).toEqual({});
		expect(toy.tree.stays.map((stay) => stay.key)).toEqual([
			'stay.harbor.lighthouse',
			'stay.inland-town.salt-lake',
			'stay.inland-town.canyon',
			'stay.peak-city.night-bazaar',
			'stay.peak-city.glass-temple'
		]);
		expect(toy.tree.ways.map((way) => way.key).sort()).toEqual([
			'way.harbor.inland-town.cliff-path',
			'way.harbor.inland-town.cliff-path.fishing-village',
			'way.harbor.inland-town.direct',
			'way.harbor.peak-city.direct',
			'way.inland-town.peak-city.mountain-pass',
			'way.peak-city.harbor.direct'
		]);
	});

	it('makes every Route guide a full path in the Tree', () => {
		expect(pathOf(toy, toyResearch.guides[0])).toEqual([
			'stay.harbor.lighthouse',
			'way.harbor.inland-town.cliff-path.fishing-village',
			'stay.inland-town.salt-lake',
			'way.inland-town.peak-city.mountain-pass',
			'stay.peak-city.glass-temple'
		]);
		for (const guide of toy.guides) expect(() => pathOf(toy, guide)).not.toThrow();
	});

	it('builds Keys from Places, so the order of the Route guides does not change them', () => {
		const reversed = generate({ ...toyResearch, guides: [...toyResearch.guides].reverse() });
		const keys = (region: typeof toy) =>
			[...region.tree.stays, ...region.tree.ways].map((option) => option.key).sort();
		expect(keys(reversed)).toEqual(keys(toy));
		expect(
			toy.tree.ways.find((way) => way.places.join() === 'cliff-path,fishing-village')?.key
		).toBe('way.harbor.inland-town.cliff-path.fishing-village');
		expect(toy.tree.stays.find((stay) => stay.places.join() === 'salt-lake,canyon')?.key).toBe(
			'stay.inland-town.canyon'
		);
	});

	it('gives the same Keys on a second run', () => {
		expect(generate(toyResearch).tree).toEqual(toy.tree);
	});

	it('makes a direct Transfer between two Capitals a Way even when no guide takes it', () => {
		const direct = toy.tree.ways.find((way) => way.key === 'way.harbor.peak-city.direct');
		expect(direct).toMatchObject({ from: 'harbor', to: 'peak-city', places: [] });
	});

	it('keeps the generated toy Region file up to date', () => {
		const file = new URL('../../planner-engine/test/toy/region.json', import.meta.url);
		expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(JSON.parse(JSON.stringify(toy)));
	});
});

describe('a Day trip that is too long', () => {
	it('stops the generator when out, visit and back pass the long Day', () => {
		const long = structuredClone(toyResearch);
		long.places.find((place) => place.id === 'lighthouse')!.durationHours = 10.5;
		expect(() => generate(long)).toThrow(/Day trip from "harbor" to "lighthouse"/);
	});
});

describe('a Hub with many Ways out', () => {
	const spokes = ['a', 'b', 'c', 'd', 'e', 'f'];
	const source = { id: 'src', title: 't', site: 's', url: 'u', date: '2026-01-01' };
	const city = (id: string, extra = {}) => ({
		id,
		name: { en: id, local: id },
		lat: 0,
		lng: 0,
		city: true,
		durationHours: 1,
		interests: ['history'],
		...extra
	});
	const research = {
		id: 'star',
		name: { en: 'Star', local: 'Star' },
		localLanguage: 'zh',
		places: [city('centre', { capital: 'Star' }), ...spokes.map((id) => city(id, { gate: true }))],
		transfers: spokes.map((id) => ({
			from: 'centre',
			to: id,
			mode: 'car',
			hours: 2,
			source: 'src'
		})),
		guides: spokes.map((id, index) => ({
			id: `g${index}`,
			source: 'src',
			days: [{ places: ['centre'] }, { places: [id] }]
		})),
		sources: [source]
	};
	const star = generate(research);

	it('keeps every Way a Route guide takes, even past 4, and no Option that dead-ends', () => {
		const out = star.tree.decisions.find((decision) => decision.key === 'decide.way.centre')!;
		expect(out.options).toHaveLength(spokes.length);
		for (const guide of star.guides) expect(() => pathOf(star, guide)).not.toThrow();
		const gates = new Set(star.tree.gates);
		for (const key of out.options) {
			const way = star.tree.ways.find((w) => w.key === key)!;
			expect(gates.has(way.to)).toBe(true);
		}
	});
});

describe('a full Hub', () => {
	const source = { id: 'src', title: 't', site: 's', url: 'u', date: '2026-01-01' };
	const place = (id: string, lng: number, extra = {}) => ({
		id,
		name: { en: id, local: id },
		lat: 0,
		lng,
		city: false,
		durationHours: 1,
		interests: ['history'],
		...extra
	});
	const car = (from: string, to: string) => ({ from, to, mode: 'car', hours: 1, source: 'src' });
	// One guide Way from Aa to Bb with 4 Places: with its 3 shorter copies, Aa has 4 Ways to Bb.
	const research = {
		id: 'full',
		name: { en: 'Full', local: 'Full' },
		localLanguage: 'zh',
		places: [
			place('aa', 0, { city: true, gate: true, capital: 'A' }),
			place('p1', 0.1),
			place('p2', 0.2),
			place('p3', 0.3),
			place('p4', 0.4),
			place('bb', 0.5, { city: true, gate: true }),
			place('cc', -0.5, { city: true, gate: true, capital: 'C' })
		],
		transfers: [
			car('aa', 'p1'),
			car('p1', 'p2'),
			car('p2', 'p3'),
			car('p3', 'p4'),
			car('p4', 'bb'),
			car('aa', 'cc')
		],
		guides: [
			{
				id: 'g1',
				source: 'src',
				days: [{ places: ['aa'] }, { places: ['p1', 'p2', 'p3', 'p4', 'bb'] }]
			}
		],
		sources: [source]
	};

	it('takes a Way to a Hub with no Way yet before another Way to the same Hub', () => {
		const out = generate(research).tree.decisions.find((d) => d.key === 'decide.way.aa')!;
		expect(out.options).toEqual([
			'way.aa.bb.p1.p2.p3.p4',
			'way.aa.cc.direct',
			'way.aa.bb.p1',
			'way.aa.bb.p1.p2'
		]);
	});
});

describe('a Way that passes a Place twice', () => {
	const source = { id: 'src', title: 't', site: 's', url: 'u', date: '2026-01-01' };
	const place = (id: string, city: boolean, lng: number, gate = false) => ({
		id,
		name: { en: id, local: id },
		lat: 0,
		lng,
		city,
		durationHours: 1,
		interests: ['history'],
		...(gate ? { gate } : {})
	});
	const car = (from: string, to: string) => ({ from, to, mode: 'car', hours: 1, source: 'src' });
	// One night in Mid with a Day trip to X, then Y on the way to Z: the Way is Mid, X, Mid, Y.
	const research = {
		id: 'twice',
		name: { en: 'Twice', local: 'Twice' },
		localLanguage: 'zh',
		places: [
			place('aa', true, 0, true),
			place('mid', true, 0.5),
			place('xx', false, 0.6),
			place('yy', false, 0.8),
			place('zz', true, 1, true)
		],
		transfers: [car('aa', 'mid'), car('mid', 'xx'), car('mid', 'yy'), car('yy', 'zz')],
		guides: [
			{
				id: 'g1',
				source: 'src',
				days: [
					{ places: ['aa'] },
					{ places: ['mid', 'xx'] },
					{ places: ['yy'] },
					{ places: ['zz'] }
				]
			}
		],
		sources: [source]
	};

	it('lists the legs of the Tree that have no Transfer row', () => {
		const legs = estimatedLegs(generate(research)).map((leg) => `${leg.from}>${leg.to}`);
		expect(legs).toContain('mid>zz');
		expect(legs).toContain('xx>zz');
		expect(legs).not.toContain('mid>xx');
	});

	it('gives each shortened Way its own Key', () => {
		const keys = generate(research).tree.ways.map((way) => way.key);
		expect(new Set(keys).size).toBe(keys.length);
	});
});

describe('a first Day that lists Places before its City', () => {
	const source = { id: 'src', title: 't', site: 's', url: 'u', date: '2026-01-01' };
	const place = (id: string, city: boolean, lng: number, gate = false) => ({
		id,
		name: { en: id, local: id },
		lat: 0,
		lng,
		city,
		durationHours: 1,
		interests: ['history'],
		...(gate ? { gate } : {})
	});
	const car = (from: string, to: string) => ({ from, to, mode: 'car', hours: 1, source: 'src' });
	const research = {
		id: 'first',
		name: { en: 'First', local: 'First' },
		localLanguage: 'zh',
		places: [
			place('start', true, 0, true),
			place('museum', false, 0.1),
			place('end', true, 1, true)
		],
		transfers: [car('start', 'museum'), car('start', 'end')],
		guides: [
			{
				id: 'g1',
				source: 'src',
				days: [{ places: ['museum', 'start'] }, { places: ['end'] }]
			}
		],
		sources: [source]
	};

	it('makes them Day trips from that City', () => {
		const stays = generate(research).tree.stays.filter((stay) => stay.hub === 'start');
		expect(stays.some((stay) => stay.places.includes('museum'))).toBe(true);
	});
});
