import { describe, expect, it } from 'vitest';
import { forViewer } from './viewer';
import type { CollectionJersey } from './catalog/types';

const kit = {
	id: 1,
	season: '2024',
	kitType: 'home',
	mainPictureKey: null,
	mainPictureVersion: 0,
	team: {
		id: 1,
		name: 'T',
		kind: 'club',
		country: { id: 1, name: 'C', continent: 'Europe' }
	}
} as unknown as CollectionJersey['kit'];

const jerseys = [
	{
		id: 1,
		version: 'match',
		size: 'M',
		fit: 'good',
		print: null,
		kit,
		acquisition: {
			kind: 'purchase',
			store: { id: 1, name: 'Shop' },
			priceCents: 4999,
			bought: '2024-01-01',
			sent: '2024-01-03',
			received: null
		}
	},
	{
		id: 2,
		version: 'match',
		size: 'L',
		fit: 'good',
		print: null,
		kit,
		acquisition: { kind: 'gift', date: '2024-02-02', giver: 'Mum' }
	}
] as unknown as CollectionJersey[];

describe('forViewer', () => {
	it('gives the Owner everything', () => {
		expect(forViewer(jerseys, true)).toEqual(jerseys);
	});

	it('gives a Viewer the acquisition date only, with no kind, Store, price or giver', () => {
		const viewer = forViewer(jerseys, false);
		expect(viewer.map((j) => j.acquisition)).toEqual([
			{ kind: 'hidden', date: '2024-01-01' },
			{ kind: 'hidden', date: '2024-02-02' }
		]);
		expect(viewer[0].kit).toEqual(jerseys[0].kit);
		const text = JSON.stringify(viewer);
		for (const secret of ['4999', 'Shop', 'Mum', 'purchase', 'gift', 'sent']) {
			expect(text).not.toContain(secret);
		}
	});
});
