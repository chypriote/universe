import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	FINISH,
	answer,
	configure,
	gatesKey,
	newTrip,
	parseRegion,
	view
} from '@universe/planner-engine';
import { generate, pathOf } from './generate';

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

// Each Region holds one real trip from Zhongguo. The hours of its Places are estimates, set so that
// the engine counts the real number of Days: the Days of the guide.
describe.each([
	['hexi', 'zhongguo-hexi-trip', 10, 84],
	['middle-kingdom', 'zhongguo-middle-kingdom-trip', 26, 248]
])('the %s Region', (regionId, guideId, days, score) => {
	const { built, region } = load(regionId);
	const guide = region.guides.find((g) => g.id === guideId)!;

	it('is what the generator builds from its research files', () => {
		expect(JSON.parse(JSON.stringify(built))).toEqual(region);
	});

	it('makes its Route guide a full path in the Tree', () => {
		expect(guide.days).toHaveLength(days);
		expect(() => pathOf(region, guide)).not.toThrow();
	});

	it('walks its Route guide in the Days of the real trip', () => {
		const done = walkGuide(guideId, regionId);
		expect(done.complete).toBe(true);
		expect(done.itinerary.halfDays / 2).toBe(days);
		expect(done.score).toBe(score);
	});

	it('has Shows or sunsets to plan around', () => {
		const evening = region.places.filter(
			(p) => p.interests.includes('show') || p.themes.includes('sunset')
		);
		expect(evening.length).toBeGreaterThan(0);
	});
});
