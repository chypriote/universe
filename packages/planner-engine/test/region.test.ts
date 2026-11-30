import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRegion, parseResearch, RegionError } from '../src';
import { toyResearch } from './toy';

const tree = {
	gates: ['harbor', 'peak-city'] as string[],
	hubs: ['harbor', 'inland-town', 'peak-city'],
	stays: [
		{
			key: 'stay.harbor.lighthouse',
			textKey: 'stay.harbor',
			hub: 'harbor',
			nights: 1,
			places: [] as string[]
		}
	],
	ways: [
		{
			key: 'way.harbor.inland-town.direct',
			from: 'harbor',
			to: 'inland-town',
			places: [] as string[] as string[]
		}
	],
	decisions: [
		{ key: 'decide.stay.harbor', kind: 'stay', hub: 'harbor', options: ['stay.harbor.lighthouse'] },
		{
			key: 'decide.way.harbor',
			kind: 'way',
			hub: 'harbor',
			options: ['way.harbor.inland-town.direct']
		}
	]
};
const toy = () => structuredClone({ ...toyResearch, tree });

function problems(change: (region: ReturnType<typeof toy>) => void): string {
	const region = toy();
	change(region);
	try {
		parseRegion(region);
	} catch (error) {
		expect(error).toBeInstanceOf(RegionError);
		return (error as Error).message;
	}
	throw new Error('parseRegion accepted a malformed Region');
}

describe('parseRegion', () => {
	it('accepts the toy Region and fills defaults', () => {
		const region = parseRegion(toy());
		expect(region.id).toBe('toy');
		expect(region.places).toHaveLength(11);
		expect(region.texts).toEqual({});
		expect(region.places[0].photos).toEqual([]);
	});

	it('rejects a place without an id', () => {
		expect(
			problems((r) => {
				delete (r.places[2] as { id?: string }).id;
			})
		).toContain('places[2].id');
	});

	it('names an unknown place in a Transfer', () => {
		expect(
			problems((r) => {
				r.transfers[3].to = 'atlantis';
			})
		).toContain('transfers[3].to: unknown place "atlantis"');
	});

	it('names a bad Timing range', () => {
		expect(
			problems((r) => {
				r.timing['canyon'][0].range = { from: '13-01', to: '02-28' };
			})
		).toContain('timing.canyon[0].range.from');
	});

	it('rejects a Timing rule with both weekdays and a range', () => {
		expect(
			problems((r) => {
				Object.assign(r.timing['lighthouse'][0], { range: { from: '01-01', to: '02-01' } });
			})
		).toContain('timing.lighthouse[0]');
	});

	it('rejects a Stay Decision with more than 4 Options', () => {
		expect(
			problems((r) => {
				r.tree.decisions[0].options = ['a', 'b', 'c', 'd', 'e'];
			})
		).toContain('at most 4 Options');
	});

	it('rejects an Option that starts at another Hub', () => {
		expect(
			problems((r) => {
				r.tree.ways[0].from = 'inland-town';
			})
		).toContain('does not start at Hub "harbor"');
	});

	it('rejects a Way that no "Which way?" Decision offers', () => {
		expect(
			problems((r) => {
				r.tree.ways.push({
					key: 'way.inland-town.peak-city.mountain-pass',
					from: 'inland-town',
					to: 'peak-city',
					places: []
				});
			})
		).toContain('"way.inland-town.peak-city.mountain-pass" is in no "Which way?" Decision');
	});

	it('rejects two Decisions of one kind at one Hub', () => {
		expect(
			problems((r) => {
				r.tree.decisions.push({ ...r.tree.decisions[1], key: 'decide.way.harbor.again' });
			})
		).toContain('Hub "harbor" already has a way Decision');
	});

	it('accepts a Way leg with no Transfer row when a car time can be estimated', () => {
		const region = toy();
		region.tree.ways[0].places = ['night-bazaar'];
		expect(() => parseRegion(region)).not.toThrow();
	});

	it('rejects a Way leg with no Transfer row and no car Transfers to estimate from', () => {
		expect(
			problems((r) => {
				r.transfers = r.transfers.filter((t) => t.mode !== 'car');
				r.tree.ways[0].places = ['night-bazaar'];
			})
		).toContain('no Transfer between');
	});

	it('rejects a Gate that is not a Hub', () => {
		expect(
			problems((r) => {
				r.tree.gates.push('canyon');
			})
		).toContain('tree.gates[2]');
	});

	it('rejects a text whose Key is not in the Tree', () => {
		expect(
			problems((r) => {
				Object.assign(r, { texts: { 'stay.gone': { en: 'x', local: 'y' } } });
			})
		).toContain('texts.stay.gone');
	});
});

describe('parseResearch', () => {
	it('accepts research files without a Tree', () => {
		expect(parseResearch(toyResearch).guides).toHaveLength(2);
	});
});

describe('the engine package', () => {
	const files = readdirSync(new URL('../src', import.meta.url)).map((name) =>
		readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8')
	);

	it('uses no platform API, storage or UI framework', () => {
		const forbidden =
			/\b(fetch|localStorage|sessionStorage|indexedDB|window|document|navigator|process|Buffer|react|svelte)\b/;
		for (const source of files) expect(source).not.toMatch(forbidden);
	});
});
