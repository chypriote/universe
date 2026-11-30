import { existsSync, readFileSync, readdirSync } from 'node:fs';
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
	rate,
	transferOrEstimate,
	view
} from '@universe/planner-engine';
import { generate, pathOf, runsOf } from '@universe/planner-generator';

const dir = new URL('../regions/xinjiang/', import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
const region = parseRegion(read('region.json'));

function walkGuide(id: string) {
	const guide = region.guides.find((g) => g.id === id)!;
	const keys = pathOf(region, guide);
	const hub = (key: string) => region.tree.stays.find((s) => s.key === key)!.hub;
	const answers = [gatesKey(hub(keys[0]), hub(keys[keys.length - 1])), ...keys, FINISH];
	return view(
		region,
		answers.reduce(
			(trip, key) => answer(region, trip, key),
			configure(region, newTrip('xinjiang'), { tripLength: { min: 0, max: 60 } })
		)
	);
}

describe('the Xinjiang Region', () => {
	it('is what the generator builds from its research files', () => {
		const built = generate({
			...read('places.json'),
			transfers: read('transfers.json'),
			guides: read('guides.json'),
			timing: read('timing.json'),
			sources: read('sources.json')
		});
		expect(JSON.parse(JSON.stringify(built))).toEqual(read('region.json'));
	});

	it('makes every Route guide a full path in its Tree', () => {
		expect(region.guides.length).toBeGreaterThan(0);
		for (const guide of region.guides) expect(() => pathOf(region, guide), guide.id).not.toThrow();
	});

	it('puts the Places of a Day with no City on the way when the guide sleeps on in another City', () => {
		const runs = runsOf(
			region,
			region.guides.find((g) => g.id === 'own22')!
		);
		const run = (city: string, after: string) =>
			runs.find((r, at) => r.city === city && runs[at - 1]?.city === after);
		expect(run('urumqi', 'burqin')?.enRoute).toEqual(['kanas', 'hemu', 'keketuohai']);
		expect(run('yining', 'urumqi')?.enRoute).toEqual(['sayram']);
		expect(run('kuqa', 'yining')?.enRoute).toEqual([
			'kalajun',
			'nalati',
			'bayanbulak',
			'kuqa-canyon'
		]);
	});

	it('puts a Place on the way when the guide sleeps there: the next Day starts at it', () => {
		const runs = runsOf(
			region,
			region.guides.find((g) => g.id === 'north8')!
		);
		// Day 3 is Burqin then Baihaba, and Day 4 starts at Baihaba.
		const burqin = runs.find((r) => r.city === 'burqin');
		expect(burqin).toMatchObject({ nights: 1, trips: [] });
		const next = runs[runs.indexOf(burqin!) + 1];
		expect(next.city).toBe('altay');
		expect([...new Set(next.enRoute)]).toEqual(['baihaba', 'kanas', 'hemu', 'ahe']);
	});

	it('keeps a Place as a Day trip when the next Day does not start at it', () => {
		const runs = runsOf(
			region,
			region.guides.find((g) => g.id === 'own22')!
		);
		// Day 2 is Urumqi then Tianchi, and Day 3 starts at Urho.
		expect(runs[0]).toMatchObject({ city: 'urumqi', trips: ['tianchi'] });
	});

	it.each([
		['draft28', 22.5, 58],
		['draft28', 22.5, 58],
		['south8', 7.5, 21],
		['east8', 6, 10],
		['ili8', 8, 24],
		['north8', 5.5, 15],
		['own22', 19.5, 44],
		['silkroad12', 8, 11],
		['aksu12', 8, 10],
		['duku4', 5.5, 19],
		['ili5', 8, 24],
		['yining2', 3, 9],
		['museum6', 6.5, 12],
		['altay4', 5, 8],
		['pamir4', 5, 20]
	])('walks the %s guide in %s Days with a Score of %s', (id, days, score) => {
		const done = walkGuide(id);
		expect(done.complete).toBe(true);
		expect(done.itinerary.halfDays / 2).toBe(days);
		expect(done.score).toBe(score);
	});

	it('shows a Place or a Transfer on each Day of a guide walk', () => {
		for (const guide of region.guides)
			for (const day of walkGuide(guide.id).itinerary.days)
				expect([guide.id, day.number, day.places.length + day.transfers.length > 0]).toEqual([
					guide.id,
					day.number,
					true
				]);
	});

	it('lists a Transfer longer than a Day on each of its Days', () => {
		// The train from Kashgar to Turpan takes 13 h, after 4.5 h of car: Days 3 to 5 of the museum6 walk.
		const toTurpan = walkGuide('museum6').itinerary.days.map((day) =>
			day.transfers.filter((transfer) => transfer.from === 'kashgar' && transfer.to === 'turpan')
		);
		expect(toTurpan.map((parts) => parts.length)).toEqual([0, 0, 1, 1, 1, 0, 0]);
		expect(toTurpan.flat().map((part) => part.continued ?? false)).toEqual([false, true, true]);
		expect(toTurpan.flat().reduce((sum, part) => sum + part.hours, 0)).toBeCloseTo(13, 1);
	});

	it('offers the direct Way from Tashkurgan back to Kashgar after a Stay that saw its Places', () => {
		const trip = [
			gatesKey('kashgar', 'kashgar'),
			'stay.kashgar.kashgar-market',
			'way.kashgar.tashkurgan.baisha.karakul.muztagh.tahman',
			'stay.tashkurgan.khunjerab'
		].reduce(
			(t, key) => answer(region, t, key),
			configure(region, newTrip('xinjiang'), { tripLength: { min: 0, max: 60 } })
		);
		const decision = view(region, trip).decision;
		const keys = decision?.kind === 'way' ? decision.options.map((option) => option.key) : [];
		expect(keys).toContain('way.tashkurgan.kashgar.direct');
	});

	it('does not ask for a Stay again at a Hub already stayed in with nothing new to see', () => {
		const trip = [
			gatesKey('kashgar', 'kashgar'),
			'stay.kashgar.simuhana',
			'way.kashgar.tashkurgan.baisha.karakul.muztagh.tahman',
			'stay.tashkurgan.khunjerab',
			'way.tashkurgan.kashgar.aoyitake'
		].reduce(
			(t, key) => answer(region, t, key),
			configure(region, newTrip('xinjiang'), { tripLength: { min: 21, max: 28 } })
		);
		const decision = view(region, trip).decision;
		expect(decision?.kind).toBe('way');
	});

	it('does not list a Place as missed when the Option still reaches it later', () => {
		const trip = [
			gatesKey('kashgar', 'kashgar'),
			'stay.kashgar.simuhana',
			'way.kashgar.tashkurgan.baisha.karakul.muztagh.tahman',
			'stay.tashkurgan.khunjerab',
			'way.tashkurgan.kashgar.aoyitake'
		].reduce(
			(t, key) => answer(region, t, key),
			configure(region, newTrip('xinjiang'), { tripLength: { min: 21, max: 28 } })
		);
		const decision = view(region, trip).decision;
		const kuqa =
			decision?.kind === 'way'
				? decision.options.find((o) => o.key === 'way.kashgar.kuqa.direct')
				: undefined;
		expect(kuqa).toMatchObject({ kind: 'way', misses: [] });
	});

	it('offers a Way that stops at Aoyitake and drives straight to Kashgar, with an estimated time', () => {
		const way = region.tree.ways.find((w) => w.key === 'way.tashkurgan.kashgar.aoyitake');
		expect(way).toMatchObject({ from: 'tashkurgan', to: 'kashgar', places: ['aoyitake'] });
		const leg = transferOrEstimate(region.transfers, region.places, 'aoyitake', 'kashgar');
		expect(leg?.hours).toBeGreaterThan(1.2);
		expect(leg?.hours).toBeLessThan(1.8);
	});

	it('gives every photo a credit and a file', () => {
		const photos = region.places.flatMap((place) => place.photos);
		expect(photos.length).toBeGreaterThan(0);
		for (const photo of photos) {
			expect(photo.credit).toMatch(/Unsplash|CC|Public/);
			const file = new URL(`../../public${photo.url}`, dir);
			expect(existsSync(file), photo.url).toBe(true);
		}
	});

	it('is the only place that names Xinjiang: no engine code does', () => {
		const src = new URL('../../../packages/planner-engine/src/', import.meta.url);
		for (const name of readdirSync(src))
			expect(readFileSync(new URL(name, src), 'utf8')).not.toMatch(/xinjiang/i);
	});
});

describe('walking the Xinjiang Tree', () => {
	const walkKeys = (keys: string[], tripLength = { min: 0, max: 60 }) =>
		keys.reduce(
			(t, key) => answer(region, t, key),
			configure(region, newTrip('xinjiang'), { tripLength })
		);

	it('offers the direct Ways out of Urumqi after a round trip back to it', () => {
		const trip = walkKeys([
			gatesKey('urumqi', 'kashgar'),
			'stay.urumqi.tianchi',
			'way.urumqi.turpan.direct',
			'stay.turpan.flaming',
			'way.turpan.urumqi.direct'
		]);
		const decision = view(region, trip).decision;
		const keys = decision?.kind === 'way' ? decision.options.map((option) => option.key) : [];
		const direct = region.tree.ways.filter(
			(way) => way.from === 'urumqi' && way.places.length === 0
		);
		for (const to of ['yining', 'burqin'])
			expect(keys).toContain(direct.find((way) => way.to === to)?.key);
	});

	it('gives Fixes that apply on a guide path with Stays the page does not ask', () => {
		const guide = region.guides.find((g) => g.id === 'own22')!;
		const keys = pathOf(region, guide);
		const hub = (key: string) => region.tree.stays.find((s) => s.key === key)!.hub;
		const done = rate(
			region,
			walkKeys([gatesKey(hub(keys[0]), hub(keys[keys.length - 1])), ...keys, FINISH], {
				min: 12,
				max: 16
			}),
			'wucaitan',
			4
		);
		const before = view(region, done).itinerary.places;
		const found = fixes(region, done);
		expect(found.some((fix) => fix.kind === 'remove')).toBe(true);
		for (const fix of found) expect(() => applyFix(region, done, fix)).not.toThrow();
		const add = found.find((fix) => fix.kind === 'add' && fix.place === 'wucaitan');
		if (add) expect(add.lost.length).toBeLessThan(before.length / 4);
	});

	it('offers from Kuqa only Ways that still lead to a full trip, quickly', () => {
		const trip = walkKeys([
			gatesKey('urumqi', 'kashgar'),
			'stay.urumqi.tianchi',
			'way.urumqi.yining.direct',
			'stay.yining.manjiang',
			'way.yining.kuqa.kalajun.nalati.bayanbulak.kuqa-canyon',
			'stay.kuqa.kizil'
		]);
		const started = Date.now();
		const decision = view(region, trip).decision;
		expect(Date.now() - started).toBeLessThan(2000);
		const options = decision?.kind === 'way' ? decision.options : [];
		for (const option of options)
			if (option.kind !== 'finish') expect(option.shortestTrip, option.key).toBeDefined();
	});

	it('shows the Options quickly with a far Must-see', () => {
		const trip = configure(region, walkKeys([gatesKey('urumqi', 'urumqi')]), {
			tripLength: { min: 0, max: 60 },
			famous: { kanas: 'must' }
		});
		const started = Date.now();
		const decision = view(region, trip).decision;
		expect(Date.now() - started).toBeLessThan(5000);
		const options = decision && decision.kind !== 'gates' ? decision.options : [];
		expect(options.length).toBeGreaterThan(0);
		for (const option of options)
			if (option.kind !== 'finish') expect(option.losesMustSee, option.key).toEqual([]);
	});

	it('gives the Fixes of a long finished trip quickly', () => {
		const guide = region.guides.find((g) => g.id === 'own22')!;
		const keys = pathOf(region, guide);
		const hub = (key: string) => region.tree.stays.find((s) => s.key === key)!.hub;
		const done = rate(
			region,
			walkKeys([gatesKey(hub(keys[0]), hub(keys[keys.length - 1])), ...keys, FINISH]),
			'simuhana',
			4
		);
		const started = Date.now();
		const found = fixes(region, done);
		expect(Date.now() - started).toBeLessThan(5000);
		expect(found.find((fix) => fix.kind === 'add')).toMatchObject({ place: 'simuhana' });
	});

	it('offers no Way back out of the exit Gate that needs a Way already used', () => {
		const trip = walkKeys([
			gatesKey('kashgar', 'kashgar'),
			'stay.kashgar.kashgar-market',
			'way.kashgar.kuqa.direct',
			'stay.kuqa.kizil',
			'way.kuqa.kashgar.direct',
			'stay.kashgar.simuhana'
		]);
		const decision = view(region, trip).decision;
		const keys = decision?.kind === 'way' ? decision.options.map((option) => option.key) : [];
		expect(keys).toContain(FINISH);
		expect(keys).not.toContain('way.kashgar.turpan.urumqi');
	});

	it('lets the Visitor click every Route guide to its end with the Options the page offers', () => {
		for (const guide of region.guides) {
			const keys = pathOf(region, guide);
			const hub = (key: string) => region.tree.stays.find((s) => s.key === key)!.hub;
			let trip = walkKeys([gatesKey(hub(keys[0]), hub(keys[keys.length - 1]))]);
			for (const key of [...keys, FINISH]) {
				const decision = view(region, trip).decision;
				const offered =
					decision && decision.kind !== 'gates' ? decision.options.map((o) => o.key) : [];
				if (key.startsWith('stay.') && decision?.kind === 'way') continue;
				expect(offered, `${guide.id} at ${key}`).toContain(key);
				trip = answer(region, trip, key);
			}
		}
	});
});
