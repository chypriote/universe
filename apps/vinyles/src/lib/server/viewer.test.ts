import { describe, expect, it } from 'vitest';
import { forViewer } from './viewer';
import type { ListRecordsResult } from './catalog/types';

const album = {
	id: 1,
	artist: 'A',
	title: 'T',
	releaseYear: 2000,
	coverKey: null,
	coverVersion: 0
};
const result = {
	records: [
		{
			id: 1,
			album,
			variant: null,
			acquisition: {
				kind: 'purchase',
				date: '2024-01-01',
				store: { id: 1, name: 'S' },
				priceCents: 2500
			}
		},
		{ id: 2, album, variant: null, acquisition: { kind: 'gift', date: '2024-02-02', giver: 'Mum' } }
	],
	totals: { recordCount: 2, totalSpentCents: 2500 }
} as unknown as ListRecordsResult;

describe('forViewer', () => {
	it('gives the Owner everything', () => {
		expect(forViewer(result, true)).toEqual(result);
	});

	it('gives a Viewer the acquisition date only, and no total spent', () => {
		const viewer = forViewer(result, false);
		expect(viewer.records.map((r) => r.acquisition)).toEqual([
			{ kind: 'hidden', date: '2024-01-01' },
			{ kind: 'hidden', date: '2024-02-02' }
		]);
		expect(viewer.totals).toEqual({ recordCount: 2 });
		const text = JSON.stringify(viewer);
		for (const secret of ['2500', 'Mum', 'purchase', 'gift']) expect(text).not.toContain(secret);
	});
});
