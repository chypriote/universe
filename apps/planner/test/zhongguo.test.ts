import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	FINISH,
	answer,
	configure,
	gatesKey,
	newTrip,
	offered,
	parseRegion,
	view
} from '@universe/planner-engine';
import { generate, pathOf } from '@universe/planner-generator';

const load = (id: string) => {
	const dir = new URL(`../regions/${id}/`, import.meta.url);
	const read = (name: string) => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
	return {
		built: generate({
			...read('places.json'),
			transfers: read('transfers.json'),
			guides: read('guides.json'),
			timing: read('timing.json'),
			sources: read('sources.json')
		}),
		region: parseRegion(read('region.json'))
	};
};

function walkGuide(id: string, regionId: string) {
	const { region } = load(regionId);
	const guide = region.guides.find((g) => g.id === id)!;
	const keys = pathOf(region, guide);
	const hub = (key: string) => region.tree.stays.find((s) => s.key === key)!.hub;
	const answers = [gatesKey(hub(keys[0]), hub(keys[keys.length - 1])), ...keys, FINISH];
	return view(
		region,
		answers.reduce(
			(trip, key) => answer(region, trip, key),
			configure(region, newTrip(regionId), { tripLength: { min: 0, max: 60 } })
		)
	);
}

// Each Region holds one real trip from Zhongguo, with estimated visit hours. The Days the engine
// counts can differ from the real trip: Hexi had long driving Days.
describe.each([
	['hexi', 'zhongguo-hexi-trip', 10, 10, 84],
	['middle-kingdom', 'zhongguo-middle-kingdom-trip', 26, 21, 255]
])('the %s Region', (regionId, guideId, days, counted, score) => {
	const { built, region } = load(regionId);
	const guide = region.guides.find((g) => g.id === guideId)!;

	it('is what the generator builds from its research files', () => {
		expect(JSON.parse(JSON.stringify(built))).toEqual(region);
	});

	it('makes its Route guide a full path in the Tree', () => {
		expect(guide.days).toHaveLength(days);
		expect(() => pathOf(region, guide)).not.toThrow();
	});

	it('walks its Route guide in the Days the engine counts', () => {
		const done = walkGuide(guideId, regionId);
		expect(done.complete).toBe(true);
		expect(done.itinerary.halfDays / 2).toBe(counted);
		expect(done.score).toBe(score);
	});

	it('has evening Places (Shows, sunsets, night markets)', () => {
		const evening = region.places.filter((p) => p.evening);
		expect(evening.length).toBeGreaterThan(0);
	});
});

describe('the hexi Region round trip', () => {
	const { region } = load('hexi');
	const start = answer(
		region,
		configure(region, newTrip('hexi'), { tripLength: { min: 0, max: 60 } }),
		gatesKey('xining', 'xining')
	);
	const out = 'way.xining.dunhuang.riyue-shan';
	const back = 'way.dunhuang.xining.son-of-earth';

	it('offers the Ways out beside the Stay at the arrival Gate', () => {
		const keys = view(region, start).decision!.kind === 'stay' ? offered(region, start) : [];
		expect(keys).toContain('stay.xining.kumbum');
		expect(keys).toContain(out);
	});

	it('does the Xining Stay at the end, after leaving right away', () => {
		let trip = answer(region, start, out);
		trip = answer(region, trip, 'stay.dunhuang.silk-road-heritage-city');
		trip = answer(region, trip, back);
		expect(offered(region, trip)).toEqual(['stay.xining.kumbum']);
		trip = answer(region, trip, 'stay.xining.kumbum');
		// Back at the exit Gate with its Stay done, the Visitor may finish or take another Way out.
		expect(offered(region, trip)).toContain(FINISH);
		expect(view(region, answer(region, trip, FINISH)).complete).toBe(true);
	});
});
